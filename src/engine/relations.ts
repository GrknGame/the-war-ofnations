import { Character, GameState } from '../types/game';

export interface RelationBreakdown {
  total: number;
  reasons: { label: string; value: number }[];
}

export function computeCharacterRelation(
  state: GameState,
  charA: Character,
  charB: Character
): RelationBreakdown {
  const reasons: { label: string; value: number }[] = [];
  const countryA = state.countries[charA.countryId];
  const countryB = state.countries[charB.countryId];

  if (countryA && countryB) {
    if (countryA.religionId === countryB.religionId) {
      reasons.push({ label: 'Aynı Din / İnanç', value: 15 });
    } else {
      reasons.push({ label: 'Farklı Din', value: -10 });
    }
    if (countryA.government === countryB.government) {
      reasons.push({ label: 'Ortak Yönetim Anlayışı', value: 20 });
    } else if (
      (countryA.government === 'republic' && countryB.government === 'military_dict') ||
      (countryB.government === 'republic' && countryA.government === 'military_dict')
    ) {
      reasons.push({ label: 'Zıt Rejim İdeolojisi', value: -20 });
    }
  }

  // Family & Marriage ties
  if (charA.spouseId === charB.id || charB.spouseId === charA.id) {
    reasons.push({ label: 'Evlilik Bağı', value: 40 });
  } else if (
    charA.fatherId === charB.id ||
    charA.motherId === charB.id ||
    charB.fatherId === charA.id ||
    charB.motherId === charA.id
  ) {
    reasons.push({ label: 'Ebeveyn / Evlat Bağı', value: 35 });
  } else if (
    (charA.fatherId && charA.fatherId === charB.fatherId) ||
    (charA.motherId && charA.motherId === charB.motherId)
  ) {
    const rivalry = charB.ambition > 65 ? -35 : 25;
    reasons.push({
      label: rivalry < 0 ? 'Kardeş Taht Rekabeti' : 'Kardeş Kan Bağı',
      value: rivalry,
    });
  }

  // Sparse memories
  const mems = charB.memories[charA.id] || [];
  for (const m of mems) {
    reasons.push({ label: m.reason, value: m.value });
  }

  const rawSum = reasons.reduce((acc, r) => acc + r.value, 0);
  const total = Math.max(-100, Math.min(100, rawSum));
  return { total, reasons };
}

export function addCharacterMemory(
  char: Character,
  aboutCharId: string,
  reason: string,
  value: number,
  expiresYear: number
) {
  if (!char.memories[aboutCharId]) char.memories[aboutCharId] = [];
  char.memories[aboutCharId].push({ reason, value, expiresYear });
  if (char.memories[aboutCharId].length > 8) {
    char.memories[aboutCharId] = char.memories[aboutCharId].slice(-8);
  }
}
