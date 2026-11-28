import type {
  AggregatedKpis,
  DeclarationStatus,
  FiscalDeclaration,
  FiscalMetrics,
  SviSubType,
  UnitType,
  UserRole,
} from '../types/dgi';
import type { Language } from './i18n';

export const EMPTY_METRICS: FiscalMetrics = {
  popPmReel: 0,
  popPmForfait: 0,
  popPpReel: 0,
  popPpForfait: 0,
  telDeclPmReel: 0,
  telDeclPmForfait: 0,
  telDeclPpReel: 0,
  telDeclPpForfait: 0,
  telPaiePmReel: 0,
  telPaiePmForfait: 0,
  telPaiePpReel: 0,
  telPaiePpForfait: 0,
};

export const ROLE_LABELS: Record<UserRole, string> = {
  pending: 'En attente d’habilitation',
  agent: 'Agent de Saisie',
  dg: 'Directeur Général',
  admin: 'Administrateur',
};

export const STATUS_LABELS: Record<DeclarationStatus, string> = {
  brouillon: 'Brouillon',
  publie: 'Publié',
};

export function formatRoleLabel(role: UserRole, lang: Language = 'fr'): string {
  if (lang === 'ar') {
    switch (role) {
      case 'pending':
        return 'في انتظار التفعيل';
      case 'agent':
        return 'عون إدخال البيانات';
      case 'dg':
        return 'المدير العام';
      case 'admin':
        return 'مسؤول النظام';
    }
  }
  if (lang === 'en') {
    switch (role) {
      case 'pending':
        return 'Pending Authorization';
      case 'agent':
        return 'Data Entry Agent';
      case 'dg':
        return 'Director General';
      case 'admin':
        return 'Administrator';
    }
  }
  return ROLE_LABELS[role] ?? role;
}

export function formatStatusLabel(status: DeclarationStatus, lang: Language = 'fr'): string {
  if (lang === 'ar') {
    return status === 'publie' ? 'منشور' : 'مسودة';
  }
  if (lang === 'en') {
    return status === 'publie' ? 'Published' : 'Draft';
  }
  return STATUS_LABELS[status] ?? status;
}

const MONTHS_FR = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

