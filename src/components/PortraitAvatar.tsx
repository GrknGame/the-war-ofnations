import React, { useEffect, useMemo, useState } from 'react';
import { Character, PortraitDNA } from '../types/game';
import { derivePortraitMood, PortraitMood, PortraitRenderStyle, renderPortraitSVG } from '../visuals/portrait';
import portraitStatesmanMed from '../assets/images/portrait_statesman_med_1797688398796.jpg';
import portraitDiplomatFem from '../assets/images/portrait_diplomat_fem_1797688400361.jpg';
import portraitGeneralEur from '../assets/images/portrait_general_eur_1797688399712.jpg';
import portraitLeaderEasia from '../assets/images/portrait_leader_easia_1797688400441.jpg';
import portraitLeaderAfr from '../assets/images/portrait_leader_afr_1797688400807.jpg';
import portraitChildBoy from '../assets/images/portrait_child_boy_1797688986801.jpg';
import portraitChildGirl from '../assets/images/portrait_child_girl_1797688987364.jpg';
import portraitYoungMan from '../assets/images/portrait_young_man_1797688988759.jpg';
import portraitYoungWoman from '../assets/images/portrait_young_woman_1797688988573.jpg';
import portraitSeniorMan from '../assets/images/portrait_senior_man_1797688989007.jpg';
import portraitSeniorWoman from '../assets/images/portrait_senior_woman_1797688988952.jpg';
import portraitTrSonA from '../assets/images/portrait_tr_son_a_1797774062257.jpg';
import portraitTrSonB from '../assets/images/portrait_tr_son_b_1797774064340.jpg';
import portraitTrDaughterA from '../assets/images/portrait_tr_daughter_a_1797774064254.jpg';
import portraitTrDaughterB from '../assets/images/portrait_tr_daughter_b_1797774063026.jpg';
import portraitTrFirstLady from '../assets/images/portrait_tr_first_lady_1797774065688.jpg';
import portraitSeniorExecEur from '../assets/images/portrait_senior_exec_eur_1797774065786.jpg';

export interface PortraitGalleryItem {
  id: string;
  labelTR: string;
  labelEN: string;
  url: string;
  gender: 'male' | 'female';
  ageStage: 'young' | 'adult' | 'senior';
  outfit: PortraitDNA['outfit'];
}

