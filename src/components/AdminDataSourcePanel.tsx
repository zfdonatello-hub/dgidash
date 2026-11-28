import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  Eye,
  EyeOff,
  FileArchive,
  Globe2,
  KeyRound,
  RefreshCw,
  Save,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { useDgi } from '../context/DgiContext';
import { apiClient } from '../lib/apiClient';
import type { Language } from '../lib/i18n';
import { formatInt } from '../lib/kpi';
import type {
  DashboardDataSourceMode,
  DataSourceConfigView,
  ExternalApiAuthType,
  FiscalDeclaration,
} from '../types/dgi';

const PANEL_COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    activeModeTitle: string;
    dbTitle: string;
    dbDesc: string;
    apiTitle: string;
    apiDesc: string;
    apiConfigTitle: string;
    apiNameLabel: string;
    allowedHostsLabel: string;
    allowedHostsHint: string;
    envHostsNotice: string;
    declUrlLabel: string;
    declUrlPlaceholder: string;
    structUrlLabel: string;
    structUrlPlaceholder: string;
    authTypeLabel: string;
    authNone: string;
    authBearer: string;
    authApiKey: string;
    authBasic: string;
    authHeaderLabel: string;
    authTokenLabel: string;
    authTokenPlaceholderNew: string;
    authTokenPlaceholderKeep: string;
    clearTokenBtn: string;
    envKeyNotice: string;
    cacheTtlLabel: string;
    testBtn: string;
    testingBtn: string;
    saveBtn: string;
    savingBtn: string;
    syncBtn: string;
    syncingBtn: string;
    testSuccessTitle: string;
    testErrorTitle: string;
    contractTitle: string;
    contractDesc: string;
    lastSyncStatus: string;
    loadingConfig: string;
  }
