import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  KeyRound,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useDgi } from '../context/DgiContext';
import type { Language } from '../lib/i18n';
import { formatRoleLabel } from '../lib/kpi';
import type { RealtimeNotificationEvent } from '../types/dgi';

const TOAST_COPY: Record<
  Language,
  {
    dismiss: string;
    validatedTag: string;
    validatedTitle: string;
    batchValidatedTitle: string;
    permissionsTag: string;
    selfPermissionsTitle: string;
    adminPermissionsTitle: string;
    accountActivated: string;
    accountDeactivated: string;
    passwordResetTag: string;
    passwordResetTitle: string;
    passwordResetDesc: string;
    securityTag: string;
    securityTitle: string;
    structureTag: string;
    structureTitle: string;
    openDashboard: string;
    openActivity: string;
    openUsers: string;
    openMessages: string;
    messageTag: string;
    newAgentMessageTitle: string;
    adminRepliedTitle: string;
    byLabel: string;
  }
> = {
  fr: {
    dismiss: 'Fermer la notification',
    validatedTag: 'Rapport validé',
    validatedTitle: 'Nouveau rapport fiscal validé',
    batchValidatedTitle: 'Lot de rapports fiscaux validés',
    permissionsTag: 'Habilitations',
    selfPermissionsTitle: 'Vos habilitations ont été mises à jour',
    adminPermissionsTitle: 'Habilitation utilisateur modifiée',
    accountActivated: 'Compte activé',
    accountDeactivated: 'Compte désactivé',
    passwordResetTag: 'Sécurité compte',
    passwordResetTitle: 'Mot de passe réinitialisé',
    passwordResetDesc: 'Un administrateur a réinitialisé votre mot de passe.',
    securityTag: 'Alerte sécurité',
    securityTitle: 'Tentative de connexion échouée',
    structureTag: 'Référentiel',
    structureTitle: 'Référentiel mis à jour',
    openDashboard: 'Voir tableau de bord',
    openActivity: 'Voir journal',
    openUsers: 'Voir utilisateurs',
    openMessages: 'Ouvrir la messagerie',
    messageTag: 'Messagerie',
    newAgentMessageTitle: 'Nouveau message d’un agent de saisie',
    adminRepliedTitle: 'Réponse de l’administrateur',
    byLabel: 'Par',
  },
  ar: {
    dismiss: 'إغلاق الإشعار',
    validatedTag: 'تقرير مصادق عليه',
    validatedTitle: 'تمت المصادقة على تقرير جبائي جديد',
    batchValidatedTitle: 'تمت المصادقة على حزمة تقارير جبائية',
    permissionsTag: 'الصلاحيات',
    selfPermissionsTitle: 'تم تحديث صلاحيات حسابك',
    adminPermissionsTitle: 'تم تعديل صلاحيات مستخدم',
    accountActivated: 'الحساب مفعّل',
    accountDeactivated: 'الحساب معطّل',
    passwordResetTag: 'أمان الحساب',
    passwordResetTitle: 'تمت إعادة تعيين كلمة المرور',
    passwordResetDesc: 'قام المسؤول بإعادة تعيين كلمة مرور حسابك.',
    securityTag: 'تنبيه أمني',
    securityTitle: 'محاولة تسجيل دخول فاشلة',
    structureTag: 'الدليل الوطني',
    structureTitle: 'تم تحديث الدليل',
    openDashboard: 'عرض لوحة القيادة',
    openActivity: 'عرض السجل',
    openUsers: 'عرض المستخدمين',
    openMessages: 'فتح المراسلة',
    messageTag: 'المراسلة',
    newAgentMessageTitle: 'رسالة جديدة من عون إدخال البيانات',
    adminRepliedTitle: 'رد من المسؤول',
    byLabel: 'بواسطة',
  },
  en: {
    dismiss: 'Dismiss notification',
    validatedTag: 'Report validated',
    validatedTitle: 'New fiscal report validated',
    batchValidatedTitle: 'Batch of fiscal reports validated',
    permissionsTag: 'Permissions',
    selfPermissionsTitle: 'Your account permissions were updated',
    adminPermissionsTitle: 'User permissions updated',
    accountActivated: 'Account active',
    accountDeactivated: 'Account deactivated',
    passwordResetTag: 'Account security',
    passwordResetTitle: 'Password reset by administrator',
    passwordResetDesc: 'An administrator has reset your account password.',
    securityTag: 'Security alert',
    securityTitle: 'Failed sign-in attempt',
    structureTag: 'Directory',
    structureTitle: 'Structure directory updated',
    openDashboard: 'View dashboard',
    openActivity: 'Open log',
    openUsers: 'View users',
    openMessages: 'Open messaging',
    messageTag: 'Messaging',
    newAgentMessageTitle: 'New message from data entry agent',
    adminRepliedTitle: 'Administrator reply received',
    byLabel: 'By',
  },
};

