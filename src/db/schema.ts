import { relations } from 'drizzle-orm';
import { bigint, boolean, integer, pgTable, text } from 'drizzle-orm/pg-core';

export const dris = pgTable('dris', {
  id: text('id').primaryKey(),
  code: text('code').notNull(),
  sapId: text('sap_id'),
  name: text('name').notNull(),
  region: text('region').notNull(),
  active: boolean('active').notNull().default(true),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
});

export const diws = pgTable('diws', {
  id: text('id').primaryKey(),
  code: text('code').notNull(),
  sapId: text('sap_id'),
  name: text('name').notNull(),
  wilayaCode: text('wilaya_code').notNull(),
  driId: text('dri_id')
    .notNull()
    .references(() => dris.id, { onDelete: 'cascade' }),
  driName: text('dri_name').notNull(),
  active: boolean('active').notNull().default(true),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
});

export const units = pgTable('units', {
  id: text('id').primaryKey(),
  code: text('code').notNull(),
  sapId: text('sap_id'),
  name: text('name').notNull(),
  type: text('type').notNull(),
  sviSubType: text('svi_sub_type').notNull(),
  sviId: text('svi_id'),
  sviCode: text('svi_code'),
  sviName: text('svi_name'),
  driId: text('dri_id')
    .notNull()
    .references(() => dris.id, { onDelete: 'cascade' }),
  driName: text('dri_name').notNull(),
  diwId: text('diw_id')
    .notNull()
    .references(() => diws.id, { onDelete: 'cascade' }),
  diwName: text('diw_name').notNull(),
  active: boolean('active').notNull().default(true),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
});

export const users = pgTable('users', {
  uid: text('uid').primaryKey(),
  displayName: text('display_name').notNull(),
  email: text('email').notNull().unique(),
  role: text('role').notNull().default('pending'),
  driId: text('dri_id').notNull().default(''),
  diwId: text('diw_id').notNull().default(''),
  unitId: text('unit_id').notNull().default(''),
  active: boolean('active').notNull().default(false),
  passwordHash: text('password_hash'),
  passwordSalt: text('password_salt'),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
});

export const declarations = pgTable('declarations', {
  id: text('id').primaryKey(),
  period: text('period').notNull(),
  driId: text('dri_id').notNull(),
  driName: text('dri_name').notNull(),
  diwId: text('diw_id').notNull(),
  diwName: text('diw_name').notNull(),
  unitId: text('unit_id')
    .notNull()
    .references(() => units.id, { onDelete: 'cascade' }),
  unitName: text('unit_name').notNull(),
  unitType: text('unit_type').notNull(),
  sviSubType: text('svi_sub_type').notNull(),
  popPmReel: integer('pop_pm_reel').notNull().default(0),
  popPmForfait: integer('pop_pm_forfait').notNull().default(0),
  popPpReel: integer('pop_pp_reel').notNull().default(0),
  popPpForfait: integer('pop_pp_forfait').notNull().default(0),
  telDeclPmReel: integer('tel_decl_pm_reel').notNull().default(0),
  telDeclPmForfait: integer('tel_decl_pm_forfait').notNull().default(0),
  telDeclPpReel: integer('tel_decl_pp_reel').notNull().default(0),
  telDeclPpForfait: integer('tel_decl_pp_forfait').notNull().default(0),
  telPaiePmReel: integer('tel_paie_pm_reel').notNull().default(0),
  telPaiePmForfait: integer('tel_paie_pm_forfait').notNull().default(0),
  telPaiePpReel: integer('tel_paie_pp_reel').notNull().default(0),
  telPaiePpForfait: integer('tel_paie_pp_forfait').notNull().default(0),
  observations: text('observations').notNull().default(''),
  status: text('status').notNull().default('brouillon'),
  authorUid: text('author_uid').notNull(),
  authorName: text('author_name').notNull(),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: text('id').primaryKey(),
  action: text('action').notNull(),
  targetType: text('target_type').notNull(),
  targetId: text('target_id').notNull(),
  summary: text('summary').notNull(),
  actorUid: text('actor_uid').notNull(),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const internalMessages = pgTable('internal_messages', {
  id: text('id').primaryKey(),
  senderUid: text('sender_uid').notNull(),
  senderName: text('sender_name').notNull(),
  senderEmail: text('sender_email').notNull(),
  senderRole: text('sender_role').notNull(),
  driId: text('dri_id').notNull().default(''),
  diwId: text('diw_id').notNull().default(''),
  unitId: text('unit_id').notNull().default(''),
  unitLabel: text('unit_label').notNull().default(''),
  category: text('category').notNull().default('TECHNICAL'),
  priority: text('priority').notNull().default('NORMAL'),
  subject: text('subject').notNull(),
  body: text('body').notNull(),
  status: text('status').notNull().default('OPEN'),
  readByAdmin: boolean('read_by_admin').notNull().default(false),
  readBySender: boolean('read_by_sender').notNull().default(true),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
});

export const internalMessageReplies = pgTable('internal_message_replies', {
  id: text('id').primaryKey(),
  messageId: text('message_id')
    .notNull()
    .references(() => internalMessages.id, { onDelete: 'cascade' }),
  authorUid: text('author_uid').notNull(),
  authorName: text('author_name').notNull(),
  authorRole: text('author_role').notNull(),
  body: text('body').notNull(),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
});

export const dataSourceConfigs = pgTable('data_source_configs', {
  id: text('id').primaryKey(),
  activeSource: text('active_source').notNull().default('database'),
  apiName: text('api_name').notNull().default('API Système Fiscal DGI'),
  allowedHosts: text('allowed_hosts').notNull().default(''),
  declarationsApiUrl: text('declarations_api_url').notNull().default(''),
  structuresApiUrl: text('structures_api_url').notNull().default(''),
  authType: text('auth_type').notNull().default('none'),
  authHeaderName: text('auth_header_name').notNull().default('Authorization'),
  authToken: text('auth_token'),
  cacheTtlSeconds: integer('cache_ttl_seconds').notNull().default(60),
  lastSyncedAt: bigint('last_synced_at', { mode: 'number' }),
  lastSyncStatus: text('last_sync_status').notNull().default('idle'),
  lastSyncMessage: text('last_sync_message').notNull().default(''),
  lastRecordCount: integer('last_record_count').notNull().default(0),
  updatedByUid: text('updated_by_uid').notNull().default(''),
  updatedByName: text('updated_by_name').notNull().default(''),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
});

export const drisRelations = relations(dris, ({ many }) => ({
  diws: many(diws),
  units: many(units),
}));

export const diwsRelations = relations(diws, ({ one, many }) => ({
  dri: one(dris, {
    fields: [diws.driId],
    references: [dris.id],
  }),
  units: many(units),
}));

export const unitsRelations = relations(units, ({ one, many }) => ({
  dri: one(dris, {
    fields: [units.driId],
    references: [dris.id],
  }),
  diw: one(diws, {
    fields: [units.diwId],
    references: [diws.id],
  }),
  declarations: many(declarations),
}));

export const declarationsRelations = relations(declarations, ({ one }) => ({
  unit: one(units, {
    fields: [declarations.unitId],
    references: [units.id],
  }),
}));

export const internalMessagesRelations = relations(internalMessages, ({ many }) => ({
  replies: many(internalMessageReplies),
}));

export const internalMessageRepliesRelations = relations(internalMessageReplies, ({ one }) => ({
  message: one(internalMessages, {
    fields: [internalMessageReplies.messageId],
    references: [internalMessages.id],
  }),
}));
