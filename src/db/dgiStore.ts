import crypto from 'node:crypto';
import { and, asc, desc, eq, gte, ilike, inArray, or, type SQL } from 'drizzle-orm';
import { buildSeedDeclarations, SEED_DIWS, SEED_DRIS, SEED_UNITS } from '../data/seedData.ts';
import type {
  AuditAction,
  AuditLog,
  DeclarationStatus,
  Diw,
  Dri,
  FiscalDeclaration,
  FiscalMetrics,
  FiscalUnit,
  SviSubType,
  UnitType,
  UserProfile,
  UserRole,
} from '../types/dgi.ts';
import { fetchExternalApiSnapshot } from '../server/externalApiService.ts';
import { getDataSourceConfigFromDb } from './dataSource.ts';
import { db } from './index.ts';
import { auditLogs, declarations, diws, dris, units } from './schema.ts';

function sanitizeId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_\-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
}

function clampMetric(val: unknown): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n) || Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(10000000, Math.round(n)));
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export function canAgentAccessUnit(user: UserProfile, unit: FiscalUnit): boolean {
  if (user.role === 'admin') return true;
  if (user.role !== 'agent') return false;
  if (user.unitId) return user.unitId === unit.id;
  if (user.diwId) return user.diwId === unit.diwId;
  if (user.driId) return user.driId === unit.driId;
  return true;
}

function filterDeclarationsForUser(user: UserProfile, all: FiscalDeclaration[]): FiscalDeclaration[] {
  if (user.role === 'admin' || user.role === 'dg') {
    return all;
  }
  if (user.role === 'agent') {
    if (!user.unitId && !user.diwId && !user.driId) return all;
    return all.filter((d) => {
      if (user.unitId) return d.unitId === user.unitId;
      if (user.diwId) return d.diwId === user.diwId;
      if (user.driId) return d.driId === user.driId;
      return true;
    });
  }
  return [];
}

function toDri(row: typeof dris.$inferSelect): Dri {
  return {
    id: row.id,
    code: row.code,
    sapId: row.sapId ?? undefined,
    name: row.name,
    region: row.region,
    active: row.active,
    createdAt: Number(row.createdAt),
    updatedAt: Number(row.updatedAt),
  };
}

function toDiw(row: typeof diws.$inferSelect): Diw {
  return {
    id: row.id,
    code: row.code,
    sapId: row.sapId ?? undefined,
    name: row.name,
    wilayaCode: row.wilayaCode,
    driId: row.driId,
    driName: row.driName,
    active: row.active,
    createdAt: Number(row.createdAt),
    updatedAt: Number(row.updatedAt),
  };
}

function toUnit(row: typeof units.$inferSelect): FiscalUnit {
  return {
    id: row.id,
    code: row.code,
    sapId: row.sapId ?? undefined,
    name: row.name,
    type: row.type as UnitType,
    sviSubType: row.sviSubType as SviSubType,
    sviId: row.sviId ?? undefined,
    sviCode: row.sviCode ?? undefined,
    sviName: row.sviName ?? undefined,
    driId: row.driId,
    driName: row.driName,
    diwId: row.diwId,
    diwName: row.diwName,
    active: row.active,
    createdAt: Number(row.createdAt),
    updatedAt: Number(row.updatedAt),
  };
}

function toDeclaration(row: typeof declarations.$inferSelect): FiscalDeclaration {
  return {
    id: row.id,
    period: row.period,
    driId: row.driId,
    driName: row.driName,
    diwId: row.diwId,
    diwName: row.diwName,
    unitId: row.unitId,
    unitName: row.unitName,
    unitType: row.unitType as UnitType,
    sviSubType: row.sviSubType as SviSubType,
    popPmReel: row.popPmReel,
    popPmForfait: row.popPmForfait,
    popPpReel: row.popPpReel,
    popPpForfait: row.popPpForfait,
    telDeclPmReel: row.telDeclPmReel,
    telDeclPmForfait: row.telDeclPmForfait,
    telDeclPpReel: row.telDeclPpReel,
    telDeclPpForfait: row.telDeclPpForfait,
    telPaiePmReel: row.telPaiePmReel,
    telPaiePmForfait: row.telPaiePmForfait,
    telPaiePpReel: row.telPaiePpReel,
    telPaiePpForfait: row.telPaiePpForfait,
    observations: row.observations,
    status: row.status as DeclarationStatus,
    authorUid: row.authorUid,
    authorName: row.authorName,
    createdAt: Number(row.createdAt),
    updatedAt: Number(row.updatedAt),
  };
}

