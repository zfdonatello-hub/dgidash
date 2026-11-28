import { eq } from 'drizzle-orm';
import type {
  DashboardDataSourceMode,
  DataSourceConfigView,
  DataSourceSyncStatus,
  ExternalApiAuthType,
  UserProfile,
} from '../types/dgi.ts';
import { db } from './index.ts';
import { dataSourceConfigs } from './schema.ts';

const DEFAULT_ROW_ID = 'default';

export interface StoredDataSourceConfig {
  id: string;
  activeSource: DashboardDataSourceMode;
  apiName: string;
  allowedHosts: string;
  declarationsApiUrl: string;
  structuresApiUrl: string;
  authType: ExternalApiAuthType;
  authHeaderName: string;
  authToken: string | null;
  cacheTtlSeconds: number;
  lastSyncedAt: number | null;
  lastSyncStatus: DataSourceSyncStatus;
  lastSyncMessage: string;
  lastRecordCount: number;
  updatedByUid: string;
  updatedByName: string;
  updatedAt: number;
}

function getEnvAllowedHosts(): string[] {
  const raw = process.env.DGI_ALLOWED_API_HOSTS || '';
  return raw
    .split(/[\s,;]+/)
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
}

function maskTokenHint(token: string | null | undefined): string {
  if (!token) return '';
  if (token.length <= 4) return '••••';
  return `••••${token.slice(-4)}`;
}

function mapRow(row: typeof dataSourceConfigs.$inferSelect): StoredDataSourceConfig {
  return {
    id: row.id,
    activeSource: row.activeSource === 'api' ? 'api' : 'database',
    apiName: row.apiName,
    allowedHosts: row.allowedHosts,
    declarationsApiUrl: row.declarationsApiUrl,
    structuresApiUrl: row.structuresApiUrl,
    authType: (['none', 'bearer', 'api_key', 'basic'].includes(row.authType)
      ? row.authType
      : 'none') as ExternalApiAuthType,
    authHeaderName: row.authHeaderName || 'Authorization',
    authToken: row.authToken ?? null,
    cacheTtlSeconds: Math.max(10, Math.min(3600, Number(row.cacheTtlSeconds || 60))),
    lastSyncedAt: row.lastSyncedAt !== null && row.lastSyncedAt !== undefined ? Number(row.lastSyncedAt) : null,
    lastSyncStatus: (['idle', 'ok', 'error'].includes(row.lastSyncStatus)
      ? row.lastSyncStatus
      : 'idle') as DataSourceSyncStatus,
    lastSyncMessage: row.lastSyncMessage || '',
    lastRecordCount: Number(row.lastRecordCount || 0),
    updatedByUid: row.updatedByUid || '',
    updatedByName: row.updatedByName || '',
    updatedAt: Number(row.updatedAt),
  };
}

export function toDataSourceConfigView(stored: StoredDataSourceConfig): DataSourceConfigView {
  return {
    activeSource: stored.activeSource,
    apiName: stored.apiName,
    allowedHosts: stored.allowedHosts,
    envAllowedHosts: getEnvAllowedHosts(),
    declarationsApiUrl: stored.declarationsApiUrl,
    structuresApiUrl: stored.structuresApiUrl,
    authType: stored.authType,
    authHeaderName: stored.authHeaderName,
    hasAuthToken: Boolean(stored.authToken),
    authTokenHint: maskTokenHint(stored.authToken),
    envApiKeyConfigured: Boolean(process.env.DGI_EXTERNAL_API_KEY?.trim()),
    cacheTtlSeconds: stored.cacheTtlSeconds,
    lastSyncedAt: stored.lastSyncedAt,
    lastSyncStatus: stored.lastSyncStatus,
    lastSyncMessage: stored.lastSyncMessage,
    lastRecordCount: stored.lastRecordCount,
    updatedByName: stored.updatedByName,
    updatedAt: stored.updatedAt,
  };
}

