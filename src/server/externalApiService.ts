import dns from 'node:dns/promises';
import net from 'node:net';
import {
  getDataSourceConfigFromDb,
  recordDataSourceSyncStateInDb,
  type StoredDataSourceConfig,
} from '../db/dataSource.ts';
import type {
  DeclarationStatus,
  Diw,
  Dri,
  FiscalDeclaration,
  FiscalUnit,
  SviSubType,
  UnitType,
} from '../types/dgi.ts';

interface CachedApiSnapshot {
  declarations: FiscalDeclaration[];
  dris?: Dri[];
  diws?: Diw[];
  units?: FiscalUnit[];
  fetchedAt: number;
  endpointUrl: string;
  error: string | null;
}

let snapshotCache: CachedApiSnapshot | null = null;
let inflightSync: Promise<CachedApiSnapshot> | null = null;

export function invalidateExternalApiCache(): void {
  snapshotCache = null;
}

function parseHostList(raw: string): string[] {
  return raw
    .split(/[\s,;]+/)
    .map((item) => item.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').split(':')[0])
    .filter(Boolean);
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b, c] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 private
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 0 && c === 2) return true; // TEST-NET-1
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 private
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmark
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().replace(/^\[|\]$/g, '').split('%')[0];
  const ipVersion = net.isIP(ip);
  if (ipVersion === 4) {
    return isPrivateOrReservedIpv4(ip);
  }
  if (ipVersion === 6) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // Unique local fc00::/7
    if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
      return true; // Link-local fe80::/10
    }
    if (ip.startsWith('ff')) return true; // Multicast
    if (ip.startsWith('::ffff:')) {
      const mappedV4 = ip.slice('::ffff:'.length);
      if (net.isIP(mappedV4) === 4) {
        return isPrivateOrReservedIpv4(mappedV4);
      }
      return true;
    }
    return false;
  }
  return true;
}

function isHostnameMatchAllowlist(hostname: string, allowlist: string[]): boolean {
  const host = hostname.toLowerCase();
  return allowlist.some((allowed) => {
    if (allowed.startsWith('*.')) {
      const suffix = allowed.slice(1); // ".domain.tld"
      return host.endsWith(suffix) && host.length > suffix.length;
    }
    return host === allowed;
  });
}

export async function parseAndValidateExternalUrl(
  rawUrl: string,
  configuredAllowedHostsRaw: string,
): Promise<URL> {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('URL de l’API externe requise.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Format d’URL invalide.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Seuls les protocoles HTTP et HTTPS sont autorisés.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('Les identifiants intégrés dans l’URL sont interdits.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal' ||
    hostname === 'metadata'
  ) {
    throw new Error('Les hôtes locaux ou internes sont interdits par la politique de sécurité.');
  }

  if (net.isIP(hostname.replace(/^\[|\]$/g, '')) !== 0) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error('Les adresses IP privées, locales ou métadonnées sont interdites.');
    }
  }

  const envHosts = parseHostList(process.env.DGI_ALLOWED_API_HOSTS || '');
  const adminHosts = parseHostList(configuredAllowedHostsRaw || '');

  // If DGI_ALLOWED_API_HOSTS is configured in environment, enforce it strictly;
  // otherwise require explicit match against admin-registered allowedHosts.
  const effectiveAllowlist = envHosts.length > 0 ? envHosts : adminHosts;
  if (effectiveAllowlist.length === 0) {
    throw new Error(
      'Veuillez enregistrer au moins un nom de domaine dans la liste des hôtes autorisés avant de connecter une API.',
    );
  }
  if (!isHostnameMatchAllowlist(hostname, effectiveAllowlist)) {
    throw new Error(
      `Le domaine « ${hostname} » ne figure pas dans la liste des hôtes API autorisés (${effectiveAllowlist.join(', ')}).`,
    );
  }

  // Verify DNS resolution does not resolve to private/loopback/link-local IP addresses
  if (net.isIP(hostname.replace(/^\[|\]$/g, '')) === 0) {
    let records: Array<{ address: string }>;
    try {
      records = await dns.lookup(hostname, { all: true });
    } catch {
      throw new Error(`Impossible de résoudre le nom de domaine « ${hostname} ».`);
    }
    if (!records || records.length === 0) {
      throw new Error(`Aucune adresse IP résolue pour « ${hostname} ».`);
    }
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        throw new Error(`L’hôte « ${hostname} » résout vers une adresse réseau non autorisée.`);
      }
    }
  }

  return parsed;
}

