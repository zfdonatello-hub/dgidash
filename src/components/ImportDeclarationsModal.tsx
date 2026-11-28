import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import { apiClient } from '../lib/apiClient';
import { useDgi } from '../context/DgiContext';
import { EMPTY_METRICS, formatInt, formatPeriod } from '../lib/kpi';
import type { FiscalMetrics, FiscalUnit } from '../types/dgi';

interface ImportDeclarationsModalProps {
  open: boolean;
  onClose: () => void;
  defaultPeriod: string;
  activeUnit: FiscalUnit | null;
  availableUnits: FiscalUnit[];
  currentMetrics: FiscalMetrics;
  currentObservations: string;
  onApplySingleRow: (payload: {
    period: string;
    unit: FiscalUnit;
    metrics: FiscalMetrics;
    observations: string;
  }) => void;
  onBatchImported: (summary: string) => Promise<void>;
}

interface ParsedImportRow {
  rowIndex: number;
  period: string;
  unit: FiscalUnit | null;
  unitLabel: string;
  metrics: FiscalMetrics;
  observations: string;
  error: string | null;
}

function normalizeKey(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function normalizeText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function toMetricInt(val: unknown): number {
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return 0;
    return Math.max(0, Math.min(10000000, Math.round(val)));
  }
  if (typeof val === 'string') {
    const cleaned = val.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
    const n = Number(cleaned);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(10000000, Math.round(n)));
  }
  return 0;
}

function normalizePeriod(raw: unknown, fallback: string): string {
  const s = String(raw ?? '').trim();
  if (!s) return fallback;
  if (/^20[2-3][0-9]-(0[1-9]|1[0-2])$/.test(s)) return s;
  const slashYm = s.match(/^(20[2-3][0-9])[/._-](0?[1-9]|1[0-2])$/);
  if (slashYm) return `${slashYm[1]}-${slashYm[2].padStart(2, '0')}`;
  const slashMy = s.match(/^(0?[1-9]|1[0-2])[/._-](20[2-3][0-9])$/);
  if (slashMy) return `${slashMy[2]}-${slashMy[1].padStart(2, '0')}`;
  return s;
}

const METRIC_ALIASES: Record<keyof FiscalMetrics, string[]> = {
  popPmReel: ['poppmreel', 'populationpmreel', 'populationmoralereel', 'pmreelpop'],
  popPmForfait: [
    'poppmforfait',
    'poppmforfaitaire',
    'populationpmforfait',
    'populationpmforfaitaire',
  ],
  popPpReel: ['popppreel', 'populationppreel', 'populationphysiquereel'],
  popPpForfait: [
    'popppforfait',
    'popppforfaitaire',
    'popppifu',
    'populationppforfait',
    'populationppforfaitaire',
  ],
  telDeclPmReel: ['teldeclpmreel', 'teledeclpmreel', 'teledeclarationpmreel'],
  telDeclPmForfait: [
    'teldeclpmforfait',
    'teldeclpmforfaitaire',
    'teledeclpmforfait',
    'teledeclpmforfaitaire',
    'teledeclarationpmforfait',
    'teledeclarationpmforfaitaire',
  ],
  telDeclPpReel: ['teldeclppreel', 'teledeclppreel', 'teledeclarationppreel'],
  telDeclPpForfait: [
    'teldeclppforfait',
    'teldeclppforfaitaire',
    'teledeclppforfait',
    'teledeclppforfaitaire',
    'teledeclarationppforfait',
    'teledeclarationppforfaitaire',
    'teledeclppifu',
  ],
  telPaiePmReel: ['telpaiepmreel', 'telepaiepmreel', 'telepaiementpmreel'],
  telPaiePmForfait: [
    'telpaiepmforfait',
    'telpaiepmforfaitaire',
    'telepaiepmforfait',
    'telepaiementpmforfait',
    'telepaiementpmforfaitaire',
  ],
  telPaiePpReel: ['telpaieppreel', 'telepaieppreel', 'telepaiementppreel'],
  telPaiePpForfait: [
    'telpaieppforfait',
    'telpaieppforfaitaire',
    'telepaieppforfait',
    'telepaiementppforfait',
    'telepaiementppforfaitaire',
    'telepaiementppifu',
  ],
};