export const PORTRAIT_GALLERY: PortraitGalleryItem[] = [
  {
    id: 'statesman_med',
    labelTR: 'Devlet Adamı (Akdeniz)',
    labelEN: 'Statesman (Mediterranean)',
    url: portraitStatesmanMed,
    gender: 'male',
    ageStage: 'adult',
    outfit: 'suit',
  },
  {
    id: 'tr_son_a',
    labelTR: 'İş İnsanı / Danışman',
    labelEN: 'Advisor / Executive',
    url: portraitTrSonA,
    gender: 'male',
    ageStage: 'adult',
    outfit: 'suit',
  },
  {
    id: 'tr_son_b',
    labelTR: 'Vakıf / Kurum Başkanı',
    labelEN: 'Director (Bearded)',
    url: portraitTrSonB,
    gender: 'male',
    ageStage: 'adult',
    outfit: 'suit',
  },
  {
    id: 'senior_exec_eur',
    labelTR: 'Diplomat / Bakan (Gözlüklü)',
    labelEN: 'Senior Minister (Glasses)',
    url: portraitSeniorExecEur,
    gender: 'male',
    ageStage: 'senior',
    outfit: 'suit',
  },
  {
    id: 'young_man',
    labelTR: 'Genç Lider (Erkek)',
    labelEN: 'Young Leader (Male)',
    url: portraitYoungMan,
    gender: 'male',
    ageStage: 'young',
    outfit: 'suit',
  },
  {
    id: 'senior_man',
    labelTR: 'Kıdemli Devlet Adamı',
    labelEN: 'Senior Statesman',
    url: portraitSeniorMan,
    gender: 'male',
    ageStage: 'senior',
    outfit: 'suit',
  },
  {
    id: 'general_eur',
    labelTR: 'Mareşal / Komutan',
    labelEN: 'Marshal / General',
    url: portraitGeneralEur,
    gender: 'male',
    ageStage: 'adult',
    outfit: 'military',
  },
  {
    id: 'leader_easia',
    labelTR: 'Devlet Adamı (Doğu Asya)',
    labelEN: 'Statesman (East Asia)',
    url: portraitLeaderEasia,
    gender: 'male',
    ageStage: 'adult',
    outfit: 'suit',
  },
  {
    id: 'leader_afr',
    labelTR: 'Başbakan (Afrika)',
    labelEN: 'Prime Minister (Africa)',
    url: portraitLeaderAfr,
    gender: 'male',
    ageStage: 'adult',
    outfit: 'suit',
  },
  {
    id: 'diplomat_fem',
    labelTR: 'Kadın Diplomat / Lider',
    labelEN: 'Stateswoman / Diplomat',
    url: portraitDiplomatFem,
    gender: 'female',
    ageStage: 'adult',
    outfit: 'suit',
  },
  {
    id: 'tr_daughter_a',
    labelTR: 'Kadın Akademisyen / Diplomat',
    labelEN: 'Scholar / Diplomat',
    url: portraitTrDaughterA,
    gender: 'female',
    ageStage: 'adult',
    outfit: 'traditional',
  },
  {
    id: 'tr_daughter_b',
    labelTR: 'Sivil Lider (Kadın)',
    labelEN: 'Civic Leader (Female)',
    url: portraitTrDaughterB,
    gender: 'female',
    ageStage: 'adult',
    outfit: 'traditional',
  },
  {
    id: 'tr_first_lady',
    labelTR: 'Kıdemli Devlet Hanımefendisi',
    labelEN: 'Senior Matriarch',
    url: portraitTrFirstLady,
    gender: 'female',
    ageStage: 'senior',
    outfit: 'traditional',
  },
  {
    id: 'young_woman',
    labelTR: 'Genç Lider (Kadın)',
    labelEN: 'Young Leader (Female)',
    url: portraitYoungWoman,
    gender: 'female',
    ageStage: 'young',
    outfit: 'suit',
  },
  {
    id: 'senior_woman',
    labelTR: 'Kıdemli Devlet Kadını',
    labelEN: 'Senior Stateswoman',
    url: portraitSeniorWoman,
    gender: 'female',
    ageStage: 'senior',
    outfit: 'suit',
  },
];

export interface PortraitArchetypeOption {
  id: string;
  labelTR: string;
  labelEN: string;
  suggestedAge: number;
  outfit: PortraitDNA['outfit'];
  malePreset: string;
  femalePreset: string;
}

export const PORTRAIT_ARCHETYPES: PortraitArchetypeOption[] = [
  {
    id: 'statesman',
    labelTR: 'Devlet Adamı',
    labelEN: 'Statesman',
    suggestedAge: 46,
    outfit: 'suit',
    malePreset: 'statesman_med',
    femalePreset: 'diplomat_fem',
  },
  {
    id: 'marshal',
    labelTR: 'Mareşal / Asker',
    labelEN: 'Marshal',
    suggestedAge: 49,
    outfit: 'military',
    malePreset: 'general_eur',
    femalePreset: 'tr_daughter_a',
  },
  {
    id: 'reformist',
    labelTR: 'Genç Reformist',
    labelEN: 'Young Reformist',
    suggestedAge: 29,
    outfit: 'suit',
    malePreset: 'young_man',
    femalePreset: 'young_woman',
  },
  {
    id: 'senior_sage',
    labelTR: 'Kıdemli Bilge',
    labelEN: 'Senior Sage',
    suggestedAge: 64,
    outfit: 'suit',
    malePreset: 'senior_man',
    femalePreset: 'senior_woman',
  },
  {
    id: 'diplomat',
    labelTR: 'Diplomat',
    labelEN: 'Diplomat',
    suggestedAge: 52,
    outfit: 'suit',
    malePreset: 'senior_exec_eur',
    femalePreset: 'tr_daughter_b',
  },
];

const GALLERY_BY_ID = new Map(PORTRAIT_GALLERY.map((item) => [item.id, item.url]));

