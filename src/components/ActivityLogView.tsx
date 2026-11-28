import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Clock,
  Download,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import { PrintPreviewModal } from './PrintPreviewModal';
import { useDgi } from '../context/DgiContext';
import { apiClient } from '../lib/apiClient';
import { exportAuditLogsToExcel } from '../lib/excelExport';
import { exportAuditLogsTableToPdf } from '../lib/pdfExport';
import type { Language } from '../lib/i18n';
import { formatRoleLabel } from '../lib/kpi';
import type { AuditAction, AuditLog } from '../types/dgi';

type CategoryFilter = 'ALL' | 'SECURITY' | 'DATA' | 'ADMIN';
type WindowFilter = 'ALL' | '24H' | '7D' | '30D';
type RoleFilter = 'ALL' | 'admin' | 'dg' | 'agent';

const PAGE_SIZE = 25;

const VIEW_COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    refresh: string;
    exportCsv: string;
    exportJson: string;
    kpiTotal: string;
    kpiSecurity: string;
    kpiData: string;
    kpiAdmin: string;
    kpi24hHint: string;
    searchPlaceholder: string;
    allCategories: string;
    catSecurity: string;
    catData: string;
    catAdmin: string;
    allActions: string;
    allRoles: string;
    allDates: string;
    last24h: string;
    last7d: string;
    last30d: string;
    resetFilters: string;
    timestampCol: string;
    actorCol: string;
    actionCol: string;
    targetCol: string;
    detailCol: string;
    emptyTitle: string;
    emptyHint: string;
    loadingText: string;
    showingCount: string;
    previous: string;
    next: string;
    actionLabels: Record<AuditAction, string>;
    targetLabels: Record<AuditLog['targetType'], string>;
  }
