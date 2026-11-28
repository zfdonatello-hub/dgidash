import crypto from 'node:crypto';
import { asc, desc, eq, inArray } from 'drizzle-orm';
import type {
  InternalMessage,
  InternalMessageReply,
  MessageCategory,
  MessagePriority,
  MessageStatus,
  UserProfile,
} from '../types/dgi.ts';
import { db } from './index.ts';
import { diws, dris, internalMessageReplies, internalMessages, units } from './schema.ts';

function toReply(row: typeof internalMessageReplies.$inferSelect): InternalMessageReply {
  return {
    id: row.id,
    messageId: row.messageId,
    authorUid: row.authorUid,
    authorName: row.authorName,
    authorRole: row.authorRole === 'admin' ? 'admin' : 'agent',
    body: row.body,
    createdAt: Number(row.createdAt),
  };
}

function toMessage(
  row: typeof internalMessages.$inferSelect,
  replies: InternalMessageReply[],
): InternalMessage {
  return {
    id: row.id,
    senderUid: row.senderUid,
    senderName: row.senderName,
    senderEmail: row.senderEmail,
    senderRole: row.senderRole === 'admin' ? 'admin' : 'agent',
    driId: row.driId,
    diwId: row.diwId,
    unitId: row.unitId,
    unitLabel: row.unitLabel,
    category: row.category as MessageCategory,
    priority: row.priority as MessagePriority,
    subject: row.subject,
    body: row.body,
    status: row.status as MessageStatus,
    readByAdmin: row.readByAdmin,
    readBySender: row.readBySender,
    createdAt: Number(row.createdAt),
    updatedAt: Number(row.updatedAt),
    replies,
  };
}

async function resolveScopeLabel(actor: UserProfile, requestedUnitId?: string): Promise<{
  driId: string;
  diwId: string;
  unitId: string;
  unitLabel: string;
}> {
  const effectiveUnitId = requestedUnitId || actor.unitId || '';
  if (effectiveUnitId) {
    const unitRows = await db
      .select()
      .from(units)
      .where(eq(units.id, effectiveUnitId))
      .limit(1);
    if (unitRows.length > 0) {
      const u = unitRows[0];
      if (
        (actor.unitId && actor.unitId !== u.id) ||
        (actor.diwId && actor.diwId !== u.diwId) ||
        (actor.driId && actor.driId !== u.driId)
      ) {
        throw new Error('UNIT_FORBIDDEN');
      }
      return {
        driId: u.driId,
        diwId: u.diwId,
        unitId: u.id,
        unitLabel: `${u.name} · ${u.diwName}`,
      };
    }
  }

  if (actor.diwId) {
    const diwRows = await db
      .select()
      .from(diws)
      .where(eq(diws.id, actor.diwId))
      .limit(1);
    if (diwRows.length > 0) {
      return {
        driId: diwRows[0].driId,
        diwId: diwRows[0].id,
        unitId: '',
        unitLabel: `${diwRows[0].wilayaCode} · ${diwRows[0].name}`,
      };
    }
  }

  if (actor.driId) {
    const driRows = await db
      .select()
      .from(dris)
      .where(eq(dris.id, actor.driId))
      .limit(1);
    if (driRows.length > 0) {
      return {
        driId: driRows[0].id,
        diwId: '',
        unitId: '',
        unitLabel: driRows[0].name,
      };
    }
  }

  return {
    driId: actor.driId,
    diwId: actor.diwId,
    unitId: actor.unitId,
    unitLabel: 'Périmètre National',
  };
}

export async function listInternalMessagesForUser(actor: UserProfile): Promise<{
  messages: InternalMessage[];
  unreadCount: number;
}> {
  if (actor.role !== 'admin' && actor.role !== 'agent') {
    throw new Error('FORBIDDEN');
  }

  const msgRows =
    actor.role === 'admin'
      ? await db
          .select()
          .from(internalMessages)
          .orderBy(desc(internalMessages.updatedAt))
          .limit(200)
      : await db
          .select()
          .from(internalMessages)
          .where(eq(internalMessages.senderUid, actor.uid))
          .orderBy(desc(internalMessages.updatedAt))
          .limit(100);

  if (msgRows.length === 0) {
    return { messages: [], unreadCount: 0 };
  }

  const ids = msgRows.map((m) => m.id);
  const replyRows = await db
    .select()
    .from(internalMessageReplies)
    .where(inArray(internalMessageReplies.messageId, ids))
    .orderBy(asc(internalMessageReplies.createdAt));

  const replyMap = new Map<string, InternalMessageReply[]>();
  for (const r of replyRows) {
    const list = replyMap.get(r.messageId) || [];
    list.push(toReply(r));
    replyMap.set(r.messageId, list);
  }

  const messages = msgRows.map((m) => toMessage(m, replyMap.get(m.id) || []));
  const unreadCount =
    actor.role === 'admin'
      ? messages.filter((m) => !m.readByAdmin).length
      : messages.filter((m) => !m.readBySender).length;

  return { messages, unreadCount };
}