export async function getDataSourceConfigFromDb(): Promise<StoredDataSourceConfig> {
  const rows = await db
    .select()
    .from(dataSourceConfigs)
    .where(eq(dataSourceConfigs.id, DEFAULT_ROW_ID))
    .limit(1);

  if (rows.length > 0) {
    return mapRow(rows[0]);
  }

  const now = Date.now();
  const initial: typeof dataSourceConfigs.$inferInsert = {
    id: DEFAULT_ROW_ID,
    activeSource: 'database',
    apiName: 'API Système Fiscal DGI',
    allowedHosts: '',
    declarationsApiUrl: '',
    structuresApiUrl: '',
    authType: 'none',
    authHeaderName: 'Authorization',
    authToken: null,
    cacheTtlSeconds: 60,
    lastSyncedAt: null,
    lastSyncStatus: 'idle',
    lastSyncMessage: '',
    lastRecordCount: 0,
    updatedByUid: '',
    updatedByName: 'Système',
    updatedAt: now,
  };

  await db.insert(dataSourceConfigs).values(initial).onConflictDoNothing();
  const after = await db
    .select()
    .from(dataSourceConfigs)
    .where(eq(dataSourceConfigs.id, DEFAULT_ROW_ID))
    .limit(1);

  return mapRow(after[0]);
}

export async function updateDataSourceConfigInDb(
  actor: UserProfile,
  patch: {
    activeSource?: DashboardDataSourceMode;
    apiName?: string;
    allowedHosts?: string;
    declarationsApiUrl?: string;
    structuresApiUrl?: string;
    authType?: ExternalApiAuthType;
    authHeaderName?: string;
    authToken?: string | null;
    clearAuthToken?: boolean;
    cacheTtlSeconds?: number;
  },
): Promise<StoredDataSourceConfig> {
  const current = await getDataSourceConfigFromDb();
  const now = Date.now();

  let nextAuthToken = current.authToken;
  if (patch.clearAuthToken) {
    nextAuthToken = null;
  } else if (typeof patch.authToken === 'string' && patch.authToken.trim().length > 0) {
    nextAuthToken = patch.authToken.trim().slice(0, 1024);
  }

  const nextValues = {
    activeSource: patch.activeSource ?? current.activeSource,
    apiName: patch.apiName !== undefined ? patch.apiName : current.apiName,
    allowedHosts: patch.allowedHosts !== undefined ? patch.allowedHosts : current.allowedHosts,
    declarationsApiUrl:
      patch.declarationsApiUrl !== undefined ? patch.declarationsApiUrl : current.declarationsApiUrl,
    structuresApiUrl:
      patch.structuresApiUrl !== undefined ? patch.structuresApiUrl : current.structuresApiUrl,
    authType: patch.authType ?? current.authType,
    authHeaderName: patch.authHeaderName !== undefined ? patch.authHeaderName : current.authHeaderName,
    authToken: nextAuthToken,
    cacheTtlSeconds:
      patch.cacheTtlSeconds !== undefined
        ? Math.max(10, Math.min(3600, Math.round(patch.cacheTtlSeconds)))
        : current.cacheTtlSeconds,
    updatedByUid: actor.uid,
    updatedByName: actor.displayName,
    updatedAt: now,
  };

  await db
    .update(dataSourceConfigs)
    .set(nextValues)
    .where(eq(dataSourceConfigs.id, DEFAULT_ROW_ID));

  return getDataSourceConfigFromDb();
}

export async function recordDataSourceSyncStateInDb(params: {
  status: DataSourceSyncStatus;
  message: string;
  recordCount: number;
}): Promise<void> {
  await getDataSourceConfigFromDb();
  await db
    .update(dataSourceConfigs)
    .set({
      lastSyncedAt: Date.now(),
      lastSyncStatus: params.status,
      lastSyncMessage: params.message.slice(0, 400),
      lastRecordCount: Math.max(0, Math.round(params.recordCount)),
    })
    .where(eq(dataSourceConfigs.id, DEFAULT_ROW_ID));
}
