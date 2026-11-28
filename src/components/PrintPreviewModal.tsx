import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  FileText,
  Layers,
  LayoutTemplate,
  Printer,
  X,
} from 'lucide-react';
import { DgiLanguageLogo } from './DgiEmblem';
import { useDgi } from '../context/DgiContext';
import type { Language } from '../lib/i18n';
import { generateUnifiedPdf, type PdfKpiItem, type PdfTableColumn } from '../lib/pdfExport';
import { tryNativePrint } from '../lib/printReport';

export interface PrintPreviewRow {
  id?: string;
  cells: (string | number)[];
  subtexts?: (string | undefined)[];
  pdfCells?: (string | number)[];
}

export interface PrintPreviewModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  pdfTitle?: string;
  pdfSubtitle?: string;
  pdfFilename: string;
  defaultOrientation?: 'portrait' | 'landscape';
  kpis?: PdfKpiItem[];
  visualElement?: HTMLElement | null;
  columns: PdfTableColumn[];
  pdfColumns?: PdfTableColumn[];
  rows: PrintPreviewRow[];
}

const MODAL_COPY: Record<
  Language,
  {
    modalTitle: string;
    orientation: string;
    landscape: string;
    portrait: string;
    rowsPerPage: string;
    includeKpis: string;
    viewAllPages: string;
    singlePageView: string;
    pageOf: string;
    rowsCount: string;
    printNow: string;
    exportPdf: string;
    exportingPdf: string;
    close: string;
    sandboxWarn: string;
    emptyTable: string;
    generatedOn: string;
    continuation: string;
  }
> = {
  fr: {
    modalTitle: 'Aperçu avant impression & Mise en page PDF',
    orientation: 'Orientation',
    landscape: 'A4 Paysage',
    portrait: 'A4 Portrait',
    rowsPerPage: 'Lignes / page',
    includeKpis: 'Inclure synthèse KPI',
    viewAllPages: 'Toutes les pages',
    singlePageView: 'Page active',
    pageOf: 'Page',
    rowsCount: 'lignes',
    printNow: 'Imprimer',
    exportPdf: 'Exporter PDF (.pdf)',
    exportingPdf: 'Génération PDF...',
    close: 'Fermer',
    sandboxWarn:
      'Le navigateur bloque la boîte de dialogue d’impression système dans cet aperçu intégré. Utilisez « Exporter PDF (.pdf) » pour télécharger immédiatement le document paginé.',
    emptyTable: 'Aucune ligne à afficher pour le périmètre actuel.',
    generatedOn: 'Édité le',
    continuation: 'Suite du tableau',
  },
  ar: {
    modalTitle: 'معاينة قبل الطباعة وتنسيق ملف PDF',
    orientation: 'الاتجاه',
    landscape: 'A4 أفقي',
    portrait: 'A4 عمودي',
    rowsPerPage: 'أسطر / صفحة',
    includeKpis: 'تضمين ملخص المؤشرات',
    viewAllPages: 'كل الصفحات',
    singlePageView: 'صفحة واحدة',
    pageOf: 'صفحة',
    rowsCount: 'سطر',
    printNow: 'طباعة',
    exportPdf: 'تصدير PDF (.pdf)',
    exportingPdf: 'جاري إنشاء PDF...',
    close: 'إغلاق',
    sandboxWarn:
      'يمنع المتصفح نافذة الطباعة المباشرة داخل هذا الإطار المدمج. استخدم زر « تصدير PDF » لتحميل المستند المنسّق فوراً.',
    emptyTable: 'لا توجد بيانات لعرضها في هذا النطاق.',
    generatedOn: 'تاريخ التحرير',
    continuation: 'تتمة الجدول',
  },
  en: {
    modalTitle: 'Print Preview & PDF Page Layout',
    orientation: 'Orientation',
    landscape: 'A4 Landscape',
    portrait: 'A4 Portrait',
    rowsPerPage: 'Rows / page',
    includeKpis: 'Include KPI summary',
    viewAllPages: 'All pages',
    singlePageView: 'Single page',
    pageOf: 'Page',
    rowsCount: 'rows',
    printNow: 'Print',
    exportPdf: 'Export PDF (.pdf)',
    exportingPdf: 'Generating PDF...',
    close: 'Close',
    sandboxWarn:
      'The browser blocked the native print dialog inside this embedded frame. Click "Export PDF (.pdf)" to download the paginated report immediately.',
    emptyTable: 'No rows available for the current filters.',
    generatedOn: 'Generated on',
    continuation: 'Table continuation',
  },
};