function toAuditLog(row: typeof auditLogs.$inferSelect): AuditLog {
  return {
    id: row.id,
    action: row.action as AuditAction,
    targetType: row.targetType as AuditLog['targetType'],
    targetId: row.targetId,
    summary: row.summary,
    actorUid: row.actorUid,
    actorName: row.actorName,
    actorRole: row.actorRole as Exclude<UserRole, 'pending'>,
    createdAt: Number(row.createdAt),
  };
}

export async function appendAuditLog(params: {
  action: AuditAction;
  targetType: 'declaration' | 'user' | 'structure' | 'system';
  targetId: string;
  summary: string;
  actor: UserProfile;
}): Promise<void> {
  const role: Exclude<UserRole, 'pending'> =
    params.actor.role === 'pending' ? 'agent' : params.actor.role;
  try {
    await db.insert(auditLogs).values({
      id: `log-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId.slice(0, 128),
      summary: params.summary.slice(0, 300),
      actorUid: params.actor.uid,
      actorName: params.actor.displayName,
      actorRole: role,
      createdAt: Date.now(),
    });
  } catch (error) {
    console.error('Database error in appendAuditLog:', error);
    throw new Error('Impossible d’enregistrer le journal d’audit.', { cause: error });
  }
}

export async function queryActivityLogsInDb(params: {
  category?: string;
  action?: string;
  actorRole?: string;
  search?: string;
  sinceMs?: number;
  limit?: number;
  offset?: number;
}): Promise<{
  logs: AuditLog[];
  total: number;
  stats: {
    totalAll: number;
    securityCount: number;
    dataCount: number;
    adminCount: number;
    last24hCount: number;
  };
}> {
  const SECURITY_ACTIONS: AuditAction[] = [
    'USER_CHANGE_PASSWORD',
    'ADMIN_RESET_PASSWORD',
    'USER_LOGIN',
    'USER_LOGIN_FAILED',
    'USER_REGISTER',
  ];
  const DATA_ACTIONS: AuditAction[] = ['CREATE_DECLARATION', 'PUBLISH_DECLARATION'];
  const ADMIN_ACTIONS: AuditAction[] = [
    'ADMIN_UPDATE_ROLE',
    'ADMIN_MANAGE_STRUCTURE',
    'ADMIN_SEED_DATA',
    'AGENT_SEND_MESSAGE',
    'ADMIN_REPLY_MESSAGE',
    'ADMIN_CHANGE_DATA_SOURCE',
  ];

  try {
    const conditions: SQL[] = [];

    if (params.action && params.action !== 'ALL') {
      conditions.push(eq(auditLogs.action, params.action));
    } else if (params.category === 'SECURITY') {
      conditions.push(inArray(auditLogs.action, SECURITY_ACTIONS));
    } else if (params.category === 'DATA') {
      conditions.push(inArray(auditLogs.action, DATA_ACTIONS));
    } else if (params.category === 'ADMIN') {
      conditions.push(inArray(auditLogs.action, ADMIN_ACTIONS));
    }

    if (params.actorRole && params.actorRole !== 'ALL') {
      conditions.push(eq(auditLogs.actorRole, params.actorRole));
    }

    if (typeof params.sinceMs === 'number' && Number.isFinite(params.sinceMs) && params.sinceMs > 0) {
      conditions.push(gte(auditLogs.createdAt, params.sinceMs));
    }

    const q = params.search?.trim();
    if (q) {
      const pattern = `%${q.slice(0, 100)}%`;
      const searchCond = or(
        ilike(auditLogs.actorName, pattern),
        ilike(auditLogs.summary, pattern),
        ilike(auditLogs.targetId, pattern),
        ilike(auditLogs.action, pattern),
      );
      if (searchCond) conditions.push(searchCond);
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const limit = Math.max(1, Math.min(500, params.limit ?? 200));
    const offset = Math.max(0, params.offset ?? 0);

    const [filteredRows, allMetaRows] = await Promise.all([
      whereClause
        ? db
            .select()
            .from(auditLogs)
            .where(whereClause)
            .orderBy(desc(auditLogs.createdAt))
            .limit(limit)
            .offset(offset)
        : db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(limit).offset(offset),
      db
        .select({
          action: auditLogs.action,
          createdAt: auditLogs.createdAt,
        })
        .from(auditLogs)
        .orderBy(desc(auditLogs.createdAt))
        .limit(2000),
    ]);

    const cutoff24h = Date.now() - 24 * 60 * 60 * 1000;
    let securityCount = 0;
    let dataCount = 0;
    let adminCount = 0;
    let last24hCount = 0;

    for (const row of allMetaRows) {
      if (SECURITY_ACTIONS.includes(row.action as AuditAction)) securityCount++;
      else if (DATA_ACTIONS.includes(row.action as AuditAction)) dataCount++;
      else if (ADMIN_ACTIONS.includes(row.action as AuditAction)) adminCount++;
      if (Number(row.createdAt) >= cutoff24h) last24hCount++;
    }

    return {
      logs: filteredRows.map(toAuditLog),
      total: filteredRows.length,
      stats: {
        totalAll: allMetaRows.length,
        securityCount,
        dataCount,
        adminCount,
        last24hCount,
      },
    };
  } catch (error) {
    console.error('Database error in queryActivityLogsInDb:', error);
    throw new Error('Impossible de consulter le journal d’activité.', { cause: error });
  }
}

export async function ensureSeeded(actor: UserProfile): Promise<void> {
  try {
    const existing = await db.select({ id: dris.id }).from(dris).limit(1);
    if (existing.length === 0) {
      await seedCatalogAndDeclarations(actor);
    }
  } catch (error) {
    console.error('Database error in ensureSeeded:', error);
  }
}

export async function seedCatalogAndDeclarations(actor: UserProfile): Promise<void> {
  const now = Date.now();
  try {
    for (const s of SEED_DRIS) {
      await db
        .insert(dris)
        .values({
          id: s.id,
          code: s.code,
          sapId: s.sapId ?? null,
          name: s.name,
          region: s.region,
          active: true,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: dris.id,
          set: {
            code: s.code,
            sapId: s.sapId ?? null,
            name: s.name,
            region: s.region,
            updatedAt: now,
          },
        });
    }

    for (const batch of chunkArray(SEED_DIWS, 50)) {
      for (const w of batch) {
        await db
          .insert(diws)
          .values({
            id: w.id,
            code: w.code,
            sapId: w.sapId ?? null,
            name: w.name,
            wilayaCode: w.wilayaCode,
            driId: w.driId,
            driName: w.driName,
            active: true,
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: diws.id,
            set: {
              code: w.code,
              sapId: w.sapId ?? null,
              name: w.name,
              wilayaCode: w.wilayaCode,
              driId: w.driId,
              driName: w.driName,
              updatedAt: now,
            },
          });
      }
    }

    for (const batch of chunkArray(SEED_UNITS, 200)) {
      await db
        .insert(units)
        .values(
          batch.map((u) => ({
            id: u.id,
            code: u.code,
            sapId: u.sapId ?? null,
            name: u.name,
            type: u.type,
            sviSubType: u.sviSubType,
            sviId: u.sviId ?? null,
            sviCode: u.sviCode ?? null,
            sviName: u.sviName ?? null,
            driId: u.driId,
            driName: u.driName,
            diwId: u.diwId,
            diwName: u.diwName,
            active: true,
            createdAt: now,
            updatedAt: now,
          })),
        )
        .onConflictDoNothing();
    }

    const allUnitRows = await db.select().from(units);
    const allUnitsMap = new Map(allUnitRows.map((u) => [u.id, u]));
    const seedDecl = buildSeedDeclarations();
    const declValues = [];

    for (const item of seedDecl) {
      const unit = allUnitsMap.get(item.unitId);
      if (!unit) continue;
      declValues.push({
        id: `${item.period}_${unit.id}`,
        period: item.period,
        driId: unit.driId,
        driName: unit.driName,
        diwId: unit.diwId,
        diwName: unit.diwName,
        unitId: unit.id,
        unitName: unit.name,
        unitType: unit.type,
        sviSubType: unit.sviSubType,
        popPmReel: item.popPmReel,
        popPmForfait: item.popPmForfait,
        popPpReel: item.popPpReel,
        popPpForfait: item.popPpForfait,
        telDeclPmReel: item.telDeclPmReel,
        telDeclPmForfait: item.telDeclPmForfait,
        telDeclPpReel: item.telDeclPpReel,
        telDeclPpForfait: item.telDeclPpForfait,
        telPaiePmReel: item.telPaiePmReel,
        telPaiePmForfait: item.telPaiePmForfait,
        telPaiePpReel: item.telPaiePpReel,
        telPaiePpForfait: item.telPaiePpForfait,
        observations: item.observations,
        status: item.status,
        authorUid: actor.uid,
        authorName: actor.displayName,
        createdAt: now,
        updatedAt: now,
      });
    }

    for (const batch of chunkArray(declValues, 200)) {
      await db.insert(declarations).values(batch).onConflictDoNothing();
    }

    await appendAuditLog({
      action: 'ADMIN_SEED_DATA',
      targetType: 'system',
      targetId: 'organi-dgi-2026-v2',
      summary: `Chargement du référentiel DGI officiel (${SEED_DRIS.length} DRI, ${SEED_DIWS.length} DIW, ${allUnitRows.length} structures, ${declValues.length} déclarations)`,
      actor,
    });
  } catch (error) {
    console.error('Database error in seedCatalogAndDeclarations:', error);
    throw new Error('Impossible d’initialiser le référentiel national DGI.', { cause: error });
  }
}

export async function getDgiDataBundle(user: UserProfile, allUsers: UserProfile[]) {
  try {
    const [driRows, diwRows, unitRows, declRows, logRows, sourceConfig] = await Promise.all([
      db.select().from(dris).orderBy(asc(dris.code)),
      db.select().from(diws).orderBy(asc(diws.wilayaCode), asc(diws.name)),
      db
        .select()
        .from(units)
        .orderBy(asc(units.driName), asc(units.diwName), asc(units.type), asc(units.name)),
      db.select().from(declarations).orderBy(desc(declarations.period), asc(declarations.unitName)),
      user.role === 'admin' || user.role === 'dg'
        ? db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(100)
        : db
            .select()
            .from(auditLogs)
            .where(eq(auditLogs.actorUid, user.uid))
            .orderBy(desc(auditLogs.createdAt))
            .limit(100),
      getDataSourceConfigFromDb(),
    ]);

    const mappedDris = driRows.map(toDri);
    const mappedDiws = diwRows.map(toDiw);
    const mappedUnits = unitRows.map(toUnit);
    const mappedDbDecls = declRows.map(toDeclaration);

    const isApiModeForDashboard = sourceConfig.activeSource === 'api' && user.role !== 'agent';
    let dashboardDecls = filterDeclarationsForUser(user, mappedDbDecls);
    let dataSourceMeta =
      user.role === 'admin'
        ? {
            activeSource: sourceConfig.activeSource,
            apiName: sourceConfig.apiName,
            lastSyncedAt: sourceConfig.lastSyncedAt,
            lastSyncStatus: sourceConfig.lastSyncStatus,
            lastSyncMessage: sourceConfig.lastSyncMessage,
            apiRecordCount: sourceConfig.lastRecordCount,
            dbRecordCount: mappedDbDecls.length,
            fromCache: false,
          }
        : undefined;

    if (isApiModeForDashboard) {
      const apiSnapshot = await fetchExternalApiSnapshot({
        dris: mappedDris,
        diws: mappedDiws,
        units: mappedUnits,
      });
      dashboardDecls = apiSnapshot.declarations;
      if (user.role === 'admin') {
        dataSourceMeta = {
          activeSource: apiSnapshot.config.activeSource,
          apiName: apiSnapshot.config.apiName,
          lastSyncedAt: apiSnapshot.config.lastSyncedAt,
          lastSyncStatus: apiSnapshot.config.lastSyncStatus,
          lastSyncMessage: apiSnapshot.error || apiSnapshot.config.lastSyncMessage,
          apiRecordCount: apiSnapshot.declarations.length,
          dbRecordCount: mappedDbDecls.length,
          fromCache: apiSnapshot.fromCache,
        };
      }
    }

    return {
      dris: mappedDris,
      diws: mappedDiws,
      units: mappedUnits,
      declarations: dashboardDecls,
      dbDeclarations: user.role === 'admin' ? mappedDbDecls : undefined,
      users: user.role === 'admin' ? allUsers : [],
      auditLogs: logRows.map(toAuditLog),
      dataSourceMeta,
    };
  } catch (error) {
    console.error('Database error in getDgiDataBundle:', error);
    throw new Error('Impossible de charger les données statistiques DGI.', { cause: error });
  }
}

export async function getCatalogForSync(): Promise<{
  dris: Dri[];
  diws: Diw[];
  units: FiscalUnit[];
}> {
  const [driRows, diwRows, unitRows] = await Promise.all([
    db.select().from(dris).orderBy(asc(dris.code)),
    db.select().from(diws).orderBy(asc(diws.wilayaCode), asc(diws.name)),
    db.select().from(units).orderBy(asc(units.name)),
  ]);
  return {
    dris: driRows.map(toDri),
    diws: diwRows.map(toDiw),
    units: unitRows.map(toUnit),
  };
}

export async function saveSingleDeclaration(
  user: UserProfile,
  params: {
    period: string;
    unitId: string;
    metrics: Partial<FiscalMetrics>;
    observations: string;
    targetStatus: DeclarationStatus;
  },
): Promise<{ id: string; unit: FiscalUnit }> {
  try {
    const unitRows = await db.select().from(units).where(eq(units.id, params.unitId)).limit(1);
    if (unitRows.length === 0) {
      throw new Error('UNIT_NOT_FOUND');
    }
    const unit = toUnit(unitRows[0]);
    if (!canAgentAccessUnit(user, unit)) {
      throw new Error('UNIT_FORBIDDEN');
    }

    const metrics: FiscalMetrics = {
      popPmReel: clampMetric(params.metrics.popPmReel),
      popPmForfait: clampMetric(params.metrics.popPmForfait),
      popPpReel: clampMetric(params.metrics.popPpReel),
      popPpForfait: clampMetric(params.metrics.popPpForfait),
      telDeclPmReel: clampMetric(params.metrics.telDeclPmReel),
      telDeclPmForfait: clampMetric(params.metrics.telDeclPmForfait),
      telDeclPpReel: clampMetric(params.metrics.telDeclPpReel),
      telDeclPpForfait: clampMetric(params.metrics.telDeclPpForfait),
      telPaiePmReel: clampMetric(params.metrics.telPaiePmReel),
      telPaiePmForfait: clampMetric(params.metrics.telPaiePmForfait),
      telPaiePpReel: clampMetric(params.metrics.telPaiePpReel),
      telPaiePpForfait: clampMetric(params.metrics.telPaiePpForfait),
    };

    const declarationId = `${params.period}_${unit.id}`;
    const now = Date.now();

    await db
      .insert(declarations)
      .values({
        id: declarationId,
        period: params.period,
        driId: unit.driId,
        driName: unit.driName,
        diwId: unit.diwId,
        diwName: unit.diwName,
        unitId: unit.id,
        unitName: unit.name,
        unitType: unit.type,
        sviSubType: unit.sviSubType,
        ...metrics,
        observations: params.observations,
        status: params.targetStatus,
        authorUid: user.uid,
        authorName: user.displayName,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: declarations.id,
        set: {
          ...metrics,
          observations: params.observations,
          status: params.targetStatus,
          updatedAt: now,
        },
      });

    await appendAuditLog({
      action: params.targetStatus === 'publie' ? 'PUBLISH_DECLARATION' : 'CREATE_DECLARATION',
      targetType: 'declaration',
      targetId: declarationId,
      summary: `${params.targetStatus === 'publie' ? 'Publication' : 'Enregistrement brouillon'} ${unit.name} (${params.period})`,
      actor: user,
    });

    return { id: declarationId, unit };
  } catch (error) {
    if (error instanceof Error && (error.message === 'UNIT_NOT_FOUND' || error.message === 'UNIT_FORBIDDEN')) {
      throw error;
    }
    console.error('Database error in saveSingleDeclaration:', error);
    throw new Error('Impossible d’enregistrer la déclaration fiscale.', { cause: error });
  }
}

export async function batchImportDeclarationsInDb(
  user: UserProfile,
  rawItems: Array<{
    period?: unknown;
    unitId?: unknown;
    metrics?: Partial<FiscalMetrics>;
    observations?: unknown;
  }>,
  targetStatus: DeclarationStatus,
): Promise<{ importedCount: number; skippedCount: number; errors: string[] }> {
  try {
    const unitRows = await db.select().from(units);
    const unitMap = new Map(unitRows.map((u) => [u.id, toUnit(u)]));
    const now = Date.now();
    const errors: string[] = [];
    const rowsToUpsert: Array<typeof declarations.$inferInsert> = [];

    for (let i = 0; i < rawItems.length; i++) {
      const item = rawItems[i];
      const period = typeof item?.period === 'string' ? item.period.trim() : '';
      const unitId = typeof item?.unitId === 'string' ? item.unitId.trim() : '';

      if (!/^20[2-3][0-9]-(0[1-9]|1[0-2])$/.test(period)) {
        errors.push(`Ligne ${i + 1} : période invalide (${period || 'vide'}).`);
        continue;
      }

      const unit = unitMap.get(unitId);
      if (!unit) {
        errors.push(`Ligne ${i + 1} : structure introuvable.`);
        continue;
      }
      if (!canAgentAccessUnit(user, unit)) {
        errors.push(`Ligne ${i + 1} : accès non autorisé pour ${unit.name}.`);
        continue;
      }

      const rawMetrics = (item.metrics || {}) as Partial<FiscalMetrics>;
      const metrics: FiscalMetrics = {
        popPmReel: clampMetric(rawMetrics.popPmReel),
        popPmForfait: clampMetric(rawMetrics.popPmForfait),
        popPpReel: clampMetric(rawMetrics.popPpReel),
        popPpForfait: clampMetric(rawMetrics.popPpForfait),
        telDeclPmReel: clampMetric(rawMetrics.telDeclPmReel),
        telDeclPmForfait: clampMetric(rawMetrics.telDeclPmForfait),
        telDeclPpReel: clampMetric(rawMetrics.telDeclPpReel),
        telDeclPpForfait: clampMetric(rawMetrics.telDeclPpForfait),
        telPaiePmReel: clampMetric(rawMetrics.telPaiePmReel),
        telPaiePmForfait: clampMetric(rawMetrics.telPaiePmForfait),
        telPaiePpReel: clampMetric(rawMetrics.telPaiePpReel),
        telPaiePpForfait: clampMetric(rawMetrics.telPaiePpForfait),
      };
      const observations =
        typeof item.observations === 'string' ? item.observations.trim().slice(0, 500) : '';

      rowsToUpsert.push({
        id: `${period}_${unit.id}`,
        period,
        driId: unit.driId,
        driName: unit.driName,
        diwId: unit.diwId,
        diwName: unit.diwName,
        unitId: unit.id,
        unitName: unit.name,
        unitType: unit.type,
        sviSubType: unit.sviSubType,
        ...metrics,
        observations,
        status: targetStatus,
        authorUid: user.uid,
        authorName: user.displayName,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (rowsToUpsert.length === 0) {
      return {
        importedCount: 0,
        skippedCount: errors.length,
        errors: errors.slice(0, 10),
      };
    }

    for (const row of rowsToUpsert) {
      await db
        .insert(declarations)
        .values(row)
        .onConflictDoUpdate({
          target: declarations.id,
          set: {
            popPmReel: row.popPmReel,
            popPmForfait: row.popPmForfait,
            popPpReel: row.popPpReel,
            popPpForfait: row.popPpForfait,
            telDeclPmReel: row.telDeclPmReel,
            telDeclPmForfait: row.telDeclPmForfait,
            telDeclPpReel: row.telDeclPpReel,
            telDeclPpForfait: row.telDeclPpForfait,
            telPaiePmReel: row.telPaiePmReel,
            telPaiePmForfait: row.telPaiePmForfait,
            telPaiePpReel: row.telPaiePpReel,
            telPaiePpForfait: row.telPaiePpForfait,
            observations: row.observations,
            status: row.status,
            updatedAt: now,
          },
        });
    }

    await appendAuditLog({
      action: targetStatus === 'publie' ? 'PUBLISH_DECLARATION' : 'CREATE_DECLARATION',
      targetType: 'declaration',
      targetId: `import-${now}`,
      summary: `Import en lot (${targetStatus === 'publie' ? 'Publié' : 'Brouillon'}) : ${rowsToUpsert.length} déclaration(s)`,
      actor: user,
    });

    return {
      importedCount: rowsToUpsert.length,
      skippedCount: errors.length,
      errors: errors.slice(0, 10),
    };
  } catch (error) {
    console.error('Database error in batchImportDeclarationsInDb:', error);
    throw new Error('Erreur lors de l’importation en lot des déclarations.', { cause: error });
  }
}

export async function createDriInDb(
  actor: UserProfile,
  params: { code: string; name: string; region: string },
): Promise<string> {
  const id = sanitizeId(`dri-${params.code}-${Date.now().toString().slice(-4)}`);
  const now = Date.now();
  try {
    await db.insert(dris).values({
      id,
      code: params.code,
      name: params.name,
      region: params.region,
      active: true,
      createdAt: now,
      updatedAt: now,
    });
    await appendAuditLog({
      action: 'ADMIN_MANAGE_STRUCTURE',
      targetType: 'structure',
      targetId: id,
      summary: `Création DRI : ${params.name}`,
      actor,
    });
    return id;
  } catch (error) {
    console.error('Database error in createDriInDb:', error);
    throw new Error('Impossible de créer la DRI.', { cause: error });
  }
}

export async function createDiwInDb(
  actor: UserProfile,
  params: { code: string; name: string; wilayaCode: string; driId: string },
): Promise<string> {
  try {
    const driRows = await db.select().from(dris).where(eq(dris.id, params.driId)).limit(1);
    if (driRows.length === 0) throw new Error('DRI_NOT_FOUND');
    const dri = driRows[0];
    const id = sanitizeId(`diw-${params.wilayaCode}-${params.code}`);
    const now = Date.now();
    await db.insert(diws).values({
      id,
      code: params.code,
      name: params.name,
      wilayaCode: params.wilayaCode,
      driId: dri.id,
      driName: dri.name,
      active: true,
      createdAt: now,
      updatedAt: now,
    });
    await appendAuditLog({
      action: 'ADMIN_MANAGE_STRUCTURE',
      targetType: 'structure',
      targetId: id,
      summary: `Création DIW : ${params.name} (${dri.name})`,
      actor,
    });
    return id;
  } catch (error) {
    if (error instanceof Error && error.message === 'DRI_NOT_FOUND') throw error;
    console.error('Database error in createDiwInDb:', error);
    throw new Error('Impossible de créer la DIW.', { cause: error });
  }
}

export async function createUnitInDb(
  actor: UserProfile,
  params: { code: string; name: string; type: UnitType; sviSubType: SviSubType; diwId: string },
): Promise<string> {
  try {
    const diwRows = await db.select().from(diws).where(eq(diws.id, params.diwId)).limit(1);
    if (diwRows.length === 0) throw new Error('DIW_NOT_FOUND');
    const diw = diwRows[0];
    const id = sanitizeId(`unit-${params.type}-${params.code}`);
    const now = Date.now();
    await db.insert(units).values({
      id,
      code: params.code,
      name: params.name,
      type: params.type,
      sviSubType: params.sviSubType,
      driId: diw.driId,
      driName: diw.driName,
      diwId: diw.id,
      diwName: diw.name,
      active: true,
      createdAt: now,
      updatedAt: now,
    });
    await appendAuditLog({
      action: 'ADMIN_MANAGE_STRUCTURE',
      targetType: 'structure',
      targetId: id,
      summary: `Création Structure ${params.type}${params.sviSubType !== 'NONE' ? ` (${params.sviSubType})` : ''} : ${params.name}`,
      actor,
    });
    return id;
  } catch (error) {
    if (error instanceof Error && error.message === 'DIW_NOT_FOUND') throw error;
    console.error('Database error in createUnitInDb:', error);
    throw new Error('Impossible de créer la structure fiscale.', { cause: error });
  }
}

export async function deleteStructureInDb(
  actor: UserProfile,
  kind: 'dris' | 'diws' | 'units',
  id: string,
): Promise<void> {
  try {
    if (kind === 'units') {
      await db.delete(units).where(eq(units.id, id));
    } else if (kind === 'diws') {
      await db.delete(diws).where(eq(diws.id, id));
    } else if (kind === 'dris') {
      await db.delete(dris).where(eq(dris.id, id));
    }
    await appendAuditLog({
      action: 'ADMIN_MANAGE_STRUCTURE',
      targetType: 'structure',
      targetId: id,
      summary: `Suppression dans ${kind} : ${id}`,
      actor,
    });
  } catch (error) {
    console.error('Database error in deleteStructureInDb:', error);
    throw new Error('Impossible de supprimer cette structure.', { cause: error });
  }
}