function buildAuthHeaders(config: StoredDataSourceConfig): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  const secret = config.authToken || process.env.DGI_EXTERNAL_API_KEY?.trim() || '';
  if (!secret || config.authType === 'none') {
    return headers;
  }

  const headerName = (config.authHeaderName || 'Authorization').replace(/[\r\n:]/g, '').trim() || 'Authorization';
  if (config.authType === 'bearer') {
    headers[headerName] = secret.toLowerCase().startsWith('bearer ') ? secret : `Bearer ${secret}`;
  } else if (config.authType === 'basic') {
    headers[headerName] = secret.toLowerCase().startsWith('basic ') ? secret : `Basic ${secret}`;
  } else if (config.authType === 'api_key') {
    headers[headerName === 'Authorization' ? 'X-API-Key' : headerName] = secret;
  }

  return headers;
}

function toIntMetric(val: unknown): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n) || Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(10000000, Math.round(n)));
}

function pickStr(obj: Record<string, unknown>, keys: string[], fallback = ''): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  return fallback;
}

function pickMetric(obj: Record<string, unknown>, keys: string[]): number {
  for (const key of keys) {
    if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') {
      return toIntMetric(obj[key]);
    }
  }
  return 0;
}

function extractRowsArray(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === 'object') {
    const rec = payload as Record<string, unknown>;
    if (Array.isArray(rec.declarations)) return rec.declarations;
    if (Array.isArray(rec.data)) return rec.data;
    if (Array.isArray(rec.items)) return rec.items;
    if (Array.isArray(rec.records)) return rec.records;
    if (Array.isArray(rec.results)) return rec.results;
  }
  throw new Error(
    'Format JSON API non reconnu : un tableau ou un objet contenant "declarations" / "data" / "items" est attendu.',
  );
}