export function PrintPreviewModal({
  open,
  onClose,
  title,
  subtitle,
  pdfTitle,
  pdfSubtitle,
  pdfFilename,
  defaultOrientation,
  kpis,
  visualElement,
  columns,
  pdfColumns,
  rows,
}: PrintPreviewModalProps) {
  const { language, t } = useDgi();
  const copy = MODAL_COPY[language];

  const resolvedDefaultOrientation =
    defaultOrientation ?? (columns.length >= 6 ? 'landscape' : 'portrait');

  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>(
    resolvedDefaultOrientation,
  );
  const [rowsPerPage, setRowsPerPage] = useState<number>(
    resolvedDefaultOrientation === 'landscape' ? 16 : 24,
  );
  const [includeKpis, setIncludeKpis] = useState<boolean>(Boolean(kpis && kpis.length > 0));
  const [viewMode, setViewMode] = useState<'all' | 'single'>('all');
  const [activePage, setActivePage] = useState<number>(1);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);
  const [sandboxBlocked, setSandboxBlocked] = useState<boolean>(false);
  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Reset layout defaults whenever the modal opens for a table
  useEffect(() => {
    if (!open) return;
    const nextOrientation = defaultOrientation ?? (columns.length >= 6 ? 'landscape' : 'portrait');
    setOrientation(nextOrientation);
    setRowsPerPage(nextOrientation === 'landscape' ? 16 : 24);
    setIncludeKpis(Boolean(kpis && kpis.length > 0));
    setActivePage(1);
    setSandboxBlocked(false);
  }, [open, defaultOrientation, columns.length, kpis]);

  // Body print isolation & dynamic @page size rule while modal is open
  useEffect(() => {
    if (!open) return;
    document.body.classList.add('dgi-printing-modal');

    const styleEl = document.createElement('style');
    styleEl.id = 'dgi-dynamic-page-style';
    styleEl.textContent = `@page { size: A4 ${orientation}; margin: 12mm; }`;
    document.head.appendChild(styleEl);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.classList.remove('dgi-printing-modal');
      styleEl.remove();
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, orientation, onClose]);

  const pages = useMemo(() => {
    if (rows.length === 0) return [[]] as PrintPreviewRow[][];

    const hasKpisOnFirst = includeKpis && Boolean(kpis && kpis.length > 0);
    const firstPageLimit = hasKpisOnFirst ? Math.max(8, rowsPerPage - 4) : rowsPerPage;
    const result: PrintPreviewRow[][] = [];

    result.push(rows.slice(0, firstPageLimit));
    let cursor = firstPageLimit;
    while (cursor < rows.length) {
      result.push(rows.slice(cursor, cursor + rowsPerPage));
      cursor += rowsPerPage;
    }
    return result;
  }, [rows, rowsPerPage, includeKpis, kpis]);

  const totalPages = pages.length;
  const safeActivePage = Math.min(activePage, totalPages);

  useEffect(() => {
    if (activePage > totalPages) {
      setActivePage(totalPages);
    }
  }, [activePage, totalPages]);

  const jumpToPage = (pageNum: number) => {
    const clamped = Math.max(1, Math.min(totalPages, pageNum));
    setActivePage(clamped);
    if (viewMode === 'all') {
      pageRefs.current[clamped - 1]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handlePrintClick = () => {
    setSandboxBlocked(false);
    const opened = tryNativePrint();
    if (!opened) {
      setSandboxBlocked(true);
    }
  };

  const handleExportPdfClick = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      await generateUnifiedPdf({
        filename: pdfFilename,
        title: pdfTitle ?? title,
        subtitle: pdfSubtitle ?? subtitle,
        ministry: t('ministry'),
        dgiTitle: t('dgiTitle'),
        language,
        orientation,
        visualElement: includeKpis ? visualElement : null,
        kpis: includeKpis && !visualElement ? kpis : undefined,
        columns: pdfColumns ?? columns,
        rows: rows.map((r) => {
          if (r.pdfCells) return r.pdfCells;
          return r.cells.map((cell, idx) => {
            const sub = r.subtexts?.[idx];
            return sub ? `${cell}\n${sub}` : cell;
          });
        }),
      });
    } finally {
      setExportingPdf(false);
    }
  };

  if (!open) return null;

  const formattedDate = new Date().toLocaleDateString(
    language === 'ar' ? 'ar-DZ' : language === 'en' ? 'en-US' : 'fr-DZ',
  );

  return createPortal(
    <div
      id="dgi-print-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={copy.modalTitle}
    >
      <div
        id="dgi-print-modal-dialog"
        className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden"
      >
        {/* Top Modal Header (hidden during print) */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <Printer className="w-5 h-5 text-emerald-700 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                {copy.modalTitle}
              </h3>
              <p className="text-xs text-slate-500 truncate">
                {title} · {rows.length} {copy.rowsCount} · {totalPages} {copy.pageOf.toLowerCase()}
                {totalPages > 1 ? 's' : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
            aria-label={copy.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Layout & Pagination Toolbar (hidden during print) */}
        <div className="px-5 py-2.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex flex-wrap items-center gap-3">
            {/* Orientation Segmented Control */}
            <div className="flex items-center gap-1.5">
              <LayoutTemplate className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <div className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setOrientation('landscape');
                    setRowsPerPage(16);
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    orientation === 'landscape'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {copy.landscape}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOrientation('portrait');
                    setRowsPerPage(24);
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    orientation === 'portrait'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {copy.portrait}
                </button>
              </div>
            </div>

            {/* Rows per Page */}
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
              <span className="whitespace-nowrap">{copy.rowsPerPage}</span>
              <select
                value={rowsPerPage}
                onChange={(e) => {
                  setRowsPerPage(Number(e.target.value));
                  setActivePage(1);
                }}
                className="h-7 px-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900 cursor-pointer"
              >
                <option value={12}>12</option>
                <option value={16}>16</option>
                <option value={20}>20</option>
                <option value={24}>24</option>
                <option value={35}>35</option>
                <option value={50}>50</option>
              </select>
            </label>

            {/* Optional KPI Summary Toggle */}
            {kpis && kpis.length > 0 && (
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeKpis}
                  onChange={(e) => {
                    setIncludeKpis(e.target.checked);
                    setActivePage(1);
                  }}
                  className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                />
                <span className="whitespace-nowrap">{copy.includeKpis}</span>
              </label>
            )}
          </div>

          {/* Page View Mode & Page Jumper */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('all')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3 h-3" />
                {copy.viewAllPages}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('single')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'single'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {copy.singlePageView}
              </button>
            </div>

            {totalPages > 1 && (
              <div className="inline-flex items-center gap-1 text-xs text-slate-700">
                <button
                  type="button"
                  disabled={safeActivePage <= 1}
                  onClick={() => jumpToPage(safeActivePage - 1)}
                  className="p-1 bg-white border border-slate-300 rounded-md hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  aria-label={t('previous')}
                >
                  <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                </button>
                <span className="px-2 font-mono tabular-nums whitespace-nowrap">
                  {copy.pageOf} {safeActivePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safeActivePage >= totalPages}
                  onClick={() => jumpToPage(safeActivePage + 1)}
                  className="p-1 bg-white border border-slate-300 rounded-md hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  aria-label={t('next')}
                >
                  <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Sandboxed Iframe Warning Banner (only shown if window.print() is blocked) */}
        {sandboxBlocked && (
          <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center gap-2.5 text-xs text-amber-800 no-print">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>{copy.sandboxWarn}</span>
          </div>
        )}

        {/* Paginated A4 Sheet Viewport */}
        <div
          id="dgi-print-modal-viewport"
          className="flex-1 overflow-y-auto bg-slate-200/75 p-4 sm:p-6 space-y-6"
        >
          {pages.map((pageRows, pageIndex) => {
            const pageNum = pageIndex + 1;
            const isFirst = pageIndex === 0;
            const isHiddenInSingleMode = viewMode === 'single' && pageNum !== safeActivePage;

            return (
              <div
                key={`print-page-${pageNum}`}
                ref={(el) => {
                  pageRefs.current[pageIndex] = el;
                }}
                dir={language === 'ar' ? 'rtl' : 'ltr'}
                className={`dgi-paper-sheet mx-auto rounded-lg shadow-md p-6 sm:p-8 flex flex-col justify-between transition-all ${
                  orientation === 'landscape'
                    ? 'max-w-[1040px] min-h-[660px]'
                    : 'max-w-[740px] min-h-[960px]'
                } ${isHiddenInSingleMode ? 'hidden print:block' : ''}`}
              >
                <div className="space-y-4">
                  {/* Official Sheet Header */}
                  {isFirst ? (
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-emerald-700 pb-3.5">
                      <div className="space-y-1">
                        <DgiLanguageLogo className="h-10 w-auto mb-1.5" />
                        <div className="text-[11px] font-medium dgi-paper-muted">
                          {t('ministry')}
                        </div>
                        <h4 className="text-base sm:text-lg font-bold tracking-tight">
                          {t('dgiTitle')} — {title}
                        </h4>
                        {subtitle && (
                          <div className="text-xs dgi-paper-muted">{subtitle}</div>
                        )}
                      </div>
                      <div className="text-end text-[11px] dgi-paper-muted space-y-0.5 font-mono tabular-nums">
                        <div>
                          {copy.generatedOn} : {formattedDate}
                        </div>
                        <div>
                          {rows.length} {copy.rowsCount}
                        </div>
                        <div>
                          {copy.pageOf} {pageNum} / {totalPages}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-4 border-b border-slate-300 pb-2 text-xs">
                      <div className="font-semibold">
                        {t('dgiTitle')} — {title}{' '}
                        <span className="font-normal dgi-paper-muted">({copy.continuation})</span>
                      </div>
                      <div className="font-mono tabular-nums dgi-paper-muted">
                        {copy.pageOf} {pageNum} / {totalPages}
                      </div>
                    </div>
                  )}

                  {/* Optional KPI Strip on Page 1 */}
                  {isFirst && includeKpis && kpis && kpis.length > 0 && (
                    <div
                      className={`grid gap-2.5 ${
                        kpis.length >= 4
                          ? 'grid-cols-2 sm:grid-cols-4'
                          : kpis.length === 3
                            ? 'grid-cols-3'
                            : 'grid-cols-2'
                      }`}
                    >
                      {kpis.map((kpi, idx) => (
                        <div
                          key={`${kpi.label}-${idx}`}
                          className="dgi-paper-subtle border rounded-lg px-3 py-2.5"
                        >
                          <div className="text-[11px] dgi-paper-muted truncate">{kpi.label}</div>
                          <div className="text-sm sm:text-base font-bold font-mono tabular-nums mt-0.5">
                            {kpi.value}
                          </div>
                          {kpi.sub && (
                            <div className="text-[10px] dgi-paper-muted font-mono tabular-nums mt-0.5 truncate">
                              {kpi.sub}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Paginated Data Table */}
                  <div className="border border-slate-300 rounded-md overflow-hidden">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-emerald-800 text-white text-[11px] font-semibold">
                          {columns.map((col, colIdx) => (
                            <th
                              key={`${col.header}-${colIdx}`}
                              className={`py-2 px-2.5 whitespace-nowrap ${
                                col.align === 'right'
                                  ? 'text-right rtl:text-left'
                                  : col.align === 'center'
                                    ? 'text-center'
                                    : 'text-left rtl:text-right'
                              }`}
                            >
                              {col.header}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {pageRows.length === 0 ? (
                          <tr>
                            <td
                              colSpan={columns.length}
                              className="py-10 px-4 text-center text-xs dgi-paper-muted"
                            >
                              {copy.emptyTable}
                            </td>
                          </tr>
                        ) : (
                          pageRows.map((row, rowIdx) => (
                            <tr key={row.id ?? `row-${pageNum}-${rowIdx}`}>
                              {row.cells.map((cell, cellIdx) => {
                                const col = columns[cellIdx];
                                const subtext = row.subtexts?.[cellIdx];
                                const isRight = col?.align === 'right';
                                const isCenter = col?.align === 'center';
                                return (
                                  <td
                                    key={cellIdx}
                                    className={`py-1.5 px-2.5 align-top ${
                                      isRight
                                        ? 'text-right rtl:text-left font-mono tabular-nums whitespace-nowrap'
                                        : isCenter
                                          ? 'text-center whitespace-nowrap'
                                          : 'text-left rtl:text-right'
                                    } ${col?.highlight ? 'font-semibold dgi-paper-highlight' : ''}`}
                                  >
                                    <div className={cellIdx === 0 ? 'font-medium' : ''}>{cell}</div>
                                    {subtext && (
                                      <div className="text-[10px] dgi-paper-muted mt-0.5">
                                        {subtext}
                                      </div>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Official Page Footer */}
                <div className="pt-3 mt-4 border-t border-slate-200 flex items-center justify-between text-[10px] dgi-paper-muted font-mono tabular-nums">
                  <span>© {new Date().getFullYear()} Direction Générale des Impôts — Algérie</span>
                  <span>
                    {copy.pageOf} {pageNum} / {totalPages}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Action Bar (hidden during print) */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {orientation === 'landscape' ? copy.landscape : copy.portrait} · {totalPages}{' '}
            {copy.pageOf.toLowerCase()}
            {totalPages > 1 ? 's' : ''} · {rows.length} {copy.rowsCount}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {copy.close}
            </button>
            <button
              type="button"
              onClick={() => void handleExportPdfClick()}
              disabled={exportingPdf || rows.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileText className="w-4 h-4 text-emerald-700" />
              {exportingPdf ? copy.exportingPdf : copy.exportPdf}
            </button>
            <button
              type="button"
              onClick={handlePrintClick}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              {copy.printNow}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
