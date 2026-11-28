import { useMemo, useRef, useState } from 'react';
import { MapPin, RotateCcw, Search, ZoomIn } from 'lucide-react';
import { ALGERIA_58_WILAYAS, ALGERIA_MAP_VIEWBOX } from '../data/algeria58Map';
import { computeKpis, formatInt, formatPct, safeRate } from '../lib/kpi';
import { useDgi } from '../context/DgiContext';
import type { Translations } from '../lib/i18n';
import type { AggregatedKpis, Diw, FiscalDeclaration, FiscalUnit } from '../types/dgi';

export type MapMetric = 'declRate' | 'paieRate' | 'pop';
type MapZoomPreset = 'national' | 'north' | 'centre';

interface AlgeriaWilayaMapProps {
  declarationsForMap: FiscalDeclaration[];
  diws: Diw[];
  units: FiscalUnit[];
  selectedDriId: string;
  selectedDiwId: string;
  onSelectWilaya: (wilayaCode: string, matchedDiws: Diw[]) => void;
  onSelectDiw: (diw: Diw) => void;
  onResetTerritory: () => void;
}

interface StructureGroupPreview {
  key: 'CDI' | 'CPI' | 'SVI_RECETTE' | 'SVI_INSPECTION';
  label: string;
  units: FiscalUnit[];
  kpis: AggregatedKpis;
}

interface WilayaStat {
  code: string;
  name: string;
  d: string;
  cx: number;
  cy: number;
  diws: Diw[];
  units: FiscalUnit[];
  structureGroups: StructureGroupPreview[];
  driId: string;
  driName: string;
  kpis: AggregatedKpis;
}

const ZOOM_VIEWBOXES: Record<MapZoomPreset, { viewBox: string; labelKey: keyof Translations }> = {
  national: { viewBox: ALGERIA_MAP_VIEWBOX, labelKey: 'zoomNational' },
  north: { viewBox: '235 6 430 255', labelKey: 'zoomNorth' },
  centre: { viewBox: '378 14 155 102', labelKey: 'zoomCentre' },
};

const LARGE_WILAYA_CODES = new Set([
  '01', '03', '05', '07', '08', '11', '12', '13', '14', '17', '22', '28', '30',
  '32', '33', '37', '39', '40', '45', '47', '49', '50', '51', '52', '53', '54',
  '55', '56', '57', '58',
]);

function getChoroplethFill(stat: WilayaStat, metric: MapMetric, maxPop: number, isDark = false): string {
  if (stat.kpis.declarationCount === 0 || stat.kpis.totalPop === 0) {
    return isDark ? '#1e293b' : '#f1f5f9';
  }
  if (metric === 'pop') {
    const ratio = maxPop > 0 ? stat.kpis.totalPop / maxPop : 0;
    if (ratio >= 0.65) return '#047857';
    if (ratio >= 0.4) return '#059669';
    if (ratio >= 0.22) return '#34d399';
    if (ratio >= 0.1) return '#a7f3d0';
    return '#d1fae5';
  }
  const rate = metric === 'declRate' ? stat.kpis.tauxTelDeclGlobal : stat.kpis.tauxTelPaieGlobal;
  if (rate >= 80) return '#047857';
  if (rate >= 68) return '#10b981';
  if (rate >= 55) return '#6ee7b7';
  if (rate >= 40) return '#a7f3d0';
  return '#d1fae5';
}

