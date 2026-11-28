import type { AggregatedKpis } from '../types/dgi';
import type { Language } from './i18n';
import { formatInt, formatPct, safeRate } from './kpi';
import { generateUnifiedPdf } from './pdfExport';

export interface PrintableReportRow {
  title: string;
  subtitle: string;
  kpis: AggregatedKpis;
}

export interface PrintableReportPayload {
  title: string;
  ministry: string;
  dgiTitle: string;
  periodLabel: string;
  scopeLabel: string;
  language: Language;
  kpis: AggregatedKpis;
  activeStructuresCount: number;
  scopedUnitsCount: number;
  visualElement?: HTMLElement | null;
  labels: {
    popFiscal: string;
    telDecl: string;
    telPaie: string;
    activeStructures: string;
    entityStructure: string;
    popPmPp: string;
    declRate: string;
    paieRate: string;
  };
  rows: PrintableReportRow[];
}

/**
 * Attempts native browser printing via window.print().
 * Temporarily removes `.dark` during printing and detects via `beforeprint`
 * whether the browser actually opened the print dialog or blocked it (e.g. sandboxed iframe).
 */
export function tryNativePrint(): boolean {
  const root = document.documentElement;
  const wasDark = root.classList.contains('dark');
  let fired = false;

  const restoreDark = () => {
    if (wasDark) {
      root.classList.add('dark');
    }
  };

  const onBeforePrint = () => {
    fired = true;
    if (wasDark) {
      root.classList.remove('dark');
    }
  };

  const onAfterPrint = () => {
    restoreDark();
  };

  window.addEventListener('beforeprint', onBeforePrint, { once: true });
  window.addEventListener('afterprint', onAfterPrint, { once: true });

  if (wasDark) {
    root.classList.remove('dark');
  }

  try {
    window.print();
  } catch {
    // Blocked by browser or sandboxed iframe
  }

  window.removeEventListener('beforeprint', onBeforePrint);
  if (!fired) {
    window.removeEventListener('afterprint', onAfterPrint);
    restoreDark();
  } else {
    window.setTimeout(restoreDark, 500);
  }

  return fired;
}

/**
 * Exports the Executive Dashboard report via the unified jsPDF + html2canvas pipeline:
 * captures the visual KPIs/charts snapshot (when provided) and appends the paginated hierarchical table.
 */
export async function downloadPdfReport(
  payload: PrintableReportPayload,
  filenameBase: string,
): Promise<void> {
  const isLatinPdf = payload.language !== 'ar';

  await generateUnifiedPdf({
    filename: filenameBase,
    title: payload.title,
    subtitle: `${payload.periodLabel} | ${payload.scopeLabel}`,
    ministry: payload.ministry,
    dgiTitle: payload.dgiTitle,
    language: payload.language,
    orientation: 'landscape',
    visualElement: payload.visualElement,
    kpis: payload.visualElement
      ? undefined
      : [
          {
            label: isLatinPdf ? payload.labels.popFiscal : 'Population Fiscale',
            value: formatInt(payload.kpis.totalPop),
            sub: `PM: ${formatInt(payload.kpis.totalPopPm)} | PP: ${formatInt(payload.kpis.totalPopPp)}`,
          },
          {
            label: isLatinPdf ? payload.labels.telDecl : 'Teledeclarations',
            value: `${formatInt(payload.kpis.totalTelDecl)} (${formatPct(payload.kpis.tauxTelDeclGlobal)})`,
            sub: `Reel: ${formatPct(safeRate(payload.kpis.totalTelDeclReel, payload.kpis.totalPopReel))} | Forfait: ${formatPct(safeRate(payload.kpis.totalTelDeclForfait, payload.kpis.totalPopForfait))}`,
          },
          {
            label: isLatinPdf ? payload.labels.telPaie : 'Telepaiements',
            value: `${formatInt(payload.kpis.totalTelPaie)} (${formatPct(payload.kpis.tauxTelPaieGlobal)})`,
            sub: `Transf.: ${formatPct(payload.kpis.tauxTransformation)}`,
          },
          {
            label: isLatinPdf ? payload.labels.activeStructures : 'Structures Saisies',
            value: `${payload.activeStructuresCount} / ${payload.scopedUnitsCount}`,
            sub: `Reel: ${formatInt(payload.kpis.totalPopReel)} | IFU: ${formatInt(payload.kpis.totalPopForfait)}`,
          },
        ],
    columns: [
      { header: isLatinPdf ? payload.labels.entityStructure : 'Entite / Structure' },
      { header: isLatinPdf ? payload.labels.popFiscal : 'Pop. Fiscale', align: 'right', width: 26 },
      { header: isLatinPdf ? payload.labels.popPmPp : 'PM / PP', align: 'right', width: 34 },
      { header: isLatinPdf ? payload.labels.telDecl : 'Teledecl.', align: 'right', width: 26 },
      { header: isLatinPdf ? payload.labels.declRate : 'Taux Decl.', align: 'right', width: 24, highlight: true },
      { header: isLatinPdf ? payload.labels.telPaie : 'Telepaie.', align: 'right', width: 26 },
      { header: isLatinPdf ? payload.labels.paieRate : 'Taux Paie.', align: 'right', width: 24, highlight: true },
    ],
    rows: payload.rows.map((row) => [
      `${row.title}${row.subtitle ? `\n${row.subtitle}` : ''}`,
      formatInt(row.kpis.totalPop),
      `${formatInt(row.kpis.totalPopPm)} / ${formatInt(row.kpis.totalPopPp)}`,
      formatInt(row.kpis.totalTelDecl),
      formatPct(row.kpis.tauxTelDeclGlobal),
      formatInt(row.kpis.totalTelPaie),
      formatPct(row.kpis.tauxTelPaieGlobal),
    ]),
  });
}
