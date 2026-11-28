import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AuditLog, Diw, Dri, FiscalDeclaration, FiscalUnit, UserProfile } from '../types/dgi';
import type { Language } from './i18n';
import { safeRate } from './kpi';

export interface PdfTableColumn {
  header: string;
  align?: 'left' | 'right' | 'center';
  width?: number;
  highlight?: boolean;
}

export interface PdfKpiItem {
  label: string;
  value: string;
  sub?: string;
}

export interface UnifiedPdfOptions {
  filename: string;
  title: string;
  subtitle?: string;
  ministry?: string;
  dgiTitle?: string;
  language?: Language;
  orientation?: 'portrait' | 'landscape';
  /** Optional DOM element (charts, map, cards, or full view) captured cleanly via html2canvas */
  visualElement?: HTMLElement | null;
  /** Optional structured KPI strip rendered natively as crisp vector cards */
  kpis?: PdfKpiItem[];
  /** Optional structured table rendered cleanly across pages via jspdf-autotable */
  columns?: PdfTableColumn[];
  rows?: (string | number)[][];
}

const colorCache = new Map<string, string>();
let resolverCtx: CanvasRenderingContext2D | null | undefined;

function getColorResolverCtx(): CanvasRenderingContext2D | null {
  if (resolverCtx !== undefined) return resolverCtx;
  try {
    const c = document.createElement('canvas');
    c.width = 1;
    c.height = 1;
    resolverCtx = c.getContext('2d', { willReadFrequently: true });
  } catch {
    resolverCtx = null;
  }
  return resolverCtx ?? null;
}

/**
 * Resolves modern CSS Color Level 4 strings (oklch, oklab, color-mix, lab, lch)
 * into standard rgba(...) strings so html2canvas never throws on Tailwind v4 CSS.
 */
function resolveCssColorToRgba(colorExpr: string): string {
  const cached = colorCache.get(colorExpr);
  if (cached) return cached;

  const ctx = getColorResolverCtx();
  if (!ctx) return 'rgb(15, 23, 42)';

  try {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = 'rgba(0, 0, 0, 0)';
    ctx.fillStyle = colorExpr;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    const out =
      a === 255
        ? `rgb(${r}, ${g}, ${b})`
        : `rgba(${r}, ${g}, ${b}, ${Number((a / 255).toFixed(3))})`;
    colorCache.set(colorExpr, out);
    return out;
  } catch {
    return 'rgb(15, 23, 42)';
  }
}

function replaceUnsupportedColorFunctions(cssText: string): string {
  // Replace oklch(...), oklab(...), lab(...), lch(...) inside CSS rules/variables
  return cssText.replace(/\b(?:oklch|oklab|lab|lch)\([^()]+\)/gi, (match) =>
    resolveCssColorToRgba(match),
  );
}

