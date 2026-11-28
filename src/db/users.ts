import crypto from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';
import { ensureSeeded } from './dgiStore.ts';
import type { UserProfile, UserRole } from '../types/dgi.ts';

function toUserProfile(row: typeof users.$inferSelect): UserProfile {
  return {
    uid: row.uid,
    displayName: row.displayName,
    email: row.email,
    role: row.role as UserRole,
    driId: row.driId,
    diwId: row.diwId,
    unitId: row.unitId,
    active: row.active,
    hasPassword: Boolean(row.passwordHash && row.passwordSalt),
    createdAt: Number(row.createdAt),
    updatedAt: Number(row.updatedAt),
  };
}

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash: derived, salt: actualSalt };
}

export function verifyPassword(password: string, hash: string | null, salt: string | null): boolean {
  if (!hash || !salt) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export async function getUserByUid(uid: string): Promise<UserProfile | null> {
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (rows.length === 0) return null;
    return toUserProfile(rows[0]);
  } catch (error) {
    console.error('Database error in getUserByUid:', error);
    throw new Error('Erreur lors de la lecture du profil utilisateur.', { cause: error });
  }
}

export async function verifyUserLogin(email: string, password: string): Promise<UserProfile | null> {
  const normalized = email.trim().toLowerCase();
  try {
    const rows = await db.select().from(users).where(eq(users.email, normalized)).limit(1);
    if (rows.length === 0) return null;
    const row = rows[0];
    if (!verifyPassword(password, row.passwordHash, row.passwordSalt)) {
      return null;
    }
    const profile = toUserProfile(row);
    if (profile.active && profile.role === 'admin') {
      await ensureSeeded(profile);
    }
    return profile;
  } catch (error) {
    console.error('Database error in verifyUserLogin:', error);
    throw new Error('Erreur lors de la vérification des identifiants.', { cause: error });
  }
}

export async function hasAnyUserAccount(): Promise<boolean> {
  try {
    const rows = await db.select({ uid: users.uid }).from(users).limit(1);
    return rows.length > 0;
  } catch (error) {
    console.error('Database error in hasAnyUserAccount:', error);
    throw new Error('Erreur lors de la vérification des comptes existants.', { cause: error });
  }
}

