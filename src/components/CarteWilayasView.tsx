import { useMemo, useRef, useState } from 'react';
import { Download, FileSpreadsheet, FileText, FilterX, Printer } from 'lucide-react';
import { useDgi } from '../context/DgiContext';
import { exportDeclarationsToExcel } from '../lib/excelExport';
import { exportDeclarationsTableToPdf } from '../lib/pdfExport';
import {
  computeKpis,
  exportDeclarationsToCsv,
  formatInt,
  formatPct,
  formatPeriod,
  formatUnitTypeLabel,
  safeRate,
} from '../lib/kpi';
import type { Diw, FiscalDeclaration } from '../types/dgi';
import { AlgeriaWilayaMap } from './AlgeriaWilayaMap';
import { PrintPreviewModal } from './PrintPreviewModal';

type StructureFilter = 'ALL' | 'CDI' | 'CPI' | 'SVI_ALL' | 'SVI_RECETTE' | 'SVI_INSPECTION';

export function CarteWilayasView() {
  const { dris, diws, units, declarations, dataLoading, seeding, locDri, locDiw, locUnit, language, t } =
    useDgi();

  const availablePeriods = useMemo(() => {
    const set = new Set<string>(declarations.map((d) => d.period));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [declarations]);

  const [selectedPeriod, setSelectedPeriod] = useState<string>('LATEST');
  const [selectedDriId, setSelectedDriId] = useState<string>('ALL');
  const [selectedDiwId, setSelectedDiwId] = useState<string>('ALL');
  const [structureFilter, setStructureFilter] = useState<StructureFilter>('ALL');
  const [page, setPage] = useState<number>(1);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);
  const [printModalOpen, setPrintModalOpen] = useState<boolean>(false);
  const mapSnapshotRef = useRef<HTMLDivElement>(null);
  const PAGE_SIZE = 40;

  const effectivePeriod =
    selectedPeriod === 'LATEST' ? (availablePeriods[0] ?? '2026-11') : selectedPeriod;

  const matchesStructureFilter = (d: FiscalDeclaration) => {
    if (structureFilter === 'ALL') return true;
    if (structureFilter === 'CDI') return d.unitType === 'CDI';
    if (structureFilter === 'CPI') return d.unitType === 'CPI';
    if (structureFilter === 'SVI_ALL') return d.unitType === 'SVI';
    if (structureFilter === 'SVI_RECETTE') return d.unitType === 'SVI' && d.sviSubType === 'RECETTE';
    if (structureFilter === 'SVI_INSPECTION') return d.unitType === 'SVI' && d.sviSubType === 'INSPECTION';
    return true;
  };

  const mapDeclarations = useMemo(() => {
    return declarations.filter((d) => {
      if (effectivePeriod !== 'ALL' && d.period !== effectivePeriod) return false;
      if (!matchesStructureFilter(d)) return false;
      return true;
    });
  }, [declarations, effectivePeriod, structureFilter]);

  const scopedDeclarations = useMemo(() => {
    return mapDeclarations.filter((d) => {
      if (selectedDriId !== 'ALL' && d.driId !== selectedDriId) return false;
      if (selectedDiwId !== 'ALL' && d.diwId !== selectedDiwId) return false;
      return true;
    });
  }, [mapDeclarations, selectedDriId, selectedDiwId]);

  const kpis = useMemo(() => computeKpis(scopedDeclarations), [scopedDeclarations]);

  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);

  const totalPages = Math.max(1, Math.ceil(scopedDeclarations.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleRows = useMemo(
    () => scopedDeclarations.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [scopedDeclarations, safePage],
  );

  const handleSelectWilaya = (_wilayaCode: string, matchedDiws: Diw[]) => {
    if (matchedDiws.length === 0) return;
    setPage(1);
    if (matchedDiws.length === 1) {
      const target = matchedDiws[0];
      if (selectedDiwId === target.id) {
        setSelectedDriId('ALL');
        setSelectedDiwId('ALL');
      } else {
        setSelectedDriId(target.driId);
        setSelectedDiwId(target.id);
      }
      return;
    }

    const driId = matchedDiws[0].driId;
    if (selectedDriId === driId && selectedDiwId === 'ALL') {
      setSelectedDriId('ALL');
      setSelectedDiwId('ALL');
    } else {
      setSelectedDriId(driId);
      setSelectedDiwId('ALL');
    }
  };

  const handleSelectDiwFromMap = (diw: Diw) => {
    setPage(1);
    if (selectedDiwId === diw.id) {
      setSelectedDriId(diw.driId);
      setSelectedDiwId('ALL');
    } else {
      setSelectedDriId(diw.driId);
      setSelectedDiwId(diw.id);
    }
  };

  const handleResetTerritory = () => {
    setSelectedDriId('ALL');
    setSelectedDiwId('ALL');
    setPage(1);
  };

  const resetAllFilters = () => {
    setSelectedPeriod('LATEST');
    setSelectedDriId('ALL');
    setSelectedDiwId('ALL');
    setStructureFilter('ALL');
    setPage(1);
  };

  const hasFilters =
    selectedDriId !== 'ALL' ||
    selectedDiwId !== 'ALL' ||
    structureFilter !== 'ALL' ||
    selectedPeriod !== 'LATEST';

  const activeScopeLabel = useMemo(() => {
    if (selectedDiwId !== 'ALL') {
      const diw = diws.find((w) => w.id === selectedDiwId);
      return diw ? `${diw.wilayaCode} · ${locDiw(diw)}` : t('selectedWilaya');
    }
    if (selectedDriId !== 'ALL') {
      const dri = dris.find((d) => d.id === selectedDriId);
      return dri ? locDri(dri) : t('dri');
    }
    return t('nationalScope');
  }, [selectedDiwId, selectedDriId, diws, dris, locDiw, locDri, t]);

  if (seeding || (dataLoading && declarations.length === 0)) {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="h-5 w-64 bg-slate-200 rounded mb-2" />
          <div className="h-3 w-96 bg-slate-100 rounded" />
        </div>
        <div className="bg-white border border-slate-200 rounded-xl h-96 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t('mapTitle')}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {t('mapSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => exportDeclarationsToCsv(scopedDeclarations, `carte-dgi-${effectivePeriod}`)}
            disabled={scopedDeclarations.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {t('exportCsv')} ({activeScopeLabel})
          </button>
          <button
            type="button"
            onClick={() => exportDeclarationsToExcel(scopedDeclarations, `carte-dgi-${effectivePeriod}`, 'Carte Wilayas')}
            disabled={scopedDeclarations.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/80 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {t('exportExcel')}
          </button>
          <button
            type="button"
            onClick={async () => {
              if (exportingPdf) return;
              setExportingPdf(true);
              try {
                await exportDeclarationsTableToPdf(scopedDeclarations, {
                  filename: `carte-dgi-${effectivePeriod}`,
                  title: `${t('mapTitle')} - ${activeScopeLabel}`,
                  subtitle: `${t('period')} : ${effectivePeriod === 'ALL' ? t('allPeriods') : effectivePeriod}`,
                  language,
                  visualElement: mapSnapshotRef.current,
                });
              } finally {
                setExportingPdf(false);
              }
            }}
            disabled={scopedDeclarations.length === 0 || exportingPdf}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            {exportingPdf ? 'PDF...' : t('exportPdf')}
          </button>
          <button
            type="button"
            onClick={() => setPrintModalOpen(true)}
            disabled={scopedDeclarations.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            {t('printReport')}
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-col gap-1 min-w-[170px]">
            <label htmlFor="map-period" className="text-xs font-medium text-slate-500">
              {t('period')}
            </label>
            <select
              id="map-period"
              value={selectedPeriod}
              onChange={(e) => {
                setSelectedPeriod(e.target.value);
                setPage(1);
              }}
              className="h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 cursor-pointer"
            >
              <option value="LATEST">
                {t('latestPeriod')} ({availablePeriods[0] ? formatPeriod(availablePeriods[0], language) : '2026-11'})
              </option>
              {availablePeriods.map((p) => (
                <option key={p} value={p}>
                  {formatPeriod(p, language)}
                </option>
              ))}
              <option value="ALL">{t('allPeriods')}</option>
            </select>
          </div>

          <div className="flex flex-col gap-1 min-w-[180px]">
            <label htmlFor="map-dri" className="text-xs font-medium text-slate-500">
              {t('dri')}
            </label>
            <select
              id="map-dri"
              value={selectedDriId}
              onChange={(e) => {
                setSelectedDriId(e.target.value);
                setSelectedDiwId('ALL');
                setPage(1);
              }}
              className="h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 cursor-pointer"
            >
              <option value="ALL">
                {t('allDris')} ({dris.length})
              </option>
              {dris.map((dri) => (
                <option key={dri.id} value={dri.id}>
                  {locDri(dri)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1 min-w-[190px]">
            <label htmlFor="map-struct" className="text-xs font-medium text-slate-500">
              {t('structureType')}
            </label>
            <select
              id="map-struct"
              value={structureFilter}
              onChange={(e) => {
                setStructureFilter(e.target.value as StructureFilter);
                setPage(1);
              }}
              className="h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 cursor-pointer"
            >
              <option value="ALL">{t('allStructures')}</option>
              <option value="CDI">{t('cdiOnly')}</option>
              <option value="CPI">{t('cpiOnly')}</option>
              <option value="SVI_ALL">{t('sviAll')}</option>
              <option value="SVI_RECETTE">{t('sviRecetteOnly')}</option>
              <option value="SVI_INSPECTION">{t('sviInspectionOnly')}</option>
            </select>
          </div>

          {hasFilters && (
            <div className="flex flex-col justify-end pt-5">
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1.5 px-3 h-9 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer hover:bg-slate-50"
              >
                <FilterX className="w-3.5 h-3.5" />
                {t('reset')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Visual Snapshot Area (KPIs + 58-Wilaya Map) */}
      <div ref={mapSnapshotRef} className="space-y-6">
        {/* 4-Column Selected Territory KPI Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">{t('activeScope')}</div>
          <div className="mt-2 text-lg font-bold text-slate-900 truncate">{activeScopeLabel}</div>
          <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600 flex justify-between font-mono tabular-nums">
            <span>{t('retainedDeclarations')}</span>
            <span className="font-semibold text-slate-900">{kpis.declarationCount}</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">{t('popFiscal')}</div>
          <div className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatInt(kpis.totalPop)}
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600 flex justify-between font-mono tabular-nums">
            <span>{t('popPmPp')}</span>
            <span className="font-semibold text-slate-900">
              {formatInt(kpis.totalPopPm)} / {formatInt(kpis.totalPopPp)}
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">{t('telDecl')}</span>
            <span className="text-xs font-mono font-semibold text-emerald-700 tabular-nums">
              {formatPct(kpis.tauxTelDeclGlobal)}
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatInt(kpis.totalTelDecl)}
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600 flex justify-between font-mono tabular-nums">
            <span>{t('ratePmPp')}</span>
            <span className="font-semibold text-slate-900">
              {formatPct(safeRate(kpis.totalTelDeclPm, kpis.totalPopPm))} /{' '}
              {formatPct(safeRate(kpis.totalTelDeclPp, kpis.totalPopPp))}
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">{t('telPaie')}</span>
            <span className="text-xs font-mono font-semibold text-emerald-700 tabular-nums">
              {formatPct(kpis.tauxTelPaieGlobal)}
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatInt(kpis.totalTelPaie)}
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600 flex justify-between font-mono tabular-nums">
            <span>{t('transformation')}</span>
            <span className="font-semibold text-slate-900">{formatPct(kpis.tauxTransformation)}</span>
          </div>
        </div>
      </div>

      {/* Interactive 58-Wilaya Map */}
        <AlgeriaWilayaMap
          declarationsForMap={mapDeclarations}
          diws={diws}
          units={units}
          selectedDriId={selectedDriId}
          selectedDiwId={selectedDiwId}
          onSelectWilaya={handleSelectWilaya}
          onSelectDiw={handleSelectDiwFromMap}
          onResetTerritory={handleResetTerritory}
        />
      </div>

      {/* Structures Detail Table for Selected Wilaya / Territory */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {t('structureDetail')} — {activeScopeLabel}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {scopedDeclarations.length} {t('declarationsForPeriod')}{' '}
              {effectivePeriod === 'ALL' ? t('allPeriods') : formatPeriod(effectivePeriod, language)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportDeclarationsToExcel(scopedDeclarations, `carte-structures-${effectivePeriod}`, 'Structures Wilaya')}
              disabled={scopedDeclarations.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/80 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              {t('exportExcel')}
            </button>
            <button
              type="button"
              onClick={() =>
                void exportDeclarationsTableToPdf(scopedDeclarations, {
                  filename: `carte-structures-${effectivePeriod}`,
                  title: `${t('structureDetail')} - ${activeScopeLabel}`,
                  subtitle: `${scopedDeclarations.length} structures`,
                  language,
                })
              }
              disabled={scopedDeclarations.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              {t('exportPdf')}
            </button>
            <button
              type="button"
              onClick={() => setPrintModalOpen(true)}
              disabled={scopedDeclarations.length === 0}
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
                <th className="py-3 px-4">{t('entityStructure')}</th>
                <th className="py-3 px-4">{t('diwDri')}</th>
                <th className="py-3 px-4 text-right rtl:text-left">{t('popFiscalShort')}</th>
                <th className="py-3 px-4 text-right rtl:text-left">{t('telDecl')}</th>
                <th className="py-3 px-4 text-right rtl:text-left">{t('declRate')}</th>
                <th className="py-3 px-4 text-right rtl:text-left">{t('telPaie')}</th>
                <th className="py-3 px-4 text-right rtl:text-left">{t('paieRate')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-sm text-slate-500">
                    {t('noDeclarationsMatch')}
                  </td>
                </tr>
              ) : (
                visibleRows.map((decl) => {
                  const unitObj = unitMap.get(decl.unitId);
                  const locUnitName = locUnit({ name: decl.unitName, type: decl.unitType, sviName: unitObj?.sviName });
                  const locDiwName = locDiw({ name: decl.diwName, wilayaCode: unitObj ? diws.find(w => w.id === unitObj.diwId)?.wilayaCode || '' : '' });
                  const locDriName = locDri({ name: decl.driName, region: '' });
                  const pop = decl.popPmReel + decl.popPmForfait + decl.popPpReel + decl.popPpForfait;
                  const telDecl =
                    decl.telDeclPmReel + decl.telDeclPmForfait + decl.telDeclPpReel + decl.telDeclPpForfait;
                  const telPaie =
                    decl.telPaiePmReel + decl.telPaiePmForfait + decl.telPaiePpReel + decl.telPaiePpForfait;
                  return (
                    <tr key={decl.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{locUnitName}</div>
                        <div className="text-xs text-slate-500">
                          {formatUnitTypeLabel(decl.unitType, decl.sviSubType, language)}
                          {unitObj?.sviName ? ` · ${unitObj.sviName}` : ''} · {formatPeriod(decl.period, language)}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <div>{locDiwName}</div>
                        <div className="text-slate-400">{locDriName}</div>
                      </td>
                      <td className="py-3 px-4 text-right rtl:text-left font-mono tabular-nums font-medium text-slate-900">
                        {formatInt(pop)}
                      </td>
                      <td className="py-3 px-4 text-right rtl:text-left font-mono tabular-nums text-slate-900">
                        {formatInt(telDecl)}
                      </td>
                      <td className="py-3 px-4 text-right rtl:text-left font-mono tabular-nums font-semibold text-emerald-700">
                        {formatPct(safeRate(telDecl, pop))}
                      </td>
                      <td className="py-3 px-4 text-right rtl:text-left font-mono tabular-nums text-slate-900">
                        {formatInt(telPaie)}
                      </td>
                      <td className="py-3 px-4 text-right rtl:text-left font-mono tabular-nums font-semibold text-slate-800">
                        {formatPct(safeRate(telPaie, pop))}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>
              {t('pageLabel')} {safePage} / {totalPages} · {scopedDeclarations.length} {t('linesCount')}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 border border-slate-300 rounded-md bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                {t('previous')}
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 border border-slate-300 rounded-md bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                {t('next')}
              </button>
            </div>
          </div>
        )}
      </div>

      <PrintPreviewModal
        open={printModalOpen}
        onClose={() => setPrintModalOpen(false)}
        title={`${t('structureDetail')} — ${activeScopeLabel}`}
        subtitle={`${t('period')} : ${effectivePeriod === 'ALL' ? t('allPeriods') : formatPeriod(effectivePeriod, language)} · ${scopedDeclarations.length} ${t('structuresCount')}`}
        pdfTitle={`${t('mapTitle')} - ${activeScopeLabel}`}
        pdfSubtitle={`${t('period')} : ${effectivePeriod === 'ALL' ? t('allPeriods') : effectivePeriod}`}
        pdfFilename={`carte-structures-${effectivePeriod}`}
        defaultOrientation="landscape"
        visualElement={mapSnapshotRef.current}
        kpis={[
          {
            label: t('popFiscal'),
            value: formatInt(kpis.totalPop),
            sub: `${t('pm')}: ${formatInt(kpis.totalPopPm)} · ${t('pp')}: ${formatInt(kpis.totalPopPp)}`,
          },
          {
            label: t('telDecl'),
            value: `${formatInt(kpis.totalTelDecl)} (${formatPct(kpis.tauxTelDeclGlobal)})`,
          },
          {
            label: t('telPaie'),
            value: `${formatInt(kpis.totalTelPaie)} (${formatPct(kpis.tauxTelPaieGlobal)})`,
          },
          {
            label: t('retainedDeclarations'),
            value: `${scopedDeclarations.length}`,
          },
        ]}
        columns={[
          { header: t('entityStructure') },
          { header: t('diwDri') },
          { header: t('popFiscalShort'), align: 'right', width: 24 },
          { header: t('telDecl'), align: 'right', width: 22 },
          { header: t('declRate'), align: 'right', width: 22, highlight: true },
          { header: t('telPaie'), align: 'right', width: 22 },
          { header: t('paieRate'), align: 'right', width: 22, highlight: true },
        ]}
        pdfColumns={
          language === 'ar'
            ? [
                { header: 'Structure' },
                { header: 'DIW / DRI' },
                { header: 'Pop. Fiscale', align: 'right', width: 24 },
                { header: 'Teledecl.', align: 'right', width: 22 },
                { header: 'Taux Decl.', align: 'right', width: 22, highlight: true },
                { header: 'Telepaie.', align: 'right', width: 22 },
                { header: 'Taux Paie.', align: 'right', width: 22, highlight: true },
              ]
            : undefined
        }
        rows={scopedDeclarations.map((decl) => {
          const unitObj = unitMap.get(decl.unitId);
          const locUnitName = locUnit({ name: decl.unitName, type: decl.unitType, sviName: unitObj?.sviName });
          const locDiwName = locDiw({
            name: decl.diwName,
            wilayaCode: unitObj ? diws.find((w) => w.id === unitObj.diwId)?.wilayaCode || '' : '',
          });
          const locDriName = locDri({ name: decl.driName, region: '' });
          const pop = decl.popPmReel + decl.popPmForfait + decl.popPpReel + decl.popPpForfait;
          const telDecl =
            decl.telDeclPmReel + decl.telDeclPmForfait + decl.telDeclPpReel + decl.telDeclPpForfait;
          const telPaie =
            decl.telPaiePmReel + decl.telPaiePmForfait + decl.telPaiePpReel + decl.telPaiePpForfait;
          return {
            id: decl.id,
            cells: [
              locUnitName,
              locDiwName,
              formatInt(pop),
              formatInt(telDecl),
              formatPct(safeRate(telDecl, pop)),
              formatInt(telPaie),
              formatPct(safeRate(telPaie, pop)),
            ],
            subtexts: [
              `${formatUnitTypeLabel(decl.unitType, decl.sviSubType, language)}${unitObj?.sviName ? ` · ${unitObj.sviName}` : ''} · ${formatPeriod(decl.period, language)}`,
              locDriName,
            ],
            pdfCells:
              language === 'ar'
                ? [
                    `${decl.unitName}\n${decl.unitType} | ${decl.period}`,
                    `${decl.diwName}\n${decl.driName}`,
                    formatInt(pop),
                    formatInt(telDecl),
                    formatPct(safeRate(telDecl, pop)),
                    formatInt(telPaie),
                    formatPct(safeRate(telPaie, pop)),
                  ]
                : undefined,
          };
        })}
      />
    </div>
  );
}