function findValueByAliases(
  normalizedRow: Map<string, unknown>,
  aliases: string[],
): unknown {
  for (const alias of aliases) {
    if (normalizedRow.has(alias)) return normalizedRow.get(alias);
  }
  return undefined;
}

function buildFlatRecordMap(rawObj: Record<string, unknown>): Map<string, unknown> {
  const map = new Map<string, unknown>();
  for (const [k, v] of Object.entries(rawObj)) {
    if (k === 'metrics' && v && typeof v === 'object' && !Array.isArray(v)) {
      for (const [mk, mv] of Object.entries(v as Record<string, unknown>)) {
        map.set(normalizeKey(mk), mv);
      }
    } else {
      map.set(normalizeKey(k), v);
    }
  }
  return map;
}

function matchUnit(
  rawUnitRef: string,
  rawDiwRef: string,
  availableUnits: FiscalUnit[],
  fallbackUnit: FiscalUnit | null,
  isSingleRow: boolean,
): FiscalUnit | null {
  const ref = rawUnitRef.trim();
  if (!ref) {
    return isSingleRow ? fallbackUnit : null;
  }

  const byId = availableUnits.find((u) => u.id === ref || u.sapId === ref);
  if (byId) return byId;

  const normRef = normalizeText(ref);
  const normDiw = normalizeText(rawDiwRef);

  const byCode = availableUnits.filter((u) => normalizeText(u.code) === normRef);
  if (byCode.length === 1) return byCode[0];
  if (byCode.length > 1 && normDiw) {
    const narrowed = byCode.find((u) => normalizeText(u.diwName).includes(normDiw));
    if (narrowed) return narrowed;
  }

  const byName = availableUnits.filter((u) => normalizeText(u.name) === normRef);
  if (byName.length === 1) return byName[0];
  if (byName.length > 1 && normDiw) {
    const narrowed = byName.find((u) => normalizeText(u.diwName).includes(normDiw));
    if (narrowed) return narrowed;
  }
  if (byName.length > 0) return byName[0];

  const partial = availableUnits.filter(
    (u) => normalizeText(u.name).includes(normRef) || normRef.includes(normalizeText(u.name)),
  );
  if (partial.length === 1) return partial[0];
  if (partial.length > 1 && normDiw) {
    const narrowed = partial.find((u) => normalizeText(u.diwName).includes(normDiw));
    if (narrowed) return narrowed;
  }

  return null;
}

