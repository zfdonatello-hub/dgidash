import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import { useDgi } from '../context/DgiContext';
import { apiClient } from '../lib/apiClient';
import { formatRoleLabel } from '../lib/kpi';
import type { Language } from '../lib/i18n';
import type { AuditLog } from '../types/dgi';

type LoginFilter = 'ALL' | 'SUCCESS' | 'FAILED';

const SUMMARY_COPY: Record<
  Language,
  {
    usersTitle: string;
    totalAccounts: string;
    manageUsers: string;
    activeLabel: string;
    deactivatedLabel: string;
    pendingLabel: string;
    activeRatioLabel: string;
    noUsers: string;
    roleAdmin: string;
    roleDg: string;
    roleAgent: string;
    loginsTitle: string;
    loginsSubtitle: string;
    viewFullLog: string;
    filterAll: string;
    filterSuccess: string;
    filterFailed: string;
    statusSuccess: string;
    statusFailed: string;
    statusBlocked: string;
    emptyLogins: string;
    emptyFilteredLogins: string;
    refreshLogins: string;
    justNow: string;
    successfulCount: string;
    failedCount: string;
  }
> = {
  fr: {
    usersTitle: 'État des comptes utilisateurs',
    totalAccounts: 'comptes',
    manageUsers: 'Gérer les comptes',
    activeLabel: 'Utilisateurs actifs',
    deactivatedLabel: 'Utilisateurs désactivés',
    pendingLabel: 'En attente d’activation',
    activeRatioLabel: 'actifs',
    noUsers: 'Aucun compte enregistré.',
    roleAdmin: 'Admin',
    roleDg: 'DG',
    roleAgent: 'Agents',
    loginsTitle: 'Tentatives de connexion récentes',
    loginsSubtitle: 'Journal d’activité sécurité',
    viewFullLog: 'Voir le journal',
    filterAll: 'Toutes',
    filterSuccess: 'Réussies',
    filterFailed: 'Échouées',
    statusSuccess: 'Réussie',
    statusFailed: 'Échouée',
    statusBlocked: 'Bloquée',
    emptyLogins: 'Aucune tentative de connexion enregistrée pour le moment.',
    emptyFilteredLogins: 'Aucune tentative ne correspond à ce filtre.',
    refreshLogins: 'Actualiser les connexions',
    justNow: 'À l’instant',
    successfulCount: 'réussies',
    failedCount: 'échouées',
  },
  ar: {
    usersTitle: 'حالة حسابات المستخدمين',
    totalAccounts: 'حساباً',
    manageUsers: 'إدارة الحسابات',
    activeLabel: 'المستخدمون النشطون',
    deactivatedLabel: 'المستخدمون المعطلون',
    pendingLabel: 'قيد التفعيل',
    activeRatioLabel: 'نشط',
    noUsers: 'لا توجد حسابات مسجلة.',
    roleAdmin: 'مسؤول',
    roleDg: 'المديرية العامة',
    roleAgent: 'أعوان',
    loginsTitle: 'محاولات تسجيل الدخول الأخيرة',
    loginsSubtitle: 'سجل النشاط الأمني',
    viewFullLog: 'عرض السجل الكامل',
    filterAll: 'الكل',
    filterSuccess: 'الناجحة',
    filterFailed: 'الفاشلة',
    statusSuccess: 'ناجحة',
    statusFailed: 'فاشلة',
    statusBlocked: 'محظورة',
    emptyLogins: 'لم يتم تسجيل أي محاولة دخول حتى الآن.',
    emptyFilteredLogins: 'لا توجد محاولات مطابقة لهذا المرشح.',
    refreshLogins: 'تحديث محاولات الدخول',
    justNow: 'الآن',
    successfulCount: 'ناجحة',
    failedCount: 'فاشلة',
  },
  en: {
    usersTitle: 'User Account Status',
    totalAccounts: 'accounts',
    manageUsers: 'Manage users',
    activeLabel: 'Active users',
    deactivatedLabel: 'Deactivated users',
    pendingLabel: 'Pending activation',
    activeRatioLabel: 'active',
    noUsers: 'No user accounts registered.',
    roleAdmin: 'Admin',
    roleDg: 'DG',
    roleAgent: 'Agents',
    loginsTitle: 'Recent Login Attempts',
    loginsSubtitle: 'Security activity log',
    viewFullLog: 'View full log',
    filterAll: 'All',
    filterSuccess: 'Successful',
    filterFailed: 'Failed',
    statusSuccess: 'Success',
    statusFailed: 'Failed',
    statusBlocked: 'Blocked',
    emptyLogins: 'No login attempts recorded yet.',
    emptyFilteredLogins: 'No login attempts match this filter.',
    refreshLogins: 'Refresh login attempts',
    justNow: 'Just now',
    successfulCount: 'successful',
    failedCount: 'failed',
  },
};