> = {
  fr: {
    title: 'Source de données du Tableau de bord (Option Administrateur)',
    subtitle:
      'Basculez entre la base de données alimentée par les agents de saisie et un flux REST externe sécurisé. Cette configuration est strictement réservée à l’administrateur.',
    activeModeTitle: 'Source active pour les tableaux de bord et la cartographie',
    dbTitle: 'Base de données interne (Saisie des agents)',
    dbDesc: 'Utilise les déclarations fiscales enregistrées et publiées dans PostgreSQL par les agents.',
    apiTitle: 'APIs externes (Flux REST / SI Fiscal)',
    apiDesc: 'Récupère les statistiques consolidées depuis l’API externe configurée ci-dessous.',
    apiConfigTitle: 'Paramètres de connexion à l’API externe',
    apiNameLabel: 'Nom du flux API',
    allowedHostsLabel: 'Domaines / hôtes API autorisés',
    allowedHostsHint:
      'Séparez plusieurs domaines par des virgules (ex : api.impots.gov.dz, stats.dgi.dz). Les adresses privées ou locales sont bloquées.',
    envHostsNotice: 'Liste serveur imposée via DGI_ALLOWED_API_HOSTS :',
    declUrlLabel: 'URL de l’endpoint API des déclarations (HTTPS/HTTP)',
    declUrlPlaceholder: 'https://api.impots.gov.dz/v1/statistiques/declarations',
    structUrlLabel: 'URL de l’endpoint des structures (optionnel)',
    structUrlPlaceholder: 'https://api.impots.gov.dz/v1/referentiel/structures',
    authTypeLabel: 'Authentification HTTP',
    authNone: 'Aucune (API ouverte / réseau vérifié)',
    authBearer: 'Jeton Bearer (Authorization: Bearer ...)',
    authApiKey: 'Clé API (X-API-Key ou en-tête personnalisé)',
    authBasic: 'Basic Auth (Base64)',
    authHeaderLabel: 'Nom de l’en-tête HTTP',
    authTokenLabel: 'Jeton ou clé API (stocké uniquement côté serveur)',
    authTokenPlaceholderNew: 'Saisir le jeton ou la clé API...',
    authTokenPlaceholderKeep: 'Laisser vide pour conserver le secret enregistré',
    clearTokenBtn: 'Effacer le secret enregistré',
    envKeyNotice: 'Variable serveur DGI_EXTERNAL_API_KEY détectée (utilisée si aucun jeton personnalisé n’est défini).',
    cacheTtlLabel: 'Durée de cache serveur (secondes)',
    testBtn: 'Tester la connexion API',
    testingBtn: 'Test en cours...',
    saveBtn: 'Enregistrer et appliquer',
    savingBtn: 'Enregistrement...',
    syncBtn: 'Synchroniser maintenant',
    syncingBtn: 'Synchronisation...',
    testSuccessTitle: 'Connexion API réussie',
    testErrorTitle: 'Échec du test API',
    contractTitle: 'Format JSON accepté par le connecteur API',
    contractDesc:
      'L’API peut renvoyer un tableau JSON ou un objet { "declarations": [...] } (ou "data" / "items"). Les structures sont rattachées automatiquement par unitId, unitCode, sapId ou unitName.',
    lastSyncStatus: 'Dernier état de synchronisation',
    loadingConfig: 'Chargement de la configuration...',
  },
  ar: {
    title: 'مصدر بيانات لوحة القيادة (خيار المسؤول)',
    subtitle:
      'التبديل بين قاعدة البيانات التي يملؤها أعوان الإدخال وواجهة برمجة تطبيقات خارجية آمنة. هذا الإعداد متاح حصرياً للمسؤول.',
    activeModeTitle: 'المصدر النشط للوحات القيادة والخريطة',
    dbTitle: 'قاعدة البيانات الداخلية (إدخال الأعوان)',
    dbDesc: 'يعتمد على التصريحات الجبائية المسجلة والمصادق عليها في قاعدة البيانات من طرف الأعوان.',
    apiTitle: 'واجهات برمجة التطبيقات الخارجية (API)',
    apiDesc: 'جلب الإحصائيات المجمّعة من واجهة REST الخارجية المضبوطة أدناه.',
    apiConfigTitle: 'إعدادات الاتصال بواجهة API الخارجية',
    apiNameLabel: 'اسم تدفق API',
    allowedHostsLabel: 'النطاقات / المضيفات المسموح بها',
    allowedHostsHint: 'افصل بين النطاقات بفاصلة. يتم حظر العناوين الخاصة والمحلية تلقائياً.',
    envHostsNotice: 'قائمة الخادم المفروضة عبر DGI_ALLOWED_API_HOSTS:',
    declUrlLabel: 'رابط API للتصريحات الجبائية (HTTPS/HTTP)',
    declUrlPlaceholder: 'https://api.impots.gov.dz/v1/statistiques/declarations',
    structUrlLabel: 'رابط API للهياكل (اختياري)',
    structUrlPlaceholder: 'https://api.impots.gov.dz/v1/referentiel/structures',
    authTypeLabel: 'نوع المصادقة',
    authNone: 'بدون مصادقة',
    authBearer: 'رمز Bearer',
    authApiKey: 'مفتاح API (X-API-Key)',
    authBasic: 'Basic Auth',
    authHeaderLabel: 'اسم ترويسة HTTP',
    authTokenLabel: 'الرمز أو المفتاح السري (محفوظ على الخادم فقط)',
    authTokenPlaceholderNew: 'أدخل الرمز أو المفتاح...',
    authTokenPlaceholderKeep: 'اتركه فارغاً للاحتفاظ بالمفتاح المحفوظ',
    clearTokenBtn: 'حذف المفتاح المحفوظ',
    envKeyNotice: 'تم اكتشاف متغير الخادم DGI_EXTERNAL_API_KEY.',
    cacheTtlLabel: 'مدة التخزين المؤقت بالثواني',
    testBtn: 'اختبار الاتصال بـ API',
    testingBtn: 'جاري الاختبار...',
    saveBtn: 'حفظ وتطبيق',
    savingBtn: 'جاري الحفظ...',
    syncBtn: 'مزامنة الآن',
    syncingBtn: 'جاري المزامنة...',
    testSuccessTitle: 'تم الاتصال بنجاح',
    testErrorTitle: 'فشل اختبار API',
    contractTitle: 'تنسيق JSON المقبول من API الخارجية',
    contractDesc:
      'يمكن أن تُرجع الواجهة مصفوفة JSON أو كائن { "declarations": [...] }. يتم الربط بالهياكل عبر unitId أو unitCode أو sapId أو unitName.',
    lastSyncStatus: 'آخر حالة مزامنة',
    loadingConfig: 'جاري تحميل الإعدادات...',
  },
  en: {
    title: 'Dashboard Data Source (Administrator Only)',
    subtitle:
      'Switch between the internal database populated by data entry agents and a secured external REST API feed. Available exclusively to administrators.',
    activeModeTitle: 'Active source for executive dashboards & territory map',
    dbTitle: 'Internal Database (Agent Entries)',
    dbDesc: 'Uses fiscal declarations entered and published in PostgreSQL by data-entry agents.',
    apiTitle: 'External APIs (REST Feed / Tax SI)',
    apiDesc: 'Fetches consolidated statistics from the external REST API configured below.',
    apiConfigTitle: 'External API Connection Settings',
    apiNameLabel: 'API Feed Label',
    allowedHostsLabel: 'Allowed API Hostnames / Domains',
    allowedHostsHint:
      'Comma-separated hostnames (e.g. api.impots.gov.dz). Private, loopback, and metadata addresses are blocked.',
    envHostsNotice: 'Server-enforced DGI_ALLOWED_API_HOSTS allowlist:',
    declUrlLabel: 'Declarations API Endpoint URL (HTTPS/HTTP)',
    declUrlPlaceholder: 'https://api.impots.gov.dz/v1/statistiques/declarations',
    structUrlLabel: 'Structures Endpoint URL (optional)',
    structUrlPlaceholder: 'https://api.impots.gov.dz/v1/referentiel/structures',
    authTypeLabel: 'HTTP Authentication',
    authNone: 'None',
    authBearer: 'Bearer Token (Authorization: Bearer ...)',
    authApiKey: 'API Key (X-API-Key or custom header)',
    authBasic: 'Basic Auth',
    authHeaderLabel: 'HTTP Header Name',
    authTokenLabel: 'API Token / Secret (stored server-side only)',
    authTokenPlaceholderNew: 'Enter token or API key...',
    authTokenPlaceholderKeep: 'Leave blank to keep stored secret',
    clearTokenBtn: 'Clear stored secret',
    envKeyNotice: 'Server env DGI_EXTERNAL_API_KEY detected (used as fallback when custom token is empty).',
    cacheTtlLabel: 'Server Cache TTL (seconds)',
    testBtn: 'Test API Connection',
    testingBtn: 'Testing...',
    saveBtn: 'Save & Apply',
    savingBtn: 'Saving...',
    syncBtn: 'Sync Now',
    syncingBtn: 'Syncing...',
    testSuccessTitle: 'API connection succeeded',
    testErrorTitle: 'API test failed',
    contractTitle: 'Expected JSON Payload Contract',
    contractDesc:
      'The API may return a JSON array or an object with "declarations" / "data" / "items". Records automatically match tax offices by unitId, unitCode, sapId, or unitName.',
    lastSyncStatus: 'Last Synchronization Status',
    loadingConfig: 'Loading configuration...',
  },
};

