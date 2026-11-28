import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, PieChart as PieChartIcon, TrendingUp } from 'lucide-react';
import { useDgi } from '../context/DgiContext';
import { formatInt, formatPct, safeRate } from '../lib/kpi';
import type { AggregatedKpis } from '../types/dgi';

export interface StructureBreakdownItem {
  key: string;
  label: string;
  kpis: AggregatedKpis;
}

export interface MonthlyTrendItem {
  period: string;
  label: string;
  declRate: number;
  paieRate: number;
  totalPop: number;
  totalDecl: number;
  totalPaie: number;
}

export interface TerritorialChartItem {
  id: string;
  shortName: string;
  fullName: string;
  totalPop: number;
  totalTelDecl: number;
  totalTelPaie: number;
  declRate: number;
  paieRate: number;
}

interface DgChartsProps {
  kpis: AggregatedKpis;
  structureBreakdown: StructureBreakdownItem[];
  monthlyTrend: MonthlyTrendItem[];
  territorialData: TerritorialChartItem[];
  territorialLevelLabel: string;
}

type MetricSelector = 'pop' | 'decl' | 'paie';
type ChartScaleMode = 'volumes' | 'rates';

const STRUCTURE_COLORS = ['#047857', '#0d9488', '#1e293b', '#64748b'];
const SEGMENT_COLORS = ['#047857', '#10b981', '#0f172a', '#64748b'];

function compactNumber(val: number): string {
  if (val >= 1_000_000) {
    return `${(val / 1_000_000).toFixed(1).replace('.0', '')} M`;
  }
  if (val >= 1_000) {
    return `${Math.round(val / 1_000)} k`;
  }
  return String(Math.round(val));
}

interface TooltipEntry {
  name?: string;
  value?: number | string;
  color?: string;
  payload?: {
    fullName?: string;
    label?: string;
    name?: string;
    share?: number;
    declRate?: number;
    paieRate?: number;
  };
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string;
  unit?: 'count' | 'percent';
}

