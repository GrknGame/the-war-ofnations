export interface CentralBankCountrySeed {
  goldUnits: number; // Game reserve unit (1 unit = ~10 tonnes WGC scaled; 1 unit ~ $980 baseline)
  fxReservesUsd: number;
  policyRatePct: number;
  initialDebtPctOfAnnualIncome: number; // Kept <= 15% interest burden at game start
  isEstimated?: boolean;
}

// World Gold Council–inspired relative reserve distribution scaled into playable game units
// Unlisted countries derive scaled baseline + isEstimated: true
export const CENTRAL_BANK_SEEDS: Record<string, CentralBankCountrySeed> = {
  USA: { goldUnits: 813, fxReservesUsd: 245000, policyRatePct: 4.5, initialDebtPctOfAnnualIncome: 25 },
  DEU: { goldUnits: 335, fxReservesUsd: 95000, policyRatePct: 3.0, initialDebtPctOfAnnualIncome: 18 },
  ITA: { goldUnits: 245, fxReservesUsd: 62000, policyRatePct: 3.0, initialDebtPctOfAnnualIncome: 24 },
  FRA: { goldUnits: 243, fxReservesUsd: 78000, policyRatePct: 3.0, initialDebtPctOfAnnualIncome: 22 },
  RUS: { goldUnits: 233, fxReservesUsd: 420000, policyRatePct: 16.0, initialDebtPctOfAnnualIncome: 10 },
  CHN: { goldUnits: 226, fxReservesUsd: 3200000, policyRatePct: 3.4, initialDebtPctOfAnnualIncome: 14 },
  CHE: { goldUnits: 104, fxReservesUsd: 790000, policyRatePct: 1.5, initialDebtPctOfAnnualIncome: 8 },
  IND: { goldUnits: 85, fxReservesUsd: 640000, policyRatePct: 6.5, initialDebtPctOfAnnualIncome: 14 },
  JPN: { goldUnits: 84, fxReservesUsd: 1230000, policyRatePct: 0.5, initialDebtPctOfAnnualIncome: 28 },
  NLD: { goldUnits: 61, fxReservesUsd: 48000, policyRatePct: 3.0, initialDebtPctOfAnnualIncome: 14 },
  TUR: { goldUnits: 59, fxReservesUsd: 145000, policyRatePct: 38.0, initialDebtPctOfAnnualIncome: 12, isEstimated: true },
  POL: { goldUnits: 42, fxReservesUsd: 195000, policyRatePct: 5.75, initialDebtPctOfAnnualIncome: 12 },
  PRT: { goldUnits: 38, fxReservesUsd: 19000, policyRatePct: 3.0, initialDebtPctOfAnnualIncome: 20 },
  UZB: { goldUnits: 37, fxReservesUsd: 38000, policyRatePct: 13.5, initialDebtPctOfAnnualIncome: 8 },
  SAU: { goldUnits: 32, fxReservesUsd: 440000, policyRatePct: 5.25, initialDebtPctOfAnnualIncome: 6 },
  GBR: { goldUnits: 31, fxReservesUsd: 175000, policyRatePct: 4.5, initialDebtPctOfAnnualIncome: 20 },
  KAZ: { goldUnits: 30, fxReservesUsd: 42000, policyRatePct: 14.25, initialDebtPctOfAnnualIncome: 8 },
  LBN: { goldUnits: 28, fxReservesUsd: 10500, policyRatePct: 18.0, initialDebtPctOfAnnualIncome: 26, isEstimated: true },
  ESP: { goldUnits: 28, fxReservesUsd: 88000, policyRatePct: 3.0, initialDebtPctOfAnnualIncome: 20 },
  AUT: { goldUnits: 28, fxReservesUsd: 24000, policyRatePct: 3.0, initialDebtPctOfAnnualIncome: 15 },
  THA: { goldUnits: 23, fxReservesUsd: 225000, policyRatePct: 2.25, initialDebtPctOfAnnualIncome: 12 },
  SGP: { goldUnits: 23, fxReservesUsd: 365000, policyRatePct: 3.2, initialDebtPctOfAnnualIncome: 6 },
  BEL: { goldUnits: 22, fxReservesUsd: 29000, policyRatePct: 3.0, initialDebtPctOfAnnualIncome: 18 },
  DZA: { goldUnits: 17, fxReservesUsd: 69000, policyRatePct: 3.0, initialDebtPctOfAnnualIncome: 8 },
  VEN: { goldUnits: 16, fxReservesUsd: 9500, policyRatePct: 24.0, initialDebtPctOfAnnualIncome: 24, isEstimated: true },
  PHL: { goldUnits: 15, fxReservesUsd: 105000, policyRatePct: 6.0, initialDebtPctOfAnnualIncome: 12 },
  IRQ: { goldUnits: 14, fxReservesUsd: 102000, policyRatePct: 5.5, initialDebtPctOfAnnualIncome: 10 },
  EGY: { goldUnits: 13, fxReservesUsd: 46000, policyRatePct: 24.0, initialDebtPctOfAnnualIncome: 16 },
  SWE: { goldUnits: 12, fxReservesUsd: 59000, policyRatePct: 2.75, initialDebtPctOfAnnualIncome: 10 },
  BRA: { goldUnits: 13, fxReservesUsd: 355000, policyRatePct: 11.25, initialDebtPctOfAnnualIncome: 14 },
  MEX: { goldUnits: 12, fxReservesUsd: 225000, policyRatePct: 9.75, initialDebtPctOfAnnualIncome: 12 },
  ZAF: { goldUnits: 12, fxReservesUsd: 62000, policyRatePct: 7.75, initialDebtPctOfAnnualIncome: 14 },
  KOR: { goldUnits: 10, fxReservesUsd: 415000, policyRatePct: 3.25, initialDebtPctOfAnnualIncome: 10 },
  IDN: { goldUnits: 8, fxReservesUsd: 148000, policyRatePct: 6.0, initialDebtPctOfAnnualIncome: 10 },
  ARG: { goldUnits: 6, fxReservesUsd: 28000, policyRatePct: 32.0, initialDebtPctOfAnnualIncome: 18, isEstimated: true },
  IRN: { goldUnits: 32, fxReservesUsd: 34000, policyRatePct: 23.0, initialDebtPctOfAnnualIncome: 10, isEstimated: true },
  PAK: { goldUnits: 6, fxReservesUsd: 14500, policyRatePct: 15.0, initialDebtPctOfAnnualIncome: 16 },
  NGA: { goldUnits: 2, fxReservesUsd: 39000, policyRatePct: 26.0, initialDebtPctOfAnnualIncome: 14 },
  ARE: { goldUnits: 7, fxReservesUsd: 210000, policyRatePct: 5.0, initialDebtPctOfAnnualIncome: 6 },
  QAT: { goldUnits: 10, fxReservesUsd: 68000, policyRatePct: 5.2, initialDebtPctOfAnnualIncome: 6 },
  CAN: { goldUnits: 0, fxReservesUsd: 118000, policyRatePct: 3.75, initialDebtPctOfAnnualIncome: 16 },
  NOR: { goldUnits: 0, fxReservesUsd: 82000, policyRatePct: 4.5, initialDebtPctOfAnnualIncome: 6 },
  AUS: { goldUnits: 8, fxReservesUsd: 64000, policyRatePct: 4.35, initialDebtPctOfAnnualIncome: 12 },
  UKR: { goldUnits: 3, fxReservesUsd: 39000, policyRatePct: 13.5, initialDebtPctOfAnnualIncome: 16, isEstimated: true },
};

export function getCentralBankSeed(countryId: string, globalRank: number): CentralBankCountrySeed {
  if (CENTRAL_BANK_SEEDS[countryId]) {
    return CENTRAL_BANK_SEEDS[countryId];
  }
  const goldUnits = globalRank <= 15 ? 25 : globalRank <= 40 ? 12 : globalRank <= 90 ? 5 : 2;
  const fxReservesUsd = globalRank <= 15 ? 95000 : globalRank <= 40 ? 32000 : globalRank <= 90 ? 9000 : 2500;
  return {
    goldUnits,
    fxReservesUsd,
    policyRatePct: globalRank <= 20 ? 4.5 : 8.5,
    initialDebtPctOfAnnualIncome: 10,
    isEstimated: true,
  };
}