function sanitizeClonedDocumentForHtml2Canvas(clonedDoc: Document, clonedRoot: HTMLElement): void {
  // Force clean light mode in cloned document
  clonedDoc.documentElement.classList.remove('dark');
  clonedDoc.body.style.backgroundColor = '#ffffff';
  clonedDoc.body.style.color = '#0f172a';

  // 1. Convert inline <style> tags containing oklch/oklab
  const styleTags = Array.from(clonedDoc.querySelectorAll('style'));
  for (const styleTag of styleTags) {
    if (styleTag.textContent && /(?:oklch|oklab|lab|lch)\(/i.test(styleTag.textContent)) {
      styleTag.textContent = replaceUnsupportedColorFunctions(styleTag.textContent);
    }
  }

  // 2. Convert same-origin <link rel="stylesheet"> rules (production Vite builds)
  const linkTags = Array.from(clonedDoc.querySelectorAll('link[rel="stylesheet"]'));
  for (const link of linkTags) {
    try {
      const sheet = (link as HTMLLinkElement).sheet;
      if (!sheet) continue;
      const rules = Array.from(sheet.cssRules)
        .map((r) => r.cssText)
        .join('\n');
      if (/(?:oklch|oklab|lab|lch)\(/i.test(rules)) {
        const replacement = clonedDoc.createElement('style');
        replacement.textContent = replaceUnsupportedColorFunctions(rules);
        link.parentNode?.insertBefore(replacement, link);
        (link as HTMLLinkElement).disabled = true;
      }
    } catch {
      // Ignore cross-origin sheets if any
    }
  }

  // 3. Fallback element-level computed style normalization for color-mix() / CSS vars
  const win = clonedDoc.defaultView ?? window;
  const colorProps = [
    'color',
    'backgroundColor',
    'borderTopColor',
    'borderRightColor',
    'borderBottomColor',
    'borderLeftColor',
    'outlineColor',
    'fill',
    'stroke',
  ] as const;

  const nodes: HTMLElement[] = [clonedRoot, ...Array.from(clonedRoot.querySelectorAll<HTMLElement>('*'))];
  for (const el of nodes) {
    const cs = win.getComputedStyle(el);
    for (const prop of colorProps) {
      const val = cs[prop];
      if (val && /(?:oklch|oklab|color-mix|lab|lch)\(/i.test(val)) {
        el.style[prop] = resolveCssColorToRgba(val);
      }
    }
  }
}

/**
 * Normalizes strings for jsPDF built-in Helvetica (WinAnsi).
 */
export function sanitizePdfText(input: string): string {
  return String(input ?? '')
    .replace(/[\u00A0\u202F\u2009]/g, ' ')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[—–]/g, '-')
    .replace(/·/g, '|')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function loadLogoAsDataUrl(language: Language): Promise<{ dataUrl: string; ratio: number } | null> {
  const src =
    language === 'ar'
      ? '/assets/aistudio/Logoar_af4a3320.png'
      : language === 'en'
        ? '/assets/aistudio/Logoen_ac2bac2d.png'
        : '/assets/aistudio/Logofr_50aa6f4a.png';

  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Logo load error'));
      img.src = src;
    });
    const canvas = document.createElement('canvas');
    const maxW = 900;
    const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return {
      dataUrl: canvas.toDataURL('image/png'),
      ratio: img.naturalWidth / Math.max(1, img.naturalHeight),
    };
  } catch {
    return null;
  }
}

async function captureElementCanvas(element: HTMLElement): Promise<HTMLCanvasElement> {
  const root = document.documentElement;
  const wasDark = root.classList.contains('dark');
  if (wasDark) root.classList.remove('dark');

  try {
    return await html2canvas(element, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
      ignoreElements: (el) =>
        el.classList?.contains('no-print') || el.hasAttribute('data-pdf-ignore'),
      onclone: (clonedDoc, clonedEl) => {
        sanitizeClonedDocumentForHtml2Canvas(clonedDoc, clonedEl as HTMLElement);
      },
    });
  } finally {
    if (wasDark) root.classList.add('dark');
  }
}

function drawPageFooter(doc: jsPDF, margin: number): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const pageCount = doc.getNumberOfPages();
  const pageNum = doc.getCurrentPageInfo().pageNumber;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `© ${new Date().getFullYear()} Direction Generale des Impots - Algerie`,
    margin,
    pageHeight - 8,
  );
  doc.text(`Page ${pageNum} / ${pageCount}`, pageWidth - margin, pageHeight - 8, {
    align: 'right',
  });
}