function formatCompactTimestamp(ts: number, language: Language, justNowLabel: string): string {
  if (!ts || !Number.isFinite(ts)) return justNowLabel;
  const diffMs = Date.now() - ts;
  if (diffMs >= 0 && diffMs < 60_000) return justNowLabel;
  if (diffMs >= 60_000 && diffMs < 3_600_000) {
    const mins = Math.floor(diffMs / 60_000);
    return language === 'ar' ? `منذ ${mins} د` : language === 'en' ? `${mins}m ago` : `il y a ${mins} min`;
  }
  const locale = language === 'ar' ? 'ar-DZ' : language === 'en' ? 'en-US' : 'fr-DZ';
  return new Date(ts).toLocaleString(locale, {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminSummaryCard({
  onManageUsers,
  onViewActivity,
}: {
  onManageUsers: () => void;
  onViewActivity: () => void;
}) {
  const { users, auditLogs, language } = useDgi();
  const copy = SUMMARY_COPY[language];

  const [loginFilter, setLoginFilter] = useState<LoginFilter>('ALL');
  const [remoteSecurityLogs, setRemoteSecurityLogs] = useState<AuditLog[] | null>(null);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const fetchSecurityLogins = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const res = await apiClient.getActivityLogs({ category: 'SECURITY' });
      setRemoteSecurityLogs(res.logs);
    } catch {
      // Fallback gracefully to context auditLogs
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  useEffect(() => {
    void fetchSecurityLogins();
  }, [fetchSecurityLogins, auditLogs.length]);

  const userStats = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.active).length;
    const pending = users.filter((u) => !u.active && u.role === 'pending').length;
    const deactivated = users.filter((u) => !u.active && u.role !== 'pending').length;
    const inactiveTotal = total - active;

    const admins = users.filter((u) => u.role === 'admin').length;
    const dgs = users.filter((u) => u.role === 'dg').length;
    const agents = users.filter((u) => u.role === 'agent').length;

    const activePct = total > 0 ? Math.round((active / total) * 100) : 0;
    const deactivatedPct = total > 0 ? Math.round((deactivated / total) * 100) : 0;
    const pendingPct = total > 0 ? Math.max(0, 100 - activePct - deactivatedPct) : 0;

    return {
      total,
      active,
      deactivated,
      pending,
      inactiveTotal,
      admins,
      dgs,
      agents,
      activePct,
      deactivatedPct,
      pendingPct,
    };
  }, [users]);

  const allLoginLogs = useMemo(() => {
    const source = remoteSecurityLogs ?? auditLogs;
    return source
      .filter((log) => log.action === 'USER_LOGIN' || log.action === 'USER_LOGIN_FAILED')
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [remoteSecurityLogs, auditLogs]);

  const loginStats = useMemo(() => {
    let success = 0;
    let failed = 0;
    for (const log of allLoginLogs) {
      if (log.action === 'USER_LOGIN') success += 1;
      else failed += 1;
    }
    return { total: allLoginLogs.length, success, failed };
  }, [allLoginLogs]);

  const visibleLogins = useMemo(() => {
    const filtered = allLoginLogs.filter((log) => {
      if (loginFilter === 'SUCCESS') return log.action === 'USER_LOGIN';
      if (loginFilter === 'FAILED') return log.action === 'USER_LOGIN_FAILED';
      return true;
    });
    return filtered.slice(0, 5);
  }, [allLoginLogs, loginFilter]);

  // SVG Donut ring geometry (radius 34, circumference ~213.63)
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const activeRatio = userStats.total > 0 ? userStats.active / userStats.total : 0;
  const deactivatedRatio = userStats.total > 0 ? userStats.deactivated / userStats.total : 0;
  const pendingRatio = userStats.total > 0 ? userStats.pending / userStats.total : 0;

  const activeLen = activeRatio * circumference;
  const deactivatedLen = deactivatedRatio * circumference;
  const pendingLen = pendingRatio * circumference;

  return (
    <section
      aria-label={`${copy.usersTitle} · ${copy.loginsTitle}`}
      className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12"
    >
      {/* Left Zone: Active vs. Deactivated Users */}
      <div className="lg:col-span-5 p-5 border-b lg:border-b-0 lg:border-e border-slate-200 flex flex-col justify-between gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-700 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900 truncate">{copy.usersTitle}</h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              {userStats.total} {copy.totalAccounts}
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{copy.roleAdmin} {userStats.admins}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{copy.roleDg} {userStats.dgs}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{copy.roleAgent} {userStats.agents}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onManageUsers}
            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{copy.manageUsers}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {userStats.total === 0 ? (
          <div className="py-6 text-xs text-slate-500 text-center">{copy.noUsers}</div>
        ) : (
          <div className="flex items-center gap-5">
            {/* Donut visual indicator */}
            <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 88 88" className="w-24 h-24 -rotate-90" aria-hidden="true">
                <circle
                  cx="44"
                  cy="44"
                  r={radius}
                  fill="none"
                  strokeWidth="9"
                  className="stroke-slate-100 dark:stroke-slate-800"
                />
                {activeLen > 0 && (
                  <circle
                    cx="44"
                    cy="44"
                    r={radius}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="9"
                    strokeDasharray={`${activeLen} ${circumference}`}
                    strokeDashoffset={0}
                  />
                )}
                {deactivatedLen > 0 && (
                  <circle
                    cx="44"
                    cy="44"
                    r={radius}
                    fill="none"
                    stroke="#ef4444"
                    strokeWidth="9"
                    strokeDasharray={`${deactivatedLen} ${circumference}`}
                    strokeDashoffset={-activeLen}
                  />
                )}
                {pendingLen > 0 && (
                  <circle
                    cx="44"
                    cy="44"
                    r={radius}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="9"
                    strokeDasharray={`${pendingLen} ${circumference}`}
                    strokeDashoffset={-(activeLen + deactivatedLen)}
                  />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-lg font-bold font-mono tabular-nums text-slate-900 leading-none">
                  {userStats.activePct}%
                </span>
                <span className="text-[11px] text-slate-500 mt-1">{copy.activeRatioLabel}</span>
              </div>
            </div>

            {/* Structured hairline-divided counts */}
            <div className="flex-1 min-w-0 divide-y divide-slate-100">
              <div className="py-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="text-xs font-medium text-slate-700 truncate">{copy.activeLabel}</span>
                </div>
                <div className="flex items-baseline gap-1.5 font-mono tabular-nums shrink-0">
                  <span className="text-base font-bold text-emerald-700">{userStats.active}</span>
                  <span className="text-[11px] text-slate-500">({userStats.activePct}%)</span>
                </div>
              </div>

              <div className="py-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <UserX className="w-4 h-4 text-red-600 shrink-0" />
                  <span className="text-xs font-medium text-slate-700 truncate">{copy.deactivatedLabel}</span>
                </div>
                <div className="flex items-baseline gap-1.5 font-mono tabular-nums shrink-0">
                  <span className="text-base font-bold text-red-700">{userStats.deactivated}</span>
                  <span className="text-[11px] text-slate-500">({userStats.deactivatedPct}%)</span>
                </div>
              </div>

              {userStats.pending > 0 && (
                <div className="py-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="text-xs font-medium text-slate-700 truncate">{copy.pendingLabel}</span>
                  </div>
                  <div className="flex items-baseline gap-1.5 font-mono tabular-nums shrink-0">
                    <span className="text-base font-bold text-amber-700">{userStats.pending}</span>
                    <span className="text-[11px] text-slate-500">({userStats.pendingPct}%)</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Proportional comparison bar */}
        {userStats.total > 0 && (
          <div className="space-y-1.5">
            <div
              className="h-2 w-full rounded-full bg-slate-100 overflow-hidden flex"
              role="img"
              aria-label={`${copy.activeLabel}: ${userStats.active}, ${copy.deactivatedLabel}: ${userStats.deactivated}`}
            >
              {userStats.active > 0 && (
                <div
                  className="bg-emerald-600 h-full transition-all duration-300"
                  style={{ width: `${(userStats.active / userStats.total) * 100}%` }}
                />
              )}
              {userStats.deactivated > 0 && (
                <div
                  className="bg-red-500 h-full transition-all duration-300"
                  style={{ width: `${(userStats.deactivated / userStats.total) * 100}%` }}
                />
              )}
              {userStats.pending > 0 && (
                <div
                  className="bg-amber-500 h-full transition-all duration-300"
                  style={{ width: `${(userStats.pending / userStats.total) * 100}%` }}
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Right Zone: Recent Login Attempts from Activity Logs */}
      <div className="lg:col-span-7 p-5 flex flex-col justify-between gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900 truncate">{copy.loginsTitle}</h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              <span>{copy.loginsSubtitle}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="text-emerald-700">{loginStats.success} {copy.successfulCount}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className={loginStats.failed > 0 ? 'text-red-700 font-medium' : ''}>
                {loginStats.failed} {copy.failedCount}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center p-0.5 bg-slate-100 rounded-lg">
              {(['ALL', 'SUCCESS', 'FAILED'] as LoginFilter[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setLoginFilter(mode)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    loginFilter === mode
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode === 'ALL'
                    ? copy.filterAll
                    : mode === 'SUCCESS'
                      ? copy.filterSuccess
                      : copy.filterFailed}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void fetchSecurityLogins()}
              disabled={loadingLogs}
              title={copy.refreshLogins}
              aria-label={copy.refreshLogins}
              className="p-1.5 text-slate-500 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingLogs ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={onViewActivity}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{copy.viewFullLog}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* High-density login attempt rows */}
        {loadingLogs && remoteSecurityLogs === null && allLoginLogs.length === 0 ? (
          <div className="divide-y divide-slate-100">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="py-2.5 flex items-center justify-between gap-4 animate-pulse">
                <div className="h-3.5 w-44 bg-slate-200 rounded" />
                <div className="h-3.5 w-20 bg-slate-200 rounded" />
              </div>
            ))}
          </div>
        ) : visibleLogins.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500 border-t border-slate-100">
            {allLoginLogs.length === 0 ? copy.emptyLogins : copy.emptyFilteredLogins}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {visibleLogins.map((log) => {
              const isFailed = log.action === 'USER_LOGIN_FAILED';
              const isBlocked = isFailed && log.summary.toLowerCase().includes('désactivé');
              return (
                <div
                  key={log.id}
                  className="py-2 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors px-1"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="font-medium text-slate-900 truncate">{log.actorName}</span>
                      {!isFailed && (
                        <>
                          <span className="text-slate-400" aria-hidden="true">·</span>
                          <span className="text-slate-500 shrink-0">
                            {formatRoleLabel(log.actorRole, language)}
                          </span>
                        </>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">{log.summary}</div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap ${
                        isFailed ? 'text-red-700' : 'text-emerald-700'
                      }`}
                    >
                      {isFailed ? (
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>
                        {isBlocked
                          ? copy.statusBlocked
                          : isFailed
                            ? copy.statusFailed
                            : copy.statusSuccess}
                      </span>
                    </span>

                    <span className="text-[11px] font-mono tabular-nums text-slate-500 whitespace-nowrap min-w-[78px] text-right rtl:text-left">
                      {formatCompactTimestamp(log.createdAt, language, copy.justNow)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