export async function createInternalMessageInDb(
  actor: UserProfile,
  params: {
    category: MessageCategory;
    priority: MessagePriority;
    subject: string;
    body: string;
    unitId?: string;
  },
): Promise<InternalMessage> {
  if (actor.role !== 'agent') {
    throw new Error('FORBIDDEN');
  }

  const scope = await resolveScopeLabel(actor, params.unitId);
  const now = Date.now();
  const id = `msg-${now}-${crypto.randomBytes(4).toString('hex')}`;

  await db.insert(internalMessages).values({
    id,
    senderUid: actor.uid,
    senderName: actor.displayName,
    senderEmail: actor.email,
    senderRole: 'agent',
    driId: scope.driId,
    diwId: scope.diwId,
    unitId: scope.unitId,
    unitLabel: scope.unitLabel,
    category: params.category,
    priority: params.priority,
    subject: params.subject,
    body: params.body,
    status: 'OPEN',
    readByAdmin: false,
    readBySender: true,
    createdAt: now,
    updatedAt: now,
  });

  const rows = await db
    .select()
    .from(internalMessages)
    .where(eq(internalMessages.id, id))
    .limit(1);

  return toMessage(rows[0], []);
}

export async function addInternalMessageReplyInDb(
  actor: UserProfile,
  params: {
    messageId: string;
    body: string;
    nextStatus?: MessageStatus;
  },
): Promise<InternalMessage | null> {
  if (actor.role !== 'admin' && actor.role !== 'agent') {
    throw new Error('FORBIDDEN');
  }

  const existingRows = await db
    .select()
    .from(internalMessages)
    .where(eq(internalMessages.id, params.messageId))
    .limit(1);
  if (existingRows.length === 0) return null;

  const msg = existingRows[0];
  if (actor.role === 'agent' && msg.senderUid !== actor.uid) {
    throw new Error('FORBIDDEN');
  }

  const now = Date.now();
  const replyId = `rep-${now}-${crypto.randomBytes(3).toString('hex')}`;

  await db.transaction(async (tx) => {
    await tx.insert(internalMessageReplies).values({
      id: replyId,
      messageId: msg.id,
      authorUid: actor.uid,
      authorName: actor.displayName,
      authorRole: actor.role === 'admin' ? 'admin' : 'agent',
      body: params.body,
      createdAt: now,
    });

    const computedStatus: MessageStatus =
      actor.role === 'admin'
        ? params.nextStatus || (msg.status === 'OPEN' ? 'IN_PROGRESS' : (msg.status as MessageStatus))
        : msg.status === 'RESOLVED'
          ? 'OPEN'
          : (msg.status as MessageStatus);

    await tx
      .update(internalMessages)
      .set({
        status: computedStatus,
        readByAdmin: actor.role === 'admin',
        readBySender: actor.role === 'agent',
        updatedAt: now,
      })
      .where(eq(internalMessages.id, msg.id));
  });

  const updatedRows = await db
    .select()
    .from(internalMessages)
    .where(eq(internalMessages.id, msg.id))
    .limit(1);
  const replyRows = await db
    .select()
    .from(internalMessageReplies)
    .where(eq(internalMessageReplies.messageId, msg.id))
    .orderBy(asc(internalMessageReplies.createdAt));

  return toMessage(updatedRows[0], replyRows.map(toReply));
}

export async function updateInternalMessageStatusInDb(
  actor: UserProfile,
  params: {
    messageId: string;
    status: MessageStatus;
  },
): Promise<InternalMessage | null> {
  if (actor.role !== 'admin') {
    throw new Error('FORBIDDEN');
  }

  const existingRows = await db
    .select()
    .from(internalMessages)
    .where(eq(internalMessages.id, params.messageId))
    .limit(1);
  if (existingRows.length === 0) return null;

  const now = Date.now();
  await db
    .update(internalMessages)
    .set({
      status: params.status,
      readByAdmin: true,
      readBySender: false,
      updatedAt: now,
    })
    .where(eq(internalMessages.id, params.messageId));

  const updatedRows = await db
    .select()
    .from(internalMessages)
    .where(eq(internalMessages.id, params.messageId))
    .limit(1);
  const replyRows = await db
    .select()
    .from(internalMessageReplies)
    .where(eq(internalMessageReplies.messageId, params.messageId))
    .orderBy(asc(internalMessageReplies.createdAt));

  return toMessage(updatedRows[0], replyRows.map(toReply));
}

export async function markInternalMessageReadInDb(
  actor: UserProfile,
  messageId: string,
): Promise<boolean> {
  if (actor.role !== 'admin' && actor.role !== 'agent') {
    throw new Error('FORBIDDEN');
  }

  const existingRows = await db
    .select()
    .from(internalMessages)
    .where(eq(internalMessages.id, messageId))
    .limit(1);
  if (existingRows.length === 0) return false;

  const msg = existingRows[0];
  if (actor.role === 'agent' && msg.senderUid !== actor.uid) {
    throw new Error('FORBIDDEN');
  }

  if (actor.role === 'admin') {
    await db
      .update(internalMessages)
      .set({ readByAdmin: true })
      .where(eq(internalMessages.id, messageId));
  } else {
    await db
      .update(internalMessages)
      .set({ readBySender: true })
      .where(eq(internalMessages.id, messageId));
  }

  return true;
}