export function normalizeExternalDeclarations(
  payload: unknown,
  catalog: { dris: Dri[]; diws: Diw[]; units: FiscalUnit[] },
): FiscalDeclaration[] {
  const rawRows = extractRowsArray(payload);
  const unitById = new Map(catalog.units.map((u) => [u.id.toLowerCase(), u]));
  const unitByCode = new Map(catalog.units.map((u) => [u.code.toLowerCase(), u]));
  const unitBySap = new Map(
    catalog.units.filter((u) => u.sapId).map((u) => [String(u.sapId).toLowerCase(), u]),
  );
  const unitByName = new Map(catalog.units.map((u) => [u.name.toLowerCase(), u]));
  const driById = new Map(catalog.dris.map((d) => [d.id.toLowerCase(), d]));
  const diwById = new Map(catalog.diws.map((w) => [w.id.toLowerCase(), w]));

  const defaultDri = catalog.dris[0];
  const defaultDiw = catalog.diws[0];
  const now = Date.now();
  const normalized: FiscalDeclaration[] = [];

  for (let idx = 0; idx < rawRows.length && normalized.length < 5000; idx++) {
    const item = rawRows[idx];
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;

    const rawPeriod = pickStr(row, ['period', 'periode', 'fiscalPeriod', 'fiscal_period'], '2026-11');
    const period = /^20[2-3][0-9]-(0[1-9]|1[0-2])$/.test(rawPeriod)
      ? rawPeriod
      : new Date().toISOString().slice(0, 7);

    const rawUnitId = pickStr(row, ['unitId', 'unit_id', 'structureId', 'structure_id']);
    const rawUnitCode = pickStr(row, ['unitCode', 'unit_code', 'code']);
    const rawSapId = pickStr(row, ['sapId', 'sap_id']);
    const rawUnitName = pickStr(row, ['unitName', 'unit_name', 'structureName', 'structure_name', 'name']);

    const matchedUnit =
      (rawUnitId && unitById.get(rawUnitId.toLowerCase())) ||
      (rawUnitCode && unitByCode.get(rawUnitCode.toLowerCase())) ||
      (rawSapId && unitBySap.get(rawSapId.toLowerCase())) ||
      (rawUnitName && unitByName.get(rawUnitName.toLowerCase())) ||
      undefined;

    const rawDriId = pickStr(row, ['driId', 'dri_id']);
    const rawDiwId = pickStr(row, ['diwId', 'diw_id']);
    const matchedDri = matchedUnit
      ? driById.get(matchedUnit.driId.toLowerCase())
      : (rawDriId ? driById.get(rawDriId.toLowerCase()) : undefined) || defaultDri;
    const matchedDiw = matchedUnit
      ? diwById.get(matchedUnit.diwId.toLowerCase())
      : (rawDiwId ? diwById.get(rawDiwId.toLowerCase()) : undefined) || defaultDiw;

    const unitId = matchedUnit?.id || rawUnitId || `api-unit-${idx + 1}`;
    const unitName = matchedUnit?.name || rawUnitName || `Structure API #${idx + 1}`;
    const rawType = pickStr(row, ['unitType', 'unit_type', 'type'], matchedUnit?.type || 'CPI').toUpperCase();
    const unitType: UnitType = rawType === 'CDI' ? 'CDI' : rawType === 'SVI' ? 'SVI' : 'CPI';
    const rawSviSub = pickStr(
      row,
      ['sviSubType', 'svi_sub_type'],
      matchedUnit?.sviSubType || (unitType === 'SVI' ? 'RECETTE' : 'NONE'),
    ).toUpperCase();
    const sviSubType: SviSubType =
      unitType === 'SVI' ? (rawSviSub === 'INSPECTION' ? 'INSPECTION' : 'RECETTE') : 'NONE';

    const rawStatus = pickStr(row, ['status', 'statut'], 'publie').toLowerCase();
    const status: DeclarationStatus = rawStatus === 'brouillon' || rawStatus === 'draft' ? 'brouillon' : 'publie';

    const nestedMetrics =
      row.metrics && typeof row.metrics === 'object' ? (row.metrics as Record<string, unknown>) : row;

    normalized.push({
      id: pickStr(row, ['id'], `api_${period}_${unitId}_${idx}`),
      period,
      driId: matchedUnit?.driId || matchedDri?.id || rawDriId || 'dri-unknown',
      driName: matchedUnit?.driName || pickStr(row, ['driName', 'dri_name'], matchedDri?.name || 'DRI API'),
      diwId: matchedUnit?.diwId || matchedDiw?.id || rawDiwId || 'diw-unknown',
      diwName: matchedUnit?.diwName || pickStr(row, ['diwName', 'diw_name'], matchedDiw?.name || 'DIW API'),
      unitId,
      unitName,
      unitType,
      sviSubType,
      popPmReel: pickMetric(nestedMetrics, ['popPmReel', 'pop_pm_reel']),
      popPmForfait: pickMetric(nestedMetrics, ['popPmForfait', 'pop_pm_forfait']),
      popPpReel: pickMetric(nestedMetrics, ['popPpReel', 'pop_pp_reel']),
      popPpForfait: pickMetric(nestedMetrics, ['popPpForfait', 'pop_pp_forfait']),
      telDeclPmReel: pickMetric(nestedMetrics, ['telDeclPmReel', 'tel_decl_pm_reel']),
      telDeclPmForfait: pickMetric(nestedMetrics, ['telDeclPmForfait', 'tel_decl_pm_forfait']),
      telDeclPpReel: pickMetric(nestedMetrics, ['telDeclPpReel', 'tel_decl_pp_reel']),
      telDeclPpForfait: pickMetric(nestedMetrics, ['telDeclPpForfait', 'tel_decl_pp_forfait']),
      telPaiePmReel: pickMetric(nestedMetrics, ['telPaiePmReel', 'tel_paie_pm_reel']),
      telPaiePmForfait: pickMetric(nestedMetrics, ['telPaiePmForfait', 'tel_paie_pm_forfait']),
      telPaiePpReel: pickMetric(nestedMetrics, ['telPaiePpReel', 'tel_paie_pp_reel']),
      telPaiePpForfait: pickMetric(nestedMetrics, ['telPaiePpForfait', 'tel_paie_pp_forfait']),
      observations: pickStr(row, ['observations', 'note', 'comment'], 'Flux API externe'),
      status,
      authorUid: 'external-api',
      authorName: pickStr(row, ['authorName', 'author_name', 'source'], 'Flux API Externe'),
      createdAt: Number(row.createdAt || now) || now,
      updatedAt: Number(row.updatedAt || now) || now,
    });
  }

  return normalized;
}

