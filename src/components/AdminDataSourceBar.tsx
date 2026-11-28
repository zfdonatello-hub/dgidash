import { useState } from 'react';
import {
  AlertTriangle,
  Database,
  Globe2,
  RefreshCw,
  Settings2,
} from 'lucide-react';
import { useDgi } from '../context/DgiContext';
import type { Language } from '../lib/i18n';
import type { DashboardDataSourceMode } from '../types/dgi';

const BAR_COPY: Record<
  Language,
  {
    adminOnlyBadge: string;
    sourceLabel: string;
    dbOption: string;
    apiOption: string;
    configureApi: string;
    syncApi: string;
    syncing: string;
    recordsLabel: string;
    lastSyncLabel: string;
    neverSynced: string;
    fallbackToDb: string;
    cacheTag: string;
  }
> = {
  fr: {
    adminOnlyBadge: 'Option Administrateur',
    sourceLabel: 'Source du tableau de bord',
    dbOption: 'Base de données (Agents)',
    apiOption: 'APIs externes',
    configureApi: 'Configurer API',
    syncApi: 'Actualiser API',
    syncing: 'Synchronisation...',
    recordsLabel: 'enregistrements',
    lastSyncLabel: 'Synchro',
    neverSynced: 'Jamais synchronisée',
    fallbackToDb: 'Basculer vers Base de données',
    cacheTag: 'Cache',
  },
  ar: {
    adminOnlyBadge: 'خيار خاص بالمسؤول',
    sourceLabel: 'مصدر بيانات لوحة القيادة',
    dbOption: 'قاعدة البيانات (الأعوان)',
    apiOption: 'واجهات برمجة التطبيقات (API)',
    configureApi: 'إعداد API',
    syncApi: 'تحديث API',
    syncing: 'جاري المزامنة...',
    recordsLabel: 'سجل',
    lastSyncLabel: 'آخر مزامنة',
    neverSynced: 'لم تتم المزامنة بعد',
    fallbackToDb: 'العودة إلى قاعدة البيانات',
    cacheTag: 'مخزن مؤقت',
  },
  en: {
    adminOnlyBadge: 'Admin Only',
    sourceLabel: 'Dashboard Data Source',
    dbOption: 'Database (Agent Entries)',
    apiOption: 'External APIs',
    configureApi: 'Configure API',
    syncApi: 'Sync API',
    syncing: 'Syncing...',
    recordsLabel: 'records',
    lastSyncLabel: 'Synced',
    neverSynced: 'Not synced yet',
    fallbackToDb: 'Switch to Database',
    cacheTag: 'Cached',
  },
};

export function AdminDataSourceBar() {
  const {
    profile,
    language,
    dataSourceMeta,
    switchingDataSource,
    switchDataSource,
    syncExternalApi,
    navigateWithSearchFocus,
  } = useDgi();

  const [actionError, setActionError] = useState<{ text: string; needsConfig?: boolean } | null>(null);

  if (!profile || profile.role !== 'admin') return null;

  const copy = BAR_COPY[language];
  const activeSource: DashboardDataSourceMode = dataSourceMeta?.activeSource ?? 'database';

  const handleSwitch = async (mode: DashboardDataSourceMode) => {
    if (switchingDataSource || mode === activeSource) return;
    setActionError(null);
    const res = await switchDataSource(mode);
    if (!res.ok) {
      setActionError({
        text: res.error || 'Impossible de basculer la source.',
        needsConfig: res.needsConfig,
      });
    } else if (res.syncError) {
      setActionError({ text: res.syncError, needsConfig: true });
    }
  };

  const handleSync = async () => {
    if (switchingDataSource) return;
    setActionError(null);
    const res = await syncExternalApi();
    if (!res.ok && res.error) {
      setActionError({ text: res.error, needsConfig: true });
    }
  };

  const openApiSettings = () => {
    navigateWithSearchFocus({ workspace: 'admin', adminTab: 'datasource' });
  };

  const syncedTime = dataSourceMeta?.lastSyncedAt
    ? new Date(dataSourceMeta.lastSyncedAt).toLocaleTimeString(
        language === 'ar' ? 'ar-DZ' : language === 'en' ? 'en-US' : 'fr-DZ',
        { hour: '2-digit', minute: '2-digit', second: '2-digit' },
      )
    : null;

  const activeCount =
    activeSource === 'api'
      ? (dataSourceMeta?.apiRecordCount ?? 0)
      : (dataSourceMeta?.dbRecordCount ?? 0);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:px-4 space-y-2.5 no-print">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-900">{copy.sourceLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{copy.adminOnlyBadge}</span>
          </div>

          <div
            role="group"
            aria-label={copy.sourceLabel}
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              disabled={switchingDataSource}
              onClick={() => void handleSwitch('database')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 ${
                activeSource === 'database'
                  ? 'bg-white text-emerald-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Database className="w-3.5 h-3.5 shrink-0" />
              <span>{copy.dbOption}</span>
            </button>

            <button
              type="button"
              disabled={switchingDataSource}
              onClick={() => void handleSwitch('api')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 ${
                activeSource === 'api'
                  ? 'bg-white text-blue-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Globe2 className="w-3.5 h-3.5 shrink-0" />
              <span>{copy.apiOption}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {activeCount} {copy.recordsLabel}
            </span>
            {activeSource === 'api' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-[180px]">
                  {dataSourceMeta?.apiName || copy.apiOption}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-slate-500">
                  {syncedTime ? `${copy.lastSyncLabel} ${syncedTime}` : copy.neverSynced}
                </span>
                {dataSourceMeta?.fromCache && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-500">{copy.cacheTag}</span>
                  </>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeSource === 'api' && (
              <button
                type="button"
                disabled={switchingDataSource}
                onClick={() => void handleSync()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${switchingDataSource ? 'animate-spin' : ''}`} />
                <span>{switchingDataSource ? copy.syncing : copy.syncApi}</span>
              </button>
            )}

            <button
              type="button"
              onClick={openApiSettings}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5 text-slate-500" />
              <span>{copy.configureApi}</span>
            </button>
          </div>
        </div>
      </div>

      {(actionError || (activeSource === 'api' && dataSourceMeta?.lastSyncStatus === 'error')) && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span className="break-words">
              {actionError?.text || dataSourceMeta?.lastSyncMessage}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openApiSettings}
              className="px-2.5 py-1 font-medium text-amber-900 bg-white border border-amber-300 hover:bg-amber-100 rounded-md whitespace-nowrap cursor-pointer"
            >
              {copy.configureApi}
            </button>
            {activeSource === 'api' && (
              <button
                type="button"
                disabled={switchingDataSource}
                onClick={() => void handleSwitch('database')}
                className="px-2.5 py-1 font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-md whitespace-nowrap cursor-pointer"
              >
                {copy.fallbackToDb}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