function CustomBarTooltip({ active, payload, label, unit = 'count' }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const header = payload[0]?.payload?.fullName || label || '';
  return (
    <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 shadow-sm text-xs">
      <div className="font-semibold text-slate-900 mb-1.5">{header}</div>
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const num = Number(entry.value ?? 0);
          return (
            <div key={`${entry.name ?? idx}`} className="flex items-center justify-between gap-5">
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: entry.color || '#047857' }}
                />
                {entry.name}
              </span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {unit === 'percent' ? formatPct(num) : formatInt(num)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CustomPieTooltip({ active, payload, headcountLabel, shareLabel }: CustomTooltipProps & { headcountLabel: string; shareLabel: string }) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  const val = Number(item.value ?? 0);
  const share = item.payload?.share ?? 0;
  return (
    <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 shadow-sm text-xs">
      <div className="font-semibold text-slate-900 mb-1">{item.name}</div>
      <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
        <span className="text-slate-600">{headcountLabel}</span>
        <span className="font-semibold text-slate-900">{formatInt(val)}</span>
      </div>
      <div className="flex items-center justify-between gap-4 font-mono tabular-nums mt-0.5">
        <span className="text-slate-600">{shareLabel}</span>
        <span className="font-semibold text-emerald-700">{formatPct(share)}</span>
      </div>
    </div>
  );
}

function EmptyChartState({ message }: { message: string }) {
  return (
    <div className="h-full min-h-[220px] flex items-center justify-center border border-dashed border-slate-200 rounded-lg bg-slate-50/50 px-4 text-center">
      <p className="text-xs text-slate-500">{message}</p>
    </div>
  );
}

export function DgCharts({
  kpis,
  structureBreakdown,
  monthlyTrend,
  territorialData,
  territorialLevelLabel,
}: DgChartsProps) {
  const { t, theme } = useDgi();
  const isDark = theme === 'dark';
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const axisLineStroke = isDark ? '#334155' : '#cbd5e1';
  const tickFill = isDark ? '#94a3b8' : '#475569';
  const tickMutedFill = isDark ? '#94a3b8' : '#64748b';
  const cursorFill = isDark ? 'rgba(30, 41, 59, 0.5)' : '#f8fafc';
  const pieStroke = isDark ? '#111827' : '#ffffff';
  const darkSeriesFill = isDark ? '#38bdf8' : '#0f172a';
  const [structureMetric, setStructureMetric] = useState<MetricSelector>('pop');
  const [segmentMetric, setSegmentMetric] = useState<MetricSelector>('pop');
  const [territorialMode, setTerritorialMode] = useState<ChartScaleMode>('volumes');
  const [trendMode, setTrendMode] = useState<ChartScaleMode>('rates');

  // 1. BarChart data: PM/PP & Réel/Forfaitaire
  const categoryBarData = useMemo(
    () => [
      {
        name: t('pmReel'),
        fullName: t('pmReelFull'),
        Population: kpis.popPmReel,
        Télédéclarations: kpis.telDeclPmReel,
        Télépaiements: kpis.telPaiePmReel,
        declRate: kpis.tauxTelDeclPmReel,
        paieRate: kpis.tauxTelPaiePmReel,
      },
      {
        name: t('pmForfait'),
        fullName: t('pmForfaitFull'),
        Population: kpis.popPmForfait,
        Télédéclarations: kpis.telDeclPmForfait,
        Télépaiements: kpis.telPaiePmForfait,
        declRate: kpis.tauxTelDeclPmForfait,
        paieRate: kpis.tauxTelPaiePmForfait,
      },
      {
        name: t('ppReel'),
        fullName: t('ppReelFull'),
        Population: kpis.popPpReel,
        Télédéclarations: kpis.telDeclPpReel,
        Télépaiements: kpis.telPaiePpReel,
        declRate: kpis.tauxTelDeclPpReel,
        paieRate: kpis.tauxTelPaiePpReel,
      },
      {
        name: t('ppForfait'),
        fullName: t('ppForfaitFull'),
        Population: kpis.popPpForfait,
        Télédéclarations: kpis.telDeclPpForfait,
        Télépaiements: kpis.telPaiePpForfait,
        declRate: kpis.tauxTelDeclPpForfait,
        paieRate: kpis.tauxTelPaiePpForfait,
      },
    ],
    [kpis, t],
  );

  // 2. PieChart data: Structure types (CDI, CPI, SVI Recettes, SVI Inspections)
  const structurePieData = useMemo(() => {
    const raw = structureBreakdown.map((item, idx) => {
      const value =
        structureMetric === 'pop'
          ? item.kpis.totalPop
          : structureMetric === 'decl'
            ? item.kpis.totalTelDecl
            : item.kpis.totalTelPaie;
      return {
        key: item.key,
        name: item.label,
        value,
        color: (isDark ? ['#10b981', '#2dd4bf', '#38bdf8', '#94a3b8'] : STRUCTURE_COLORS)[idx % 4],
        declRate: item.kpis.tauxTelDeclGlobal,
        paieRate: item.kpis.tauxTelPaieGlobal,
      };
    });
    const total = raw.reduce((sum, r) => sum + r.value, 0);
    return {
      total,
      items: raw.map((r) => ({ ...r, share: safeRate(r.value, total) })),
    };
  }, [structureBreakdown, structureMetric, isDark]);

  // 3. PieChart data: PM/PP & Réel/Forfaitaire
  const segmentPieData = useMemo(() => {
    const pick = (pop: number, decl: number, paie: number) =>
      segmentMetric === 'pop' ? pop : segmentMetric === 'decl' ? decl : paie;
    const colors = isDark
      ? ['#10b981', '#34d399', '#38bdf8', '#94a3b8']
      : SEGMENT_COLORS;

    const raw = [
      {
        key: 'pm-reel',
        name: t('pmReelFull'),
        value: pick(kpis.popPmReel, kpis.telDeclPmReel, kpis.telPaiePmReel),
        color: colors[0],
        rate: kpis.tauxTelDeclPmReel,
      },
      {
        key: 'pm-forfait',
        name: t('pmForfaitFull'),
        value: pick(kpis.popPmForfait, kpis.telDeclPmForfait, kpis.telPaiePmForfait),
        color: colors[1],
        rate: kpis.tauxTelDeclPmForfait,
      },
      {
        key: 'pp-reel',
        name: t('ppReelFull'),
        value: pick(kpis.popPpReel, kpis.telDeclPpReel, kpis.telPaiePpReel),
        color: colors[2],
        rate: kpis.tauxTelDeclPpReel,
      },
      {
        key: 'pp-forfait',
        name: t('ppForfaitFull'),
        value: pick(kpis.popPpForfait, kpis.telDeclPpForfait, kpis.telPaiePpForfait),
        color: colors[3],
        rate: kpis.tauxTelDeclPpForfait,
      },
    ];
    const total = raw.reduce((sum, r) => sum + r.value, 0);
    return {
      total,
      items: raw.map((r) => ({ ...r, share: safeRate(r.value, total) })),
    };
  }, [kpis, segmentMetric, t, isDark]);

  const hasData = kpis.totalPop > 0;

  return (
    <div className="space-y-6">
      {/* Row 1: Category & Regime BarChart + Structure Type PieChart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Bar Chart 1: PM vs PP & Réel vs Forfaitaire */}
        <div className="lg:col-span-7 min-w-0 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-emerald-700" />
                  <h2 className="text-base font-semibold text-slate-900">
                    {t('chartCatTitle')}
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t('chartCatSubtitle')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 inline-block" /> {t('popFiscal')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-700 inline-block" /> {t('telDecl')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-slate-900 inline-block" /> {t('telPaie')}
                </span>
              </div>
            </div>

            <div className="w-full h-72 min-w-0">
              {hasData ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryBarData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }} barGap={4}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 12, fill: tickFill }}
                      axisLine={{ stroke: axisLineStroke }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={compactNumber}
                      tick={{ fontSize: 11, fill: tickMutedFill }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                    />
                    <Tooltip content={<CustomBarTooltip unit="count" />} cursor={{ fill: cursorFill }} />
                    <Bar
                      name={t('popFiscal')}
                      dataKey="Population"
                      fill="#94a3b8"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={32}
                      animationDuration={300}
                    />
                    <Bar
                      name={t('telDecl')}
                      dataKey="Télédéclarations"
                      fill="#047857"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={32}
                      animationDuration={300}
                    />
                    <Bar
                      name={t('telPaie')}
                      dataKey="Télépaiements"
                      fill={darkSeriesFill}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={32}
                      animationDuration={300}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <EmptyChartState message={t('noDataForFilter')} />
              )}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <div className="text-slate-500">{t('popReelShort')}</div>
              <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                {formatInt(kpis.totalPopReel)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">{t('popForfaitShort')}</div>
              <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                {formatInt(kpis.totalPopForfait)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">{t('declReelShort')}</div>
              <div className="font-mono font-semibold text-emerald-700 tabular-nums mt-0.5">
                {formatPct(safeRate(kpis.totalTelDeclReel, kpis.totalPopReel))}
              </div>
            </div>
            <div>
              <div className="text-slate-500">{t('declForfaitShort')}</div>
              <div className="font-mono font-semibold text-emerald-700 tabular-nums mt-0.5">
                {formatPct(safeRate(kpis.totalTelDeclForfait, kpis.totalPopForfait))}
              </div>
            </div>
          </div>
        </div>

        {/* Pie / Donut Chart 1: Répartition par Type de Structure */}
        <div className="lg:col-span-5 min-w-0 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
              <div>
                <div className="flex items-center gap-2">
                  <PieChartIcon className="w-4 h-4 text-emerald-700" />
                  <h2 className="text-base font-semibold text-slate-900">
                    {t('chartStructTitle')}
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{t('chartStructSubtitle')}</p>
              </div>
              <div className="flex items-center p-0.5 bg-slate-100 rounded-lg text-xs no-print">
                {(
                  [
                    { id: 'pop', label: t('popFiscalShort') },
                    { id: 'decl', label: t('telDecl') },
                    { id: 'paie', label: t('telPaie') },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStructureMetric(opt.id)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                      structureMetric === opt.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative w-full h-48 min-w-0">
              {structurePieData.total > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={structurePieData.items}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={80}
                        paddingAngle={2}
                        stroke={pieStroke}
                        strokeWidth={2}
                        animationDuration={300}
                      >
                        {structurePieData.items.map((entry) => (
                          <Cell key={entry.key} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomPieTooltip headcountLabel={t('headcount')} shareLabel={t('share')} />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[11px] uppercase tracking-wide text-slate-500">{t('total')}</span>
                    <span className="text-base font-bold font-mono tabular-nums text-slate-900">
                      {compactNumber(structurePieData.total)}
                    </span>
                  </div>
                </>
              ) : (
                <EmptyChartState message={t('noStructureForFilter')} />
              )}
            </div>
          </div>

          <div className="divide-y divide-slate-100 mt-3 border-t border-slate-100">
            {structurePieData.items.map((item) => (
              <div key={item.key} className="py-2 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="font-medium text-slate-900 truncate">{item.name}</span>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0 flex items-center gap-3">
                  <span className="text-slate-900 font-semibold">{formatInt(item.value)}</span>
                  <span className="text-emerald-700 font-semibold w-12 text-right">
                    {formatPct(item.share)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Territorial BarChart + PM/PP & Regime PieChart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Bar Chart 2: Territorial (DRI or DIW) */}
        <div className="lg:col-span-7 min-w-0 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-emerald-700" />
                  <h2 className="text-base font-semibold text-slate-900">
                    {t('chartTerritorialTitle')} {territorialLevelLabel}
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {territorialMode === 'volumes'
                    ? t('chartTerritorialVolumesSub')
                    : t('chartTerritorialRatesSub')}
                </p>
              </div>
              <div className="flex items-center p-0.5 bg-slate-100 rounded-lg text-xs no-print">
                <button
                  type="button"
                  onClick={() => setTerritorialMode('volumes')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                    territorialMode === 'volumes'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t('volumes')}
                </button>
                <button
                  type="button"
                  onClick={() => setTerritorialMode('rates')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                    territorialMode === 'rates'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t('rates')}
                </button>
              </div>
            </div>

            <div className="w-full h-72 min-w-0">
              {territorialData.length > 0 && hasData ? (
                <ResponsiveContainer width="100%" height="100%">
                  {territorialMode === 'volumes' ? (
                    <BarChart
                      data={territorialData}
                      margin={{ top: 8, right: 12, left: 0, bottom: 18 }}
                      barGap={2}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                      <XAxis
                        dataKey="shortName"
                        tick={{ fontSize: 11, fill: tickFill }}
                        axisLine={{ stroke: axisLineStroke }}
                        tickLine={false}
                        interval={0}
                        angle={territorialData.length > 6 ? -20 : 0}
                        textAnchor={territorialData.length > 6 ? 'end' : 'middle'}
                        height={territorialData.length > 6 ? 48 : 30}
                      />
                      <YAxis
                        tickFormatter={compactNumber}
                        tick={{ fontSize: 11, fill: tickMutedFill }}
                        axisLine={false}
                        tickLine={false}
                        width={52}
                      />
                      <Tooltip content={<CustomBarTooltip unit="count" />} cursor={{ fill: cursorFill }} />
                      <Bar
                        name={t('popFiscal')}
                        dataKey="totalPop"
                        fill="#94a3b8"
                        radius={[3, 3, 0, 0]}
                        maxBarSize={22}
                        animationDuration={300}
                      />
                      <Bar
                        name={t('telDecl')}
                        dataKey="totalTelDecl"
                        fill="#047857"
                        radius={[3, 3, 0, 0]}
                        maxBarSize={22}
                        animationDuration={300}
                      />
                      <Bar
                        name={t('telPaie')}
                        dataKey="totalTelPaie"
                        fill={darkSeriesFill}
                        radius={[3, 3, 0, 0]}
                        maxBarSize={22}
                        animationDuration={300}
                      />
                    </BarChart>
                  ) : (
                    <BarChart
                      data={territorialData}
                      margin={{ top: 8, right: 12, left: 0, bottom: 18 }}
                      barGap={3}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                      <XAxis
                        dataKey="shortName"
                        tick={{ fontSize: 11, fill: tickFill }}
                        axisLine={{ stroke: axisLineStroke }}
                        tickLine={false}
                        interval={0}
                        angle={territorialData.length > 6 ? -20 : 0}
                        textAnchor={territorialData.length > 6 ? 'end' : 'middle'}
                        height={territorialData.length > 6 ? 48 : 30}
                      />
                      <YAxis
                        domain={[0, 100]}
                        tickFormatter={(v) => `${v}%`}
                        tick={{ fontSize: 11, fill: tickMutedFill }}
                        axisLine={false}
                        tickLine={false}
                        width={46}
                      />
                      <Tooltip content={<CustomBarTooltip unit="percent" />} cursor={{ fill: cursorFill }} />
                      <Bar
                        name={t('rateDecl')}
                        dataKey="declRate"
                        fill="#047857"
                        radius={[3, 3, 0, 0]}
                        maxBarSize={24}
                        animationDuration={300}
                      />
                      <Bar
                        name={t('ratePaie')}
                        dataKey="paieRate"
                        fill={darkSeriesFill}
                        radius={[3, 3, 0, 0]}
                        maxBarSize={24}
                        animationDuration={300}
                      />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              ) : (
                <EmptyChartState message={t('noTerritorialData')} />
              )}
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              {t('displayedEntities')} <strong className="font-mono text-slate-900">{territorialData.length}</strong>
            </span>
            <div className="flex items-center gap-3">
              {territorialMode === 'volumes' && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 inline-block" /> {t('popFiscal')}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-700 inline-block" /> {t('telDecl')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-900 inline-block" /> {t('telPaie')}
              </span>
            </div>
          </div>
        </div>

        {/* Pie / Donut Chart 2: Répartition PM / PP & Régimes */}
        <div className="lg:col-span-5 min-w-0 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
              <div>
                <div className="flex items-center gap-2">
                  <PieChartIcon className="w-4 h-4 text-emerald-700" />
                  <h2 className="text-base font-semibold text-slate-900">
                    {t('chartSegmentTitle')}
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{t('chartSegmentSubtitle')}</p>
              </div>
              <div className="flex items-center p-0.5 bg-slate-100 rounded-lg text-xs no-print">
                {(
                  [
                    { id: 'pop', label: t('popFiscalShort') },
                    { id: 'decl', label: t('telDecl') },
                    { id: 'paie', label: t('telPaie') },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSegmentMetric(opt.id)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                      segmentMetric === opt.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative w-full h-48 min-w-0">
              {segmentPieData.total > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={segmentPieData.items}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={80}
                        paddingAngle={2}
                        stroke={pieStroke}
                        strokeWidth={2}
                        animationDuration={300}
                      >
                        {segmentPieData.items.map((entry) => (
                          <Cell key={entry.key} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomPieTooltip headcountLabel={t('headcount')} shareLabel={t('share')} />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[11px] uppercase tracking-wide text-slate-500">PM / PP</span>
                    <span className="text-xs font-bold font-mono tabular-nums text-slate-900">
                      {safeRate(
                        segmentPieData.items[0].value + segmentPieData.items[1].value,
                        segmentPieData.total,
                      ).toFixed(0)}
                      % /{' '}
                      {safeRate(
                        segmentPieData.items[2].value + segmentPieData.items[3].value,
                        segmentPieData.total,
                      ).toFixed(0)}
                      %
                    </span>
                  </div>
                </>
              ) : (
                <EmptyChartState message={t('noDataForFilter')} />
              )}
            </div>
          </div>

          <div className="divide-y divide-slate-100 mt-3 border-t border-slate-100">
            {segmentPieData.items.map((item) => (
              <div key={item.key} className="py-2 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="font-medium text-slate-900 truncate">{item.name}</span>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0 flex items-center gap-3">
                  <span className="text-slate-900 font-semibold">{formatInt(item.value)}</span>
                  <span className="text-emerald-700 font-semibold w-12 text-right">
                    {formatPct(item.share)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: Monthly Trend BarChart */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-700" />
              <h2 className="text-base font-semibold text-slate-900">
                {t('chartMonthlyTitle')}
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('chartMonthlySubtitle')}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-3 text-xs text-slate-600">
              {trendMode === 'volumes' && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 inline-block" /> {t('popFiscal')}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-700 inline-block" /> {t('telDecl')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-900 inline-block" /> {t('telPaie')}
              </span>
            </div>
            <div className="flex items-center p-0.5 bg-slate-100 rounded-lg text-xs no-print">
              <button
                type="button"
                onClick={() => setTrendMode('rates')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                  trendMode === 'rates'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('rates')}
              </button>
              <button
                type="button"
                onClick={() => setTrendMode('volumes')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                  trendMode === 'volumes'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('volumes')}
              </button>
            </div>
          </div>
        </div>

        <div className="w-full h-60 min-w-0">
          {monthlyTrend.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              {trendMode === 'rates' ? (
                <BarChart data={monthlyTrend} margin={{ top: 8, right: 12, left: 0, bottom: 4 }} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: tickFill }}
                    axisLine={{ stroke: axisLineStroke }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fontSize: 11, fill: tickMutedFill }}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                  />
                  <Tooltip content={<CustomBarTooltip unit="percent" />} cursor={{ fill: cursorFill }} />
                  <Bar
                    name={t('rateDecl')}
                    dataKey="declRate"
                    fill="#047857"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={38}
                    animationDuration={300}
                  />
                  <Bar
                    name={t('ratePaie')}
                    dataKey="paieRate"
                    fill={darkSeriesFill}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={38}
                    animationDuration={300}
                  />
                </BarChart>
              ) : (
                <BarChart data={monthlyTrend} margin={{ top: 8, right: 12, left: 0, bottom: 4 }} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: tickFill }}
                    axisLine={{ stroke: axisLineStroke }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={compactNumber}
                    tick={{ fontSize: 11, fill: tickMutedFill }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  <Tooltip content={<CustomBarTooltip unit="count" />} cursor={{ fill: cursorFill }} />
                  <Bar
                    name={t('popFiscal')}
                    dataKey="totalPop"
                    fill="#94a3b8"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={32}
                    animationDuration={300}
                  />
                  <Bar
                    name={t('telDecl')}
                    dataKey="totalDecl"
                    fill="#047857"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={32}
                    animationDuration={300}
                  />
                  <Bar
                    name={t('telPaie')}
                    dataKey="totalPaie"
                    fill={darkSeriesFill}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={32}
                    animationDuration={300}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          ) : (
            <EmptyChartState message={t('noMonthlyData')} />
          )}
        </div>
      </div>
    </div>
  );
}
