import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  FilterX,
  Printer,
  X,
} from 'lucide-react';
import { AdminDataSourceBar } from './AdminDataSourceBar';
import { DgCharts } from './DgCharts';
import { DgiLanguageLogo } from './DgiEmblem';
import { PrintPreviewModal } from './PrintPreviewModal';
import { useDgi } from '../context/DgiContext';
import { exportDashboardToExcel } from '../lib/excelExport';
import {
  computeKpis,
  exportDeclarationsToCsv,
  formatInt,
  formatPct,
  formatPeriod,
  formatUnitTypeLabel,
  safeRate,
} from '../lib/kpi';
import { downloadPdfReport } from '../lib/printReport';
import type { FiscalDeclaration } from '../types/dgi';

type DrillLevel = 'dri' | 'diw' | 'unit';
type StructureFilter = 'ALL' | 'CDI' | 'CPI' | 'SVI_ALL' | 'SVI_RECETTE' | 'SVI_INSPECTION';

export function DgDashboard() {
  const { dris, diws, units, declarations, profile, dataLoading, seeding, searchFocus, t, locDri, locDiw, locUnit, language } = useDgi();

  const availablePeriods = useMemo(() => {
    const set = new Set<string>(declarations.map((d) => d.period));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [declarations]);

  const [selectedPeriod, setSelectedPeriod] = useState<string>('LATEST');
  const [selectedDriId, setSelectedDriId] = useState<string>('ALL');
  const [selectedDiwId, setSelectedDiwId] = useState<string>('ALL');
  const [structureFilter, setStructureFilter] = useState<StructureFilter>('ALL');
  const [drillLevel, setDrillLevel] = useState<DrillLevel>('dri');
  const [tableSearch, setTableSearch] = useState<string>('');
  const [drillPage, setDrillPage] = useState<number>(1);
  const [showPrintModal, setShowPrintModal] = useState<boolean>(false);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);
  const visualSnapshotRef = useRef<HTMLDivElement>(null);
  const drillSectionRef = useRef<HTMLDivElement>(null);
  const DRILL_PAGE_SIZE = 60;

  useEffect(() => {
    if (!searchFocus || searchFocus.workspace !== 'dg') return;
    if (searchFocus.period) setSelectedPeriod(searchFocus.period);
    if (searchFocus.driId !== undefined) setSelectedDriId(searchFocus.driId);
    if (searchFocus.diwId !== undefined) setSelectedDiwId(searchFocus.diwId);
    if (searchFocus.drillLevel) setDrillLevel(searchFocus.drillLevel);
    setTableSearch(searchFocus.queryText ?? '');
    setDrillPage(1);
    if (searchFocus.queryText || searchFocus.diwId || searchFocus.driId) {
      window.setTimeout(() => {
        drillSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
  }, [searchFocus]);

  const effectivePeriod =
    selectedPeriod === 'LATEST' ? (availablePeriods[0] ?? '2026-11') : selectedPeriod;

  const filteredDiws = useMemo(
    () => (selectedDriId === 'ALL' ? diws : diws.filter((w) => w.driId === selectedDriId)),
    [diws, selectedDriId],
  );

  const matchesStructureFilter = (d: FiscalDeclaration) => {
    if (structureFilter === 'ALL') return true;
    if (structureFilter === 'CDI') return d.unitType === 'CDI';
    if (structureFilter === 'CPI') return d.unitType === 'CPI';
    if (structureFilter === 'SVI_ALL') return d.unitType === 'SVI';
    if (structureFilter === 'SVI_RECETTE') return d.unitType === 'SVI' && d.sviSubType === 'RECETTE';
    if (structureFilter === 'SVI_INSPECTION') return d.unitType === 'SVI' && d.sviSubType === 'INSPECTION';
    return true;
  };

  const scopedDeclarations = useMemo(() => {
    return declarations.filter((d) => {
      if (effectivePeriod !== 'ALL' && d.period !== effectivePeriod) return false;
      if (selectedDriId !== 'ALL' && d.driId !== selectedDriId) return false;
      if (selectedDiwId !== 'ALL' && d.diwId !== selectedDiwId) return false;
      if (!matchesStructureFilter(d)) return false;
      return true;
    });
  }, [declarations, effectivePeriod, selectedDriId, selectedDiwId, structureFilter]);

  const scopedUnitsCount = useMemo(() => {
    return units.filter((u) => {
      if (!u.active) return false;
      if (selectedDriId !== 'ALL' && u.driId !== selectedDriId) return false;
      if (selectedDiwId !== 'ALL' && u.diwId !== selectedDiwId) return false;
      if (structureFilter === 'CDI') return u.type === 'CDI';
      if (structureFilter === 'CPI') return u.type === 'CPI';
      if (structureFilter === 'SVI_ALL') return u.type === 'SVI';
      if (structureFilter === 'SVI_RECETTE') return u.type === 'SVI' && u.sviSubType === 'RECETTE';
      if (structureFilter === 'SVI_INSPECTION') return u.type === 'SVI' && u.sviSubType === 'INSPECTION';
      return true;
    }).length;
  }, [units, selectedDriId, selectedDiwId, structureFilter]);

  const kpis = useMemo(() => computeKpis(scopedDeclarations), [scopedDeclarations]);

  const monthlyTrend = useMemo(() => {
    const periodsAsc = [...availablePeriods].sort((a, b) => a.localeCompare(b));
    return periodsAsc.map((p) => {
      const items = declarations.filter((d) => {
        if (d.period !== p) return false;
        if (selectedDriId !== 'ALL' && d.driId !== selectedDriId) return false;
        if (selectedDiwId !== 'ALL' && d.diwId !== selectedDiwId) return false;
        if (!matchesStructureFilter(d)) return false;
        return true;
      });
      const agg = computeKpis(items);
      return {
        period: p,
        label: formatPeriod(p, language),
        declRate: agg.tauxTelDeclGlobal,
        paieRate: agg.tauxTelPaieGlobal,
        totalPop: agg.totalPop,
        totalDecl: agg.totalTelDecl,
        totalPaie: agg.totalTelPaie,
      };
    });
  }, [availablePeriods, declarations, selectedDriId, selectedDiwId, structureFilter, language]);

  const structureBreakdown = useMemo(() => {
    const buckets = [
      { key: 'CDI', label: t('cdiLabel'), match: (d: FiscalDeclaration) => d.unitType === 'CDI' },
      { key: 'CPI', label: t('cpiLabel'), match: (d: FiscalDeclaration) => d.unitType === 'CPI' },
      {
        key: 'SVI_RECETTE',
        label: t('sviRecetteLabel'),
        match: (d: FiscalDeclaration) => d.unitType === 'SVI' && d.sviSubType === 'RECETTE',
      },
      {
        key: 'SVI_INSPECTION',
        label: t('sviInspectionLabel'),
        match: (d: FiscalDeclaration) => d.unitType === 'SVI' && d.sviSubType === 'INSPECTION',
      },
    ];
    return buckets.map((b) => {
      const items = scopedDeclarations.filter(b.match);
      return { ...b, kpis: computeKpis(items) };
    });
  }, [scopedDeclarations, t]);

  const { territorialChartData, territorialLevelLabel } = useMemo(() => {
    if (selectedDriId === 'ALL') {
      const rows = dris.map((dri) => {
        const items = scopedDeclarations.filter((d) => d.driId === dri.id);
        const agg = computeKpis(items);
        const locName = locDri(dri);
        return {
          id: dri.id,
          shortName: locName.replace(/^DRI\s+/i, ''),
          fullName: `${locName} (${dri.region})`,
          totalPop: agg.totalPop,
          totalTelDecl: agg.totalTelDecl,
          totalTelPaie: agg.totalTelPaie,
          declRate: agg.tauxTelDeclGlobal,
          paieRate: agg.tauxTelPaieGlobal,
        };
      });
      return {
        territorialChartData: rows,
        territorialLevelLabel: t('dri'),
      };
    }

    const targetDiws = filteredDiws.filter((w) => (selectedDiwId === 'ALL' ? true : w.id === selectedDiwId));
    const rows = targetDiws.map((diw) => {
      const items = scopedDeclarations.filter((d) => d.diwId === diw.id);
      const agg = computeKpis(items);
      const locDiwName = locDiw(diw);
      return {
        id: diw.id,
        shortName: `${diw.wilayaCode} · ${locDiwName.replace(/^DIW\s+(DE\s+|D['’])?/i, '')}`,
        fullName: `${diw.wilayaCode} · ${locDiwName}`,
        totalPop: agg.totalPop,
        totalTelDecl: agg.totalTelDecl,
        totalTelPaie: agg.totalTelPaie,
        declRate: agg.tauxTelDeclGlobal,
        paieRate: agg.tauxTelPaieGlobal,
      };
    });
    return {
      territorialChartData: rows,
      territorialLevelLabel: t('diw'),
    };
  }, [selectedDriId, selectedDiwId, dris, filteredDiws, scopedDeclarations, locDri, locDiw, t]);

  const drillRows = useMemo(() => {
    if (drillLevel === 'dri') {
      const targetDris = selectedDriId === 'ALL' ? dris : dris.filter((d) => d.id === selectedDriId);
      return targetDris.map((dri) => {
        const items = scopedDeclarations.filter((d) => d.driId === dri.id);
        const unitCount = units.filter((u) => u.driId === dri.id).length;
        const locName = locDri(dri);
        return {
          id: dri.id,
          title: locName,
          subtitle: `${dri.code} · ${dri.region} · ${unitCount} ${t('structuresCount')}`,
          pdfTitle: dri.name,
          pdfSubtitle: `${dri.code} | ${dri.region} | ${unitCount} structures`,
          kpis: computeKpis(items),
          onDrill: () => {
            setSelectedDriId(dri.id);
            setSelectedDiwId('ALL');
            setDrillLevel('diw');
          },
        };
      });
    }

    if (drillLevel === 'diw') {
      const targetDiws = filteredDiws.filter((w) => (selectedDiwId === 'ALL' ? true : w.id === selectedDiwId));
      return targetDiws.map((diw) => {
        const items = scopedDeclarations.filter((d) => d.diwId === diw.id);
        const unitCount = units.filter((u) => u.diwId === diw.id).length;
        const locDiwName = locDiw(diw);
        const locDriName = locDri({ name: diw.driName, region: '' });
        return {
          id: diw.id,
          title: locDiwName,
          subtitle: `Wilaya ${diw.wilayaCode} · ${locDriName} · ${unitCount} ${t('structuresCount')}`,
          pdfTitle: diw.name,
          pdfSubtitle: `Wilaya ${diw.wilayaCode} | ${diw.driName} | ${unitCount} structures`,
          kpis: computeKpis(items),
          onDrill: () => {
            setSelectedDriId(diw.driId);
            setSelectedDiwId(diw.id);
            setDrillLevel('unit');
          },
        };
      });
    }

    const unitMap = new Map(units.map((u) => [u.id, u]));
    return scopedDeclarations.map((decl) => {
      const unitObj = unitMap.get(decl.unitId);
      const locUnitName = locUnit({ name: decl.unitName, type: decl.unitType, sviName: unitObj?.sviName });
      const locDiwName = locDiw({ name: decl.diwName, wilayaCode: unitObj ? diws.find(w => w.id === unitObj.diwId)?.wilayaCode || '' : '' });
      const sviPart = unitObj?.sviName ? ` · ${unitObj.sviName}` : '';
      return {
        id: decl.id,
        title: locUnitName,
        subtitle: `${formatUnitTypeLabel(decl.unitType, decl.sviSubType, language)}${sviPart} · ${locDiwName} · ${formatPeriod(decl.period, language)}`,
        pdfTitle: decl.unitName,
        pdfSubtitle: `${decl.unitType}${unitObj?.sviName ? ` (${unitObj.sviName})` : ''} | ${decl.diwName} | ${decl.period}`,
        status: decl.status,
        kpis: computeKpis([decl]),
        onDrill: undefined,
      };
    });
  }, [drillLevel, dris, filteredDiws, units, diws, scopedDeclarations, selectedDriId, selectedDiwId, locDri, locDiw, locUnit, language, t]);

  const filteredDrillRows = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    if (!q) return drillRows;
    return drillRows.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.subtitle.toLowerCase().includes(q) ||
        r.pdfTitle.toLowerCase().includes(q),
    );
  }, [drillRows, tableSearch]);

  const drillTotalPages = Math.max(1, Math.ceil(filteredDrillRows.length / DRILL_PAGE_SIZE));
  const safeDrillPage = Math.min(drillPage, drillTotalPages);
  const visibleDrillRows =
    filteredDrillRows.length > DRILL_PAGE_SIZE
      ? filteredDrillRows.slice((safeDrillPage - 1) * DRILL_PAGE_SIZE, safeDrillPage * DRILL_PAGE_SIZE)
      : filteredDrillRows;

  const hasFilters =
    selectedDriId !== 'ALL' ||
    selectedDiwId !== 'ALL' ||
    structureFilter !== 'ALL' ||
    selectedPeriod !== 'LATEST' ||
    tableSearch.trim() !== '';

  const resetFilters = () => {
    setSelectedDriId('ALL');
    setSelectedDiwId('ALL');
    setStructureFilter('ALL');
    setSelectedPeriod('LATEST');
    setDrillLevel('dri');
    setTableSearch('');
    setDrillPage(1);
  };

  const currentScopeLabel = useMemo(() => {
    if (selectedDiwId !== 'ALL') {
      const diwObj = diws.find((w) => w.id === selectedDiwId);
      if (diwObj) return locDiw(diwObj);
    }
    if (selectedDriId !== 'ALL') {
      const driObj = dris.find((d) => d.id === selectedDriId);
      if (driObj) return locDri(driObj);
    }
    return t('nationalScope');
  }, [selectedDiwId, selectedDriId, diws, dris, locDiw, locDri, t]);

  const buildPrintablePayload = () => {
    const rawDiw = selectedDiwId !== 'ALL' ? diws.find((w) => w.id === selectedDiwId)?.name : undefined;
    const rawDri = selectedDriId !== 'ALL' ? dris.find((d) => d.id === selectedDriId)?.name : undefined;
    const pdfScope = language === 'ar' ? (rawDiw ?? rawDri ?? 'Perimetre National') : currentScopeLabel;
    const pdfPeriod =
      language === 'ar'
        ? `Periode : ${effectivePeriod === 'ALL' ? 'Toutes' : effectivePeriod}`
        : `${t('period')} : ${effectivePeriod === 'ALL' ? t('allPeriods') : formatPeriod(effectivePeriod, language)}`;

    return {
      title: t('dgTitle'),
      ministry: t('ministry'),
      dgiTitle: t('dgiTitle'),
      periodLabel: pdfPeriod,
      scopeLabel: pdfScope,
      language,
      kpis,
      activeStructuresCount: kpis.declarationCount,
      scopedUnitsCount,
      visualElement: visualSnapshotRef.current,
      labels: {
        popFiscal: t('popFiscal'),
        telDecl: t('telDecl'),
        telPaie: t('telPaie'),
        activeStructures: t('activeStructures'),
        entityStructure: t('entityStructure'),
        popPmPp: t('popPmPp'),
        declRate: t('declRate'),
        paieRate: t('paieRate'),
      },
      rows: filteredDrillRows.map((r) => ({
        title: language === 'ar' ? r.pdfTitle : r.title,
        subtitle: language === 'ar' ? r.pdfSubtitle : r.subtitle,
        kpis: r.kpis,
      })),
    };
  };

  const handlePrintReport = () => {
    setShowPrintModal(true);
  };

  const handleDownloadPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      await downloadPdfReport(buildPrintablePayload(), `rapport-dgi-${effectivePeriod}`);
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportExcel = () => {
    exportDashboardToExcel(
      filteredDrillRows.map((r) => ({ title: r.title, subtitle: r.subtitle, kpis: r.kpis })),
      scopedDeclarations,
      `rapport-dgi-${effectivePeriod}`,
    );
  };

  if (seeding || (dataLoading && declarations.length === 0)) {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="h-5 w-64 bg-slate-200 rounded mb-2" />
          <div className="h-3 w-96 bg-slate-100 rounded" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-xl p-5 h-32 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Official Print Header */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6">
        <DgiLanguageLogo className="h-12 w-auto mb-3" />
        <div className="text-xs uppercase tracking-wider text-slate-600">
          {t('ministry')}
        </div>
        <h1 className="text-xl font-bold text-slate-900 mt-1">
          {t('dgiTitle')} — {t('dgTitle')}
        </h1>
        <div className="text-xs text-slate-600 mt-1 flex items-center gap-3">
          <span>{t('period')} : {effectivePeriod === 'ALL' ? t('allPeriods') : formatPeriod(effectivePeriod, language)}</span>
          <span>·</span>
          <span>{currentScopeLabel}</span>
          <span>·</span>
          <span>{t('printReport')}</span>
        </div>
      </div>

      {profile?.role === 'admin' && <AdminDataSourceBar />}

      {/* Top Executive Intro & Report Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
            {t('dgTitle')}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {t('dgSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 no-print">
          <button
            type="button"
            onClick={() => exportDeclarationsToCsv(scopedDeclarations, `rapport-dgi-${effectivePeriod}`)}
            disabled={scopedDeclarations.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            {t('exportCsv')}
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={scopedDeclarations.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/80 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {t('exportExcel')}
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadPdf()}
            disabled={scopedDeclarations.length === 0 || exportingPdf}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            {exportingPdf ? 'PDF...' : t('exportPdf')}
          </button>
          <button
            type="button"
            onClick={handlePrintReport}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            {t('printReport')}
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 no-print">
        <div className="flex flex-wrap items-center gap-3">
          {/* Period */}
          <div className="flex flex-col gap-1 min-w-[160px]">
            <label htmlFor="dg-period" className="text-xs font-medium text-slate-500">
              {t('period')}
            </label>
            <select
              id="dg-period"
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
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

          {/* DRI */}
          <div className="flex flex-col gap-1 min-w-[180px]">
            <label htmlFor="dg-dri" className="text-xs font-medium text-slate-500">
              {t('dri')}
            </label>
            <select
              id="dg-dri"
              value={selectedDriId}
              onChange={(e) => {
                setSelectedDriId(e.target.value);
                setSelectedDiwId('ALL');
                if (e.target.value !== 'ALL' && drillLevel === 'dri') setDrillLevel('diw');
              }}
              className="h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="ALL">{t('allDris')} ({dris.length})</option>
              {dris.map((dri) => (
                <option key={dri.id} value={dri.id}>
                  {locDri(dri)}
                </option>
              ))}
            </select>
          </div>

          {/* DIW */}
          <div className="flex flex-col gap-1 min-w-[190px]">
            <label htmlFor="dg-diw" className="text-xs font-medium text-slate-500">
              {t('diw')}
            </label>
            <select
              id="dg-diw"
              value={selectedDiwId}
              onChange={(e) => {
                setSelectedDiwId(e.target.value);
                if (e.target.value !== 'ALL') setDrillLevel('unit');
              }}
              className="h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="ALL">{t('allDiws')} ({filteredDiws.length})</option>
              {filteredDiws.map((diw) => (
                <option key={diw.id} value={diw.id}>
                  {diw.wilayaCode} · {locDiw(diw)}
                </option>
              ))}
            </select>
          </div>

          {/* Structure type */}
          <div className="flex flex-col gap-1 min-w-[190px]">
            <label htmlFor="dg-struct" className="text-xs font-medium text-slate-500">
              {t('structureType')}
            </label>
            <select
              id="dg-struct"
              value={structureFilter}
              onChange={(e) => setStructureFilter(e.target.value as StructureFilter)}
              className="h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="ALL">{t('allStructures')} (CDI, CPI, SVI)</option>
              <option value="CDI">{t('cdiOnly')}</option>
              <option value="CPI">{t('cpiOnly')}</option>
              <option value="SVI_ALL">{t('sviAll')}</option>
              <option value="SVI_RECETTE">{t('sviRecetteOnly')}</option>
              <option value="SVI_INSPECTION">{t('sviInspectionOnly')}</option>
            </select>
          </div>

          {hasFilters && (
            <div className="flex flex-col justify-end h-full pt-5">
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 px-3 h-9 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <FilterX className="w-3.5 h-3.5" />
                {t('reset')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Visual Snapshot Area (KPIs + Charts) for html2canvas PDF capture */}
      <div ref={visualSnapshotRef} className="space-y-6">
        {/* 4-Column Executive KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">{t('popFiscal')}</div>
          <div className="mt-2 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {formatInt(kpis.totalPop)}
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1">
            <div className="flex justify-between font-mono tabular-nums">
              <span>{t('pm')}</span>
              <span className="font-semibold text-slate-900">{formatInt(kpis.totalPopPm)}</span>
            </div>
            <div className="flex justify-between font-mono tabular-nums">
              <span>{t('pp')}</span>
              <span className="font-semibold text-slate-900">{formatInt(kpis.totalPopPp)}</span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">{t('telDecl')}</span>
            <span className="text-xs font-mono font-semibold text-emerald-700 tabular-nums">
              {formatPct(kpis.tauxTelDeclGlobal)}
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {formatInt(kpis.totalTelDecl)}
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1">
            <div className="flex justify-between font-mono tabular-nums">
              <span>{t('ratePm')}</span>
              <span className="font-semibold text-slate-900">
                {formatPct(safeRate(kpis.totalTelDeclPm, kpis.totalPopPm))}
              </span>
            </div>
            <div className="flex justify-between font-mono tabular-nums">
              <span>{t('ratePp')}</span>
              <span className="font-semibold text-slate-900">
                {formatPct(safeRate(kpis.totalTelDeclPp, kpis.totalPopPp))}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">{t('telPaie')}</span>
            <span className="text-xs font-mono font-semibold text-emerald-700 tabular-nums">
              {formatPct(kpis.tauxTelPaieGlobal)}
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {formatInt(kpis.totalTelPaie)}
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1">
            <div className="flex justify-between font-mono tabular-nums">
              <span>{t('transformation')}</span>
              <span className="font-semibold text-slate-900">{formatPct(kpis.tauxTransformation)}</span>
            </div>
            <div className="flex justify-between font-mono tabular-nums">
              <span>{t('realVsForfait')}</span>
              <span className="font-semibold text-slate-900">
                {formatInt(kpis.totalTelPaieReel)} / {formatInt(kpis.totalTelPaieForfait)}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">{t('activeStructures')}</div>
          <div className="mt-2 text-3xl font-bold text-slate-900 font-mono tabular-nums">
            {kpis.declarationCount}{' '}
            <span className="text-base font-normal text-slate-400">/ {scopedUnitsCount}</span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1">
            <div className="flex items-center justify-between font-mono tabular-nums">
              <span>{t('realPop')}</span>
              <span className="font-semibold text-slate-900">{formatInt(kpis.totalPopReel)}</span>
            </div>
            <div className="flex items-center justify-between font-mono tabular-nums">
              <span>{t('forfaitPop')}</span>
              <span className="font-semibold text-slate-900">{formatInt(kpis.totalPopForfait)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Recharts Bar & Circular Statistical Visualizations */}
        <DgCharts
          kpis={kpis}
          structureBreakdown={structureBreakdown}
          monthlyTrend={monthlyTrend}
          territorialData={territorialChartData}
          territorialLevelLabel={territorialLevelLabel}
        />
      </div>

      {/* Hierarchical Drill-Down Grid */}
      <div ref={drillSectionRef} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {t('hierarchicalAnalysis')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {t('drilldownSubtitle')}
              </p>
            </div>
            {tableSearch.trim() && (
              <button
                type="button"
                onClick={() => {
                  setTableSearch('');
                  setDrillPage(1);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-md hover:bg-emerald-100 cursor-pointer no-print"
              >
                <span>{tableSearch}</span>
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center p-1 bg-slate-100 rounded-lg self-start no-print">
            <button
              type="button"
              onClick={() => setDrillLevel('dri')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                drillLevel === 'dri' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('byDri')}
            </button>
            <button
              type="button"
              onClick={() => setDrillLevel('diw')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                drillLevel === 'diw' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('byDiw')}
            </button>
            <button
              type="button"
              onClick={() => setDrillLevel('unit')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                drillLevel === 'unit' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t('byUnit')}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                <th className="py-3 px-4">{t('entityStructure')}</th>
                <th className="py-3 px-4 text-right">{t('popFiscalShort')}</th>
                <th className="py-3 px-4 text-right">{t('popPmPp')}</th>
                <th className="py-3 px-4 text-right">{t('telDecl')}</th>
                <th className="py-3 px-4 text-right">{t('declRate')}</th>
                <th className="py-3 px-4 text-right">{t('telPaie')}</th>
                <th className="py-3 px-4 text-right">{t('paieRate')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {visibleDrillRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-sm text-slate-500">
                    {t('noDeclarationsMatch')}
                  </td>
                </tr>
              ) : (
                visibleDrillRows.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => {
                      if (row.onDrill) {
                        setDrillPage(1);
                        row.onDrill();
                      }
                    }}
                    className={`transition-colors ${
                      row.onDrill ? 'cursor-pointer hover:bg-slate-50' : 'hover:bg-slate-50/60'
                    }`}
                  >
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{row.title}</div>
                      <div className="text-xs text-slate-500">{row.subtitle}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatInt(row.kpis.totalPop)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600">
                      {formatInt(row.kpis.totalPopPm)} / {formatInt(row.kpis.totalPopPp)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                      {formatInt(row.kpis.totalTelDecl)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700">
                      {formatPct(row.kpis.tauxTelDeclGlobal)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                      {formatInt(row.kpis.totalTelPaie)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-800">
                      {formatPct(row.kpis.tauxTelPaieGlobal)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {drillTotalPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600 no-print">
            <span>
              Page {safeDrillPage} / {drillTotalPages} · {filteredDrillRows.length} {t('linesCount')}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safeDrillPage <= 1}
                onClick={() => setDrillPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 border border-slate-300 rounded-md bg-white hover:bg-slate-50 disabled:opacity-40"
              >
                {t('previous')}
              </button>
              <button
                type="button"
                disabled={safeDrillPage >= drillTotalPages}
                onClick={() => setDrillPage((p) => Math.min(drillTotalPages, p + 1))}
                className="px-3 py-1.5 border border-slate-300 rounded-md bg-white hover:bg-slate-50 disabled:opacity-40"
              >
                {t('next')}
              </button>
            </div>
          </div>
        )}
      </div>

      <PrintPreviewModal
        open={showPrintModal}
        onClose={() => setShowPrintModal(false)}
        title={t('dgTitle')}
        subtitle={`${t('period')} : ${effectivePeriod === 'ALL' ? t('allPeriods') : formatPeriod(effectivePeriod, language)} · ${currentScopeLabel}`}
        pdfTitle={t('dgTitle')}
        pdfSubtitle={
          language === 'ar'
            ? `Periode : ${effectivePeriod === 'ALL' ? 'Toutes' : effectivePeriod} | ${
                selectedDiwId !== 'ALL'
                  ? diws.find((w) => w.id === selectedDiwId)?.name ?? 'DIW'
                  : selectedDriId !== 'ALL'
                    ? dris.find((d) => d.id === selectedDriId)?.name ?? 'DRI'
                    : 'Perimetre National'
              }`
            : `${t('period')} : ${effectivePeriod === 'ALL' ? t('allPeriods') : formatPeriod(effectivePeriod, language)} | ${currentScopeLabel}`
        }
        pdfFilename={`rapport-dgi-${effectivePeriod}`}
        defaultOrientation="landscape"
        visualElement={visualSnapshotRef.current}
        kpis={[
          {
            label: t('popFiscal'),
            value: formatInt(kpis.totalPop),
            sub: `${t('pm')}: ${formatInt(kpis.totalPopPm)} · ${t('pp')}: ${formatInt(kpis.totalPopPp)}`,
          },
          {
            label: t('telDecl'),
            value: `${formatInt(kpis.totalTelDecl)} (${formatPct(kpis.tauxTelDeclGlobal)})`,
            sub: `${t('realDecl')}: ${formatPct(safeRate(kpis.totalTelDeclReel, kpis.totalPopReel))} · ${t('forfaitDecl')}: ${formatPct(safeRate(kpis.totalTelDeclForfait, kpis.totalPopForfait))}`,
          },
          {
            label: t('telPaie'),
            value: `${formatInt(kpis.totalTelPaie)} (${formatPct(kpis.tauxTelPaieGlobal)})`,
            sub: `${t('transformation')}: ${formatPct(kpis.tauxTransformation)}`,
          },
          {
            label: t('activeStructures'),
            value: `${kpis.declarationCount} / ${scopedUnitsCount}`,
            sub: `${t('realPop')}: ${formatInt(kpis.totalPopReel)} · ${t('forfaitPop')}: ${formatInt(kpis.totalPopForfait)}`,
          },
        ]}
        columns={[
          { header: t('entityStructure') },
          { header: t('popFiscalShort'), align: 'right', width: 26 },
          { header: t('popPmPp'), align: 'right', width: 34 },
          { header: t('telDecl'), align: 'right', width: 26 },
          { header: t('declRate'), align: 'right', width: 24, highlight: true },
          { header: t('telPaie'), align: 'right', width: 26 },
          { header: t('paieRate'), align: 'right', width: 24, highlight: true },
        ]}
        pdfColumns={
          language === 'ar'
            ? [
                { header: 'Entite / Structure' },
                { header: 'Pop. Fiscale', align: 'right', width: 26 },
                { header: 'PM / PP', align: 'right', width: 34 },
                { header: 'Teledecl.', align: 'right', width: 26 },
                { header: 'Taux Decl.', align: 'right', width: 24, highlight: true },
                { header: 'Telepaie.', align: 'right', width: 26 },
                { header: 'Taux Paie.', align: 'right', width: 24, highlight: true },
              ]
            : undefined
        }
        rows={filteredDrillRows.map((row) => ({
          id: row.id,
          cells: [
            row.title,
            formatInt(row.kpis.totalPop),
            `${formatInt(row.kpis.totalPopPm)} / ${formatInt(row.kpis.totalPopPp)}`,
            formatInt(row.kpis.totalTelDecl),
            formatPct(row.kpis.tauxTelDeclGlobal),
            formatInt(row.kpis.totalTelPaie),
            formatPct(row.kpis.tauxTelPaieGlobal),
          ],
          subtexts: [row.subtitle],
          pdfCells:
            language === 'ar'
              ? [
                  `${row.pdfTitle}${row.pdfSubtitle ? `\n${row.pdfSubtitle}` : ''}`,
                  formatInt(row.kpis.totalPop),
                  `${formatInt(row.kpis.totalPopPm)} / ${formatInt(row.kpis.totalPopPp)}`,
                  formatInt(row.kpis.totalTelDecl),
                  formatPct(row.kpis.tauxTelDeclGlobal),
                  formatInt(row.kpis.totalTelPaie),
                  formatPct(row.kpis.tauxTelPaieGlobal),
                ]
              : undefined,
        }))}
      />
    </div>
  );
}
