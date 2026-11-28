import * as XLSX from 'xlsx';
import type {
  AggregatedKpis,
  AuditLog,
  Diw,
  Dri,
  FiscalDeclaration,
  FiscalUnit,
  UserProfile,
} from '../types/dgi';
import { safeRate } from './kpi';

export interface ExcelSheetInput {
  name: string;
  rows: Record<string, string | number | boolean>[];
}

function sanitizeSheetName(name: string): string {
  const cleaned = name.replace(/[\\/?*[\]:]/g, ' ').replace(/\s+/g, ' ').trim();
  return (cleaned || 'Feuille').slice(0, 31);
}

function autoFitColumns(rows: Record<string, string | number | boolean>[]): XLSX.ColInfo[] {
  if (rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    let maxLen = key.length;
    for (const row of rows) {
      const val = row[key];
      const str = val === null || val === undefined ? '' : String(val);
      if (str.length > maxLen) maxLen = str.length;
    }
    return { wch: Math.min(46, Math.max(12, maxLen + 3)) };
  });
}

export function downloadExcelWorkbook(sheets: ExcelSheetInput[], filenameBase: string): void {
  const wb = XLSX.utils.book_new();
  const usedNames = new Set<string>();

  for (const sheet of sheets) {
    const safeRows = sheet.rows.length > 0 ? sheet.rows : [{ Info: 'Aucune donnée disponible' }];
    const ws = XLSX.utils.json_to_sheet(safeRows);
    ws['!cols'] = autoFitColumns(safeRows);

    let sheetName = sanitizeSheetName(sheet.name);
    let suffix = 2;
    while (usedNames.has(sheetName)) {
      const base = sanitizeSheetName(sheet.name).slice(0, 28);
      sheetName = `${base}_${suffix++}`;
    }
    usedNames.add(sheetName);
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const safeFile = filenameBase.replace(/[^a-zA-Z0-9_-]/g, '_');
  XLSX.writeFile(wb, `${safeFile}-${stamp}.xlsx`);
}

function mapDeclarationRow(d: FiscalDeclaration): Record<string, string | number> {
  const popTotal = d.popPmReel + d.popPmForfait + d.popPpReel + d.popPpForfait;
  const declTotal = d.telDeclPmReel + d.telDeclPmForfait + d.telDeclPpReel + d.telDeclPpForfait;
  const paieTotal = d.telPaiePmReel + d.telPaiePmForfait + d.telPaiePpReel + d.telPaiePpForfait;

  return {
    Période: d.period,
    DRI: d.driName,
    DIW: d.diwName,
    Structure: d.unitName,
    Type: d.unitType,
    'Sous-type SVI': d.sviSubType,
    'Pop. PM Réel': d.popPmReel,
    'Pop. PM IFU': d.popPmForfait,
    'Pop. PP Réel': d.popPpReel,
    'Pop. PP IFU': d.popPpForfait,
    'Population Fiscale Totale': popTotal,
    'Télédécl. PM Réel': d.telDeclPmReel,
    'Télédécl. PM IFU': d.telDeclPmForfait,
    'Télédécl. PP Réel': d.telDeclPpReel,
    'Télédécl. PP IFU': d.telDeclPpForfait,
    'Télédécl. Totale': declTotal,
    'Taux Télédécl. (%)': Number(safeRate(declTotal, popTotal).toFixed(2)),
    'Télépaiem. PM Réel': d.telPaiePmReel,
    'Télépaiem. PM IFU': d.telPaiePmForfait,
    'Télépaiem. PP Réel': d.telPaiePpReel,
    'Télépaiem. PP IFU': d.telPaiePpForfait,
    'Télépaiem. Total': paieTotal,
    'Taux Télépaiem. (%)': Number(safeRate(paieTotal, popTotal).toFixed(2)),
    'Taux Transformation (%)': Number(safeRate(paieTotal, declTotal).toFixed(2)),
    Statut: d.status,
    Observations: d.observations ?? '',
    Auteur: d.authorName,
  };
}

export function exportDashboardToExcel(
  summaryRows: { title: string; subtitle: string; kpis: AggregatedKpis }[],
  declarations: FiscalDeclaration[],
  filenameBase: string,
): void {
  const synthRows = summaryRows.map((row) => ({
    'Entité / Structure': row.title,
    Détails: row.subtitle,
    'Population Fiscale': row.kpis.totalPop,
    'Pop. PM': row.kpis.totalPopPm,
    'Pop. PP': row.kpis.totalPopPp,
    Télédéclarations: row.kpis.totalTelDecl,
    'Taux Télédécl. (%)': Number(row.kpis.tauxTelDeclGlobal.toFixed(2)),
    Télépaiements: row.kpis.totalTelPaie,
    'Taux Télépaiem. (%)': Number(row.kpis.tauxTelPaieGlobal.toFixed(2)),
    'Transformation (%)': Number(row.kpis.tauxTransformation.toFixed(2)),
  }));

  const detailRows = declarations.map(mapDeclarationRow);

  downloadExcelWorkbook(
    [
      { name: 'Synthèse Hiérarchique', rows: synthRows },
      { name: 'Détail Déclarations', rows: detailRows },
    ],
    filenameBase,
  );
}

export function exportDeclarationsToExcel(
  declarations: FiscalDeclaration[],
  filenameBase: string,
  sheetName = 'Déclarations Fiscales',
): void {
  downloadExcelWorkbook(
    [{ name: sheetName, rows: declarations.map(mapDeclarationRow) }],
    filenameBase,
  );
}

export function exportStructuresToExcel(
  units: FiscalUnit[],
  dris: Dri[],
  diws: Diw[],
  filenameBase: string,
): void {
  const driMap = new Map(dris.map((d) => [d.id, d]));
  const diwMap = new Map(diws.map((w) => [w.id, w]));

  const rows = units.map((u) => {
    const diw = diwMap.get(u.diwId);
    const dri = driMap.get(u.driId);
    return {
      Code: u.code,
      'Code SAP': u.sapId ?? '',
      Intitulé: u.name,
      Type: u.type,
      'Sous-type SVI': u.sviSubType,
      'SVI Rattachement': u.sviName ?? '',
      'Code Wilaya': diw?.wilayaCode ?? '',
      DIW: u.diwName,
      DRI: dri?.name ?? u.driName,
      Région: dri?.region ?? '',
      Actif: u.active ? 'Oui' : 'Non',
    };
  });

  downloadExcelWorkbook([{ name: 'Structures DGI', rows }], filenameBase);
}

export function exportUsersToExcel(
  users: UserProfile[],
  dris: Dri[],
  diws: Diw[],
  units: FiscalUnit[],
  filenameBase: string,
): void {
  const driMap = new Map(dris.map((d) => [d.id, d.name]));
  const diwMap = new Map(diws.map((w) => [w.id, w.name]));
  const unitMap = new Map(units.map((u) => [u.id, u.name]));

  const rows = users.map((u) => ({
    UID: u.uid,
    'Nom Complet': u.displayName,
    Email: u.email,
    Rôle: u.role,
    DRI: u.driId ? (driMap.get(u.driId) ?? u.driId) : 'Toutes DRI (National)',
    DIW: u.diwId ? (diwMap.get(u.diwId) ?? u.diwId) : 'Toutes DIW',
    Structure: u.unitId ? (unitMap.get(u.unitId) ?? u.unitId) : 'Toutes structures',
    Statut: u.active ? 'Actif' : 'Désactivé',
    'Code local défini': u.hasPassword ? 'Oui' : 'Non',
    'Créé le': u.createdAt ? new Date(u.createdAt).toLocaleString('fr-FR') : '',
  }));

  downloadExcelWorkbook([{ name: 'Utilisateurs RBAC', rows }], filenameBase);
}

export function exportAuditLogsToExcel(logs: AuditLog[], filenameBase: string): void {
  const rows = logs.map((l) => ({
    ID: l.id,
    'Date / Heure': l.createdAt ? new Date(l.createdAt).toLocaleString('fr-FR') : '',
    Acteur: l.actorName,
    Rôle: l.actorRole,
    Action: l.action,
    'Type Cible': l.targetType,
    'ID Cible': l.targetId,
    Détail: l.summary,
  }));

  downloadExcelWorkbook([{ name: 'Journal Activité', rows }], filenameBase);
}
