import { auth } from './firebase';
import type {
  AuditLog,
  DashboardDataSourceMode,
  DataSourceConfigView,
  DataSourceRuntimeMeta,
  Diw,
  Dri,
  ExternalApiAuthType,
  FiscalDeclaration,
  FiscalMetrics,
  FiscalUnit,
  InternalMessage,
  MessageCategory,
  MessagePriority,
  MessageStatus,
  SviSubType,
  UnitType,
  UserProfile,
  UserRole,
} from '../types/dgi';

export interface TestAccountCardInfo {
  email: string;
  displayName: string;
  role: Exclude<UserRole, 'pending'>;
  scopeLabel: string;
}

export const TEST_ACCOUNT_CARDS: TestAccountCardInfo[] = [
  {
    email: 'admin@dgi.dz',
    displayName: 'Administrateur Central DGI',
    role: 'admin',
    scopeLabel: 'Administration Nationale',
  },
  {
    email: 'dg@dgi.dz',
    displayName: 'Directeur Général des Impôts',
    role: 'dg',
    scopeLabel: 'National · KPI & Rapports',
  },
  {
    email: 'agent@dgi.dz',
    displayName: 'Agent de Saisie',
    role: 'agent',
    scopeLabel: 'Toutes DRI / DIW (CDI, CPI, SVI)',
  },
];

// Session Bearer token held strictly in memory (never localStorage/sessionStorage)
let memoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export async function resolveAuthToken(): Promise<string | null> {
  if (memoryToken && memoryToken.split('.').length === 2) {
    return memoryToken;
  }
  if (auth.currentUser) {
    const fresh = await auth.currentUser.getIdToken();
    memoryToken = fresh;
    return fresh;
  }
  return memoryToken;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await resolveAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...init,
    headers,
  });

  const body = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(body.error || `Erreur serveur (${res.status})`);
  }
  return body;
}

export interface DgiDataBundle {
  dris: Dri[];
  diws: Diw[];
  units: FiscalUnit[];
  declarations: FiscalDeclaration[];
  dbDeclarations?: FiscalDeclaration[];
  users: UserProfile[];
  auditLogs: AuditLog[];
  dataSourceMeta?: DataSourceRuntimeMeta;
}