> = {
  fr: {
    title: 'Journal d’Activité & Audit Sécurité',
    subtitle:
      'Suivi centralisé en temps réel des actions sensibles : changements de mot de passe, connexions, saisies et publications fiscales, et modifications RBAC.',
    refresh: 'Actualiser',
    exportCsv: 'Exporter CSV',
    exportJson: 'Exporter JSON',
    kpiTotal: 'Événements enregistrés',
    kpiSecurity: 'Sécurité & Accès',
    kpiData: 'Saisies & Publications',
    kpiAdmin: 'Administration & Maillage',
    kpi24hHint: 'dernières 24h',
    searchPlaceholder: 'Rechercher acteur, e-mail, structure, détail...',
    allCategories: 'Toutes catégories',
    catSecurity: 'Sécurité & Mots de passe',
    catData: 'Données & Déclarations',
    catAdmin: 'Administration & RBAC',
    allActions: 'Toutes les actions',
    allRoles: 'Tous les rôles',
    allDates: 'Toute la période',
    last24h: 'Dernières 24 heures',
    last7d: '7 derniers jours',
    last30d: '30 derniers jours',
    resetFilters: 'Réinitialiser',
    timestampCol: 'Horodatage',
    actorCol: 'Utilisateur',
    actionCol: 'Action sensible',
    targetCol: 'Cible',
    detailCol: 'Détail de l’activité',
    emptyTitle: 'Aucune activité ne correspond aux filtres actifs.',
    emptyHint: 'Essayez d’élargir la période ou de réinitialiser les critères de recherche.',
    loadingText: 'Chargement du journal d’activité...',
    showingCount: 'événements affichés',
    previous: 'Précédent',
    next: 'Suivant',
    actionLabels: {
      USER_CHANGE_PASSWORD: 'Changement de mot de passe',
      ADMIN_RESET_PASSWORD: 'Réinitialisation MDP (Admin)',
      USER_LOGIN: 'Connexion au portail',
      USER_LOGIN_FAILED: 'Échec de connexion',
      USER_REGISTER: 'Inscription compte',
      CREATE_DECLARATION: 'Saisie / Brouillon',
      PUBLISH_DECLARATION: 'Publication fiscale',
      ADMIN_UPDATE_ROLE: 'Gestion compte / RBAC',
      ADMIN_MANAGE_STRUCTURE: 'Gestion structure',
      ADMIN_SEED_DATA: 'Initialisation référentiel',
      AGENT_SEND_MESSAGE: 'Message Agent -> Admin',
      ADMIN_REPLY_MESSAGE: 'Réponse Admin -> Agent',
      ADMIN_CHANGE_DATA_SOURCE: 'Bascule Source de Données',
    },
    targetLabels: {
      user: 'Compte',
      declaration: 'Déclaration',
      structure: 'Structure',
      system: 'Système',
    },
  },
  ar: {
    title: 'سجل النشاط والتدقيق الأمني',
    subtitle:
      'متابعة مركزية وفورية للإجراءات الحساسة: تغيير كلمات المرور، تسجيل الدخول، الإدخالات والنشر الجبائي، وتعديلات الصلاحيات.',
    refresh: 'تحديث',
    exportCsv: 'تصدير CSV',
    exportJson: 'تصدير JSON',
    kpiTotal: 'إجمالي الأحداث المسجلة',
    kpiSecurity: 'الأمن والوصول',
    kpiData: 'الإدخالات والنشر',
    kpiAdmin: 'الإدارة والهياكل',
    kpi24hHint: 'آخر 24 ساعة',
    searchPlaceholder: 'البحث بالاسم، البريد، الهيكل، التفاصيل...',
    allCategories: 'كل الفئات',
    catSecurity: 'الأمن وكلمات المرور',
    catData: 'البيانات والتصريحات',
    catAdmin: 'الإدارة والصلاحيات',
    allActions: 'كل الإجراءات',
    allRoles: 'كل الأدوار',
    allDates: 'كل الفترات',
    last24h: 'آخر 24 ساعة',
    last7d: 'آخر 7 أيام',
    last30d: 'آخر 30 يوماً',
    resetFilters: 'إعادة ضبط',
    timestampCol: 'التاريخ والتوقيت',
    actorCol: 'المستخدم',
    actionCol: 'الإجراء الحساس',
    targetCol: 'الهدف',
    detailCol: 'تفاصيل النشاط',
    emptyTitle: 'لا توجد أنشطة تطابق معايير التصفية الحالية.',
    emptyHint: 'جرّب توسيع النطاق الزمني أو إعادة ضبط الفلاتر.',
    loadingText: 'جاري تحميل سجل النشاط...',
    showingCount: 'أحداث معروضة',
    previous: 'السابق',
    next: 'التالي',
    actionLabels: {
      USER_CHANGE_PASSWORD: 'تغيير كلمة المرور',
      ADMIN_RESET_PASSWORD: 'إعادة تعيين كلمة المرور (إدارة)',
      USER_LOGIN: 'تسجيل الدخول',
      USER_LOGIN_FAILED: 'فشل تسجيل الدخول',
      USER_REGISTER: 'تسجيل حساب جديد',
      CREATE_DECLARATION: 'إدخال / مسودة',
      PUBLISH_DECLARATION: 'نشر جبائي',
      ADMIN_UPDATE_ROLE: 'إدارة الحساب / RBAC',
      ADMIN_MANAGE_STRUCTURE: 'إدارة الهياكل',
      ADMIN_SEED_DATA: 'تهيئة الدليل الوطني',
      AGENT_SEND_MESSAGE: 'رسالة عون -> الإدارة',
      ADMIN_REPLY_MESSAGE: 'رد الإدارة -> العون',
      ADMIN_CHANGE_DATA_SOURCE: 'تبديل مصدر البيانات',
    },
    targetLabels: {
      user: 'حساب',
      declaration: 'تصريح',
      structure: 'هيكل',
      system: 'النظام',
    },
  },
  en: {
    title: 'Activity Log & Security Audit',
    subtitle:
      'Real-time centralized tracking of sensitive user actions: password changes, sign-ins, tax data entries/publications, and RBAC updates.',
    refresh: 'Refresh',
    exportCsv: 'Export CSV',
    exportJson: 'Export JSON',
    kpiTotal: 'Recorded Events',
    kpiSecurity: 'Security & Access',
    kpiData: 'Data Entries & Releases',
    kpiAdmin: 'Administration & Network',
    kpi24hHint: 'last 24h',
    searchPlaceholder: 'Search actor, email, structure, detail...',
    allCategories: 'All categories',
    catSecurity: 'Security & Passwords',
    catData: 'Data & Declarations',
    catAdmin: 'Administration & RBAC',
    allActions: 'All actions',
    allRoles: 'All roles',
    allDates: 'All time',
    last24h: 'Last 24 hours',
    last7d: 'Last 7 days',
    last30d: 'Last 30 days',
    resetFilters: 'Reset',
    timestampCol: 'Timestamp',
    actorCol: 'User',
    actionCol: 'Sensitive Action',
    targetCol: 'Target',
    detailCol: 'Activity Detail',
    emptyTitle: 'No activity events match the active filters.',
    emptyHint: 'Try widening the date window or resetting your search criteria.',
    loadingText: 'Loading activity logs...',
    showingCount: 'events shown',
    previous: 'Previous',
    next: 'Next',
    actionLabels: {
      USER_CHANGE_PASSWORD: 'Password Change',
      ADMIN_RESET_PASSWORD: 'Password Reset (Admin)',
      USER_LOGIN: 'Portal Sign-In',
      USER_LOGIN_FAILED: 'Failed Sign-In Attempt',
      USER_REGISTER: 'Account Registration',
      CREATE_DECLARATION: 'Data Entry / Draft',
      PUBLISH_DECLARATION: 'Tax Publication',
      ADMIN_UPDATE_ROLE: 'Account / RBAC Update',
      ADMIN_MANAGE_STRUCTURE: 'Structure Management',
      ADMIN_SEED_DATA: 'Directory Seed',
      AGENT_SEND_MESSAGE: 'Agent Message -> Admin',
      ADMIN_REPLY_MESSAGE: 'Admin Reply -> Agent',
      ADMIN_CHANGE_DATA_SOURCE: 'Data Source Switch',
    },
    targetLabels: {
      user: 'Account',
      declaration: 'Declaration',
      structure: 'Structure',
      system: 'System',
    },
  },
};

