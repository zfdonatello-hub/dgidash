export type UserRole = 'pending' | 'agent' | 'dg' | 'admin';

export type ActiveWorkspace = 'dg' | 'carte' | 'agent' | 'admin' | 'activity' | 'messages';

export type UnitType = 'CPI' | 'CDI' | 'SVI';

export type SviSubType = 'NONE' | 'RECETTE' | 'INSPECTION';

export type DeclarationStatus = 'brouillon' | 'publie';

export type AuditAction =
  | 'CREATE_DECLARATION'
  | 'PUBLISH_DECLARATION'
  | 'ADMIN_UPDATE_ROLE'
  | 'ADMIN_RESET_PASSWORD'
  | 'ADMIN_MANAGE_STRUCTURE'
  | 'ADMIN_SEED_DATA'
  | 'USER_CHANGE_PASSWORD'
  | 'USER_LOGIN'
  | 'USER_LOGIN_FAILED'
  | 'USER_REGISTER'
  | 'AGENT_SEND_MESSAGE'
  | 'ADMIN_REPLY_MESSAGE'
  | 'ADMIN_CHANGE_DATA_SOURCE';

export interface Dri {
  id: string;
  code: string;
  sapId?: string;
  name: string;
  region: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Diw {
  id: string;
  code: string;
  sapId?: string;
  name: string;
  wilayaCode: string;
  driId: string;
  driName: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface FiscalUnit {
  id: string;
  code: string;
  sapId?: string;
  name: string;
  type: UnitType;
  sviSubType: SviSubType;
  sviId?: string;
  sviCode?: string;
  sviName?: string;
  driId: string;
  driName: string;
  diwId: string;
  diwName: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  driId: string;
  diwId: string;
  unitId: string;
  active: boolean;
  hasPassword?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface FiscalMetrics {
  popPmReel: number;
  popPmForfait: number;
  popPpReel: number;
  popPpForfait: number;
  telDeclPmReel: number;
  telDeclPmForfait: number;
  telDeclPpReel: number;
  telDeclPpForfait: number;
  telPaiePmReel: number;
  telPaiePmForfait: number;
  telPaiePpReel: number;
  telPaiePpForfait: number;
}

export interface FiscalDeclaration extends FiscalMetrics {
  id: string;
  period: string;
  driId: string;
  driName: string;
  diwId: string;
  diwName: string;
  unitId: string;
  unitName: string;
  unitType: UnitType;
  sviSubType: SviSubType;
  observations: string;
  status: DeclarationStatus;
  authorUid: string;
  authorName: string;
  createdAt: number;
  updatedAt: number;
}

export interface AuditLog {
  id: string;
  action: AuditAction;
  targetType: 'declaration' | 'user' | 'structure' | 'system';
  targetId: string;
  summary: string;
  actorUid: string;
  actorName: string;
  actorRole: Exclude<UserRole, 'pending'>;
  createdAt: number;
}

export interface AggregatedKpis extends FiscalMetrics {
  totalPop: number;
  totalPopPm: number;
  totalPopPp: number;
  totalPopReel: number;
  totalPopForfait: number;

  totalTelDecl: number;
  totalTelDeclPm: number;
  totalTelDeclPp: number;
  totalTelDeclReel: number;
  totalTelDeclForfait: number;

  totalTelPaie: number;
  totalTelPaiePm: number;
  totalTelPaiePp: number;
  totalTelPaieReel: number;
  totalTelPaieForfait: number;

  tauxTelDeclGlobal: number;
  tauxTelPaieGlobal: number;
  tauxTransformation: number;

  tauxTelDeclPmReel: number;
  tauxTelDeclPmForfait: number;
  tauxTelDeclPpReel: number;
  tauxTelDeclPpForfait: number;

  tauxTelPaiePmReel: number;
  tauxTelPaiePmForfait: number;
  tauxTelPaiePpReel: number;
  tauxTelPaiePpForfait: number;

  declarationCount: number;
  publishedCount: number;
  draftCount: number;
}

export type RealtimeNotificationType =
  | 'declaration:validated'
  | 'declaration:batch-validated'
  | 'user:permissions-updated'
  | 'user:password-reset'
  | 'structure:updated'
  | 'security:login-failed'
  | 'message:created'
  | 'message:replied'
  | 'data-source:changed';

export type NotificationSeverity = 'success' | 'info' | 'warning' | 'error';

export interface RealtimeNotificationEvent {
  id: string;
  type: RealtimeNotificationType;
  severity: NotificationSeverity;
  createdAt: number;
  actorUid?: string;
  actorName?: string;
  targetUid?: string;
  period?: string;
  unitId?: string;
  unitName?: string;
  diwId?: string;
  driId?: string;
  count?: number;
  role?: UserRole;
  active?: boolean;
  summary?: string;
  messageId?: string;
  subject?: string;
  dataSource?: DashboardDataSourceMode;
}

export type MessageCategory = 'TECHNICAL' | 'DATA_ISSUE' | 'ACCESS_REQUEST' | 'GENERAL';
export type MessagePriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
export type MessageStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';

export interface InternalMessageReply {
  id: string;
  messageId: string;
  authorUid: string;
  authorName: string;
  authorRole: 'admin' | 'agent';
  body: string;
  createdAt: number;
}

export interface InternalMessage {
  id: string;
  senderUid: string;
  senderName: string;
  senderEmail: string;
  senderRole: 'agent' | 'admin';
  driId: string;
  diwId: string;
  unitId: string;
  unitLabel: string;
  category: MessageCategory;
  priority: MessagePriority;
  subject: string;
  body: string;
  status: MessageStatus;
  readByAdmin: boolean;
  readBySender: boolean;
  createdAt: number;
  updatedAt: number;
  replies: InternalMessageReply[];
}

export type DashboardDataSourceMode = 'database' | 'api';
export type ExternalApiAuthType = 'none' | 'bearer' | 'api_key' | 'basic';
export type DataSourceSyncStatus = 'idle' | 'ok' | 'error';

export interface DataSourceConfigView {
  activeSource: DashboardDataSourceMode;
  apiName: string;
  allowedHosts: string;
  envAllowedHosts: string[];
  declarationsApiUrl: string;
  structuresApiUrl: string;
  authType: ExternalApiAuthType;
  authHeaderName: string;
  hasAuthToken: boolean;
  authTokenHint: string;
  envApiKeyConfigured: boolean;
  cacheTtlSeconds: number;
  lastSyncedAt: number | null;
  lastSyncStatus: DataSourceSyncStatus;
  lastSyncMessage: string;
  lastRecordCount: number;
  updatedByName: string;
  updatedAt: number;
}

export interface DataSourceRuntimeMeta {
  activeSource: DashboardDataSourceMode;
  apiName?: string;
  lastSyncedAt: number | null;
  lastSyncStatus: DataSourceSyncStatus;
  lastSyncMessage: string;
  apiRecordCount: number;
  dbRecordCount: number;
  fromCache?: boolean;
}