function addCanvasSlicedAcrossPages(
  doc: jsPDF,
  canvas: HTMLCanvasElement,
  startY: number,
  margin: number,
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const printableW = pageWidth - margin * 2;
  const bottomReserve = 14;
  const imgData = canvas.toDataURL('image/png');
  const totalImgH = (canvas.height * printableW) / Math.max(1, canvas.width);

  const firstPageAvailH = pageHeight - startY - bottomReserve;
  if (totalImgH <= firstPageAvailH) {
    doc.addImage(imgData, 'PNG', margin, startY, printableW, totalImgH);
    return startY + totalImgH + 6;
  }

  // Multi-page vertical slice of the captured DOM canvas
  let remainingPx = canvas.height;
  let offsetPx = 0;
  let y = startY;

  while (remainingPx > 0) {
    const availMm = pageHeight - y - bottomReserve;
    const slicePx = Math.min(remainingPx, Math.floor((availMm * canvas.width) / printableW));
    if (slicePx <= 0) {
      doc.addPage();
      y = margin;
      continue;
    }

    const sliceCanvas = document.createElement('canvas');
    sliceCanvas.width = canvas.width;
    sliceCanvas.height = slicePx;
    const sCtx = sliceCanvas.getContext('2d');
    if (sCtx) {
      sCtx.fillStyle = '#ffffff';
      sCtx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
      sCtx.drawImage(canvas, 0, offsetPx, canvas.width, slicePx, 0, 0, canvas.width, slicePx);
      const sliceMmH = (slicePx * printableW) / canvas.width;
      doc.addImage(sliceCanvas.toDataURL('image/png'), 'PNG', margin, y, printableW, sliceMmH);
      y += sliceMmH + 6;
    }

    offsetPx += slicePx;
    remainingPx -= slicePx;
    if (remainingPx > 0) {
      doc.addPage();
      y = margin;
    }
  }

  return y;
}

/**
 * Unified PDF generation utility combining jsPDF, jspdf-autotable, and html2canvas.
 * Supports:
 * - Pure DOM/view visual capture via `visualElement` (charts, 58-wilaya map, KPIs, Arabic RTL)
 * - Vector KPI cards + paginated `columns`/`rows` tables
 * - Hybrid composite reports (visual snapshot + multi-page structured data table)
 */
