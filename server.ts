import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import {
  appendAuditLog,
  batchImportDeclarationsInDb,
  createDiwInDb,
  createDriInDb,
  createUnitInDb,
  deleteStructureInDb,
  getCatalogForSync,
  getDgiDataBundle,
  queryActivityLogsInDb,
  saveSingleDeclaration,
  seedCatalogAndDeclarations,
} from './src/db/dgiStore.ts';
import {
  getDataSourceConfigFromDb,
  toDataSourceConfigView,
  updateDataSourceConfigInDb,
} from './src/db/dataSource.ts';
import {
  adminResetUserPasswordInDb,
  changeOwnPasswordInDb,
  createPreAuthorizedUser,
  hasAnyUserAccount,
  listAllUsers,
  registerPendingUser,
  updateUserRbacInDb,
  verifyUserLogin,
} from './src/db/users.ts';
import {
  addInternalMessageReplyInDb,
  createInternalMessageInDb,
  listInternalMessagesForUser,
  markInternalMessageReadInDb,
  updateInternalMessageStatusInDb,
} from './src/db/messages.ts';
import {
  type AuthRequest,
  requireActiveUser,
  requireAuth,
  signSessionToken,
} from './src/middleware/auth.ts';
import {
  fetchExternalApiSnapshot,
  invalidateExternalApiCache,
  parseAndValidateExternalUrl,
  testExternalApiConnection,
} from './src/server/externalApiService.ts';
import {
  attachNotificationWebSocket,
  createNotificationEvent,
  publishRealtimeNotification,
  updateConnectedUserSession,
} from './src/server/realtimeHub.ts';
import type {
  DashboardDataSourceMode,
  DeclarationStatus,
  ExternalApiAuthType,
  FiscalMetrics,
  MessageCategory,
  MessagePriority,
  MessageStatus,
  SviSubType,
  UnitType,
  UserRole,
} from './src/types/dgi.ts';