function ToastItem({
  event,
  onDismiss,
}: {
  event: RealtimeNotificationEvent;
  onDismiss: (id: string) => void;
}) {
  const { profile, language, navigateWithSearchFocus } = useDgi();
  const copy = TOAST_COPY[language];
  const [paused, setPaused] = useState(false);

  const durationMs =
    event.severity === 'warning' || event.severity === 'error' ? 9500 : 7000;

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => {
      onDismiss(event.id);
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [paused, durationMs, event.id, onDismiss]);

  const timeLabel = new Date(event.createdAt).toLocaleTimeString(
    language === 'ar' ? 'ar-DZ' : language === 'en' ? 'en-US' : 'fr-DZ',
    { hour: '2-digit', minute: '2-digit', second: '2-digit' },
  );

  let tag = copy.structureTag;
  let title = copy.structureTitle;
  let description = event.summary || '';
  let actionLabel: string | null = null;
  let onAction: (() => void) | null = null;

  if (event.type === 'declaration:validated') {
    tag = copy.validatedTag;
    title = copy.validatedTitle;
    const parts = [event.unitName, event.period].filter(Boolean);
    const actorSuffix = event.actorName ? `${copy.byLabel} ${event.actorName}` : '';
    description = [parts.join(' · '), actorSuffix].filter(Boolean).join(' — ');
    if (profile && (profile.role === 'dg' || profile.role === 'admin')) {
      actionLabel = copy.openDashboard;
      onAction = () => {
        navigateWithSearchFocus({
          workspace: 'dg',
          driId: event.driId,
          diwId: event.diwId,
          unitId: event.unitId,
          period: event.period,
        });
        onDismiss(event.id);
      };
    }
  } else if (event.type === 'declaration:batch-validated') {
    tag = copy.validatedTag;
    title = copy.batchValidatedTitle;
    description =
      language === 'ar'
        ? `${event.count ?? 0} تصريحاً مصادقاً · ${event.actorName || ''}`
        : language === 'en'
          ? `${event.count ?? 0} reports published · ${event.actorName || ''}`
          : `${event.count ?? 0} rapports publiés · ${event.actorName || ''}`;
    if (profile && (profile.role === 'dg' || profile.role === 'admin')) {
      actionLabel = copy.openDashboard;
      onAction = () => {
        navigateWithSearchFocus({ workspace: 'dg' });
        onDismiss(event.id);
      };
    }
  } else if (event.type === 'user:permissions-updated') {
    tag = copy.permissionsTag;
    const isSelf = Boolean(profile && event.targetUid === profile.uid);
    title = isSelf ? copy.selfPermissionsTitle : copy.adminPermissionsTitle;
    const roleLabel = event.role ? formatRoleLabel(event.role, language) : '';
    const statusLabel =
      typeof event.active === 'boolean'
        ? event.active
          ? copy.accountActivated
          : copy.accountDeactivated
        : '';
    if (isSelf) {
      description = [roleLabel, statusLabel].filter(Boolean).join(' · ');
    } else {
      description = [event.actorName, roleLabel, statusLabel].filter(Boolean).join(' · ');
      if (profile?.role === 'admin') {
        actionLabel = copy.openUsers;
        onAction = () => {
          navigateWithSearchFocus({ workspace: 'admin', adminTab: 'users' });
          onDismiss(event.id);
        };
      }
    }
  } else if (event.type === 'user:password-reset') {
    tag = copy.passwordResetTag;
    title = copy.passwordResetTitle;
    description = copy.passwordResetDesc;
  } else if (event.type === 'security:login-failed') {
    tag = copy.securityTag;
    title = copy.securityTitle;
    description = event.summary || event.actorName || '';
    if (profile?.role === 'admin') {
      actionLabel = copy.openActivity;
      onAction = () => {
        navigateWithSearchFocus({ workspace: 'activity' });
        onDismiss(event.id);
      };
    }
  } else if (event.type === 'message:created') {
    tag = copy.messageTag;
    title = copy.newAgentMessageTitle;
    description = [event.actorName, event.subject, event.unitName].filter(Boolean).join(' · ');
    if (profile?.role === 'admin') {
      actionLabel = copy.openMessages;
      onAction = () => {
        navigateWithSearchFocus({ workspace: 'messages' });
        onDismiss(event.id);
      };
    }
  } else if (event.type === 'message:replied') {
    tag = copy.messageTag;
    title = copy.adminRepliedTitle;
    description = [event.subject, event.actorName].filter(Boolean).join(' · ');
    if (profile?.role === 'agent' || profile?.role === 'admin') {
      actionLabel = copy.openMessages;
      onAction = () => {
        navigateWithSearchFocus({ workspace: 'messages' });
        onDismiss(event.id);
      };
    }
  }

  const isWarning = event.severity === 'warning' || event.severity === 'error';
  const isSuccess = event.severity === 'success';

  const IconComponent =
    event.type === 'security:login-failed'
      ? ShieldAlert
      : event.type === 'message:created' || event.type === 'message:replied'
        ? MessageSquare
        : event.type === 'user:password-reset'
          ? KeyRound
          : isWarning
            ? AlertTriangle
            : isSuccess
              ? CheckCircle2
              : ShieldCheck;

  const toneIconClass = isWarning
    ? 'text-amber-700 bg-amber-50'
    : isSuccess
      ? 'text-emerald-700 bg-emerald-50'
      : 'text-blue-700 bg-blue-50';

  const toneLabelClass = isWarning
    ? 'text-amber-700'
    : isSuccess
      ? 'text-emerald-700'
      : 'text-blue-700';

  return (
    <div
      role={isWarning ? 'alert' : 'status'}
      aria-live={isWarning ? 'assertive' : 'polite'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="pointer-events-auto bg-white border border-slate-200 rounded-xl shadow-xl p-3.5 transition-all duration-150"
    >
      <div className="flex items-start gap-3">
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${toneIconClass}`}>
          <IconComponent className="w-4 h-4" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className={`font-semibold truncate ${toneLabelClass}`}>{tag}</span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-500 shrink-0">{timeLabel}</span>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(event.id)}
              aria-label={copy.dismiss}
              className="p-1 -m-1 text-slate-400 hover:text-slate-700 rounded transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-xs font-semibold text-slate-900 mt-0.5 leading-snug">{title}</p>
          {description && (
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed break-words">{description}</p>
          )}

          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:underline cursor-pointer"
            >
              <span>{actionLabel}</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function NotificationToastContainer() {
  const { notifications, dismissNotification, language } = useDgi();

  if (notifications.length === 0) return null;

  return (
    <div
      dir={language === 'ar' ? 'rtl' : 'ltr'}
      aria-label="Notifications"
      className="fixed bottom-5 end-5 z-[60] w-[calc(100vw-2.5rem)] max-w-sm space-y-2.5 pointer-events-none no-print"
    >
      {notifications.map((event) => (
        <ToastItem key={event.id} event={event} onDismiss={dismissNotification} />
      ))}
    </div>
  );
}