export function AlgeriaWilayaMap({
  declarationsForMap,
  diws,
  units,
  selectedDriId,
  selectedDiwId,
  onSelectWilaya,
  onSelectDiw,
  onResetTerritory,
}: AlgeriaWilayaMapProps) {
  const { locDri, locDiw, locUnit, locWilaya, dris, t, theme } = useDgi();
  const isDark = theme === 'dark';
  const [metric, setMetric] = useState<MapMetric>('declRate');
  const [zoomPreset, setZoomPreset] = useState<MapZoomPreset>('national');
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const leaveTimerRef = useRef<number | null>(null);

  const handleMouseEnter = (code: string) => {
    if (leaveTimerRef.current) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    setHoveredCode(code);
  };

  const handleMouseLeaveSvg = () => {
    if (leaveTimerRef.current) {
      window.clearTimeout(leaveTimerRef.current);
    }
    leaveTimerRef.current = window.setTimeout(() => {
      setHoveredCode(null);
    }, 150);
  };

  const wilayaStats = useMemo<WilayaStat[]>(() => {
    const diwsByWilaya = new Map<string, Diw[]>();
    const diwToWilaya = new Map<string, string>();
    for (const diw of diws) {
      const code = diw.wilayaCode.padStart(2, '0');
      const list = diwsByWilaya.get(code) ?? [];
      list.push(diw);
      diwsByWilaya.set(code, list);
      diwToWilaya.set(diw.id, code);
    }

    const unitsByWilaya = new Map<string, FiscalUnit[]>();
    for (const unit of units) {
      if (!unit.active) continue;
      const code = diwToWilaya.get(unit.diwId);
      if (!code) continue;
      const list = unitsByWilaya.get(code) ?? [];
      list.push(unit);
      unitsByWilaya.set(code, list);
    }

    const declsByWilaya = new Map<string, FiscalDeclaration[]>();
    for (const decl of declarationsForMap) {
      const code = diwToWilaya.get(decl.diwId);
      if (!code) continue;
      const list = declsByWilaya.get(code) ?? [];
      list.push(decl);
      declsByWilaya.set(code, list);
    }

    return ALGERIA_58_WILAYAS.map((feat) => {
      const matchedDiws = diwsByWilaya.get(feat.code) ?? [];
      const matchedUnits = unitsByWilaya.get(feat.code) ?? [];
      const decls = declsByWilaya.get(feat.code) ?? [];

      const driSample = matchedDiws[0] ? dris.find((d) => d.id === matchedDiws[0].driId) : null;
      const driName = driSample
        ? locDri(driSample)
        : matchedDiws[0]?.driName
          ? locDri({ name: matchedDiws[0].driName, region: '' })
          : t('dri');

      const structureGroups: StructureGroupPreview[] = [
        {
          key: 'CDI',
          label: t('cdiLabel'),
          units: matchedUnits.filter((u) => u.type === 'CDI'),
          kpis: computeKpis(decls.filter((d) => d.unitType === 'CDI')),
        },
        {
          key: 'CPI',
          label: t('cpiLabel'),
          units: matchedUnits.filter((u) => u.type === 'CPI'),
          kpis: computeKpis(decls.filter((d) => d.unitType === 'CPI')),
        },
        {
          key: 'SVI_RECETTE',
          label: t('sviRecetteLabel'),
          units: matchedUnits.filter((u) => u.type === 'SVI' && u.sviSubType === 'RECETTE'),
          kpis: computeKpis(decls.filter((d) => d.unitType === 'SVI' && d.sviSubType === 'RECETTE')),
        },
        {
          key: 'SVI_INSPECTION',
          label: t('sviInspectionLabel'),
          units: matchedUnits.filter((u) => u.type === 'SVI' && u.sviSubType === 'INSPECTION'),
          kpis: computeKpis(decls.filter((d) => d.unitType === 'SVI' && d.sviSubType === 'INSPECTION')),
        },
      ];

      return {
        ...feat,
        diws: matchedDiws,
        units: matchedUnits,
        structureGroups,
        driId: matchedDiws[0]?.driId ?? '',
        driName,
        kpis: computeKpis(decls),
      };
    });
  }, [diws, units, declarationsForMap, dris, locDri, t]);

  const maxPop = useMemo(
    () => Math.max(1, ...wilayaStats.map((w) => w.kpis.totalPop)),
    [wilayaStats],
  );

  const selectedWilayaCode = useMemo(() => {
    if (selectedDiwId !== 'ALL') {
      const found = diws.find((d) => d.id === selectedDiwId);
      return found ? found.wilayaCode.padStart(2, '0') : null;
    }
    if (selectedDriId !== 'ALL') {
      const driWilayas = new Set(
        diws.filter((d) => d.driId === selectedDriId).map((d) => d.wilayaCode.padStart(2, '0')),
      );
      if (driWilayas.size === 1) {
        return Array.from(driWilayas)[0];
      }
    }
    return null;
  }, [diws, selectedDriId, selectedDiwId]);

  const activeDriWilayaCodes = useMemo(() => {
    if (selectedDriId === 'ALL') return null;
    return new Set(
      diws.filter((d) => d.driId === selectedDriId).map((d) => d.wilayaCode.padStart(2, '0')),
    );
  }, [diws, selectedDriId]);

  const hoveredWilaya = useMemo(
    () => (hoveredCode ? wilayaStats.find((w) => w.code === hoveredCode) ?? null : null),
    [hoveredCode, wilayaStats],
  );

  const focusedWilaya = useMemo(() => {
    if (selectedWilayaCode) {
      return wilayaStats.find((w) => w.code === selectedWilayaCode) ?? null;
    }
    return null;
  }, [selectedWilayaCode, wilayaStats]);

  const previewWilaya = hoveredWilaya ?? focusedWilaya;

  const renderedWilayas = useMemo(() => {
    if (!hoveredCode) return wilayaStats;
    const copy = [...wilayaStats];
    const idx = copy.findIndex((w) => w.code === hoveredCode);
    if (idx >= 0) {
      const [item] = copy.splice(idx, 1);
      copy.push(item);
    }
    return copy;
  }, [wilayaStats, hoveredCode]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = q
      ? wilayaStats.filter((w) => {
          const locName = locWilaya(w.code, w.name).toLowerCase();
          return (
            w.code.includes(q) ||
            w.name.toLowerCase().includes(q) ||
            locName.includes(q) ||
            w.driName.toLowerCase().includes(q)
          );
        })
      : wilayaStats;

    return [...base].sort((a, b) => {
      if (metric === 'pop') return b.kpis.totalPop - a.kpis.totalPop;
      if (metric === 'paieRate') return b.kpis.tauxTelPaieGlobal - a.kpis.tauxTelPaieGlobal;
      return b.kpis.tauxTelDeclGlobal - a.kpis.tauxTelDeclGlobal;
    });
  }, [wilayaStats, searchQuery, metric, locWilaya]);

  const hasTerritoryFilter = selectedDriId !== 'ALL' || selectedDiwId !== 'ALL';

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 min-w-0">
      {/* Header & Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-700" />
            <h2 className="text-base font-semibold text-slate-900">
              {t('mapNational58')}
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('mapInstructions')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 no-print">
          <div className="flex items-center p-0.5 bg-slate-100 rounded-lg text-xs">
            {(
              [
                { id: 'declRate', label: t('mapDeclRate') },
                { id: 'paieRate', label: t('mapPaieRate') },
                { id: 'pop', label: t('mapPop') },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMetric(opt.id)}
                className={`px-2.5 py-1.5 rounded-md font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  metric === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center p-0.5 bg-slate-100 rounded-lg text-xs">
            {(Object.keys(ZOOM_VIEWBOXES) as MapZoomPreset[]).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setZoomPreset(preset)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  zoomPreset === preset
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {preset !== 'national' && <ZoomIn className="w-3 h-3" />}
                {t(ZOOM_VIEWBOXES[preset].labelKey)}
              </button>
            ))}
          </div>

          {hasTerritoryFilter && (
            <button
              type="button"
              onClick={onResetTerritory}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-300 rounded-lg bg-white hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t('zoomReset')}
            </button>
          )}
        </div>
      </div>

      {/* Live Preview Above Map */}
      <div className="mt-5 border border-slate-200 rounded-xl p-4 sm:p-5 bg-slate-50/70 min-h-[230px] flex flex-col justify-center">
        {previewWilaya ? (
          <div className="space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                  {hoveredWilaya ? t('previewHover') : t('selectedWilaya')}
                </div>
                <div className="flex flex-wrap items-baseline gap-2 mt-0.5">
                  <h3 className="text-base font-bold text-slate-900">
                    {previewWilaya.code} · {locWilaya(previewWilaya.code, previewWilaya.name)}
                  </h3>
                  <span className="text-xs text-slate-500">
                    {previewWilaya.driName} · {previewWilaya.diws.length} {t('diw')} · {previewWilaya.units.length} {t('structuresCount')}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 text-xs font-mono tabular-nums">
                <div>
                  <span className="text-slate-500 font-sans mr-1.5">{t('popColon')}</span>
                  <strong className="text-slate-900">{formatInt(previewWilaya.kpis.totalPop)}</strong>
                </div>
                <div>
                  <span className="text-slate-500 font-sans mr-1.5">{t('declColon')}</span>
                  <strong className="text-emerald-700">
                    {formatInt(previewWilaya.kpis.totalTelDecl)} ({formatPct(previewWilaya.kpis.tauxTelDeclGlobal)})
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 font-sans mr-1.5">{t('paieColon')}</span>
                  <strong className="text-slate-900">
                    {formatInt(previewWilaya.kpis.totalTelPaie)} ({formatPct(previewWilaya.kpis.tauxTelPaieGlobal)})
                  </strong>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              {previewWilaya.structureGroups.map((grp) => (
                <div
                  key={grp.key}
                  className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">{grp.label}</span>
                      <span className="text-xs font-mono font-bold text-emerald-700 tabular-nums">
                        {grp.units.length}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-600 pb-2 border-b border-slate-100">
                      <span>{t('popShortColon')} {formatInt(grp.kpis.totalPop)}</span>
                      <span>
                        <strong className="text-emerald-700">{formatPct(grp.kpis.tauxTelDeclGlobal)}</strong> /{' '}
                        {formatPct(grp.kpis.tauxTelPaieGlobal)}
                      </span>
                    </div>
                  </div>

                  {grp.units.length > 0 ? (
                    <ul className="space-y-1 max-h-24 overflow-y-auto pr-1 text-[11px] text-slate-700">
                      {grp.units.map((u) => {
                        const locUName = locUnit(u);
                        return (
                          <li key={u.id} className="truncate" title={u.sviName ? `${locUName} (${u.sviName})` : locUName}>
                            • {locUName}
                            {u.sviName ? <span className="text-slate-400"> · {u.sviName}</span> : null}
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <div className="text-[11px] text-slate-400 italic py-2">
                      {t('noStructureType')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-600 py-1">
            <div>
              <span className="font-semibold text-slate-900">{t('territorialPreview')}</span>{' '}
              {t('territorialPreviewHelp')}
            </div>
            <span className="font-mono text-[11px] text-slate-500 shrink-0">
              {units.filter((u) => u.active).length} {t('nationalStructures')}
            </span>
          </div>
        )}
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5 items-stretch">
        <div className="lg:col-span-7 min-w-0 flex flex-col justify-between">
          <div className="bg-slate-50/70 border border-slate-200 rounded-xl overflow-hidden flex items-center justify-center p-2 sm:p-4">
            <svg
              viewBox={ZOOM_VIEWBOXES[zoomPreset].viewBox}
              onMouseLeave={handleMouseLeaveSvg}
              className="w-full h-[430px] sm:h-[480px] select-none"
              role="img"
              aria-label={t('mapAriaLabel')}
            >
              {renderedWilayas.map((w) => {
                const isSelected = selectedWilayaCode === w.code;
                const isInSelectedDri = activeDriWilayaCodes ? activeDriWilayaCodes.has(w.code) : false;
                const isHovered = hoveredCode === w.code;
                const isDimmed =
                  (selectedWilayaCode && !isSelected) ||
                  (!selectedWilayaCode && activeDriWilayaCodes && !isInSelectedDri);

                const fill = getChoroplethFill(w, metric, maxPop, isDark);
                const stroke = isSelected
                  ? isDark ? '#f8fafc' : '#0f172a'
                  : isHovered
                    ? isDark ? '#cbd5e1' : '#1e293b'
                    : isInSelectedDri
                      ? '#047857'
                      : isDark ? '#0f172a' : '#ffffff';
                const strokeWidth = isSelected ? 2.4 : isHovered ? 1.5 : isInSelectedDri ? 1.3 : 0.9;

                const showCodeLabel =
                  zoomPreset === 'centre' ||
                  zoomPreset === 'north' ||
                  LARGE_WILAYA_CODES.has(w.code);

                const fontSize =
                  zoomPreset === 'centre' ? 4.2 : zoomPreset === 'north' ? 7.5 : 11;

                const isDarkFill =
                  fill === '#047857' || fill === '#059669' || fill === '#10b981' || fill === '#1e293b';

                return (
                  <g
                    key={w.code}
                    onClick={() => onSelectWilaya(w.code, w.diws)}
                    onMouseEnter={() => handleMouseEnter(w.code)}
                    className="cursor-pointer transition-transform duration-150"
                    style={{
                      opacity: isDimmed && !isHovered ? 0.45 : 1,
                      transform: isHovered ? 'scale(3)' : 'scale(1)',
                      transformBox: 'fill-box',
                      transformOrigin: 'center',
                    }}
                  >
                    <path
                      d={w.d}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                    {showCodeLabel && (
                      <text
                        x={w.cx}
                        y={w.cy}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={fontSize}
                        fontWeight={isSelected ? 700 : 600}
                        fill={isDarkFill ? '#ffffff' : '#1e293b'}
                        className="pointer-events-none font-mono"
                      >
                        {w.code}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-500 font-medium">
                {metric === 'pop' ? t('taxVolume') : t('adoptionRate')}
              </span>
              {(metric === 'pop'
                ? [
                    { color: '#d1fae5', label: t('scaleLow') },
                    { color: '#a7f3d0', label: t('scaleModerate') },
                    { color: '#34d399', label: t('scaleMedium') },
                    { color: '#059669', label: t('scaleHigh') },
                    { color: '#047857', label: t('scaleVeryHigh') },
                  ]
                : [
                    { color: '#d1fae5', label: '< 40%' },
                    { color: '#a7f3d0', label: '40–55%' },
                    { color: '#6ee7b7', label: '55–68%' },
                    { color: '#10b981', label: '68–80%' },
                    { color: '#047857', label: '≥ 80%' },
                  ]
              ).map((step) => (
                <span key={step.label} className="inline-flex items-center gap-1">
                  <span
                    className="w-3 h-3 rounded-xs border border-slate-200 inline-block"
                    style={{ backgroundColor: step.color }}
                  />
                  <span className="font-mono text-[11px]">{step.label}</span>
                </span>
              ))}
            </div>
            <span className="text-[11px] text-slate-500 font-mono">
              {t('mappedWilayasCount')}
            </span>
          </div>
        </div>

        <div className="lg:col-span-5 min-w-0 flex flex-col gap-4">
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/60">
            {focusedWilaya ? (
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-medium text-emerald-700">{focusedWilaya.driName}</div>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">
                      {t('wilayaLabel')} {focusedWilaya.code} · {locWilaya(focusedWilaya.code, focusedWilaya.name)}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={onResetTerritory}
                    className="text-xs font-medium text-slate-600 hover:text-slate-900 underline whitespace-nowrap cursor-pointer"
                  >
                    {t('clearTerritory')}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2.5 mt-3 pt-3 border-t border-slate-200 text-xs">
                  <div>
                    <div className="text-slate-500">{t('popFiscalShort')}</div>
                    <div className="font-mono font-bold text-slate-900 tabular-nums mt-0.5">
                      {formatInt(focusedWilaya.kpis.totalPop)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">{t('telDecl')}</div>
                    <div className="font-mono font-bold text-emerald-700 tabular-nums mt-0.5">
                      {formatPct(focusedWilaya.kpis.tauxTelDeclGlobal)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">{t('telPaie')}</div>
                    <div className="font-mono font-bold text-slate-900 tabular-nums mt-0.5">
                      {formatPct(focusedWilaya.kpis.tauxTelPaieGlobal)}
                    </div>
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-200">
                  <div className="text-[11px] font-medium text-slate-500 mb-1.5">
                    {t('diwListHeader')} ({focusedWilaya.diws.length}) :
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {focusedWilaya.diws.map((diw) => {
                      const activeDiw = selectedDiwId === diw.id;
                      const locDiwName = locDiw(diw);
                      return (
                        <button
                          key={diw.id}
                          type="button"
                          onClick={() => onSelectDiw(diw)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                            activeDiw
                              ? 'bg-emerald-700 text-white border-emerald-700'
                              : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400'
                          }`}
                        >
                          {locDiwName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-600">
                <div className="font-semibold text-slate-900 mb-1">
                  {activeDriWilayaCodes
                    ? `${t('activeScopeDri')} ${wilayaStats.find((w) => activeDriWilayaCodes.has(w.code))?.driName ?? t('dri')} (${activeDriWilayaCodes.size} ${t('wilayaLabel')})`
                    : t('activeScopeNational')}
                </div>
                <p className="text-slate-500">
                  {t('clickWilayaHint')}
                </p>
              </div>
            )}
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden flex flex-col flex-1 min-h-[290px]">
            <div className="p-3 border-b border-slate-200 bg-slate-50/70 flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('searchWilaya')}
                className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
            <div className="overflow-y-auto max-h-[300px] divide-y divide-slate-100">
              {filteredList.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  {t('noWilayaFound')}
                </div>
              ) : (
                filteredList.map((w) => {
                  const isSelected = selectedWilayaCode === w.code;
                  const fill = getChoroplethFill(w, metric, maxPop);
                  const localizedWilayaName = locWilaya(w.code, w.name);
                  return (
                    <button
                      key={w.code}
                      type="button"
                      onClick={() => onSelectWilaya(w.code, w.diws)}
                      onMouseEnter={() => handleMouseEnter(w.code)}
                      onMouseLeave={handleMouseLeaveSvg}
                      className={`w-full px-3.5 py-2 flex items-center justify-between gap-3 text-left rtl:text-right text-xs transition-colors cursor-pointer ${
                        isSelected ? 'bg-emerald-50/80' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-xs border border-slate-200 shrink-0"
                          style={{ backgroundColor: fill }}
                        />
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 truncate">
                            <span className="font-mono text-slate-500 mr-1.5">{w.code}</span>
                            {localizedWilayaName}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">{w.driName}</div>
                        </div>
                      </div>
                      <div className="text-right rtl:text-left font-mono tabular-nums shrink-0">
                        <div className="font-semibold text-slate-900">
                          {formatInt(w.kpis.totalPop)}
                        </div>
                        <div className="text-[11px] text-emerald-700">
                          {formatPct(safeRate(w.kpis.totalTelDecl, w.kpis.totalPop))} ·{' '}
                          <span className="text-slate-600">
                            {formatPct(safeRate(w.kpis.totalTelPaie, w.kpis.totalPop))}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