const MONTHS_AR = [
  'جانفي',
  'فيفري',
  'مارس',
  'أفريل',
  'ماي',
  'جوان',
  'جويلية',
  'أوت',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatPeriod(period: string, lang: Language = 'fr'): string {
  const parts = period.split('-');
  if (parts.length !== 2) return period;
  const year = parts[0];
  const monthIdx = Number(parts[1]) - 1;
  if (Number.isNaN(monthIdx) || monthIdx < 0 || monthIdx > 11) return period;
  const months = lang === 'ar' ? MONTHS_AR : lang === 'en' ? MONTHS_EN : MONTHS_FR;
  return `${months[monthIdx]} ${year}`;
}

export function formatPeriodFr(period: string): string {
  return formatPeriod(period, 'fr');
}

export function formatUnitTypeLabel(type: UnitType, sviSubType: SviSubType, lang: Language = 'fr'): string {
  if (type === 'SVI') {
    if (sviSubType === 'RECETTE') {
      return lang === 'ar' ? 'قباضة الضرائب (SVI)' : lang === 'en' ? 'SVI · Receivership' : 'SVI · Recette';
    }
    if (sviSubType === 'INSPECTION') {
      return lang === 'ar' ? 'مفتشية الضرائب (SVI)' : lang === 'en' ? 'SVI · Inspection' : 'SVI · Inspection';
    }
    return lang === 'ar' ? 'مصلحة وعاء وتفتيش (SVI)' : 'SVI';
  }
  if (type === 'CDI') {
    return lang === 'ar' ? 'مركز الضرائب (CDI)' : lang === 'en' ? 'Tax Center (CDI)' : 'CDI';
  }
  if (type === 'CPI') {
    return lang === 'ar' ? 'مركز الجوار (CPI)' : lang === 'en' ? 'Proximity Center (CPI)' : 'CPI';
  }
  return type;
}

export function formatInt(val: number): string {
  return new Intl.NumberFormat('fr-DZ', { maximumFractionDigits: 0 }).format(Math.round(val));
}

export function formatPct(val: number): string {
  return `${val.toFixed(1)} %`;
}

export function safeRate(numerator: number, denominator: number): number {
  if (!denominator || denominator <= 0) return 0;
  return Math.min(100, (numerator / denominator) * 100);
}

export function computeKpis(declarations: FiscalDeclaration[]): AggregatedKpis {
  const acc: FiscalMetrics = { ...EMPTY_METRICS };
  let publishedCount = 0;
  let draftCount = 0;

  for (const d of declarations) {
    acc.popPmReel += d.popPmReel || 0;
    acc.popPmForfait += d.popPmForfait || 0;
    acc.popPpReel += d.popPpReel || 0;
    acc.popPpForfait += d.popPpForfait || 0;

    acc.telDeclPmReel += d.telDeclPmReel || 0;
    acc.telDeclPmForfait += d.telDeclPmForfait || 0;
    acc.telDeclPpReel += d.telDeclPpReel || 0;
    acc.telDeclPpForfait += d.telDeclPpForfait || 0;

    acc.telPaiePmReel += d.telPaiePmReel || 0;
    acc.telPaiePmForfait += d.telPaiePmForfait || 0;
    acc.telPaiePpReel += d.telPaiePpReel || 0;
    acc.telPaiePpForfait += d.telPaiePpForfait || 0;

    if (d.status === 'publie') publishedCount++;
    else if (d.status === 'brouillon') draftCount++;
  }

  const totalPopPm = acc.popPmReel + acc.popPmForfait;
  const totalPopPp = acc.popPpReel + acc.popPpForfait;
  const totalPopReel = acc.popPmReel + acc.popPpReel;
  const totalPopForfait = acc.popPmForfait + acc.popPpForfait;
  const totalPop = totalPopPm + totalPopPp;

  const totalTelDeclPm = acc.telDeclPmReel + acc.telDeclPmForfait;
  const totalTelDeclPp = acc.telDeclPpReel + acc.telDeclPpForfait;
  const totalTelDeclReel = acc.telDeclPmReel + acc.telDeclPpReel;
  const totalTelDeclForfait = acc.telDeclPmForfait + acc.telDeclPpForfait;
  const totalTelDecl = totalTelDeclPm + totalTelDeclPp;

  const totalTelPaiePm = acc.telPaiePmReel + acc.telPaiePmForfait;
  const totalTelPaiePp = acc.telPaiePpReel + acc.telPaiePpForfait;
  const totalTelPaieReel = acc.telPaiePmReel + acc.telPaiePpReel;
  const totalTelPaieForfait = acc.telPaiePmForfait + acc.telPaiePpForfait;
  const totalTelPaie = totalTelPaiePm + totalTelPaiePp;

  return {
    ...acc,
    totalPop,
    totalPopPm,
    totalPopPp,
    totalPopReel,
    totalPopForfait,
    totalTelDecl,
    totalTelDeclPm,
    totalTelDeclPp,
    totalTelDeclReel,
    totalTelDeclForfait,
    totalTelPaie,
    totalTelPaiePm,
    totalTelPaiePp,
    totalTelPaieReel,
    totalTelPaieForfait,
    tauxTelDeclGlobal: safeRate(totalTelDecl, totalPop),
    tauxTelPaieGlobal: safeRate(totalTelPaie, totalPop),
    tauxTransformation: safeRate(totalTelPaie, totalTelDecl),
    tauxTelDeclPmReel: safeRate(acc.telDeclPmReel, acc.popPmReel),
    tauxTelDeclPmForfait: safeRate(acc.telDeclPmForfait, acc.popPmForfait),
    tauxTelDeclPpReel: safeRate(acc.telDeclPpReel, acc.popPpReel),
    tauxTelDeclPpForfait: safeRate(acc.telDeclPpForfait, acc.popPpForfait),
    tauxTelPaiePmReel: safeRate(acc.telPaiePmReel, acc.popPmReel),
    tauxTelPaiePmForfait: safeRate(acc.telPaiePmForfait, acc.popPmForfait),
    tauxTelPaiePpReel: safeRate(acc.telPaiePpReel, acc.popPpReel),
    tauxTelPaiePpForfait: safeRate(acc.telPaiePpForfait, acc.popPpForfait),
    declarationCount: declarations.length,
    publishedCount,
    draftCount,
  };
}

export function exportDeclarationsToCsv(declarations: FiscalDeclaration[], filenamePrefix = 'rapport-dgi') {
  const headers = [
    'Période',
    'DRI',
    'DIW',
    'Structure',
    'Type Structure',
    'Sous-type SVI',
    'Statut',
    'Pop PM Réel',
    'Pop PM Forfait',
    'Pop PP Réel',
    'Pop PP Forfait',
    'Total Population',
    'Télédécl PM Réel',
    'Télédécl PM Forfait',
    'Télédécl PP Réel',
    'Télédécl PP Forfait',
    'Total Télédéclaration',
    'Taux Télédécl (%)',
    'Télépaiement PM Réel',
    'Télépaiement PM Forfait',
    'Télépaiement PP Réel',
    'Télépaiement PP Forfait',
    'Total Télépaiement',
    'Taux Télépaiement (%)',
    'Auteur Saisie',
  ];

  const escapeCsv = (value: string | number) => {
    const str = String(value ?? '');
    if (str.includes(';') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = declarations.map((d) => {
    const pop = d.popPmReel + d.popPmForfait + d.popPpReel + d.popPpForfait;
    const decl = d.telDeclPmReel + d.telDeclPmForfait + d.telDeclPpReel + d.telDeclPpForfait;
    const paie = d.telPaiePmReel + d.telPaiePmForfait + d.telPaiePpReel + d.telPaiePpForfait;
    return [
      d.period,
      d.driName,
      d.diwName,
      d.unitName,
      d.unitType,
      d.sviSubType,
      STATUS_LABELS[d.status],
      d.popPmReel,
      d.popPmForfait,
      d.popPpReel,
      d.popPpForfait,
      pop,
      d.telDeclPmReel,
      d.telDeclPmForfait,
      d.telDeclPpReel,
      d.telDeclPpForfait,
      decl,
      safeRate(decl, pop).toFixed(1),
      d.telPaiePmReel,
      d.telPaiePmForfait,
      d.telPaiePpReel,
      d.telPaiePpForfait,
      paie,
      safeRate(paie, pop).toFixed(1),
      d.authorName,
    ]
      .map(escapeCsv)
      .join(';');
  });

  const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(';'), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
