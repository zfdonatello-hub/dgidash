import type { DeclarationStatus, FiscalMetrics, SviSubType, UnitType } from '../types/dgi';
import {
  EXTRACTED_DIWS,
  EXTRACTED_DRIS,
  EXTRACTED_SVIS,
  EXTRACTED_UNITS,
  ORGANIGRAMME_STATS,
} from './dgiOrganigramme.ts';

export interface SeedDri {
  id: string;
  code: string;
  sapId?: string;
  name: string;
  region: string;
}

export interface SeedDiw {
  id: string;
  code: string;
  sapId?: string;
  name: string;
  wilayaCode: string;
  driId: string;
  driName: string;
}

export interface SeedSvi {
  id: string;
  code: string;
  sapId?: string;
  name: string;
  driId: string;
  driName: string;
  diwId: string;
  diwName: string;
  recetteCount: number;
  inspectionCount: number;
}

export interface SeedUnit {
  id: string;
  code: string;
  sapId?: string;
  name: string;
  type: UnitType;
  sviSubType: SviSubType;
  sviId?: string;
  sviCode?: string;
  sviName?: string;
  driId: string;
  driName: string;
  diwId: string;
  diwName: string;
}

export interface SeedDeclarationInput extends FiscalMetrics {
  period: string;
  unitId: string;
  status: DeclarationStatus;
  observations: string;
}

export { ORGANIGRAMME_STATS };

export const SEED_DRIS: SeedDri[] = EXTRACTED_DRIS;

export const SEED_DIWS: SeedDiw[] = EXTRACTED_DIWS;

export const SEED_SVIS: SeedSvi[] = EXTRACTED_SVIS;

export const SEED_UNITS: SeedUnit[] = EXTRACTED_UNITS;

export function buildSeedDeclarations(): SeedDeclarationInput[] {
  const periods = ['2026-09', '2026-10', '2026-11'];
  const items: SeedDeclarationInput[] = [];

  SEED_UNITS.forEach((unit, idx) => {
    const isCdi = unit.type === 'CDI';
    const isCpi = unit.type === 'CPI';
    const baseScale = isCdi ? 3.2 : isCpi ? 1.8 : 1.0;

    periods.forEach((period, pIdx) => {
      const growth = 1 + pIdx * 0.04;
      const popPmReel = Math.round((isCdi ? 1650 : isCpi ? 390 : 175) * (1 + (idx % 4) * 0.11) * growth);
      const popPmForfait = Math.round((isCdi ? 240 : isCpi ? 360 : 155) * (1 + (idx % 3) * 0.1) * growth);
      const popPpReel = Math.round((isCdi ? 1280 : isCpi ? 890 : 490) * baseScale * 0.5 * growth);
      const popPpForfait = Math.round((isCdi ? 620 : isCpi ? 3100 : 1680) * (1 + (idx % 5) * 0.08) * growth);

      const declRatePmReel = Math.min(0.96, 0.84 + pIdx * 0.03 + (idx % 3) * 0.015);
      const declRatePmForfait = Math.min(0.82, 0.58 + pIdx * 0.04);
      const declRatePpReel = Math.min(0.91, 0.72 + pIdx * 0.035);
      const declRatePpForfait = Math.min(0.75, 0.41 + pIdx * 0.045);

      const telDeclPmReel = Math.round(popPmReel * declRatePmReel);
      const telDeclPmForfait = Math.round(popPmForfait * declRatePmForfait);
      const telDeclPpReel = Math.round(popPpReel * declRatePpReel);
      const telDeclPpForfait = Math.round(popPpForfait * declRatePpForfait);

      const telPaiePmReel = Math.round(telDeclPmReel * (0.86 + pIdx * 0.02));
      const telPaiePmForfait = Math.round(telDeclPmForfait * (0.74 + pIdx * 0.025));
      const telPaiePpReel = Math.round(telDeclPpReel * (0.79 + pIdx * 0.025));
      const telPaiePpForfait = Math.round(telDeclPpForfait * (0.64 + pIdx * 0.03));

      let status: DeclarationStatus = 'publie';
      if (period === '2026-11' && (idx === 0 || idx % 23 === 0)) {
        status = 'brouillon';
      }

      items.push({
        period,
        unitId: unit.id,
        status,
        observations:
          status === 'publie'
            ? 'Situation mensuelle rapprochée avec le fichier Jibaya’tic.'
            : 'Saisie en cours de vérification sur registre IFU.',
        popPmReel,
        popPmForfait,
        popPpReel,
        popPpForfait,
        telDeclPmReel,
        telDeclPmForfait,
        telDeclPpReel,
        telDeclPpForfait,
        telPaiePmReel,
        telPaiePmForfait,
        telPaiePpReel,
        telPaiePpForfait,
      });
    });
  });

  return items;
}