export async function generateUnifiedPdf(options: UnifiedPdfOptions): Promise<void> {
  const language: Language = options.language ?? 'fr';
  const orientation = options.orientation ?? 'landscape';
  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  let cursorY = 12;

  // 1. Official DGI Header with Multilingual Logo
  const logo = await loadLogoAsDataUrl(language);
  if (logo) {
    const logoHeight = 13;
    const logoWidth = Math.min(95, logoHeight * logo.ratio);
    doc.addImage(logo.dataUrl, 'PNG', margin, cursorY, logoWidth, logoHeight);
  }

  const isLatin = language !== 'ar';
  const ministryText = isLatin
    ? sanitizePdfText(options.ministry ?? 'Ministere des Finances - Republique Algerienne Democratique et Populaire')
    : 'Ministere des Finances - Republique Algerienne Democratique et Populaire';
  const titleText = isLatin
    ? sanitizePdfText(`${options.dgiTitle ? `${options.dgiTitle} - ` : ''}${options.title}`)
    : sanitizePdfText(options.title) || 'Direction Generale des Impots (DGI Algerie) - Rapport';
  const subtitleText = sanitizePdfText(
    `${options.subtitle ? `${options.subtitle} | ` : ''}${new Date().toLocaleDateString('fr-FR')}`,
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(ministryText, pageWidth - margin, cursorY + 3.5, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(titleText, pageWidth - margin, cursorY + 9.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(subtitleText, pageWidth - margin, cursorY + 14.5, { align: 'right' });

  cursorY += 18;
  doc.setDrawColor(4, 120, 87);
  doc.setLineWidth(0.6);
  doc.line(margin, cursorY, pageWidth - margin, cursorY);
  cursorY += 5;

  // 2. Optional Vector KPI Cards
  if (options.kpis && options.kpis.length > 0) {
    const count = options.kpis.length;
    const gap = 4;
    const cardW = (pageWidth - margin * 2 - gap * (count - 1)) / count;
    const cardH = 18;

    options.kpis.forEach((kpi, idx) => {
      const x = margin + idx * (cardW + gap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.3);
      doc.roundedRect(x, cursorY, cardW, cardH, 2, 2, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(sanitizePdfText(kpi.label), x + 3.5, cursorY + 5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      doc.text(sanitizePdfText(kpi.value), x + 3.5, cursorY + 11);

      if (kpi.sub) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(71, 85, 105);
        doc.text(sanitizePdfText(kpi.sub), x + 3.5, cursorY + 15.5);
      }
    });

    cursorY += cardH + 6;
  }

  // 3. Optional Visual View Capture via html2canvas (Charts, 58-Wilaya Map, Cards)
  if (options.visualElement) {
    const canvas = await captureElementCanvas(options.visualElement);
    cursorY = addCanvasSlicedAcrossPages(doc, canvas, cursorY, margin);
  }

  // 4. Optional Structured Table via jspdf-autotable
  if (options.columns && options.columns.length > 0 && options.rows) {
    if (cursorY > pageHeight - 40) {
      doc.addPage();
      cursorY = margin;
    }

    const columnStyles: Record<number, { halign?: 'left' | 'right' | 'center'; cellWidth?: number | 'auto'; fontStyle?: 'bold' | 'normal'; textColor?: [number, number, number] }> = {};
    options.columns.forEach((col, i) => {
      columnStyles[i] = {
        halign: col.align ?? 'left',
        cellWidth: col.width ?? 'auto',
        ...(col.highlight ? { fontStyle: 'bold', textColor: [4, 120, 87] } : {}),
      };
    });

    autoTable(doc, {
      startY: cursorY,
      head: [options.columns.map((c) => sanitizePdfText(c.header))],
      body: options.rows.map((r) => r.map((cell) => sanitizePdfText(String(cell ?? '')))),
      margin: { left: margin, right: margin, bottom: 16 },
      styles: {
        font: 'helvetica',
        fontSize: 8,
        cellPadding: 2.5,
        textColor: [15, 23, 42],
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [4, 120, 87],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles,
      didDrawPage: () => drawPageFooter(doc, margin),
    });
  } else {
    // Draw footers on all pages for visual-only captures
    const totalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      drawPageFooter(doc, margin);
    }
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const safeFile = sanitizePdfText(options.filename).replace(/[^a-zA-Z0-9_-]/g, '_') || 'rapport-dgi';
  doc.save(`${safeFile}-${stamp}.pdf`);
}

export async function exportDeclarationsTableToPdf(
  declarations: FiscalDeclaration[],
  opts: {
    title: string;
    subtitle?: string;
    filename: string;
    language?: Language;
    visualElement?: HTMLElement | null;
    kpis?: PdfKpiItem[];
  },
): Promise<void> {
  await generateUnifiedPdf({
    filename: opts.filename,
    title: opts.title,
    subtitle: opts.subtitle,
    language: opts.language,
    visualElement: opts.visualElement,
    kpis: opts.kpis,
    columns: [
      { header: 'Periode', width: 20 },
      { header: 'DRI' },
      { header: 'DIW' },
      { header: 'Structure' },
      { header: 'Type', width: 22 },
      { header: 'Pop. Fiscale', align: 'right', width: 24 },
      { header: 'Teledecl.', align: 'right', width: 22 },
      { header: 'Taux Decl.', align: 'right', width: 22, highlight: true },
      { header: 'Telepaie.', align: 'right', width: 22 },
      { header: 'Taux Paie.', align: 'right', width: 22 },
      { header: 'Statut', width: 18 },
    ],
    rows: declarations.map((d) => {
      const pop = d.popPmReel + d.popPmForfait + d.popPpReel + d.popPpForfait;
      const decl = d.telDeclPmReel + d.telDeclPmForfait + d.telDeclPpReel + d.telDeclPpForfait;
      const paie = d.telPaiePmReel + d.telPaiePmForfait + d.telPaiePpReel + d.telPaiePpForfait;
      return [
        d.period,
        d.driName,
        d.diwName,
        d.unitName,
        d.unitType === 'SVI' ? `SVI ${d.sviSubType}` : d.unitType,
        pop.toLocaleString('en-US'),
        decl.toLocaleString('en-US'),
        `${safeRate(decl, pop).toFixed(1)}%`,
        paie.toLocaleString('en-US'),
        `${safeRate(paie, pop).toFixed(1)}%`,
        d.status,
      ];
    }),
  });
}

export async function exportStructuresTableToPdf(
  units: FiscalUnit[],
  dris: Dri[],
  diws: Diw[],
  filename: string,
  language: Language = 'fr',
): Promise<void> {
  const driMap = new Map(dris.map((d) => [d.id, d]));
  const diwMap = new Map(diws.map((w) => [w.id, w]));

  await generateUnifiedPdf({
    filename,
    title: 'Referentiel National des Structures Fiscales',
    subtitle: `${units.length} structures | ${dris.length} DRI | ${diws.length} DIW`,
    language,
    columns: [
      { header: 'Code', width: 24 },
      { header: 'SAP ID', width: 24 },
      { header: 'Structure' },
      { header: 'Type', width: 24 },
      { header: 'DIW' },
      { header: 'DRI' },
      { header: 'Statut', width: 18 },
    ],
    rows: units.map((u) => [
      u.code,
      u.sapId ?? '-',
      u.name,
      u.type === 'SVI' ? `SVI ${u.sviSubType}` : u.type,
      `${diwMap.get(u.diwId)?.wilayaCode ?? ''} ${u.diwName}`.trim(),
      driMap.get(u.driId)?.name ?? u.driName,
      u.active ? 'Actif' : 'Inactif',
    ]),
  });
}

export async function exportUsersTableToPdf(
  users: UserProfile[],
  dris: Dri[],
  diws: Diw[],
  units: FiscalUnit[],
  filename: string,
  language: Language = 'fr',
): Promise<void> {
  const driMap = new Map(dris.map((d) => [d.id, d.name]));
  const diwMap = new Map(diws.map((w) => [w.id, w.name]));
  const unitMap = new Map(units.map((u) => [u.id, u.name]));

  await generateUnifiedPdf({
    filename,
    title: 'Habilitations & Comptes Utilisateurs (RBAC)',
    subtitle: `${users.length} comptes enregistres`,
    language,
    columns: [
      { header: 'Nom Complet' },
      { header: 'Email' },
      { header: 'Role', width: 22 },
      { header: 'Perimetre Territorial' },
      { header: 'Statut', width: 22, highlight: true },
    ],
    rows: users.map((u) => [
      u.displayName,
      u.email,
      u.role.toUpperCase(),
      [
        u.driId ? (driMap.get(u.driId) ?? u.driId) : 'National',
        u.diwId ? (diwMap.get(u.diwId) ?? u.diwId) : 'Toutes DIW',
        u.unitId ? (unitMap.get(u.unitId) ?? u.unitId) : 'Toutes structures',
      ].join(' / '),
      u.active ? 'Actif' : 'Desactive',
    ]),
  });
}

export async function exportAuditLogsTableToPdf(
  logs: AuditLog[],
  filename: string,
  language: Language = 'fr',
  visualElement?: HTMLElement | null,
): Promise<void> {
  await generateUnifiedPdf({
    filename,
    title: "Journal d'Activite & Tracabilite Securite",
    subtitle: `${logs.length} evenements enregistres`,
    language,
    visualElement,
    columns: [
      { header: 'Date / Heure', width: 34 },
      { header: 'Acteur', width: 42 },
      { header: 'Role', width: 18 },
      { header: 'Action', width: 36, highlight: true },
      { header: 'Cible', width: 32 },
      { header: 'Detail' },
    ],
    rows: logs.map((l) => [
      l.createdAt ? new Date(l.createdAt).toLocaleString('fr-FR') : '-',
      l.actorName,
      l.actorRole,
      l.action,
      `${l.targetType}:${l.targetId}`,
      l.summary,
    ]),
  });
}