async function fetchJsonFromValidatedEndpoint(
  url: URL,
  headers: Record<string, string>,
): Promise<{ status: number; payload: unknown }> {
  const response = await fetch(url.toString(), {
    method: 'GET',
    headers,
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`L’API externe a répondu avec le statut HTTP ${response.status}.`);
  }

  const text = await response.text();
  if (text.length > 8 * 1024 * 1024) {
    throw new Error('Réponse API trop volumineuse (> 8 Mo).');
  }

  try {
    return { status: response.status, payload: JSON.parse(text) as unknown };
  } catch {
    throw new Error('La réponse de l’API externe n’est pas un JSON valide.');
  }
}

export async function testExternalApiConnection(
  candidate: StoredDataSourceConfig,
  catalog: { dris: Dri[]; diws: Diw[]; units: FiscalUnit[] },
): Promise<{
  ok: boolean;
  httpStatus?: number;
  latencyMs: number;
  count: number;
  sample: FiscalDeclaration[];
  error?: string;
}> {
  const startedAt = Date.now();
  try {
    const validatedUrl = await parseAndValidateExternalUrl(
      candidate.declarationsApiUrl,
      candidate.allowedHosts,
    );
    const headers = buildAuthHeaders(candidate);
    const { status, payload } = await fetchJsonFromValidatedEndpoint(validatedUrl, headers);
    const normalized = normalizeExternalDeclarations(payload, catalog);
    return {
      ok: true,
      httpStatus: status,
      latencyMs: Date.now() - startedAt,
      count: normalized.length,
      sample: normalized.slice(0, 3),
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      count: 0,
      sample: [],
      error: err instanceof Error ? err.message : 'Erreur de connexion à l’API externe.',
    };
  }
}

export async function fetchExternalApiSnapshot(
  catalog: { dris: Dri[]; diws: Diw[]; units: FiscalUnit[] },
  forceRefresh = false,
): Promise<{
  config: StoredDataSourceConfig;
  declarations: FiscalDeclaration[];
  fromCache: boolean;
  error: string | null;
}> {
  const config = await getDataSourceConfigFromDb();
  const ttlMs = Math.max(10000, config.cacheTtlSeconds * 1000);

  if (
    !forceRefresh &&
    snapshotCache &&
    snapshotCache.endpointUrl === config.declarationsApiUrl &&
    Date.now() - snapshotCache.fetchedAt < ttlMs &&
    snapshotCache.error === null
  ) {
    return {
      config,
      declarations: snapshotCache.declarations,
      fromCache: true,
      error: null,
    };
  }

  if (!forceRefresh && inflightSync) {
    const result = await inflightSync;
    const latestConfig = await getDataSourceConfigFromDb();
    return {
      config: latestConfig,
      declarations: result.declarations,
      fromCache: false,
      error: result.error,
    };
  }

  const runSync = async (): Promise<CachedApiSnapshot> => {
    try {
      const validatedUrl = await parseAndValidateExternalUrl(
        config.declarationsApiUrl,
        config.allowedHosts,
      );
      const headers = buildAuthHeaders(config);
      const { payload } = await fetchJsonFromValidatedEndpoint(validatedUrl, headers);
      const normalized = normalizeExternalDeclarations(payload, catalog);

      await recordDataSourceSyncStateInDb({
        status: 'ok',
        message: `${normalized.length} enregistrement(s) synchronisé(s) depuis ${validatedUrl.hostname}`,
        recordCount: normalized.length,
      });

      const next: CachedApiSnapshot = {
        declarations: normalized,
        fetchedAt: Date.now(),
        endpointUrl: config.declarationsApiUrl,
        error: null,
      };
      snapshotCache = next;
      return next;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Échec de synchronisation avec l’API externe.';
      await recordDataSourceSyncStateInDb({
        status: 'error',
        message: msg,
        recordCount: 0,
      });
      const failed: CachedApiSnapshot = {
        declarations: [],
        fetchedAt: Date.now(),
        endpointUrl: config.declarationsApiUrl,
        error: msg,
      };
      snapshotCache = failed;
      return failed;
    }
  };

  inflightSync = runSync();
  try {
    const res = await inflightSync;
    const updatedConfig = await getDataSourceConfigFromDb();
    return {
      config: updatedConfig,
      declarations: res.declarations,
      fromCache: false,
      error: res.error,
    };
  } finally {
    inflightSync = null;
  }
}