export const apiClient = {
  getBootstrapStatus: () =>
    apiFetch<{ bootstrapped: boolean; authMode: string; canRegisterFirstAccount: boolean }>(
      '/api/bootstrap/status',
    ),

  login: async (email: string, password: string) => {
    const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    return res.user;
  },

  register: async (email: string, password: string, displayName: string) => {
    const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, displayName }),
    });
    setAuthToken(res.token);
    return res.user;
  },

  me: () => apiFetch<{ user: UserProfile }>('/api/auth/me'),

  changePassword: async (params: { currentPassword: string; newPassword: string }) => {
    const res = await apiFetch<{ ok: boolean; user: UserProfile; token: string }>(
      '/api/auth/change-password',
      {
        method: 'POST',
        body: JSON.stringify(params),
      },
    );
    const current = getAuthToken();
    if (current && current.split('.').length === 2 && res.token) {
      setAuthToken(res.token);
    }
    return res.user;
  },

  getData: () => apiFetch<DgiDataBundle>('/api/data'),

  saveDeclaration: (params: {
    period: string;
    unitId: string;
    metrics: FiscalMetrics;
    observations: string;
    targetStatus: 'brouillon' | 'publie';
  }) =>
    apiFetch<{ ok: boolean; id: string }>('/api/declarations', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  importDeclarations: (params: {
    items: Array<{
      period: string;
      unitId: string;
      metrics: FiscalMetrics;
      observations: string;
    }>;
    targetStatus: 'brouillon' | 'publie';
  }) =>
    apiFetch<{ ok: boolean; importedCount: number; skippedCount: number; errors: string[] }>(
      '/api/declarations/import',
      {
        method: 'POST',
        body: JSON.stringify(params),
      },
    ),

  createDri: (params: { code: string; name: string; region: string }) =>
    apiFetch<{ id: string }>('/api/admin/structures/dri', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  createDiw: (params: { code: string; name: string; wilayaCode: string; driId: string }) =>
    apiFetch<{ id: string }>('/api/admin/structures/diw', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  createUnit: (params: {
    code: string;
    name: string;
    type: UnitType;
    sviSubType: SviSubType;
    diwId: string;
  }) =>
    apiFetch<{ id: string }>('/api/admin/structures/unit', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  deleteStructure: (kind: 'dris' | 'diws' | 'units', id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/structures/${kind}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  createUser: (params: {
    email: string;
    password?: string;
    displayName: string;
    role: Exclude<UserRole, 'pending'>;
    driId: string;
    diwId: string;
    unitId: string;
  }) =>
    apiFetch<{ user: UserProfile }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  updateUserRbac: (params: {
    uid: string;
    role: UserRole;
    active: boolean;
    driId: string;
    diwId: string;
    unitId: string;
  }) =>
    apiFetch<{ user: UserProfile }>(`/api/admin/users/${encodeURIComponent(params.uid)}`, {
      method: 'PATCH',
      body: JSON.stringify({
        role: params.role,
        active: params.active,
        driId: params.driId,
        diwId: params.diwId,
        unitId: params.unitId,
      }),
    }),

  resetUserPassword: (params: { uid: string; newPassword: string }) =>
    apiFetch<{ ok: boolean; user: UserProfile }>(
      `/api/admin/users/${encodeURIComponent(params.uid)}/reset-password`,
      {
        method: 'POST',
        body: JSON.stringify({ newPassword: params.newPassword }),
      },
    ),

  getActivityLogs: (params?: {
    category?: string;
    action?: string;
    actorRole?: string;
    search?: string;
    window?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'ALL') qs.set('category', params.category);
    if (params?.action && params.action !== 'ALL') qs.set('action', params.action);
    if (params?.actorRole && params.actorRole !== 'ALL') qs.set('actorRole', params.actorRole);
    if (params?.search?.trim()) qs.set('search', params.search.trim());
    if (params?.window && params.window !== 'ALL') qs.set('window', params.window);
    const query = qs.toString();
    return apiFetch<{
      logs: AuditLog[];
      total: number;
      stats: {
        totalAll: number;
        securityCount: number;
        dataCount: number;
        adminCount: number;
        last24hCount: number;
      };
    }>(`/api/admin/activity-logs${query ? `?${query}` : ''}`);
  },

  seedDatabase: () =>
    apiFetch<{ ok: boolean }>('/api/admin/seed', {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  getMessages: () =>
    apiFetch<{ messages: InternalMessage[]; unreadCount: number }>('/api/messages'),

  sendMessage: (params: {
    category: MessageCategory;
    priority: MessagePriority;
    subject: string;
    body: string;
    unitId?: string;
  }) =>
    apiFetch<{ message: InternalMessage }>('/api/messages', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  replyToMessage: (params: {
    messageId: string;
    body: string;
    nextStatus?: MessageStatus;
  }) =>
    apiFetch<{ message: InternalMessage }>(
      `/api/messages/${encodeURIComponent(params.messageId)}/replies`,
      {
        method: 'POST',
        body: JSON.stringify({ body: params.body, nextStatus: params.nextStatus }),
      },
    ),

  updateMessageStatus: (params: { messageId: string; status: MessageStatus }) =>
    apiFetch<{ message: InternalMessage }>(
      `/api/messages/${encodeURIComponent(params.messageId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status: params.status }),
      },
    ),

  markMessageRead: (messageId: string) =>
    apiFetch<{ ok: boolean }>(`/api/messages/${encodeURIComponent(messageId)}/read`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    }),

  getDataSourceConfig: () =>
    apiFetch<{ config: DataSourceConfigView }>('/api/admin/data-source'),

  saveDataSourceConfig: (params: {
    activeSource: DashboardDataSourceMode;
    apiName: string;
    allowedHosts: string;
    declarationsApiUrl: string;
    structuresApiUrl: string;
    authType: ExternalApiAuthType;
    authHeaderName: string;
    authToken?: string;
    clearAuthToken?: boolean;
    cacheTtlSeconds: number;
  }) =>
    apiFetch<{ config: DataSourceConfigView; syncError: string | null }>('/api/admin/data-source', {
      method: 'PUT',
      body: JSON.stringify(params),
    }),

  switchDataSource: (activeSource: DashboardDataSourceMode) =>
    apiFetch<{ config: DataSourceConfigView; syncError: string | null }>(
      '/api/admin/data-source/switch',
      {
        method: 'POST',
        body: JSON.stringify({ activeSource }),
      },
    ),

  testDataSourceApi: (params: {
    allowedHosts: string;
    declarationsApiUrl: string;
    authType: ExternalApiAuthType;
    authHeaderName: string;
    authToken?: string;
    clearAuthToken?: boolean;
  }) =>
    apiFetch<{
      ok: boolean;
      httpStatus?: number;
      latencyMs: number;
      count: number;
      sample: FiscalDeclaration[];
      error?: string;
    }>('/api/admin/data-source/test', {
      method: 'POST',
      body: JSON.stringify(params),
    }),

  syncDataSourceApi: () =>
    apiFetch<{
      ok: boolean;
      count: number;
      syncedAt: number | null;
      error: string | null;
      config: DataSourceConfigView;
    }>('/api/admin/data-source/sync', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
};