export function AdminDataSourcePanel() {
  const { language, refreshData, syncExternalApi } = useDgi();
  const copy = PANEL_COPY[language];

  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<DataSourceConfigView | null>(null);
  const [activeSource, setActiveSource] = useState<DashboardDataSourceMode>('database');
  const [apiName, setApiName] = useState('API Système Fiscal DGI');
  const [allowedHosts, setAllowedHosts] = useState('');
  const [declarationsApiUrl, setDeclarationsApiUrl] = useState('');
  const [structuresApiUrl, setStructuresApiUrl] = useState('');
  const [authType, setAuthType] = useState<ExternalApiAuthType>('none');
  const [authHeaderName, setAuthHeaderName] = useState('Authorization');
  const [authTokenInput, setAuthTokenInput] = useState('');
  const [clearAuthToken, setClearAuthToken] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [cacheTtlSeconds, setCacheTtlSeconds] = useState(60);

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    httpStatus?: number;
    latencyMs: number;
    count: number;
    sample: FiscalDeclaration[];
    error?: string;
  } | null>(null);

  const applyConfigToForm = useCallback((cfg: DataSourceConfigView) => {
    setConfig(cfg);
    setActiveSource(cfg.activeSource);
    setApiName(cfg.apiName);
    setAllowedHosts(cfg.allowedHosts);
    setDeclarationsApiUrl(cfg.declarationsApiUrl);
    setStructuresApiUrl(cfg.structuresApiUrl);
    setAuthType(cfg.authType);
    setAuthHeaderName(cfg.authHeaderName || 'Authorization');
    setCacheTtlSeconds(cfg.cacheTtlSeconds);
    setAuthTokenInput('');
    setClearAuthToken(false);
  }, []);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.getDataSourceConfig();
      applyConfigToForm(res.config);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erreur de chargement.',
      });
    } finally {
      setLoading(false);
    }
  }, [applyConfigToForm]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    setFeedback(null);
    try {
      const res = await apiClient.testDataSourceApi({
        allowedHosts,
        declarationsApiUrl,
        authType,
        authHeaderName,
        authToken: authTokenInput.trim() || undefined,
        clearAuthToken,
      });
      setTestResult(res);
    } catch (err) {
      setTestResult({
        ok: false,
        latencyMs: 0,
        count: 0,
        sample: [],
        error: err instanceof Error ? err.message : 'Test échoué.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await apiClient.saveDataSourceConfig({
        activeSource,
        apiName,
        allowedHosts,
        declarationsApiUrl,
        structuresApiUrl,
        authType,
        authHeaderName,
        authToken: authTokenInput.trim() || undefined,
        clearAuthToken,
        cacheTtlSeconds,
      });
      applyConfigToForm(res.config);
      await refreshData();
      if (res.syncError) {
        setFeedback({
          type: 'error',
          text: `Configuration enregistrée, mais la synchronisation API a échoué : ${res.syncError}`,
        });
      } else {
        setFeedback({
          type: 'success',
          text:
            activeSource === 'api'
              ? `Source API enregistrée et activée (${res.config.lastRecordCount} enregistrement(s)).`
              : 'Source Base de données activée et configuration enregistrée.',
        });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erreur lors de l’enregistrement.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    setFeedback(null);
    const res = await syncExternalApi();
    await loadConfig();
    if (res.ok) {
      setFeedback({
        type: 'success',
        text: `Synchronisation réussie : ${res.count ?? 0} enregistrement(s) chargé(s).`,
      });
    } else {
      setFeedback({
        type: 'error',
        text: res.error || 'Échec de synchronisation.',
      });
    }
    setSyncing(false);
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
        {copy.loadingConfig}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{copy.title}</span>
          </div>
          <p className="text-xs text-slate-600 max-w-3xl">{copy.subtitle}</p>
        </div>

        {config?.declarationsApiUrl && (
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSyncNow()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? copy.syncingBtn : copy.syncBtn}</span>
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-lg border text-sm flex items-start gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Source Mode Selector */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="text-xs font-semibold text-slate-700">{copy.activeModeTitle}</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setActiveSource('database')}
              className={`text-start p-4 rounded-xl border transition-colors cursor-pointer ${
                activeSource === 'database'
                  ? 'bg-emerald-50/70 border-emerald-500 ring-1 ring-emerald-500'
                  : 'bg-white border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Database className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>{copy.dbTitle}</span>
                </span>
                <span
                  className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                    activeSource === 'database' ? 'border-emerald-700 bg-emerald-700' : 'border-slate-300'
                  }`}
                >
                  {activeSource === 'database' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{copy.dbDesc}</p>
            </button>

            <button
              type="button"
              onClick={() => setActiveSource('api')}
              className={`text-start p-4 rounded-xl border transition-colors cursor-pointer ${
                activeSource === 'api'
                  ? 'bg-blue-50/70 border-blue-500 ring-1 ring-blue-500'
                  : 'bg-white border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Globe2 className="w-4 h-4 text-blue-700 shrink-0" />
                  <span>{copy.apiTitle}</span>
                </span>
                <span
                  className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                    activeSource === 'api' ? 'border-blue-700 bg-blue-700' : 'border-slate-300'
                  }`}
                >
                  {activeSource === 'api' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{copy.apiDesc}</p>
            </button>
          </div>
        </div>

        {/* External API Configuration Form */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h3 className="text-sm font-semibold text-slate-900">{copy.apiConfigTitle}</h3>
            {config?.lastSyncedAt && (
              <div className="text-xs text-slate-500 flex items-center gap-2">
                <span>{copy.lastSyncStatus} :</span>
                <span
                  className={`font-medium ${
                    config.lastSyncStatus === 'ok'
                      ? 'text-emerald-700'
                      : config.lastSyncStatus === 'error'
                        ? 'text-red-700'
                        : 'text-slate-600'
                  }`}
                >
                  {config.lastSyncMessage || config.lastSyncStatus}
                </span>
              </div>
            )}
          </div>

          {config && config.envAllowedHosts.length > 0 && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
              <span className="font-semibold">{copy.envHostsNotice}</span>{' '}
              <span className="font-mono">{config.envAllowedHosts.join(', ')}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="ds-api-name" className="block text-xs font-medium text-slate-700">
                {copy.apiNameLabel}
              </label>
              <input
                id="ds-api-name"
                type="text"
                value={apiName}
                onChange={(e) => setApiName(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ds-allowed-hosts" className="block text-xs font-medium text-slate-700">
                {copy.allowedHostsLabel}
              </label>
              <input
                id="ds-allowed-hosts"
                type="text"
                placeholder="api.impots.gov.dz, stats.dgi.dz"
                value={allowedHosts}
                onChange={(e) => setAllowedHosts(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg font-mono"
              />
              <p className="text-[11px] text-slate-500">{copy.allowedHostsHint}</p>
            </div>

            <div className="space-y-1 md:col-span-2">
              <label htmlFor="ds-decl-url" className="block text-xs font-medium text-slate-700">
                {copy.declUrlLabel}
              </label>
              <input
                id="ds-decl-url"
                type="url"
                placeholder={copy.declUrlPlaceholder}
                value={declarationsApiUrl}
                onChange={(e) => setDeclarationsApiUrl(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg font-mono"
              />
            </div>

            <div className="space-y-1 md:col-span-2">
              <label htmlFor="ds-struct-url" className="block text-xs font-medium text-slate-700">
                {copy.structUrlLabel}
              </label>
              <input
                id="ds-struct-url"
                type="url"
                placeholder={copy.structUrlPlaceholder}
                value={structuresApiUrl}
                onChange={(e) => setStructuresApiUrl(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg font-mono"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ds-auth-type" className="block text-xs font-medium text-slate-700">
                {copy.authTypeLabel}
              </label>
              <select
                id="ds-auth-type"
                value={authType}
                onChange={(e) => {
                  const next = e.target.value as ExternalApiAuthType;
                  setAuthType(next);
                  if (next === 'api_key' && authHeaderName === 'Authorization') {
                    setAuthHeaderName('X-API-Key');
                  } else if ((next === 'bearer' || next === 'basic') && authHeaderName === 'X-API-Key') {
                    setAuthHeaderName('Authorization');
                  }
                }}
                className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg"
              >
                <option value="none">{copy.authNone}</option>
                <option value="bearer">{copy.authBearer}</option>
                <option value="api_key">{copy.authApiKey}</option>
                <option value="basic">{copy.authBasic}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="ds-cache-ttl" className="block text-xs font-medium text-slate-700">
                {copy.cacheTtlLabel}
              </label>
              <input
                id="ds-cache-ttl"
                type="number"
                min={10}
                max={3600}
                value={cacheTtlSeconds}
                onChange={(e) => setCacheTtlSeconds(Number(e.target.value) || 60)}
                className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums"
              />
            </div>

            {authType !== 'none' && (
              <>
                <div className="space-y-1">
                  <label htmlFor="ds-auth-header" className="block text-xs font-medium text-slate-700">
                    {copy.authHeaderLabel}
                  </label>
                  <input
                    id="ds-auth-header"
                    type="text"
                    value={authHeaderName}
                    onChange={(e) => setAuthHeaderName(e.target.value)}
                    className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="ds-auth-token" className="block text-xs font-medium text-slate-700">
                      {copy.authTokenLabel}
                    </label>
                    {config?.hasAuthToken && !clearAuthToken && (
                      <span className="text-[11px] font-mono text-emerald-700 inline-flex items-center gap-1">
                        <KeyRound className="w-3 h-3" />
                        {config.authTokenHint}
                      </span>
                    )}
                  </div>
                  <div className="relative flex items-center">
                    <input
                      id="ds-auth-token"
                      type={showToken ? 'text' : 'password'}
                      autoComplete="off"
                      placeholder={
                        config?.hasAuthToken && !clearAuthToken
                          ? copy.authTokenPlaceholderKeep
                          : copy.authTokenPlaceholderNew
                      }
                      value={authTokenInput}
                      onChange={(e) => {
                        setAuthTokenInput(e.target.value);
                        if (e.target.value) setClearAuthToken(false);
                      }}
                      className="w-full h-9 ps-3 pe-10 text-sm bg-white border border-slate-300 rounded-lg font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowToken((v) => !v)}
                      className="absolute end-2.5 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                      aria-label={showToken ? 'Masquer' : 'Afficher'}
                    >
                      {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {config?.hasAuthToken && (
                    <button
                      type="button"
                      onClick={() => {
                        setClearAuthToken((prev) => !prev);
                        setAuthTokenInput('');
                      }}
                      className="text-[11px] text-red-600 hover:underline cursor-pointer"
                    >
                      {clearAuthToken ? 'Annuler la suppression du secret' : copy.clearTokenBtn}
                    </button>
                  )}
                  {config?.envApiKeyConfigured && (
                    <p className="text-[11px] text-slate-500">{copy.envKeyNotice}</p>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={testing || !declarationsApiUrl.trim()}
              onClick={() => void handleTest()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 text-amber-600" />
              <span>{testing ? copy.testingBtn : copy.testBtn}</span>
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? copy.savingBtn : copy.saveBtn}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Live Test Result Preview */}
      {testResult && (
        <div
          className={`rounded-xl border p-4 space-y-3 ${
            testResult.ok
              ? 'bg-emerald-50/50 border-emerald-200'
              : 'bg-red-50/50 border-red-200'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-700" />
              )}
              <span>{testResult.ok ? copy.testSuccessTitle : copy.testErrorTitle}</span>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-600">
              {testResult.httpStatus && <span>HTTP {testResult.httpStatus}</span>}
              <span>{testResult.latencyMs} ms</span>
              <span>{testResult.count} enreg.</span>
            </div>
          </div>

          {testResult.error && (
            <p className="text-xs text-red-700">{testResult.error}</p>
          )}

          {testResult.sample.length > 0 && (
            <div className="overflow-x-auto bg-white border border-slate-200 rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3 text-start font-medium">Période</th>
                    <th className="py-2 px-3 text-start font-medium">Structure</th>
                    <th className="py-2 px-3 text-start font-medium">DRI / DIW</th>
                    <th className="py-2 px-3 text-end font-medium">Pop. PM Réel</th>
                    <th className="py-2 px-3 text-end font-medium">Télédécl. PM Réel</th>
                    <th className="py-2 px-3 text-end font-medium">Télépaiem. PM Réel</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {testResult.sample.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2 px-3 font-mono tabular-nums">{row.period}</td>
                      <td className="py-2 px-3 font-medium text-slate-900">{row.unitName}</td>
                      <td className="py-2 px-3 text-slate-600">{row.driName} · {row.diwName}</td>
                      <td className="py-2 px-3 text-end font-mono tabular-nums">{formatInt(row.popPmReel)}</td>
                      <td className="py-2 px-3 text-end font-mono tabular-nums">{formatInt(row.telDeclPmReel)}</td>
                      <td className="py-2 px-3 text-end font-mono tabular-nums">{formatInt(row.telPaiePmReel)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* API Payload Contract Reference */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
        <h3 className="text-xs font-semibold text-slate-900">{copy.contractTitle}</h3>
        <p className="text-xs text-slate-600">{copy.contractDesc}</p>
        <pre className="p-3 bg-slate-900 text-slate-100 rounded-lg text-[11px] font-mono overflow-x-auto leading-relaxed">
{`{
  "declarations": [
    {
      "period": "2026-11",
      "unitCode": "CDI-16-01",
      "popPmReel": 4200, "popPmForfait": 850,
      "popPpReel": 9500, "popPpForfait": 18200,
      "telDeclPmReel": 4100, "telDeclPmForfait": 710,
      "telDeclPpReel": 8450, "telDeclPpForfait": 12400,
      "telPaiePmReel": 3980, "telPaiePmForfait": 640,
      "telPaiePpReel": 7800, "telPaiePpForfait": 10900,
      "status": "publie"
    }
  ]
}`}
        </pre>
      </div>

      {/* ASP.NET Core 6 MVC & SQL Server Full Download Box */}
      <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-sky-50 border border-emerald-200 rounded-xl p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center p-1.5 bg-emerald-600 text-white rounded-lg">
                <FileArchive className="w-4 h-4" />
              </span>
              <h3 className="text-sm font-bold text-slate-900">
                {language === 'ar'
                  ? 'الحزمة الكاملة ASP.NET Core 6.0 MVC و SQL Server 2022'
                  : language === 'en'
                    ? 'Full ASP.NET Core 6.0 MVC & SQL Server 2022 Package'
                    : 'Package Complet ASP.NET Core 6.0 MVC & SQL Server 2022'}
              </h3>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              {language === 'ar' ? (
                <>
                  النسخة الكاملة مع القائمة الجانبية (Sidebar)، خريطة الـ 58 ولاية، إدخال البيانات، إدارة المستخدمين والصلاحيات (RBAC)، بطاقة الملخص الإحصائي، إعادة تعيين كلمة المرور من طرف المسؤول، المراسلة الداخلية، وجميع حسابات الاختبار المجهزة مسبقاً (<code className="font-mono text-emerald-800">admin@dgi.dz</code>، <code className="font-mono text-emerald-800">dg@dgi.dz</code>، <code className="font-mono text-emerald-800">agent@dgi.dz</code>).
                </>
              ) : language === 'en' ? (
                <>
                  Complete release featuring responsive Sidebar, 58 Wilayas Map, Statistical Data Entry, User Management &amp; RBAC, Visual Summary Card, Admin Password Reset, Internal Messaging, and all pre-seeded test accounts (<code className="font-mono text-emerald-800">admin@dgi.dz</code>, <code className="font-mono text-emerald-800">dg@dgi.dz</code>, <code className="font-mono text-emerald-800">agent@dgi.dz</code>).
                </>
              ) : (
                <>
                  Version complète avec Sidebar responsive, Carte 58 Wilayas, Saisie Statistique, Gestion des Utilisateurs &amp; RBAC, Carte récapitulative (Summary Card), Réinitialisation mot de passe administrateur, Messagerie interne, et tous les comptes de test seedés (<code className="font-mono text-emerald-800">admin@dgi.dz</code>, <code className="font-mono text-emerald-800">dg@dgi.dz</code>, <code className="font-mono text-emerald-800">agent@dgi.dz</code>).
                </>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="/downloads/DgiAlgerie_AspNetCore6_SqlServer.zip"
              download="DgiAlgerie_AspNetCore6_SqlServer.zip"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {language === 'ar'
                ? 'تحميل المشروع الكامل (.ZIP)'
                : language === 'en'
                  ? 'Download Solution (.ZIP)'
                  : 'Télécharger la Solution (.ZIP)'}
            </a>
            <a
              href="/downloads/DgiAlgerie_SqlServer_Full.sql"
              download="DgiAlgerie_SqlServer_Full.sql"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {language === 'ar'
                ? 'تحميل سكربت SQL Server (.SQL)'
                : language === 'en'
                  ? 'Download SQL Script (.SQL)'
                  : 'Script SQL Server (.SQL)'}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