const EAST_ASIA_ISOS = new Set([
  'CHN',
  'JPN',
  'KOR',
  'PRK',
  'TWN',
  'MNG',
  'VNM',
  'THA',
  'SGP',
  'MYS',
  'IDN',
  'PHL',
  'KHM',
  'LAO',
  'MMR',
]);

const TURKISH_ISLAMIC_MED_ISOS = new Set([
  'TUR',
  'AZE',
  'EGY',
  'SAU',
  'JOR',
  'QAT',
  'ARE',
  'KWT',
  'OMN',
  'BHR',
  'MAR',
  'TUN',
  'DZA',
  'LBY',
  'IRN',
  'IRQ',
  'SYR',
  'PAK',
]);

function hexLuminance(hex: string | undefined): number {
  if (!hex) return 0.6;
  const h = hex.replace('#', '');
  if (h.length !== 6) return 0.6;
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function selectRealisticPhoto(
  character: Character | undefined,
  dna: PortraitDNA | undefined,
  age: number,
  regimeOutfitOverride?: PortraitDNA['outfit'],
  explicitPresetId?: string
): string {
  const presetKey = explicitPresetId || character?.portraitPreset;
  if (presetKey && GALLERY_BY_ID.has(presetKey)) {
    return GALLERY_BY_ID.get(presetKey)!;
  }

  const effectiveOutfit = regimeOutfitOverride || dna?.outfit || 'suit';
  const gender = dna?.gender || 'male';
  const countryCode = (character?.countryId || '').toUpperCase();
  const rel = (character?.religionId || '').toLowerCase();
  const charName = (character?.name || '').toLowerCase();
  const charId = character?.id || '';
  const isFamily = Boolean(
    character?.role === 'spouse' ||
      character?.role === 'heir' ||
      character?.role === 'civilian' ||
      charId.startsWith('FAM_')
  );
  const isTurkishOrIslamicMed =
    TURKISH_ISLAMIC_MED_ISOS.has(countryCode) || (countryCode === '' && rel.includes('islam'));
  const seed = stableHash(`${charId}|${charName}|${dna?.hairStyle || ''}|${dna?.facialHair || ''}`);

  // === DISTINCT FAMILY & SPECIFIC AGE-STAGE MATCHING ===
  if (gender === 'female') {
    if (age < 17) return portraitChildGirl;
    if (age < 34) return portraitYoungWoman;
    if (age >= 56) {
      if (isTurkishOrIslamicMed && (isFamily || rel.includes('islam') || countryCode === 'TUR')) {
        return portraitTrFirstLady;
      }
      return portraitSeniorWoman;
    }
    // Distinct adult female portraits so spouses/daughters never collapse into clones
    if (isTurkishOrIslamicMed && (isFamily || rel.includes('islam') || countryCode === 'TUR')) {
      if (charName.includes('sümeyye') || charName.includes('sumeyye') || charId.endsWith('_ch3')) {
        return portraitTrDaughterB;
      }
      if (charName.includes('esra') || charId.endsWith('_ch2')) {
        return portraitTrDaughterA;
      }
      return seed % 2 === 0 ? portraitTrDaughterA : portraitTrDaughterB;
    }
    return portraitDiplomatFem;
  }

  // Male age progression
  if (age < 17) return portraitChildBoy;
  if (age < 34) return portraitYoungMan;
  if (age >= 60 && effectiveOutfit !== 'military' && character?.role !== 'general') {
    return seed % 3 === 0 ? portraitSeniorExecEur : portraitSeniorMan;
  }

  if (effectiveOutfit === 'military' || character?.role === 'general') {
    return age >= 66 ? portraitSeniorMan : portraitGeneralEur;
  }

  // Specific Turkish/Mediterranean adult sons & advisors get distinct portraits (even if old save had random skinTone)
  if (countryCode === 'TUR') {
    if (charName.includes('bilal') || charId.endsWith('_ch1')) {
      return portraitTrSonB;
    }
    if (charName.includes('burak') || charId.endsWith('_ch0')) {
      return portraitTrSonA;
    }
    if (isFamily) {
      const pool = [portraitTrSonA, portraitTrSonB, portraitSeniorExecEur, portraitStatesmanMed];
      return pool[seed % pool.length];
    }
  }

  const lum = hexLuminance(dna?.skinTone);
  if (lum < 0.48 && !TURKISH_ISLAMIC_MED_ISOS.has(countryCode)) {
    return portraitLeaderAfr;
  }

  if (EAST_ASIA_ISOS.has(countryCode)) {
    return portraitLeaderEasia;
  }

  if (isTurkishOrIslamicMed) {
    const pool = [portraitStatesmanMed, portraitTrSonA, portraitTrSonB, portraitSeniorExecEur];
    return pool[seed % pool.length];
  }

  const bucket = seed % 10;
  if (bucket <= 1) return portraitSeniorExecEur;
  if (bucket === 2 && lum >= 0.72) return portraitGeneralEur;
  if (bucket === 3) return portraitTrSonA;
  return portraitStatesmanMed;
}

interface Props {
  character?: Character;
  dna?: PortraitDNA;
  age?: number;
  isAlive?: boolean;
  customImageUrl?: string;
  presetId?: string;
  size?: number;
  className?: string;
  regimeOutfitOverride?: PortraitDNA['outfit'];
  portraitStyle?: PortraitRenderStyle;
  mood?: PortraitMood;
  flagColors?: [string, string];
}

export const PortraitAvatar: React.FC<Props> = ({
  character,
  dna,
  age,
  isAlive,
  customImageUrl,
  presetId,
  size = 56,
  className = '',
  regimeOutfitOverride,
  portraitStyle = 'realistic',
  mood,
  flagColors,
}) => {
  const effectiveDna = character?.dna || dna;
  const effectiveAge = character?.age ?? age ?? 40;
  const effectiveAlive = character ? character.isAlive : isAlive !== false;
  const effectiveMood = mood || derivePortraitMood(character?.psych);
  const effectiveCustomUrl = customImageUrl || character?.customPortraitUrl;

  const realisticPhotoUrl = useMemo(() => {
    if (effectiveCustomUrl || portraitStyle !== 'realistic') return '';
    return selectRealisticPhoto(character, effectiveDna, effectiveAge, regimeOutfitOverride, presetId);
  }, [effectiveCustomUrl, portraitStyle, character, effectiveDna, effectiveAge, regimeOutfitOverride, presetId]);

  const resolvedImgUrl = effectiveCustomUrl || realisticPhotoUrl;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedImgUrl]);

  const svgMarkup = useMemo(() => {
    if (resolvedImgUrl && !imgFailed) return '';
    if (!effectiveDna) return '';
    return renderPortraitSVG(effectiveDna, effectiveAge, {
      isAlive: effectiveAlive,
      regimeOutfitOverride,
      style: portraitStyle,
      mood: effectiveMood,
      flagColors,
    });
  }, [
    resolvedImgUrl,
    imgFailed,
    effectiveDna,
    effectiveAge,
    effectiveAlive,
    regimeOutfitOverride,
    portraitStyle,
    effectiveMood,
    flagColors,
  ]);

  const ageToneClass = !effectiveAlive
    ? 'grayscale opacity-70'
    : effectiveAge >= 72
    ? 'saturate-[0.82] contrast-[0.98]'
    : effectiveAge >= 62
    ? 'saturate-[0.9]'
    : effectiveAge < 6
    ? 'brightness-[1.04] saturate-[1.05]'
    : '';

  const ageStage =
    effectiveAge < 17 ? 'child' : effectiveAge < 34 ? 'young' : effectiveAge >= 56 ? 'senior' : 'adult';

  const sharedFrame =
    'relative overflow-hidden rounded-lg border border-amber-500/35 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)] bg-slate-900 shrink-0';

  if (resolvedImgUrl && !imgFailed) {
    return (
      <div
        style={{ width: size, height: size }}
        data-age-stage={ageStage}
        className={`${sharedFrame} ${className}`}
      >
        <img
          src={resolvedImgUrl}
          alt={character?.name || 'Portrait'}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover object-top transition duration-500 ${ageToneClass}`}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-white/5"
        />
      </div>
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className={`${sharedFrame} ${className}`}
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  );
};
