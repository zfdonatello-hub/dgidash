import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  MessageSquare,
  Printer,
  Save,
  Upload,
} from 'lucide-react';
import { ImportDeclarationsModal } from './ImportDeclarationsModal';
import { PrintPreviewModal } from './PrintPreviewModal';
import { useDgi } from '../context/DgiContext';
import { apiClient } from '../lib/apiClient';
import { exportDeclarationsToExcel } from '../lib/excelExport';
import { exportDeclarationsTableToPdf } from '../lib/pdfExport';
import {
  EMPTY_METRICS,
  formatInt,
  formatPct,
  formatPeriod,
  formatUnitTypeLabel,
  safeRate,
} from '../lib/kpi';
import type { FiscalDeclaration, FiscalMetrics } from '../types/dgi';

const PERIOD_OPTIONS = [
  '2027-01',
  '2026-12',
  '2026-11',
  '2026-10',
  '2026-09',
  '2026-08',
  '2026-07',
];

export function AgentEntryView() {
  const { profile, setActiveWorkspace, unreadMessagesCount, dris, diws, units, declarations, searchFocus, refreshData, locDri, locDiw, locUnit, language, t } =
    useDgi();

  const [period, setPeriod] = useState<string>('2026-11');
  const [selectedDriId, setSelectedDriId] = useState<string>('');
  const [selectedDiwId, setSelectedDiwId] = useState<string>('');
  const [selectedUnitId, setSelectedUnitId] = useState<string>('');

  useEffect(() => {
    if (!searchFocus || searchFocus.workspace !== 'agent') return;
    if (searchFocus.period) setPeriod(searchFocus.period);
    if (searchFocus.driId) setSelectedDriId(searchFocus.driId);
    if (searchFocus.diwId) setSelectedDiwId(searchFocus.diwId);
    if (searchFocus.unitId) setSelectedUnitId(searchFocus.unitId);
  }, [searchFocus]);

  const [metrics, setMetrics] = useState<FiscalMetrics>(EMPTY_METRICS);
  const [observations, setObservations] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [importModalOpen, setImportModalOpen] = useState<boolean>(false);
  const [printModalOpen, setPrintModalOpen] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const pendingImportRef = useRef<{
    period: string;
    unitId: string;
    metrics: FiscalMetrics;
    observations: string;
  } | null>(null);

  const periodOptions = useMemo(() => {
    const set = new Set<string>(PERIOD_OPTIONS);
    if (period) set.add(period);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [period]);

  const authorizedUnits = useMemo(() => {
    if (!profile) return [];
    let list = units.filter((u) => u.active);
    if (profile.unitId) list = list.filter((u) => u.id === profile.unitId);
    else if (profile.diwId) list = list.filter((u) => u.diwId === profile.diwId);
    else if (profile.driId) list = list.filter((u) => u.driId === profile.driId);
    return list;
  }, [units, profile]);

  const availableDris = useMemo(() => {
    if (!profile) return [];
    if (profile.driId) return dris.filter((d) => d.id === profile.driId);
    return dris.filter((d) => d.active);
  }, [dris, profile]);

  const availableDiws = useMemo(() => {
    if (!profile) return [];
    let list = diws.filter((w) => w.active);
    if (profile.diwId) list = list.filter((w) => w.id === profile.diwId);
    else if (selectedDriId) list = list.filter((w) => w.driId === selectedDriId);
    return list;
  }, [diws, profile, selectedDriId]);

  const availableUnits = useMemo(() => {
    if (!profile) return [];
    let list = units.filter((u) => u.active);
    if (profile.unitId) list = list.filter((u) => u.id === profile.unitId);
    else if (selectedDiwId) list = list.filter((u) => u.diwId === selectedDiwId);
    else if (selectedDriId) list = list.filter((u) => u.driId === selectedDriId);
    return list;
  }, [units, profile, selectedDriId, selectedDiwId]);

  // Auto-select initial DRI / DIW / Unit cleanly
  useEffect(() => {
    if (!selectedDriId && availableDris.length > 0) {
      setSelectedDriId(availableDris[0].id);
    }
  }, [availableDris, selectedDriId]);

  useEffect(() => {
    if (availableDiws.length === 0) {
      if (selectedDiwId !== '') setSelectedDiwId('');
    } else if (!availableDiws.some((w) => w.id === selectedDiwId)) {
      setSelectedDiwId(availableDiws[0].id);
    }
  }, [availableDiws, selectedDiwId]);

  useEffect(() => {
    if (availableUnits.length === 0) {
      if (selectedUnitId !== '') setSelectedUnitId('');
    } else if (!availableUnits.some((u) => u.id === selectedUnitId)) {
      setSelectedUnitId(availableUnits[0].id);
    }
  }, [availableUnits, selectedUnitId]);

  const activeUnit = useMemo(
    () => units.find((u) => u.id === selectedUnitId) ?? null,
    [units, selectedUnitId],
  );

  const existingDeclaration: FiscalDeclaration | null = useMemo(() => {
    if (!selectedUnitId || !period) return null;
    return declarations.find((d) => d.unitId === selectedUnitId && d.period === period) ?? null;
  }, [declarations, selectedUnitId, period]);

  // Populate form when switching unit or period
  useEffect(() => {
    const pending = pendingImportRef.current;
    if (pending && pending.period === period && pending.unitId === selectedUnitId) {
      setMetrics(pending.metrics);
      setObservations(pending.observations);
      pendingImportRef.current = null;
      return;
    }
    setFeedback(null);
    if (existingDeclaration) {
      setMetrics({
        popPmReel: existingDeclaration.popPmReel,
        popPmForfait: existingDeclaration.popPmForfait,
        popPpReel: existingDeclaration.popPpReel,
        popPpForfait: existingDeclaration.popPpForfait,
        telDeclPmReel: existingDeclaration.telDeclPmReel,
        telDeclPmForfait: existingDeclaration.telDeclPmForfait,
        telDeclPpReel: existingDeclaration.telDeclPpReel,
        telDeclPpForfait: existingDeclaration.telDeclPpForfait,
        telPaiePmReel: existingDeclaration.telPaiePmReel,
        telPaiePmForfait: existingDeclaration.telPaiePmForfait,
        telPaiePpReel: existingDeclaration.telPaiePpReel,
        telPaiePpForfait: existingDeclaration.telPaiePpForfait,
      });
      setObservations(existingDeclaration.observations || '');
    } else {
      setMetrics(EMPTY_METRICS);
      setObservations('');
    }
  }, [existingDeclaration?.id, selectedUnitId, period]);

  const handleNumberChange = (field: keyof FiscalMetrics, rawValue: string) => {
    const parsed = rawValue === '' ? 0 : Math.max(0, Math.min(10000000, parseInt(rawValue, 10) || 0));
    setMetrics((prev) => ({ ...prev, [field]: parsed }));
  };

  const totals = useMemo(() => {
    const popTotal = metrics.popPmReel + metrics.popPmForfait + metrics.popPpReel + metrics.popPpForfait;
    const declTotal =
      metrics.telDeclPmReel + metrics.telDeclPmForfait + metrics.telDeclPpReel + metrics.telDeclPpForfait;
    const paieTotal =
      metrics.telPaiePmReel + metrics.telPaiePmForfait + metrics.telPaiePpReel + metrics.telPaiePpForfait;
    return {
      popTotal,
      declTotal,
      paieTotal,
      declRate: safeRate(declTotal, popTotal),
      paieRate: safeRate(paieTotal, popTotal),
    };
  }, [metrics]);

  const coherenceWarnings = useMemo(() => {
    const warns: string[] = [];
    if (metrics.telDeclPmReel > metrics.popPmReel)
      warns.push(t('warnDeclPmReel'));
    if (metrics.telDeclPmForfait > metrics.popPmForfait)
      warns.push(t('warnDeclPmForfait'));
    if (metrics.telDeclPpReel > metrics.popPpReel)
      warns.push(t('warnDeclPpReel'));
    if (metrics.telDeclPpForfait > metrics.popPpForfait)
      warns.push(t('warnDeclPpForfait'));
    if (metrics.telPaiePmReel > metrics.popPmReel || metrics.telPaiePpReel > metrics.popPpReel)
      warns.push(t('warnPaieExceeds'));
    return warns;
  }, [metrics, t]);

  const handleSave = async () => {
    if (!profile || !activeUnit) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await apiClient.saveDeclaration({
        period,
        unitId: activeUnit.id,
        metrics,
        observations,
        targetStatus: 'publie',
      });
      await refreshData();
      setFeedback({
        type: 'success',
        text: `${t('recordedRealtime')} : ${locUnit(activeUnit)} (${formatPeriod(period, language)})`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erreur',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectExisting = (decl: FiscalDeclaration) => {
    setPeriod(decl.period);
    setSelectedDriId(decl.driId);
    setSelectedDiwId(decl.diwId);
    setSelectedUnitId(decl.unitId);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t('agentTitle')}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {t('agentSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {profile?.role === 'agent' && (
            <button
              type="button"
              onClick={() => setActiveWorkspace('messages')}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/80 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span>
                {language === 'ar'
                  ? 'مراسلة المسؤول'
                  : language === 'en'
                    ? 'Message Admin'
                    : 'Écrire à l’Administrateur'}
              </span>
              {unreadMessagesCount > 0 && (
                <span className="font-mono tabular-nums text-xs font-bold">
                  ({unreadMessagesCount})
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-4 h-4 text-emerald-700" />
            {t('importFile')}
          </button>
        </div>
      </div>

      {/* Territory & Period Selection Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="agent-period" className="text-xs font-medium text-slate-600">
              {t('declarationPeriod')}
            </label>
            <select
              id="agent-period"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 cursor-pointer"
            >
              {periodOptions.map((p) => (
                <option key={p} value={p}>
                  {formatPeriod(p, language)} ({p})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="agent-dri" className="text-xs font-medium text-slate-600">
              {t('dri')}
            </label>
            <select
              id="agent-dri"
              value={selectedDriId}
              onChange={(e) => setSelectedDriId(e.target.value)}
              className="h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 cursor-pointer"
            >
              {availableDris.map((dri) => (
                <option key={dri.id} value={dri.id}>
                  {locDri(dri)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="agent-diw" className="text-xs font-medium text-slate-600">
              {t('diw')}
            </label>
            <select
              id="agent-diw"
              value={selectedDiwId}
              onChange={(e) => setSelectedDiwId(e.target.value)}
              className="h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 cursor-pointer"
            >
              {availableDiws.length === 0 ? (
                <option value="">{t('noDiwAvailable')}</option>
              ) : (
                availableDiws.map((diw) => (
                  <option key={diw.id} value={diw.id}>
                    {diw.wilayaCode} · {locDiw(diw)}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="agent-unit" className="text-xs font-medium text-slate-600">
              {t('structureType')}
            </label>
            <select
              id="agent-unit"
              value={selectedUnitId}
              onChange={(e) => setSelectedUnitId(e.target.value)}
              className="h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 cursor-pointer"
            >
              {availableUnits.length === 0 ? (
                <option value="">{t('noStructureAvailable')}</option>
              ) : (
                availableUnits.map((unit) => {
                  const locU = locUnit(unit);
                  return (
                    <option key={unit.id} value={unit.id}>
                      {unit.sviName
                        ? `${locU} · ${unit.sviName} (${formatUnitTypeLabel(unit.type, unit.sviSubType, language)})`
                        : `${locU} (${formatUnitTypeLabel(unit.type, unit.sviSubType, language)})`}
                    </option>
                  );
                })
              )}
            </select>
          </div>
        </div>

        {activeUnit && (
          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-900">{locUnit(activeUnit)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatUnitTypeLabel(activeUnit.type, activeUnit.sviSubType, language)}</span>
              {activeUnit.sviName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{activeUnit.sviName}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{locDiw({ name: activeUnit.diwName, wilayaCode: diws.find(w => w.id === activeUnit.diwId)?.wilayaCode || '' })}</span>
              <span aria-hidden="true">·</span>
              <span>{locDri({ name: activeUnit.driName, region: '' })}</span>
            </div>
            <div>
              {existingDeclaration ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {t('recordedRealtime')}
                </span>
              ) : (
                <span className="text-slate-500">{t('newEntryForPeriod')} {formatPeriod(period, language)}</span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 3x4 Matrix Entry Form */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {t('entryMatrixTitle')} — {formatPeriod(period, language)}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('entryMatrixSubtitle')}
            </p>
          </div>
          <div className="flex items-center gap-5 text-xs font-mono tabular-nums">
            <span>
              {t('rateDecl')} : <strong className="text-emerald-700">{formatPct(totals.declRate)}</strong>
            </span>
            <span>
              {t('ratePaie')} : <strong className="text-slate-900">{formatPct(totals.paieRate)}</strong>
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse rtl:text-right">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                <th className="py-3 px-4 min-w-[210px]">{t('fiscalIndicator')}</th>
                <th className="py-3 px-3 text-right rtl:text-left">{t('pmReel')}</th>
                <th className="py-3 px-3 text-right rtl:text-left">{t('pmForfait')}</th>
                <th className="py-3 px-3 text-right rtl:text-left">{t('ppReel')}</th>
                <th className="py-3 px-3 text-right rtl:text-left">{t('ppForfait')}</th>
                <th className="py-3 px-4 text-right rtl:text-left">{t('total')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {/* Row 1: Population Fiscale */}
              <tr>
                <td className="py-4 px-4">
                  <div className="font-semibold text-slate-900">{t('rowPopFiscal')}</div>
                  <div className="text-xs text-slate-500">{t('subPopFiscal')}</div>
                </td>
                {(['popPmReel', 'popPmForfait', 'popPpReel', 'popPpForfait'] as const).map((field) => (
                  <td key={field} className="py-3 px-3 text-right rtl:text-left">
                    <input
                      type="number"
                      min={0}
                      max={10000000}
                      disabled={!activeUnit}
                      value={metrics[field]}
                      onChange={(e) => handleNumberChange(field, e.target.value)}
                      className="w-28 h-10 px-3 text-right rtl:text-left font-mono tabular-nums text-sm bg-white border border-slate-300 rounded-lg text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </td>
                ))}
                <td className="py-4 px-4 text-right rtl:text-left font-mono tabular-nums font-bold text-slate-900">
                  {formatInt(totals.popTotal)}
                </td>
              </tr>

              {/* Row 2: Télédéclarations */}
              <tr>
                <td className="py-4 px-4">
                  <div className="font-semibold text-slate-900">{t('rowTelDecl')}</div>
                  <div className="text-xs text-slate-500">{t('subTelDecl')}</div>
                </td>
                {(['telDeclPmReel', 'telDeclPmForfait', 'telDeclPpReel', 'telDeclPpForfait'] as const).map(
                  (field) => (
                    <td key={field} className="py-3 px-3 text-right rtl:text-left">
                      <input
                        type="number"
                        min={0}
                        max={10000000}
                        disabled={!activeUnit}
                        value={metrics[field]}
                        onChange={(e) => handleNumberChange(field, e.target.value)}
                        className="w-28 h-10 px-3 text-right rtl:text-left font-mono tabular-nums text-sm bg-white border border-slate-300 rounded-lg text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </td>
                  ),
                )}
                <td className="py-4 px-4 text-right rtl:text-left font-mono tabular-nums">
                  <div className="font-bold text-emerald-700">{formatInt(totals.declTotal)}</div>
                  <div className="text-xs text-slate-500">{formatPct(totals.declRate)}</div>
                </td>
              </tr>

              {/* Row 3: Télépaiements */}
              <tr>
                <td className="py-4 px-4">
                  <div className="font-semibold text-slate-900">{t('rowTelPaie')}</div>
                  <div className="text-xs text-slate-500">{t('subTelPaie')}</div>
                </td>
                {(['telPaiePmReel', 'telPaiePmForfait', 'telPaiePpReel', 'telPaiePpForfait'] as const).map(
                  (field) => (
                    <td key={field} className="py-3 px-3 text-right rtl:text-left">
                      <input
                        type="number"
                        min={0}
                        max={10000000}
                        disabled={!activeUnit}
                        value={metrics[field]}
                        onChange={(e) => handleNumberChange(field, e.target.value)}
                        className="w-28 h-10 px-3 text-right rtl:text-left font-mono tabular-nums text-sm bg-white border border-slate-300 rounded-lg text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </td>
                  ),
                )}
                <td className="py-4 px-4 text-right rtl:text-left font-mono tabular-nums">
                  <div className="font-bold text-slate-900">{formatInt(totals.paieTotal)}</div>
                  <div className="text-xs text-slate-500">{formatPct(totals.paieRate)}</div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="p-5 border-t border-slate-200 space-y-4">
          {coherenceWarnings.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <ul className="space-y-1 list-disc list-inside">
                {coherenceWarnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <label htmlFor="agent-obs" className="block text-xs font-medium text-slate-600 mb-1.5">
              {t('observationsOptional')}
            </label>
            <textarea
              id="agent-obs"
              rows={2}
              maxLength={500}
              disabled={!activeUnit}
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              placeholder={t('observationsPlaceholder')}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 disabled:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          {feedback && (
            <div
              className={`p-3 rounded-lg border text-xs ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              disabled={!activeUnit || submitting}
              onClick={handleSave}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {submitting ? t('saving') : t('saveData')}
            </button>
          </div>
        </div>
      </div>

      {/* Recent Submissions History */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {t('historyTitle')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('historySubtitle')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportDeclarationsToExcel(declarations, 'dgi-saisies-agent', 'Saisies Déclarations')}
              disabled={declarations.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/80 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              {t('exportExcel')}
            </button>
            <button
              type="button"
              onClick={() =>
                void exportDeclarationsTableToPdf(declarations, {
                  filename: 'dgi-saisies-agent',
                  title: 'Historique des Saisies Fiscales',
                  subtitle: `${declarations.length} declarations`,
                  language,
                })
              }
              disabled={declarations.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              {t('exportPdf')}
            </button>
            <button
              type="button"
              onClick={() => setPrintModalOpen(true)}
              disabled={declarations.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              {t('printReport')}
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse rtl:text-right">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                <th className="py-3 px-4">{t('period')}</th>
                <th className="py-3 px-4">{t('entityStructure')}</th>
                <th className="py-3 px-4 text-right rtl:text-left">{t('popFiscalShort')}</th>
                <th className="py-3 px-4 text-right rtl:text-left">{t('telDecl')}</th>
                <th className="py-3 px-4 text-right rtl:text-left">{t('telPaie')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {declarations.slice(0, 20).map((d) => {
                const pop = d.popPmReel + d.popPmForfait + d.popPpReel + d.popPpForfait;
                const decl = d.telDeclPmReel + d.telDeclPmForfait + d.telDeclPpReel + d.telDeclPpForfait;
                const paie = d.telPaiePmReel + d.telPaiePmForfait + d.telPaiePpReel + d.telPaiePpForfait;
                const unitObj = units.find(u => u.id === d.unitId);
                const locUName = locUnit({ name: d.unitName, type: d.unitType, sviName: unitObj?.sviName });
                const locDiwName = locDiw({ name: d.diwName, wilayaCode: unitObj ? diws.find(w => w.id === unitObj.diwId)?.wilayaCode || '' : '' });
                return (
                  <tr
                    key={d.id}
                    onClick={() => handleSelectExisting(d)}
                    className="cursor-pointer hover:bg-slate-50 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">{formatPeriod(d.period, language)}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{locUName}</div>
                      <div className="text-xs text-slate-500">
                        {formatUnitTypeLabel(d.unitType, d.sviSubType, language)} · {locDiwName}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right rtl:text-left font-mono tabular-nums text-slate-900">
                      {formatInt(pop)}
                    </td>
                    <td className="py-3 px-4 text-right rtl:text-left font-mono tabular-nums text-emerald-700">
                      {formatInt(decl)} ({formatPct(safeRate(decl, pop))})
                    </td>
                    <td className="py-3 px-4 text-right rtl:text-left font-mono tabular-nums text-slate-800">
                      {formatInt(paie)} ({formatPct(safeRate(paie, pop))})
                    </td>
                  </tr>
                );
              })}
              {declarations.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                    {t('noSubmissions')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ImportDeclarationsModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        defaultPeriod={period}
        activeUnit={activeUnit}
        availableUnits={authorizedUnits}
        currentMetrics={metrics}
        currentObservations={observations}
        onApplySingleRow={({ period: importedPeriod, unit, metrics: importedMetrics, observations: importedObs }) => {
          pendingImportRef.current = {
            period: importedPeriod,
            unitId: unit.id,
            metrics: importedMetrics,
            observations: importedObs,
          };
          setPeriod(importedPeriod);
          setSelectedDriId(unit.driId);
          setSelectedDiwId(unit.diwId);
          setSelectedUnitId(unit.id);
          setMetrics(importedMetrics);
          setObservations(importedObs);
          setFeedback({
            type: 'success',
            text: `${t('applyFormBtn')} : ${locUnit(unit)} (${formatPeriod(importedPeriod, language)}).`,
          });
        }}
        onBatchImported={async (summary) => {
          await refreshData();
          setFeedback({ type: 'success', text: summary });
        }}
      />

      <PrintPreviewModal
        open={printModalOpen}
        onClose={() => setPrintModalOpen(false)}
        title={t('historyTitle')}
        subtitle={`${declarations.length} ${t('linesCount')}`}
        pdfTitle="Historique des Saisies Fiscales"
        pdfSubtitle={`${declarations.length} declarations`}
        pdfFilename="dgi-saisies-agent"
        defaultOrientation="landscape"
        columns={[
          { header: t('period'), width: 24 },
          { header: t('entityStructure') },
          { header: t('popFiscalShort'), align: 'right', width: 26 },
          { header: t('telDecl'), align: 'right', width: 26 },
          { header: t('declRate'), align: 'right', width: 22, highlight: true },
          { header: t('telPaie'), align: 'right', width: 26 },
          { header: t('paieRate'), align: 'right', width: 22, highlight: true },
        ]}
        pdfColumns={
          language === 'ar'
            ? [
                { header: 'Periode', width: 24 },
                { header: 'Structure' },
                { header: 'Pop. Fiscale', align: 'right', width: 26 },
                { header: 'Teledecl.', align: 'right', width: 26 },
                { header: 'Taux Decl.', align: 'right', width: 22, highlight: true },
                { header: 'Telepaie.', align: 'right', width: 26 },
                { header: 'Taux Paie.', align: 'right', width: 22, highlight: true },
              ]
            : undefined
        }
        rows={declarations.map((d) => {
          const pop = d.popPmReel + d.popPmForfait + d.popPpReel + d.popPpForfait;
          const decl = d.telDeclPmReel + d.telDeclPmForfait + d.telDeclPpReel + d.telDeclPpForfait;
          const paie = d.telPaiePmReel + d.telPaiePmForfait + d.telPaiePpReel + d.telPaiePpForfait;
          const unitObj = units.find((u) => u.id === d.unitId);
          const locUName = locUnit({ name: d.unitName, type: d.unitType, sviName: unitObj?.sviName });
          const locDiwName = locDiw({
            name: d.diwName,
            wilayaCode: unitObj ? diws.find((w) => w.id === unitObj.diwId)?.wilayaCode || '' : '',
          });
          return {
            id: d.id,
            cells: [
              formatPeriod(d.period, language),
              locUName,
              formatInt(pop),
              formatInt(decl),
              formatPct(safeRate(decl, pop)),
              formatInt(paie),
              formatPct(safeRate(paie, pop)),
            ],
            subtexts: [undefined, `${formatUnitTypeLabel(d.unitType, d.sviSubType, language)} · ${locDiwName}`],
            pdfCells:
              language === 'ar'
                ? [
                    d.period,
                    `${d.unitName}\n${d.unitType} | ${d.diwName}`,
                    formatInt(pop),
                    formatInt(decl),
                    formatPct(safeRate(decl, pop)),
                    formatInt(paie),
                    formatPct(safeRate(paie, pop)),
                  ]
                : undefined,
          };
        })}
      />
    </div>
  );
}