export function ImportDeclarationsModal({
  open,
  onClose,
  defaultPeriod,
  activeUnit,
  availableUnits,
  currentMetrics,
  currentObservations,
  onApplySingleRow,
  onBatchImported,
}: ImportDeclarationsModalProps) {
  const { language, t, locUnit } = useDgi();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [parsedRows, setParsedRows] = useState<ParsedImportRow[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const validRows = useMemo(() => parsedRows.filter((r) => !r.error && r.unit), [parsedRows]);
  const invalidCount = parsedRows.length - validRows.length;

  if (!open) return null;

  const parseRecords = (records: Record<string, unknown>[]) => {
    if (records.length === 0) {
      setParsedRows([]);
      setParseError('Le fichier ne contient aucune ligne de données exploitable.');
      return;
    }

    const isSingleRow = records.length === 1;
    const mapped: ParsedImportRow[] = records.map((rec, idx) => {
      const map = buildFlatRecordMap(rec);

      const rawPeriod = findValueByAliases(map, ['periode', 'period', 'mois', 'date']);
      const period = normalizePeriod(rawPeriod, defaultPeriod);
      const validPeriod = /^20[2-3][0-9]-(0[1-9]|1[0-2])$/.test(period);

      const rawUnit = String(
        findValueByAliases(map, [
          'unitid',
          'idstructure',
          'codestructure',
          'structure',
          'unitname',
          'nomstructure',
          'unite',
          'code',
          'sapid',
        ]) ?? '',
      ).trim();

      const rawDiw = String(
        findValueByAliases(map, ['diw', 'diwname', 'directionwilaya']) ?? '',
      ).trim();

      const matchedUnit = matchUnit(rawUnit, rawDiw, availableUnits, activeUnit, isSingleRow);

      const metrics: FiscalMetrics = { ...EMPTY_METRICS };
      (Object.keys(METRIC_ALIASES) as Array<keyof FiscalMetrics>).forEach((field) => {
        const val = findValueByAliases(map, METRIC_ALIASES[field]);
        metrics[field] = toMetricInt(val);
      });

      const observations = String(
        findValueByAliases(map, ['observations', 'observation', 'notes', 'commentaire']) ?? '',
      )
        .trim()
        .slice(0, 500);

      let error: string | null = null;
      if (!validPeriod) {
        error = `Période invalide (${period})`;
      } else if (!matchedUnit) {
        error = rawUnit
          ? `Structure introuvable ou non habilitée (${rawUnit})`
          : 'Colonne Structure / unitId manquante';
      }

      return {
        rowIndex: idx + 1,
        period,
        unit: matchedUnit,
        unitLabel: matchedUnit ? locUnit(matchedUnit) : rawUnit || 'Non précisée',
        metrics,
        observations,
        error,
      };
    });

    setParseError(null);
    setParsedRows(mapped);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setParseError(null);
    setParsedRows([]);

    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.json')) {
        const text = await file.text();
        const raw = JSON.parse(text) as unknown;
        let arr: Record<string, unknown>[] = [];
        if (Array.isArray(raw)) {
          arr = raw.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'));
        } else if (raw && typeof raw === 'object') {
          const obj = raw as Record<string, unknown>;
          const candidate = obj.declarations ?? obj.items ?? obj.data ?? obj.rows;
          if (Array.isArray(candidate)) {
            arr = candidate.filter((x): x is Record<string, unknown> =>
              Boolean(x && typeof x === 'object'),
            );
          } else {
            arr = [obj];
          }
        }
        parseRecords(arr);
      } else if (lower.endsWith('.csv')) {
        const text = await file.text();
        const cleaned = text.replace(/^\uFEFF/, '');
        const firstLine = cleaned.split(/\r?\n/)[0] ?? '';
        const sep = firstLine.includes(';') ? ';' : ',';
        const wb = XLSX.read(cleaned, { type: 'string', FS: sep });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
        parseRecords(rows);
      } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
        const buffer = await file.arrayBuffer();
        const wb = XLSX.read(buffer, { type: 'array' });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
        parseRecords(rows);
      } else {
        setParseError('Format non pris en charge. Utilisez un fichier .xlsx, .xls, .csv ou .json.');
      }
    } catch (err) {
      setParseError(
        err instanceof Error
          ? `Impossible de lire le fichier : ${err.message}`
          : 'Erreur de lecture du fichier.',
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const buildSampleRow = () => ({
    Période: defaultPeriod,
    DIW: activeUnit?.diwName || 'DIW ALGER CENTRE',
    Structure: activeUnit?.name || availableUnits[0]?.name || 'CDI ALGER CENTRE',
    unitId: activeUnit?.id || availableUnits[0]?.id || '',
    'Pop PM Réel': currentMetrics.popPmReel || 1200,
    'Pop PM Forfait': currentMetrics.popPmForfait || 180,
    'Pop PP Réel': currentMetrics.popPpReel || 3400,
    'Pop PP Forfait': currentMetrics.popPpForfait || 4800,
    'Télédécl PM Réel': currentMetrics.telDeclPmReel || 1100,
    'Télédécl PM Forfait': currentMetrics.telDeclPmForfait || 140,
    'Télédécl PP Réel': currentMetrics.telDeclPpReel || 2750,
    'Télédécl PP Forfait': currentMetrics.telDeclPpForfait || 3100,
    'Télépaiement PM Réel': currentMetrics.telPaiePmReel || 1050,
    'Télépaiement PM Forfait': currentMetrics.telPaiePmForfait || 120,
    'Télépaiement PP Réel': currentMetrics.telPaiePpReel || 2500,
    'Télépaiement PP Forfait': currentMetrics.telPaiePpForfait || 2750,
    Observations: currentObservations || '',
  });

  const downloadExcelTemplate = () => {
    const ws = XLSX.utils.json_to_sheet([buildSampleRow()]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Saisie DGI');
    XLSX.writeFile(wb, `modele-saisie-dgi-${defaultPeriod}.xlsx`);
  };

  const downloadCsvTemplate = () => {
    const row = buildSampleRow();
    const headers = Object.keys(row);
    const values = Object.values(row).map((v) => {
      const s = String(v ?? '');
      return s.includes(';') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
    });
    const csv = '\uFEFF' + [headers.join(';'), values.join(';')].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `modele-saisie-dgi-${defaultPeriod}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const downloadJsonTemplate = () => {
    const payload = [
      {
        period: defaultPeriod,
        unitId: activeUnit?.id || availableUnits[0]?.id || '',
        structure: activeUnit?.name || availableUnits[0]?.name || '',
        metrics: {
          popPmReel: currentMetrics.popPmReel || 1200,
          popPmForfait: currentMetrics.popPmForfait || 180,
          popPpReel: currentMetrics.popPpReel || 3400,
          popPpForfait: currentMetrics.popPpForfait || 4800,
          telDeclPmReel: currentMetrics.telDeclPmReel || 1100,
          telDeclPmForfait: currentMetrics.telDeclPmForfait || 140,
          telDeclPpReel: currentMetrics.telDeclPpReel || 2750,
          telDeclPpForfait: currentMetrics.telDeclPpForfait || 3100,
          telPaiePmReel: currentMetrics.telPaiePmReel || 1050,
          telPaiePmForfait: currentMetrics.telPaiePmForfait || 120,
          telPaiePpReel: currentMetrics.telPaiePpReel || 2500,
          telPaiePpForfait: currentMetrics.telPaiePpForfait || 2750,
        },
        observations: currentObservations || '',
      },
    ];
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `modele-saisie-dgi-${defaultPeriod}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleBatchImport = async () => {
    if (validRows.length === 0) return;
    setImporting(true);
    setParseError(null);
    try {
      const res = await apiClient.importDeclarations({
        items: validRows.map((r) => ({
          period: r.period,
          unitId: r.unit!.id,
          metrics: r.metrics,
          observations: r.observations,
        })),
        targetStatus: 'publie',
      });
      await onBatchImported(
        `${res.importedCount} déclaration(s) importée(s) et mise(s) à jour en temps réel dans le tableau de bord.`,
      );
      setParsedRows([]);
      setFileName('');
      onClose();
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Erreur lors de l’importation.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="import-modal-title" className="text-base font-bold text-slate-900">
              {t('importModalTitle')}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('importModalSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label={t('close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Templates Bar */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-medium text-slate-700">
              {t('sampleFormatDesc')} :
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={downloadExcelTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                {language === 'ar' ? 'نموذج إكسل (.xlsx)' : language === 'en' ? 'Excel Template (.xlsx)' : 'Modèle Excel (.xlsx)'}
              </button>
              <button
                type="button"
                onClick={downloadCsvTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-slate-600" />
                {language === 'ar' ? 'نموذج CSV' : language === 'en' ? 'CSV Template' : 'Modèle CSV'}
              </button>
              <button
                type="button"
                onClick={downloadJsonTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5 text-slate-600" />
                {language === 'ar' ? 'نموذج JSON' : language === 'en' ? 'JSON Template' : 'Modèle JSON'}
              </button>
            </div>
          </div>

          {/* File Drop / Picker */}
          <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center bg-white hover:border-emerald-600 transition-colors">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,.json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,application/json"
              onChange={handleFileChange}
              className="hidden"
              id="dgi-import-file-input"
            />
            <Upload className="w-7 h-7 text-emerald-700 mx-auto mb-2" />
            <div className="text-sm font-semibold text-slate-900">
              {fileName ? fileName : t('dropFileHelp')}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              .xlsx, .xls, .csv, .json
            </p>
            <label
              htmlFor="dgi-import-file-input"
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              {t('chooseFile')}
            </label>
          </div>

          {parseError && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{parseError}</span>
            </div>
          )}

          {/* Preview Table */}
          {parsedRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="font-medium text-slate-800">
                  Aperçu des lignes détectées :{' '}
                  <span className="font-mono font-semibold text-emerald-700">{validRows.length} valide(s)</span>
                  {invalidCount > 0 && (
                    <span className="font-mono font-semibold text-red-600 ml-2">
                      · {invalidCount} ignorée(s)
                    </span>
                  )}
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="overflow-x-auto max-h-60">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                        <th className="py-2.5 px-3">#</th>
                        <th className="py-2.5 px-3">{t('period')}</th>
                        <th className="py-2.5 px-3">{t('entityStructure')}</th>
                        <th className="py-2.5 px-3 text-right rtl:text-left">{t('popFiscalShort')}</th>
                        <th className="py-2.5 px-3 text-right rtl:text-left">{t('telDecl')}</th>
                        <th className="py-2.5 px-3 text-right rtl:text-left">{t('telPaie')}</th>
                        <th className="py-2.5 px-3">{t('status')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parsedRows.slice(0, 50).map((r) => {
                        const pop =
                          r.metrics.popPmReel +
                          r.metrics.popPmForfait +
                          r.metrics.popPpReel +
                          r.metrics.popPpForfait;
                        const decl =
                          r.metrics.telDeclPmReel +
                          r.metrics.telDeclPmForfait +
                          r.metrics.telDeclPpReel +
                          r.metrics.telDeclPpForfait;
                        const paie =
                          r.metrics.telPaiePmReel +
                          r.metrics.telPaiePmForfait +
                          r.metrics.telPaiePpReel +
                          r.metrics.telPaiePpForfait;
                        return (
                          <tr key={r.rowIndex} className={r.error ? 'bg-red-50/40' : ''}>
                            <td className="py-2 px-3 font-mono text-slate-500">{r.rowIndex}</td>
                            <td className="py-2 px-3 font-mono text-slate-700">
                              {formatPeriod(r.period, language)}
                            </td>
                            <td className="py-2 px-3 font-medium text-slate-900">{r.unitLabel}</td>
                            <td className="py-2 px-3 text-right rtl:text-left font-mono tabular-nums">
                              {formatInt(pop)}
                            </td>
                            <td className="py-2 px-3 text-right rtl:text-left font-mono tabular-nums text-emerald-700">
                              {formatInt(decl)}
                            </td>
                            <td className="py-2 px-3 text-right rtl:text-left font-mono tabular-nums">
                              {formatInt(paie)}
                            </td>
                            <td className="py-2 px-3">
                              {r.error ? (
                                <span className="text-red-600 font-medium">{r.error}</span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> OK
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
              {parsedRows.length > 50 && (
                <p className="text-[11px] text-slate-500">
                  {parsedRows.length} lignes au total.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            {t('close')}
          </button>

          {validRows.length === 1 && validRows[0].unit && (
            <button
              type="button"
              onClick={() => {
                const row = validRows[0];
                onApplySingleRow({
                  period: row.period,
                  unit: row.unit!,
                  metrics: row.metrics,
                  observations: row.observations,
                });
                onClose();
              }}
              className="px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              {t('applyFormBtn')}
            </button>
          )}

          <button
            type="button"
            disabled={validRows.length === 0 || importing}
            onClick={handleBatchImport}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            {importing
              ? t('saving')
              : `${t('batchImportBtn')} (${validRows.length})`}
          </button>
        </div>
      </div>
    </div>
  );
}