export async function registerPendingUser(params: {
  email: string;
  password: string;
  displayName: string;
}): Promise<UserProfile> {
  const email = params.email.trim().toLowerCase().slice(0, 180);
  const displayName = params.displayName.trim().slice(0, 120);
  const now = Date.now();
  const uid = `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const { hash, salt } = hashPassword(params.password);

  try {
    const createdProfile = await db.transaction(async (tx) => {
      const anyExisting = await tx.select({ uid: users.uid }).from(users).limit(1);
      if (anyExisting.length > 0) {
        throw new Error('REGISTRATION_CLOSED');
      }

      const existing = await tx.select({ uid: users.uid }).from(users).where(eq(users.email, email)).limit(1);
      if (existing.length > 0) {
        throw new Error('EMAIL_EXISTS');
      }

      const [inserted] = await tx
        .insert(users)
        .values({
          uid,
          displayName,
          email,
          role: 'admin',
          driId: '',
          diwId: '',
          unitId: '',
          active: true,
          passwordHash: hash,
          passwordSalt: salt,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      return toUserProfile(inserted);
    });

    await ensureSeeded(createdProfile);
    return createdProfile;
  } catch (error) {
    if (error instanceof Error && (error.message === 'EMAIL_EXISTS' || error.message === 'REGISTRATION_CLOSED')) {
      throw error;
    }
    console.error('Database error in registerPendingUser:', error);
    throw new Error('Erreur lors de la création du compte.', { cause: error });
  }
}

export async function getOrCreateUser(
  uid: string,
  rawEmail: string,
  rawDisplayName: string,
): Promise<UserProfile> {
  const email = rawEmail.trim().toLowerCase().slice(0, 180);
  const displayName = (rawDisplayName.trim() || email.split('@')[0] || 'Utilisateur DGI').slice(0, 120);
  const now = Date.now();

  try {
    // 1. Existing user by Firebase UID
    const existingByUid = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existingByUid.length > 0) {
      const current = existingByUid[0];
      if ((email && current.email !== email) || (rawDisplayName.trim() && current.displayName !== displayName)) {
        const [updated] = await db
          .update(users)
          .set({
            email: email || current.email,
            displayName: rawDisplayName.trim() ? displayName : current.displayName,
            updatedAt: now,
          })
          .where(eq(users.uid, uid))
          .returning();
        const profile = toUserProfile(updated);
        if (profile.active && profile.role === 'admin') {
          await ensureSeeded(profile);
        }
        return profile;
      }
      const profile = toUserProfile(current);
      if (profile.active && profile.role === 'admin') {
        await ensureSeeded(profile);
      }
      return profile;
    }

    // 2. Pre-authorized account matched by Google email
    if (email) {
      const existingByEmail = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (existingByEmail.length > 0) {
        const [rebound] = await db
          .update(users)
          .set({
            uid,
            displayName: rawDisplayName.trim() ? displayName : existingByEmail[0].displayName,
            updatedAt: now,
          })
          .where(eq(users.email, email))
          .returning();
        const profile = toUserProfile(rebound);
        if (profile.active && profile.role === 'admin') {
          await ensureSeeded(profile);
        }
        return profile;
      }
    }

    // 3. First active admin bootstrap check
    const activeAdmins = await db
      .select({ uid: users.uid })
      .from(users)
      .where(and(eq(users.role, 'admin'), eq(users.active, true)))
      .limit(1);

    const isFirstAdmin = activeAdmins.length === 0;
    const role: UserRole = isFirstAdmin ? 'admin' : 'pending';
    const active = isFirstAdmin;

    const [inserted] = await db
      .insert(users)
      .values({
        uid,
        displayName,
        email: email || `${uid}@firebase.local`,
        role,
        driId: '',
        diwId: '',
        unitId: '',
        active,
        passwordHash: null,
        passwordSalt: null,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          displayName,
          email: email || `${uid}@firebase.local`,
          updatedAt: now,
        },
      })
      .returning();

    const profile = toUserProfile(inserted);
    if (profile.active && profile.role === 'admin') {
      await ensureSeeded(profile);
    }
    return profile;
  } catch (error) {
    console.error('Database error in getOrCreateUser:', error);
    throw new Error('Erreur de synchronisation du profil utilisateur.', { cause: error });
  }
}

export async function listAllUsers(): Promise<UserProfile[]> {
  try {
    const rows = await db.select().from(users);
    return rows.map(toUserProfile);
  } catch (error) {
    console.error('Database error in listAllUsers:', error);
    throw new Error('Impossible de charger la liste des utilisateurs.', { cause: error });
  }
}

export async function createPreAuthorizedUser(params: {
  email: string;
  password?: string;
  displayName: string;
  role: Exclude<UserRole, 'pending'>;
  driId: string;
  diwId: string;
  unitId: string;
}): Promise<UserProfile> {
  const email = params.email.trim().toLowerCase().slice(0, 180);
  const displayName = params.displayName.trim().slice(0, 120);
  const now = Date.now();
  const uid = `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const creds = params.password && params.password.length >= 6 ? hashPassword(params.password) : null;

  try {
    const existing = await db.select({ uid: users.uid }).from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) {
      throw new Error('EMAIL_EXISTS');
    }

    const [inserted] = await db
      .insert(users)
      .values({
        uid,
        displayName,
        email,
        role: params.role,
        driId: params.driId,
        diwId: params.diwId,
        unitId: params.unitId,
        active: true,
        passwordHash: creds?.hash ?? null,
        passwordSalt: creds?.salt ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    return toUserProfile(inserted);
  } catch (error) {
    if (error instanceof Error && error.message === 'EMAIL_EXISTS') {
      throw error;
    }
    console.error('Database error in createPreAuthorizedUser:', error);
    throw new Error('Impossible de créer le compte utilisateur.', { cause: error });
  }
}

export async function updateUserRbacInDb(params: {
  uid: string;
  role?: UserRole;
  active?: boolean;
  driId?: string;
  diwId?: string;
  unitId?: string;
}): Promise<UserProfile | null> {
  try {
    const existing = await db.select().from(users).where(eq(users.uid, params.uid)).limit(1);
    if (existing.length === 0) return null;

    const current = existing[0];
    const [updated] = await db
      .update(users)
      .set({
        role: params.role ?? current.role,
        active: typeof params.active === 'boolean' ? params.active : current.active,
        driId: typeof params.driId === 'string' ? params.driId : current.driId,
        diwId: typeof params.diwId === 'string' ? params.diwId : current.diwId,
        unitId: typeof params.unitId === 'string' ? params.unitId : current.unitId,
        updatedAt: Date.now(),
      })
      .where(eq(users.uid, params.uid))
      .returning();

    return toUserProfile(updated);
  } catch (error) {
    console.error('Database error in updateUserRbacInDb:', error);
    throw new Error('Impossible de mettre à jour les droits utilisateur.', { cause: error });
  }
}

export async function changeOwnPasswordInDb(params: {
  uid: string;
  currentPassword?: string;
  newPassword: string;
}): Promise<UserProfile> {
  try {
    const existing = await db.select().from(users).where(eq(users.uid, params.uid)).limit(1);
    if (existing.length === 0) {
      throw new Error('USER_NOT_FOUND');
    }

    const current = existing[0];
    if (current.passwordHash && current.passwordSalt) {
      if (!params.currentPassword || !verifyPassword(params.currentPassword, current.passwordHash, current.passwordSalt)) {
        throw new Error('INVALID_CURRENT_PASSWORD');
      }
      if (params.currentPassword === params.newPassword) {
        throw new Error('SAME_PASSWORD');
      }
    }

    const { hash, salt } = hashPassword(params.newPassword);
    const [updated] = await db
      .update(users)
      .set({
        passwordHash: hash,
        passwordSalt: salt,
        updatedAt: Date.now(),
      })
      .where(eq(users.uid, params.uid))
      .returning();

    return toUserProfile(updated);
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === 'USER_NOT_FOUND' ||
        error.message === 'INVALID_CURRENT_PASSWORD' ||
        error.message === 'SAME_PASSWORD')
    ) {
      throw error;
    }
    console.error('Database error in changeOwnPasswordInDb:', error);
    throw new Error('Impossible de modifier le mot de passe.', { cause: error });
  }
}

export async function adminResetUserPasswordInDb(params: {
  uid: string;
  newPassword: string;
}): Promise<UserProfile | null> {
  try {
    const existing = await db.select().from(users).where(eq(users.uid, params.uid)).limit(1);
    if (existing.length === 0) return null;

    const { hash, salt } = hashPassword(params.newPassword);
    const [updated] = await db
      .update(users)
      .set({
        passwordHash: hash,
        passwordSalt: salt,
        updatedAt: Date.now(),
      })
      .where(eq(users.uid, params.uid))
      .returning();

    return toUserProfile(updated);
  } catch (error) {
    console.error('Database error in adminResetUserPasswordInDb:', error);
    throw new Error('Impossible de réinitialiser le mot de passe utilisateur.', { cause: error });
  }
}