const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // --- Bootstrap status ---
  app.get('/api/bootstrap/status', async (_req, res) => {
    try {
      const hasUsers = await hasAnyUserAccount();
      res.json({
        bootstrapped: true,
        authMode: 'credentials',
        canRegisterFirstAccount: !hasUsers,
      });
    } catch (error) {
      console.error('Bootstrap status error:', error);
      res.status(500).json({ error: 'Erreur de vérification du statut système.' });
    }
  });

  // --- Email + Access Code Login ---
  app.post('/api/auth/login', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Veuillez renseigner votre identifiant et votre code d’accès.' });
      return;
    }

    try {
      const user = await verifyUserLogin(email, password);
      if (!user) {
        try {
          await appendAuditLog({
            action: 'USER_LOGIN_FAILED',
            targetType: 'user',
            targetId: email.slice(0, 120),
            summary: `Tentative de connexion échouée : ${email.slice(0, 120)}`,
            actor: {
              uid: 'anonymous',
              displayName: email.slice(0, 120),
              email: email.slice(0, 120),
              role: 'agent',
              driId: '',
              diwId: '',
              unitId: '',
              active: false,
              createdAt: Date.now(),
              updatedAt: Date.now(),
            },
          });
        } catch (auditErr) {
          console.error('Failed to record failed login audit log:', auditErr);
        }
        publishRealtimeNotification(
          createNotificationEvent({
            type: 'security:login-failed',
            severity: 'warning',
            actorName: email.slice(0, 120),
            summary: `Tentative de connexion échouée : ${email.slice(0, 120)}`,
          }),
          { roles: ['admin'] },
        );
        res.status(401).json({ error: 'Identifiants ou code d’accès invalides.' });
        return;
      }
      if (!user.active && user.role !== 'pending') {
        try {
          await appendAuditLog({
            action: 'USER_LOGIN_FAILED',
            targetType: 'user',
            targetId: user.uid,
            summary: `Tentative bloquée (compte désactivé) : ${user.email}`,
            actor: user,
          });
        } catch (auditErr) {
          console.error('Failed to record blocked login audit log:', auditErr);
        }
        publishRealtimeNotification(
          createNotificationEvent({
            type: 'security:login-failed',
            severity: 'warning',
            actorUid: user.uid,
            actorName: user.displayName,
            summary: `Tentative bloquée (compte désactivé) : ${user.email}`,
          }),
          { roles: ['admin'] },
        );
        res.status(403).json({ error: 'Ce compte a été désactivé par un administrateur.' });
        return;
      }
      const token = signSessionToken(user.uid);
      await appendAuditLog({
        action: 'USER_LOGIN',
        targetType: 'user',
        targetId: user.uid,
        summary: `Connexion au portail : ${user.email}`,
        actor: user,
      });
      res.json({ token, user });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erreur de connexion.',
      });
    }
  });

  // --- Register pending account ---
  app.post('/api/auth/register', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';

    if (!email || !email.includes('@') || email.length > 180) {
      res.status(400).json({ error: 'Adresse e-mail invalide.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Le code d’accès doit contenir au moins 6 caractères.' });
      return;
    }
    if (!displayName || displayName.length > 120) {
      res.status(400).json({ error: 'Nom complet requis.' });
      return;
    }

    try {
      const newUser = await registerPendingUser({ email, password, displayName });
      const token = signSessionToken(newUser.uid);
      await appendAuditLog({
        action: 'USER_REGISTER',
        targetType: 'user',
        targetId: newUser.uid,
        summary: `Initialisation du premier compte administrateur : ${newUser.email}`,
        actor: newUser,
      });
      res.status(201).json({ token, user: newUser });
    } catch (error) {
      if (error instanceof Error && error.message === 'REGISTRATION_CLOSED') {
        res.status(403).json({
          error: 'La création de compte n’est autorisée que s’il n’existe aucun compte. Contactez un administrateur.',
        });
        return;
      }
      if (error instanceof Error && error.message === 'EMAIL_EXISTS') {
        res.status(409).json({ error: 'Cette adresse e-mail est déjà utilisée.' });
        return;
      }
      console.error('Register error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erreur lors de la création du compte.',
      });
    }
  });

  // --- Current session user (Firebase ID token or session Bearer token) ---
  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    res.json({ user: req.user });
  });

  // --- Self-service Password / Access Code Change ---
  app.post('/api/auth/change-password', requireAuth, async (req: AuthRequest, res) => {
    const actor = req.user!;
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'Le nouveau mot de passe doit contenir entre 6 et 128 caractères.' });
      return;
    }

    try {
      const updated = await changeOwnPasswordInDb({
        uid: actor.uid,
        currentPassword,
        newPassword,
      });

      await appendAuditLog({
        action: 'USER_CHANGE_PASSWORD',
        targetType: 'user',
        targetId: updated.uid,
        summary: `Modification du mot de passe du compte ${updated.email}`,
        actor: updated,
      });

      const token = signSessionToken(updated.uid);
      res.json({ ok: true, user: updated, token });
    } catch (error) {
      if (error instanceof Error && error.message === 'USER_NOT_FOUND') {
        res.status(404).json({ error: 'Compte utilisateur introuvable.' });
        return;
      }
      if (error instanceof Error && error.message === 'INVALID_CURRENT_PASSWORD') {
        res.status(401).json({ error: 'Le mot de passe actuel est incorrect.' });
        return;
      }
      if (error instanceof Error && error.message === 'SAME_PASSWORD') {
        res.status(400).json({ error: 'Le nouveau mot de passe doit être différent de l’actuel.' });
        return;
      }
      console.error('Change password error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erreur lors du changement de mot de passe.',
      });
    }
  });

  // --- Scoped Real-Time Data ---
  app.get('/api/data', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      const allUsers = user.role === 'admin' ? await listAllUsers() : [];
      const data = await getDgiDataBundle(user, allUsers);
      res.json(data);
    } catch (error) {
      console.error('Failed to fetch DGI data bundle:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erreur lors du chargement des données.',
      });
    }
  });

  // --- Save / Submit Fiscal Declaration (Agent or Admin) ---
  app.post('/api/declarations', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const user = req.user!;
    if (user.role !== 'agent' && user.role !== 'admin') {
      res.status(403).json({ error: 'Action réservée aux Agents de Saisie ou Administrateurs.' });
      return;
    }

    const period = typeof req.body?.period === 'string' ? req.body.period.trim() : '';
    const unitId = typeof req.body?.unitId === 'string' ? req.body.unitId.trim() : '';
    const targetStatus: DeclarationStatus = req.body?.targetStatus === 'publie' ? 'publie' : 'brouillon';
    const observations =
      typeof req.body?.observations === 'string' ? req.body.observations.trim().slice(0, 500) : '';

    if (!/^20[2-3][0-9]-(0[1-9]|1[0-2])$/.test(period)) {
      res.status(400).json({ error: 'Format de période invalide (YYYY-MM).' });
      return;
    }

    try {
      const rawMetrics = (req.body?.metrics || {}) as Partial<FiscalMetrics>;
      const result = await saveSingleDeclaration(user, {
        period,
        unitId,
        metrics: rawMetrics,
        observations,
        targetStatus,
      });
      if (targetStatus === 'publie') {
        publishRealtimeNotification(
          createNotificationEvent({
            type: 'declaration:validated',
            severity: 'success',
            actorUid: user.uid,
            actorName: user.displayName,
            period,
            unitId: result.unit.id,
            unitName: result.unit.name,
            diwId: result.unit.diwId,
            driId: result.unit.driId,
          }),
          {
            roles: ['admin', 'dg', 'agent'],
            scope: {
              driId: result.unit.driId,
              diwId: result.unit.diwId,
              unitId: result.unit.id,
            },
          },
        );
      }
      res.json({ ok: true, id: result.id });
    } catch (error) {
      if (error instanceof Error && error.message === 'UNIT_NOT_FOUND') {
        res.status(404).json({ error: 'Structure fiscale introuvable.' });
        return;
      }
      if (error instanceof Error && error.message === 'UNIT_FORBIDDEN') {
        res.status(403).json({ error: 'Vous n’êtes pas habilité à saisir pour cette structure.' });
        return;
      }
      console.error('Failed to save declaration:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erreur serveur lors de la sauvegarde.',
      });
    }
  });

  // --- Batch Import Fiscal Declarations (Agent or Admin) ---
  app.post('/api/declarations/import', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const user = req.user!;
    if (user.role !== 'agent' && user.role !== 'admin') {
      res.status(403).json({ error: 'Action réservée aux Agents de Saisie ou Administrateurs.' });
      return;
    }

    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const targetStatus: DeclarationStatus = req.body?.targetStatus === 'publie' ? 'publie' : 'brouillon';

    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Aucune ligne à importer.' });
      return;
    }
    if (rawItems.length > 1000) {
      res.status(400).json({ error: 'Import limité à 1000 lignes par lot.' });
      return;
    }

    try {
      const result = await batchImportDeclarationsInDb(user, rawItems, targetStatus);
      if (result.importedCount === 0) {
        res.status(400).json({
          error: result.errors[0] || 'Aucune ligne valide n’a pu être importée.',
          errors: result.errors,
        });
        return;
      }
      if (targetStatus === 'publie' && result.importedCount > 0) {
        publishRealtimeNotification(
          createNotificationEvent({
            type: 'declaration:batch-validated',
            severity: 'success',
            actorUid: user.uid,
            actorName: user.displayName,
            count: result.importedCount,
          }),
          { roles: ['admin', 'dg', 'agent'] },
        );
      }
      res.json({
        ok: true,
        ...result,
      });
    } catch (error) {
      console.error('Failed to batch import declarations:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erreur lors de l’importation.',
      });
    }
  });

  // --- Admin: Structures CRUD ---
  app.post('/api/admin/structures/dri', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const user = req.user!;
    if (user.role !== 'admin') {
      res.status(403).json({ error: 'Accès administrateur requis.' });
      return;
    }
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().slice(0, 24) : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
    const region = typeof req.body?.region === 'string' ? req.body.region.trim().slice(0, 80) : '';
    if (code.length < 2 || name.length < 3 || region.length < 2) {
      res.status(400).json({ error: 'Champs DRI invalides.' });
      return;
    }

    try {
      const id = await createDriInDb(user, { code, name, region });
      res.status(201).json({ id });
    } catch (error) {
      console.error('Failed to create DRI:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Impossible de créer la DRI.',
      });
    }
  });

  app.post('/api/admin/structures/diw', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const user = req.user!;
    if (user.role !== 'admin') {
      res.status(403).json({ error: 'Accès administrateur requis.' });
      return;
    }
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().slice(0, 24) : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
    const wilayaCode =
      typeof req.body?.wilayaCode === 'string'
        ? req.body.wilayaCode.trim().padStart(2, '0').slice(0, 4)
        : '';
    const driId = typeof req.body?.driId === 'string' ? req.body.driId : '';
    if (!driId || code.length < 2 || name.length < 3 || !/^[0-9]{2,3}$/.test(wilayaCode)) {
      res.status(400).json({ error: 'Champs DIW invalides.' });
      return;
    }

    try {
      const id = await createDiwInDb(user, { code, name, wilayaCode, driId });
      res.status(201).json({ id });
    } catch (error) {
      if (error instanceof Error && error.message === 'DRI_NOT_FOUND') {
        res.status(400).json({ error: 'DRI parente introuvable.' });
        return;
      }
      console.error('Failed to create DIW:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Impossible de créer la DIW.',
      });
    }
  });

  app.post('/api/admin/structures/unit', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const user = req.user!;
    if (user.role !== 'admin') {
      res.status(403).json({ error: 'Accès administrateur requis.' });
      return;
    }
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().slice(0, 32) : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 140) : '';
    const type: UnitType =
      req.body?.type === 'CDI' ? 'CDI' : req.body?.type === 'SVI' ? 'SVI' : 'CPI';
    const sviSubType: SviSubType =
      type === 'SVI' ? (req.body?.sviSubType === 'INSPECTION' ? 'INSPECTION' : 'RECETTE') : 'NONE';
    const diwId = typeof req.body?.diwId === 'string' ? req.body.diwId : '';
    if (!diwId || code.length < 2 || name.length < 3) {
      res.status(400).json({ error: 'Champs structure invalides.' });
      return;
    }

    try {
      const id = await createUnitInDb(user, { code, name, type, sviSubType, diwId });
      res.status(201).json({ id });
    } catch (error) {
      if (error instanceof Error && error.message === 'DIW_NOT_FOUND') {
        res.status(400).json({ error: 'DIW parente introuvable.' });
        return;
      }
      console.error('Failed to create unit:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Impossible de créer la structure.',
      });
    }
  });

  app.delete('/api/admin/structures/:kind/:id', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const user = req.user!;
    if (user.role !== 'admin') {
      res.status(403).json({ error: 'Accès administrateur requis.' });
      return;
    }
    const kindParam = String(req.params.kind);
    const id = String(req.params.id);
    if (kindParam !== 'units' && kindParam !== 'diws' && kindParam !== 'dris') {
      res.status(400).json({ error: 'Type de structure invalide.' });
      return;
    }

    try {
      await deleteStructureInDb(user, kindParam, id);
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to delete structure:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Impossible de supprimer la structure.',
      });
    }
  });

  // --- Admin: Create / Pre-authorize User / Update RBAC ---
  app.post('/api/admin/users', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const actor = req.user!;
    if (actor.role !== 'admin') {
      res.status(403).json({ error: 'Accès administrateur requis.' });
      return;
    }
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';
    const role: Exclude<UserRole, 'pending'> = ['agent', 'dg', 'admin'].includes(req.body?.role)
      ? req.body.role
      : 'agent';
    const driId = typeof req.body?.driId === 'string' ? req.body.driId : '';
    const diwId = typeof req.body?.diwId === 'string' ? req.body.diwId : '';
    const unitId = typeof req.body?.unitId === 'string' ? req.body.unitId : '';

    if (!email || !email.includes('@') || !displayName) {
      res.status(400).json({ error: 'Adresse e-mail et nom complet requis.' });
      return;
    }
    if (password && password.length < 6) {
      res.status(400).json({ error: 'Le code d’accès doit contenir au moins 6 caractères.' });
      return;
    }

    try {
      const created = await createPreAuthorizedUser({
        email,
        password: password || undefined,
        displayName,
        role,
        driId,
        diwId,
        unitId,
      });
      await appendAuditLog({
        action: 'ADMIN_UPDATE_ROLE',
        targetType: 'user',
        targetId: created.uid,
        summary: `Création / pré-habilitation du compte ${email} (rôle : ${role})`,
        actor,
      });
      res.status(201).json({ user: created });
    } catch (error) {
      if (error instanceof Error && error.message === 'EMAIL_EXISTS') {
        res.status(409).json({ error: 'Un compte existe déjà avec cette adresse e-mail.' });
        return;
      }
      console.error('Failed to create user:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Impossible de créer le compte.',
      });
    }
  });

  app.patch('/api/admin/users/:uid', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const actor = req.user!;
    if (actor.role !== 'admin') {
      res.status(403).json({ error: 'Accès administrateur requis.' });
      return;
    }

    const uid = String(req.params.uid);
    const role: UserRole | undefined = ['pending', 'agent', 'dg', 'admin'].includes(req.body?.role)
      ? req.body.role
      : undefined;
    const active = typeof req.body?.active === 'boolean' ? req.body.active : undefined;
    const driId = typeof req.body?.driId === 'string' ? req.body.driId : undefined;
    const diwId = typeof req.body?.diwId === 'string' ? req.body.diwId : undefined;
    const unitId = typeof req.body?.unitId === 'string' ? req.body.unitId : undefined;

    if (uid === actor.uid && active === false) {
      res.status(400).json({ error: 'Vous ne pouvez pas désactiver votre propre compte administrateur.' });
      return;
    }
    if (uid === actor.uid && role && role !== 'admin') {
      res.status(400).json({ error: 'Vous ne pouvez pas retirer votre propre rôle administrateur.' });
      return;
    }

    try {
      const allUsers = await listAllUsers();
      const targetBefore = allUsers.find((u) => u.uid === uid);
      if (!targetBefore) {
        res.status(404).json({ error: 'Utilisateur introuvable.' });
        return;
      }

      const activeAdmins = allUsers.filter((u) => u.role === 'admin' && u.active);
      const removesAdminPrivilege =
        targetBefore.role === 'admin' &&
        targetBefore.active &&
        (active === false || (role !== undefined && role !== 'admin'));
      if (removesAdminPrivilege && activeAdmins.length <= 1) {
        res.status(400).json({ error: 'Impossible de désactiver le dernier administrateur actif.' });
        return;
      }

      const updated = await updateUserRbacInDb({
        uid,
        role,
        active,
        driId,
        diwId,
        unitId,
      });
      if (!updated) {
        res.status(404).json({ error: 'Utilisateur introuvable.' });
        return;
      }

      const summary =
        typeof active === 'boolean' && active !== targetBefore.active && role === targetBefore.role
          ? `${active ? 'Réactivation' : 'Désactivation'} du compte ${updated.displayName} (${updated.email})`
          : `Habilitation mise à jour pour ${updated.displayName} : rôle=${updated.role}, actif=${updated.active ? 'oui' : 'non'}`;

      await appendAuditLog({
        action: 'ADMIN_UPDATE_ROLE',
        targetType: 'user',
        targetId: updated.uid,
        summary,
        actor,
      });

      updateConnectedUserSession(updated);
      const isRestricted = !updated.active || updated.role === 'pending';
      publishRealtimeNotification(
        createNotificationEvent({
          type: 'user:permissions-updated',
          severity: isRestricted ? 'warning' : 'info',
          actorUid: actor.uid,
          actorName: actor.displayName,
          targetUid: updated.uid,
          role: updated.role,
          active: updated.active,
          driId: updated.driId,
          diwId: updated.diwId,
          unitId: updated.unitId,
          summary,
        }),
        { targetUid: updated.uid },
      );
      publishRealtimeNotification(
        createNotificationEvent({
          type: 'user:permissions-updated',
          severity: 'info',
          actorUid: actor.uid,
          actorName: updated.displayName,
          targetUid: updated.uid,
          role: updated.role,
          active: updated.active,
          summary,
        }),
        { roles: ['admin'], excludeActorUid: actor.uid },
      );

      res.json({ user: updated });
    } catch (error) {
      console.error('Failed to update user RBAC:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Impossible de mettre à jour les droits.',
      });
    }
  });

  // --- Admin: Reset Password for Another User ---
  app.post('/api/admin/users/:uid/reset-password', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const actor = req.user!;
    if (actor.role !== 'admin') {
      res.status(403).json({ error: 'Accès administrateur requis.' });
      return;
    }

    const uid = String(req.params.uid);
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (uid === actor.uid) {
      res.status(400).json({
        error: 'Utilisez le menu « Mot de passe » de votre profil pour modifier votre propre mot de passe.',
      });
      return;
    }

    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'Le nouveau mot de passe doit contenir entre 6 et 128 caractères.' });
      return;
    }

    try {
      const updated = await adminResetUserPasswordInDb({ uid, newPassword });
      if (!updated) {
        res.status(404).json({ error: 'Utilisateur introuvable.' });
        return;
      }

      await appendAuditLog({
        action: 'ADMIN_RESET_PASSWORD',
        targetType: 'user',
        targetId: updated.uid,
        summary: `Réinitialisation du mot de passe pour ${updated.displayName} (${updated.email})`,
        actor,
      });

      publishRealtimeNotification(
        createNotificationEvent({
          type: 'user:password-reset',
          severity: 'warning',
          actorUid: actor.uid,
          actorName: actor.displayName,
          targetUid: updated.uid,
        }),
        { targetUid: updated.uid },
      );

      res.json({ ok: true, user: updated });
    } catch (error) {
      console.error('Failed to reset user password:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Impossible de réinitialiser le mot de passe.',
      });
    }
  });

  // --- Admin: Activity Logs ---
  app.get('/api/admin/activity-logs', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const actor = req.user!;
    if (actor.role !== 'admin') {
      res.status(403).json({ error: 'Accès administrateur requis.' });
      return;
    }

    const category = typeof req.query.category === 'string' ? req.query.category.trim() : 'ALL';
    const action = typeof req.query.action === 'string' ? req.query.action.trim() : 'ALL';
    const actorRole = typeof req.query.actorRole === 'string' ? req.query.actorRole.trim() : 'ALL';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';
    const windowParam = typeof req.query.window === 'string' ? req.query.window.trim() : 'ALL';

    let sinceMs: number | undefined;
    if (windowParam === '24H') {
      sinceMs = Date.now() - 24 * 60 * 60 * 1000;
    } else if (windowParam === '7D') {
      sinceMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
    } else if (windowParam === '30D') {
      sinceMs = Date.now() - 30 * 24 * 60 * 60 * 1000;
    }

    try {
      const result = await queryActivityLogsInDb({
        category,
        action,
        actorRole,
        search,
        sinceMs,
        limit: 500,
        offset: 0,
      });
      res.json(result);
    } catch (error) {
      console.error('Failed to query activity logs:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erreur lors du chargement du journal d’activité.',
      });
    }
  });

  // --- Admin: Re-Seed / Complete National Reference ---
  app.post('/api/admin/seed', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const actor = req.user!;
    if (actor.role !== 'admin') {
      res.status(403).json({ error: 'Accès administrateur requis.' });
      return;
    }
    try {
      await seedCatalogAndDeclarations(actor);
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to seed database:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Impossible d’initialiser le référentiel.',
      });
    }
  });

  // --- Admin: Dashboard Data Source Configuration & Switch (Database vs External API) ---
  app.get('/api/admin/data-source', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const actor = req.user!;
    if (actor.role !== 'admin') {
      res.status(403).json({ error: 'Option réservée exclusivement à l’administrateur.' });
      return;
    }
    try {
      const stored = await getDataSourceConfigFromDb();
      res.json({ config: toDataSourceConfigView(stored) });
    } catch (error) {
      console.error('Failed to load data source config:', error);
      res.status(500).json({ error: 'Impossible de charger la configuration de la source de données.' });
    }
  });

  app.put('/api/admin/data-source', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const actor = req.user!;
    if (actor.role !== 'admin') {
      res.status(403).json({ error: 'Option réservée exclusivement à l’administrateur.' });
      return;
    }

    const activeSource: DashboardDataSourceMode =
      req.body?.activeSource === 'api' ? 'api' : 'database';
    const apiName =
      typeof req.body?.apiName === 'string'
        ? req.body.apiName.trim().slice(0, 120) || 'API Système Fiscal DGI'
        : 'API Système Fiscal DGI';
    const allowedHosts =
      typeof req.body?.allowedHosts === 'string' ? req.body.allowedHosts.trim().slice(0, 600) : '';
    const declarationsApiUrl =
      typeof req.body?.declarationsApiUrl === 'string'
        ? req.body.declarationsApiUrl.trim().slice(0, 500)
        : '';
    const structuresApiUrl =
      typeof req.body?.structuresApiUrl === 'string'
        ? req.body.structuresApiUrl.trim().slice(0, 500)
        : '';
    const allowedAuthTypes: ExternalApiAuthType[] = ['none', 'bearer', 'api_key', 'basic'];
    const authType: ExternalApiAuthType = allowedAuthTypes.includes(req.body?.authType)
      ? req.body.authType
      : 'none';
    const authHeaderName =
      typeof req.body?.authHeaderName === 'string'
        ? req.body.authHeaderName.trim().slice(0, 80) || 'Authorization'
        : 'Authorization';
    const authToken = typeof req.body?.authToken === 'string' ? req.body.authToken.trim() : undefined;
    const clearAuthToken = req.body?.clearAuthToken === true;
    const cacheTtlSeconds =
      typeof req.body?.cacheTtlSeconds === 'number' && Number.isFinite(req.body.cacheTtlSeconds)
        ? Math.max(10, Math.min(3600, Math.round(req.body.cacheTtlSeconds)))
        : 60;

    try {
      if (declarationsApiUrl) {
        await parseAndValidateExternalUrl(declarationsApiUrl, allowedHosts);
      } else if (activeSource === 'api') {
        res.status(400).json({
          error: 'Veuillez renseigner l’URL de l’API externe avant d’activer le mode API.',
        });
        return;
      }

      if (structuresApiUrl) {
        await parseAndValidateExternalUrl(structuresApiUrl, allowedHosts);
      }

      invalidateExternalApiCache();
      let updated = await updateDataSourceConfigInDb(actor, {
        activeSource,
        apiName,
        allowedHosts,
        declarationsApiUrl,
        structuresApiUrl,
        authType,
        authHeaderName,
        authToken,
        clearAuthToken,
        cacheTtlSeconds,
      });

      let syncError: string | null = null;
      if (activeSource === 'api' && declarationsApiUrl) {
        const catalog = await getCatalogForSync();
        const synced = await fetchExternalApiSnapshot(catalog, true);
        updated = synced.config;
        syncError = synced.error;
      }

      const summary =
        activeSource === 'api'
          ? `Source du tableau de bord basculée vers API externe (${apiName})`
          : 'Source du tableau de bord basculée vers la Base de données (Saisie agents)';

      await appendAuditLog({
        action: 'ADMIN_CHANGE_DATA_SOURCE',
        targetType: 'system',
        targetId: activeSource,
        summary,
        actor,
      });

      publishRealtimeNotification(
        createNotificationEvent({
          type: 'data-source:changed',
          severity: syncError ? 'warning' : 'info',
          actorUid: actor.uid,
          actorName: actor.displayName,
          dataSource: activeSource,
          summary,
        }),
        { roles: ['admin', 'dg'] },
      );

      res.json({
        config: toDataSourceConfigView(updated),
        syncError,
      });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Configuration API invalide.',
      });
    }
  });

  app.post('/api/admin/data-source/switch', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const actor = req.user!;
    if (actor.role !== 'admin') {
      res.status(403).json({ error: 'Option réservée exclusivement à l’administrateur.' });
      return;
    }

    const activeSource: DashboardDataSourceMode =
      req.body?.activeSource === 'api' ? 'api' : 'database';

    try {
      const current = await getDataSourceConfigFromDb();
      if (activeSource === 'api') {
        if (!current.declarationsApiUrl.trim()) {
          res.status(400).json({
            error:
              'Aucune API externe n’est configurée. Renseignez d’abord l’URL de l’API dans Administration > Source de données.',
            code: 'API_URL_MISSING',
          });
          return;
        }
        await parseAndValidateExternalUrl(current.declarationsApiUrl, current.allowedHosts);
      }

      invalidateExternalApiCache();
      let updated = await updateDataSourceConfigInDb(actor, { activeSource });
      let syncError: string | null = null;

      if (activeSource === 'api') {
        const catalog = await getCatalogForSync();
        const synced = await fetchExternalApiSnapshot(catalog, true);
        updated = synced.config;
        syncError = synced.error;
      }

      const summary =
        activeSource === 'api'
          ? `Tableau de bord basculé sur les APIs externes (${updated.apiName})`
          : 'Tableau de bord basculé sur la Base de données (Saisie agents)';

      await appendAuditLog({
        action: 'ADMIN_CHANGE_DATA_SOURCE',
        targetType: 'system',
        targetId: activeSource,
        summary,
        actor,
      });

      publishRealtimeNotification(
        createNotificationEvent({
          type: 'data-source:changed',
          severity: syncError ? 'warning' : 'success',
          actorUid: actor.uid,
          actorName: actor.displayName,
          dataSource: activeSource,
          summary,
        }),
        { roles: ['admin', 'dg'] },
      );

      res.json({
        config: toDataSourceConfigView(updated),
        syncError,
      });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Impossible de basculer la source de données.',
      });
    }
  });

  app.post('/api/admin/data-source/test', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const actor = req.user!;
    if (actor.role !== 'admin') {
      res.status(403).json({ error: 'Option réservée exclusivement à l’administrateur.' });
      return;
    }

    try {
      const stored = await getDataSourceConfigFromDb();
      const allowedAuthTypes: ExternalApiAuthType[] = ['none', 'bearer', 'api_key', 'basic'];
      const clearAuthToken = req.body?.clearAuthToken === true;
      const incomingToken =
        typeof req.body?.authToken === 'string' && req.body.authToken.trim().length > 0
          ? req.body.authToken.trim()
          : null;

      const candidate = {
        ...stored,
        allowedHosts:
          typeof req.body?.allowedHosts === 'string'
            ? req.body.allowedHosts.trim()
            : stored.allowedHosts,
        declarationsApiUrl:
          typeof req.body?.declarationsApiUrl === 'string'
            ? req.body.declarationsApiUrl.trim()
            : stored.declarationsApiUrl,
        authType: allowedAuthTypes.includes(req.body?.authType) ? req.body.authType : stored.authType,
        authHeaderName:
          typeof req.body?.authHeaderName === 'string'
            ? req.body.authHeaderName.trim() || 'Authorization'
            : stored.authHeaderName,
        authToken: clearAuthToken ? null : incomingToken ?? stored.authToken,
      };

      const catalog = await getCatalogForSync();
      const result = await testExternalApiConnection(candidate, catalog);
      res.json(result);
    } catch (error) {
      res.status(500).json({
        ok: false,
        latencyMs: 0,
        count: 0,
        sample: [],
        error: error instanceof Error ? error.message : 'Erreur lors du test API.',
      });
    }
  });

  app.post('/api/admin/data-source/sync', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const actor = req.user!;
    if (actor.role !== 'admin') {
      res.status(403).json({ error: 'Option réservée exclusivement à l’administrateur.' });
      return;
    }

    try {
      const stored = await getDataSourceConfigFromDb();
      if (!stored.declarationsApiUrl.trim()) {
        res.status(400).json({ error: 'Aucune URL API externe configurée.' });
        return;
      }
      const catalog = await getCatalogForSync();
      const synced = await fetchExternalApiSnapshot(catalog, true);
      res.json({
        ok: synced.error === null,
        count: synced.declarations.length,
        syncedAt: synced.config.lastSyncedAt,
        error: synced.error,
        config: toDataSourceConfigView(synced.config),
      });
    } catch (error) {
      res.status(500).json({
        ok: false,
        count: 0,
        error: error instanceof Error ? error.message : 'Échec de synchronisation API.',
      });
    }
  });

  // --- Internal Messaging (Agent -> Admin; Admin Inbox exclusive to Admin) ---
  app.get('/api/messages', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const actor = req.user!;
    if (actor.role !== 'admin' && actor.role !== 'agent') {
      res.status(403).json({ error: 'Accès réservé aux agents de saisie et à l’administrateur.' });
      return;
    }
    try {
      const result = await listInternalMessagesForUser(actor);
      res.json(result);
    } catch (error) {
      console.error('Failed to load internal messages:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erreur lors du chargement de la messagerie.',
      });
    }
  });

  app.post('/api/messages', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const actor = req.user!;
    if (actor.role !== 'agent') {
      res.status(403).json({ error: 'Seuls les agents de saisie peuvent envoyer un signalement à l’administrateur.' });
      return;
    }

    const allowedCategories: MessageCategory[] = ['TECHNICAL', 'DATA_ISSUE', 'ACCESS_REQUEST', 'GENERAL'];
    const allowedPriorities: MessagePriority[] = ['LOW', 'NORMAL', 'HIGH', 'URGENT'];
    const category: MessageCategory = allowedCategories.includes(req.body?.category)
      ? req.body.category
      : 'TECHNICAL';
    const priority: MessagePriority = allowedPriorities.includes(req.body?.priority)
      ? req.body.priority
      : 'NORMAL';
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim().slice(0, 160) : '';
    const body = typeof req.body?.body === 'string' ? req.body.body.trim().slice(0, 3000) : '';
    const unitId = typeof req.body?.unitId === 'string' ? req.body.unitId.trim().slice(0, 64) : '';

    if (subject.length < 3) {
      res.status(400).json({ error: 'L’objet du message doit contenir au moins 3 caractères.' });
      return;
    }
    if (body.length < 5) {
      res.status(400).json({ error: 'Le contenu du message doit contenir au moins 5 caractères.' });
      return;
    }

    try {
      const created = await createInternalMessageInDb(actor, {
        category,
        priority,
        subject,
        body,
        unitId: unitId || undefined,
      });

      await appendAuditLog({
        action: 'AGENT_SEND_MESSAGE',
        targetType: 'system',
        targetId: created.id,
        summary: `Message à l’administrateur (${created.category} / ${created.priority}) : ${created.subject}`,
        actor,
      });

      publishRealtimeNotification(
        createNotificationEvent({
          type: 'message:created',
          severity: priority === 'URGENT' || priority === 'HIGH' ? 'warning' : 'info',
          actorUid: actor.uid,
          actorName: actor.displayName,
          messageId: created.id,
          subject: created.subject,
          unitName: created.unitLabel,
        }),
        { roles: ['admin'] },
      );

      res.status(201).json({ message: created });
    } catch (error) {
      if (error instanceof Error && error.message === 'UNIT_FORBIDDEN') {
        res.status(403).json({ error: 'Structure hors de votre périmètre.' });
        return;
      }
      console.error('Failed to create internal message:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Impossible d’envoyer le message.',
      });
    }
  });

  app.post('/api/messages/:id/replies', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const actor = req.user!;
    if (actor.role !== 'admin' && actor.role !== 'agent') {
      res.status(403).json({ error: 'Accès refusé.' });
      return;
    }

    const messageId = String(req.params.id);
    const body = typeof req.body?.body === 'string' ? req.body.body.trim().slice(0, 3000) : '';
    const allowedStatuses: MessageStatus[] = ['OPEN', 'IN_PROGRESS', 'RESOLVED'];
    const nextStatus: MessageStatus | undefined =
      actor.role === 'admin' && allowedStatuses.includes(req.body?.nextStatus)
        ? req.body.nextStatus
        : undefined;

    if (body.length < 2) {
      res.status(400).json({ error: 'La réponse doit contenir au moins 2 caractères.' });
      return;
    }

    try {
      const updated = await addInternalMessageReplyInDb(actor, {
        messageId,
        body,
        nextStatus,
      });
      if (!updated) {
        res.status(404).json({ error: 'Message introuvable.' });
        return;
      }

      await appendAuditLog({
        action: actor.role === 'admin' ? 'ADMIN_REPLY_MESSAGE' : 'AGENT_SEND_MESSAGE',
        targetType: 'system',
        targetId: updated.id,
        summary: `${actor.role === 'admin' ? 'Réponse administrateur' : 'Complément agent'} sur « ${updated.subject} »`,
        actor,
      });

      if (actor.role === 'admin') {
        publishRealtimeNotification(
          createNotificationEvent({
            type: 'message:replied',
            severity: updated.status === 'RESOLVED' ? 'success' : 'info',
            actorUid: actor.uid,
            actorName: actor.displayName,
            targetUid: updated.senderUid,
            messageId: updated.id,
            subject: updated.subject,
          }),
          { targetUid: updated.senderUid },
        );
      } else {
        publishRealtimeNotification(
          createNotificationEvent({
            type: 'message:created',
            severity: 'info',
            actorUid: actor.uid,
            actorName: actor.displayName,
            messageId: updated.id,
            subject: updated.subject,
            unitName: updated.unitLabel,
          }),
          { roles: ['admin'] },
        );
      }

      res.status(201).json({ message: updated });
    } catch (error) {
      if (error instanceof Error && error.message === 'FORBIDDEN') {
        res.status(403).json({ error: 'Vous n’êtes pas autorisé à répondre à ce message.' });
        return;
      }
      console.error('Failed to add message reply:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Impossible d’envoyer la réponse.',
      });
    }
  });

  app.patch('/api/messages/:id/status', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const actor = req.user!;
    if (actor.role !== 'admin') {
      res.status(403).json({ error: 'Action réservée exclusivement à l’administrateur.' });
      return;
    }

    const messageId = String(req.params.id);
    const allowedStatuses: MessageStatus[] = ['OPEN', 'IN_PROGRESS', 'RESOLVED'];
    if (!allowedStatuses.includes(req.body?.status)) {
      res.status(400).json({ error: 'Statut invalide.' });
      return;
    }
    const status = req.body.status as MessageStatus;

    try {
      const updated = await updateInternalMessageStatusInDb(actor, { messageId, status });
      if (!updated) {
        res.status(404).json({ error: 'Message introuvable.' });
        return;
      }

      await appendAuditLog({
        action: 'ADMIN_REPLY_MESSAGE',
        targetType: 'system',
        targetId: updated.id,
        summary: `Statut du ticket « ${updated.subject} » passé à ${status}`,
        actor,
      });

      publishRealtimeNotification(
        createNotificationEvent({
          type: 'message:replied',
          severity: status === 'RESOLVED' ? 'success' : 'info',
          actorUid: actor.uid,
          actorName: actor.displayName,
          targetUid: updated.senderUid,
          messageId: updated.id,
          subject: updated.subject,
        }),
        { targetUid: updated.senderUid },
      );

      res.json({ message: updated });
    } catch (error) {
      console.error('Failed to update message status:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Impossible de mettre à jour le statut.',
      });
    }
  });

  app.patch('/api/messages/:id/read', requireAuth, requireActiveUser, async (req: AuthRequest, res) => {
    const actor = req.user!;
    if (actor.role !== 'admin' && actor.role !== 'agent') {
      res.status(403).json({ error: 'Accès refusé.' });
      return;
    }
    try {
      const ok = await markInternalMessageReadInDb(actor, String(req.params.id));
      if (!ok) {
        res.status(404).json({ error: 'Message introuvable.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      if (error instanceof Error && error.message === 'FORBIDDEN') {
        res.status(403).json({ error: 'Accès refusé.' });
        return;
      }
      console.error('Failed to mark message read:', error);
      res.status(500).json({ error: 'Erreur lors de la mise à jour.' });
    }
  });

  // --- Static Downloadable Export Archives (.sql / .zip) ---
  const downloadsDir = path.resolve(process.cwd(), 'public/downloads');
  app.use(
    '/downloads',
    express.static(downloadsDir, {
      setHeaders(res, filePath) {
        res.setHeader('Content-Disposition', `attachment; filename="${path.basename(filePath)}"`);
      },
    }),
  );

  // --- Vite Dev Middleware or Static Production ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  attachNotificationWebSocket(server);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`DGI Algérie server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