function getActionBadgeClasses(action: AuditAction): string {
  switch (action) {
    case 'USER_CHANGE_PASSWORD':
    case 'ADMIN_RESET_PASSWORD':
      return 'bg-amber-50 text-amber-700 border border-amber-200';
    case 'USER_LOGIN_FAILED':
      return 'bg-red-50 text-red-700 border border-red-200';
    case 'USER_LOGIN':
    case 'USER_REGISTER':
      return 'bg-blue-50 text-blue-700 border border-blue-200';
    case 'CREATE_DECLARATION':
    case 'PUBLISH_DECLARATION':
      return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    case 'AGENT_SEND_MESSAGE':
    case 'ADMIN_REPLY_MESSAGE':
      return 'bg-blue-50 text-blue-700 border border-blue-200';
    case 'ADMIN_UPDATE_ROLE':
    case 'ADMIN_MANAGE_STRUCTURE':
    case 'ADMIN_SEED_DATA':
    default:
      return 'bg-slate-100 text-slate-700 border border-slate-200';
  }
}

export function ActivityLogView() {
  const { profile, language, auditLogs: contextLogs, t } = useDgi();
  const copy = VIEW_COPY[language];

  const [category, setCategory] = useState<CategoryFilter>('ALL');
  const [actionFilter, setActionFilter] = useState<string>('ALL');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');
  const [windowFilter, setWindowFilter] = useState<WindowFilter>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [logs, setLogs] = useState<AuditLog[]>(contextLogs);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const kpiStripRef = useRef<HTMLDivElement>(null);
  const [stats, setStats] = useState({
    totalAll: contextLogs.length,
    securityCount: 0,
    dataCount: 0,
    adminCount: 0,
    last24hCount: 0,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getActivityLogs({
        category,
        action: actionFilter,
        actorRole: roleFilter,
        search,
        window: windowFilter,
      });
      setLogs(res.logs);
      setStats(res.stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load activity logs.');
    } finally {
      setLoading(false);
    }
  }, [category, actionFilter, roleFilter, search, windowFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchLogs();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [fetchLogs]);

  const totalPages = Math.max(1, Math.ceil(logs.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedLogs = useMemo(
    () => logs.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [logs, safePage],
  );

  if (!profile || profile.role !== 'admin') return null;

  const handleResetFilters = () => {
    setCategory('ALL');
    setActionFilter('ALL');
    setRoleFilter('ALL');
    setWindowFilter('ALL');
    setSearch('');
    setPage(1);
  };

  const handleExportCsv = () => {
    const headers = ['ID', 'Timestamp', 'Actor', 'Role', 'Action', 'TargetType', 'TargetId', 'Summary'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = logs.map((l) =>
      [
        l.id,
        new Date(l.createdAt).toISOString(),
        l.actorName,
        l.actorRole,
        l.action,
        l.targetType,
        l.targetId,
        l.summary,
      ]
        .map(esc)
        .join(';'),
    );
    const csv = '\uFEFF' + [headers.map(esc).join(';'), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dgi-activity-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), stats, logs }, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dgi-activity-log-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const locale = language === 'ar' ? 'ar-DZ' : language === 'en' ? 'en-US' : 'fr-DZ';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
            <Activity className="w-6 h-6 text-emerald-700 shrink-0" />
            <span>{copy.title}</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void fetchLogs()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{copy.refresh}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={logs.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{copy.exportCsv}</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            disabled={logs.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{copy.exportJson}</span>
          </button>
          <button
            type="button"
            onClick={() => exportAuditLogsToExcel(logs, 'dgi-activity-log')}
            disabled={logs.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/80 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{t('exportExcel')}</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              if (exportingPdf) return;
              setExportingPdf(true);
              try {
                await exportAuditLogsTableToPdf(logs, 'dgi-activity-log', language, kpiStripRef.current);
              } finally {
                setExportingPdf(false);
              }
            }}
            disabled={logs.length === 0 || exportingPdf}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{exportingPdf ? 'PDF...' : t('exportPdf')}</span>
          </button>
          <button
            type="button"
            onClick={() => setPrintModalOpen(true)}
            disabled={logs.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('printReport')}</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div ref={kpiStripRef} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500">{copy.kpiTotal}</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {stats.totalAll}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
              <Clock className="w-3 h-3 text-emerald-700" />
              <span>
                {stats.last24hCount} · {copy.kpi24hHint}
              </span>
            </div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-slate-700" />
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setCategory((c) => (c === 'SECURITY' ? 'ALL' : 'SECURITY'));
            setActionFilter('ALL');
            setPage(1);
          }}
          className={`text-start bg-white border rounded-xl p-5 flex items-start justify-between gap-3 transition-colors cursor-pointer ${
            category === 'SECURITY' ? 'border-amber-400 ring-1 ring-amber-400/50' : 'border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div>
            <div className="text-xs font-medium text-slate-500">{copy.kpiSecurity}</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
              {stats.securityCount}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">{copy.catSecurity}</div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-amber-50 flex items-center justify-center shrink-0">
            <KeyRound className="w-4 h-4 text-amber-700" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setCategory((c) => (c === 'DATA' ? 'ALL' : 'DATA'));
            setActionFilter('ALL');
            setPage(1);
          }}
          className={`text-start bg-white border rounded-xl p-5 flex items-start justify-between gap-3 transition-colors cursor-pointer ${
            category === 'DATA' ? 'border-emerald-500 ring-1 ring-emerald-500/50' : 'border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div>
            <div className="text-xs font-medium text-slate-500">{copy.kpiData}</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
              {stats.dataCount}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">{copy.catData}</div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-emerald-50 flex items-center justify-center shrink-0">
            <FileCheck2 className="w-4 h-4 text-emerald-700" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setCategory((c) => (c === 'ADMIN' ? 'ALL' : 'ADMIN'));
            setActionFilter('ALL');
            setPage(1);
          }}
          className={`text-start bg-white border rounded-xl p-5 flex items-start justify-between gap-3 transition-colors cursor-pointer ${
            category === 'ADMIN' ? 'border-blue-500 ring-1 ring-blue-500/50' : 'border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div>
            <div className="text-xs font-medium text-slate-500">{copy.kpiAdmin}</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1">
              {stats.adminCount}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">{copy.catAdmin}</div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
            <UserCog className="w-4 h-4 text-blue-700" />
          </div>
        </button>
      </div>

      {/* Filters & Table Card */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute start-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={copy.searchPlaceholder}
                className="w-full h-9 ps-9 pe-3 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as CategoryFilter);
                setActionFilter('ALL');
                setPage(1);
              }}
              className="h-9 px-3 text-xs border border-slate-300 rounded-lg bg-white cursor-pointer"
            >
              <option value="ALL">{copy.allCategories}</option>
              <option value="SECURITY">{copy.catSecurity}</option>
              <option value="DATA">{copy.catData}</option>
              <option value="ADMIN">{copy.catAdmin}</option>
            </select>

            <select
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 px-3 text-xs border border-slate-300 rounded-lg bg-white cursor-pointer"
            >
              <option value="ALL">{copy.allActions}</option>
              <option value="USER_CHANGE_PASSWORD">{copy.actionLabels.USER_CHANGE_PASSWORD}</option>
              <option value="ADMIN_RESET_PASSWORD">{copy.actionLabels.ADMIN_RESET_PASSWORD}</option>
              <option value="USER_LOGIN">{copy.actionLabels.USER_LOGIN}</option>
              <option value="USER_LOGIN_FAILED">{copy.actionLabels.USER_LOGIN_FAILED}</option>
              <option value="USER_REGISTER">{copy.actionLabels.USER_REGISTER}</option>
              <option value="CREATE_DECLARATION">{copy.actionLabels.CREATE_DECLARATION}</option>
              <option value="PUBLISH_DECLARATION">{copy.actionLabels.PUBLISH_DECLARATION}</option>
              <option value="ADMIN_UPDATE_ROLE">{copy.actionLabels.ADMIN_UPDATE_ROLE}</option>
              <option value="ADMIN_MANAGE_STRUCTURE">{copy.actionLabels.ADMIN_MANAGE_STRUCTURE}</option>
              <option value="ADMIN_SEED_DATA">{copy.actionLabels.ADMIN_SEED_DATA}</option>
              <option value="AGENT_SEND_MESSAGE">{copy.actionLabels.AGENT_SEND_MESSAGE}</option>
              <option value="ADMIN_REPLY_MESSAGE">{copy.actionLabels.ADMIN_REPLY_MESSAGE}</option>
            </select>

            <div className="flex items-center gap-2">
              <select
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value as RoleFilter);
                  setPage(1);
                }}
                className="flex-1 h-9 px-2.5 text-xs border border-slate-300 rounded-lg bg-white cursor-pointer"
              >
                <option value="ALL">{copy.allRoles}</option>
                <option value="admin">{formatRoleLabel('admin', language)}</option>
                <option value="dg">{formatRoleLabel('dg', language)}</option>
                <option value="agent">{formatRoleLabel('agent', language)}</option>
              </select>
              <select
                value={windowFilter}
                onChange={(e) => {
                  setWindowFilter(e.target.value as WindowFilter);
                  setPage(1);
                }}
                className="flex-1 h-9 px-2.5 text-xs border border-slate-300 rounded-lg bg-white cursor-pointer"
              >
                <option value="ALL">{copy.allDates}</option>
                <option value="24H">{copy.last24h}</option>
                <option value="7D">{copy.last7d}</option>
                <option value="30D">{copy.last30d}</option>
              </select>
            </div>
          </div>

          {(category !== 'ALL' || actionFilter !== 'ALL' || roleFilter !== 'ALL' || windowFilter !== 'ALL' || search) && (
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                {logs.length} {copy.showingCount}
              </span>
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-emerald-700 hover:underline font-medium cursor-pointer"
              >
                {copy.resetFilters}
              </button>
            </div>
          )}
        </div>

        {error && (
          <div className="m-5 p-3.5 rounded-lg border border-red-200 bg-red-50 flex items-center gap-2 text-xs text-red-700">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3 px-4">{copy.timestampCol}</th>
                <th className="py-3 px-4">{copy.actorCol}</th>
                <th className="py-3 px-4">{copy.actionCol}</th>
                <th className="py-3 px-4">{copy.targetCol}</th>
                <th className="py-3 px-4">{copy.detailCol}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading && logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    {copy.loadingText}
                  </td>
                </tr>
              ) : pagedLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center">
                    <div className="font-medium text-slate-700">{copy.emptyTitle}</div>
                    <div className="text-slate-500 mt-1">{copy.emptyHint}</div>
                  </td>
                </tr>
              ) : (
                pagedLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap" dir="ltr">
                      {new Date(log.createdAt).toLocaleString(locale)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-900">{log.actorName}</div>
                      <div className="text-[11px] text-slate-500">
                        {formatRoleLabel(log.actorRole, language)}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium ${getActionBadgeClasses(
                          log.action,
                        )}`}
                      >
                        {copy.actionLabels[log.action] || log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-slate-700 font-medium">
                        {copy.targetLabels[log.targetType] || log.targetType}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 max-w-[160px] truncate" dir="ltr">
                        {log.targetId}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700 min-w-[260px] leading-relaxed">
                      {log.summary}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>
              {safePage} / {totalPages} · {logs.length} {copy.showingCount}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 border border-slate-300 rounded-md bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                {copy.previous}
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 border border-slate-300 rounded-md bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                {copy.next}
              </button>
            </div>
          </div>
        )}
      </div>

      <PrintPreviewModal
        open={printModalOpen}
        onClose={() => setPrintModalOpen(false)}
        title={copy.title}
        subtitle={`${logs.length} ${copy.showingCount}`}
        pdfTitle="Journal d'Activite & Tracabilite Securite"
        pdfSubtitle={`${logs.length} evenements enregistres`}
        pdfFilename="dgi-activity-log"
        defaultOrientation="landscape"
        visualElement={kpiStripRef.current}
        kpis={[
          { label: copy.kpiTotal, value: `${stats.totalAll}`, sub: `${stats.last24hCount} · ${copy.kpi24hHint}` },
          { label: copy.kpiSecurity, value: `${stats.securityCount}` },
          { label: copy.kpiData, value: `${stats.dataCount}` },
          { label: copy.kpiAdmin, value: `${stats.adminCount}` },
        ]}
        columns={[
          { header: copy.timestampCol, width: 34 },
          { header: copy.actorCol, width: 40 },
          { header: copy.actionCol, width: 36, highlight: true },
          { header: copy.targetCol, width: 30 },
          { header: copy.detailCol },
        ]}
        pdfColumns={
          language === 'ar'
            ? [
                { header: 'Date / Heure', width: 34 },
                { header: 'Acteur', width: 40 },
                { header: 'Action', width: 36, highlight: true },
                { header: 'Cible', width: 30 },
                { header: 'Detail' },
              ]
            : undefined
        }
        rows={logs.map((log) => ({
          id: log.id,
          cells: [
            new Date(log.createdAt).toLocaleString(locale),
            `${log.actorName} (${formatRoleLabel(log.actorRole, language)})`,
            copy.actionLabels[log.action] || log.action,
            copy.targetLabels[log.targetType] || log.targetType,
            log.summary,
          ],
          subtexts: [undefined, undefined, undefined, log.targetId],
          pdfCells:
            language === 'ar'
              ? [
                  new Date(log.createdAt).toLocaleString('fr-FR'),
                  `${log.actorName} (${log.actorRole})`,
                  log.action,
                  `${log.targetType}:${log.targetId}`,
                  log.summary,
                ]
              : undefined,
        }))}
      />
    </div>
  );
}
