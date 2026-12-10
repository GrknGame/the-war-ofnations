import { Character, GameState, NewsItem } from '../types/game';
import { formatGameDate } from './dynasty';
import { generateChildDNA } from '../visuals/portrait';
import { generateRandomPartyLeaderName } from '../data/politicalParties';
import { getScenarioYearFromState } from './construction';

export interface RelationBreakdown {
  total: number;
  reasons: { label: string; value: number }[];
}

export type CharacterInteractionKind =
  | 'gift'
  | 'talk'
  | 'bond'
  | 'pressure'
  | 'secret_meeting'
  | 'election_pact'
  | 'share_secret';

export function computeCharacterRelation(
  state: GameState,
  charA: Character,
  charB: Character
): RelationBreakdown {
  const reasons: { label: string; value: number }[] = [];
  const countryA = state.countries[charA.countryId];
  const countryB = state.countries[charB.countryId];

  const relA = charA.civilizationId || countryA?.civilizationId;
  const relB = charB.civilizationId || countryB?.civilizationId;
  const faithA = charA.religionId || countryA?.religionId;
  const faithB = charB.religionId || countryB?.religionId;

  if (faithA && faithB) {
    if (faithA === faithB) {
      reasons.push({ label: 'Aynı Din / İnanç', value: 15 });
    } else {
      reasons.push({ label: 'Farklı Din', value: -10 });
    }
  }

  if (relA && relB && relA === relB) {
    reasons.push({ label: 'Ortak Kültür & Medeniyet', value: 8 });
  }

  if (countryA && countryB) {
    if (countryA.id === countryB.id) {
      reasons.push({ label: 'Aynı Devlet Çatısı', value: 6 });
    } else {
      const dipScore = countryA.relations[countryB.id]?.score || 0;
      if (Math.abs(dipScore) >= 12) {
        reasons.push({
          label: dipScore > 0 ? 'Devletler Arası Dostluk' : 'Devletler Arası Gerilim',
          value: Math.round(dipScore * 0.25),
        });
      }
      if (countryA.relations[countryB.id]?.atWar) {
        reasons.push({ label: 'Savaş Halindeki Ülkeler', value: -45 });
      }
    }

    if (countryA.government === countryB.government && countryA.id !== countryB.id) {
      reasons.push({ label: 'Ortak Yönetim Anlayışı', value: 15 });
    } else if (
      (countryA.government === 'republic' && countryB.government === 'military_dict') ||
      (countryB.government === 'republic' && countryA.government === 'military_dict')
    ) {
      reasons.push({ label: 'Zıt Rejim İdeolojisi', value: -18 });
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

  // Direct personal relation adjustment
  const direct = (charB.relations?.[charA.id] ?? 0) * 0.6 + (charA.relations?.[charB.id] ?? 0) * 0.4;
  if (Math.round(direct) !== 0) {
    reasons.push({
      label: direct > 0 ? 'Kişisel Yakınlık & Temas' : 'Kişisel Kırgınlık',
      value: Math.round(direct),
    });
  }

  // Sparse memories
  const mems = charB.memories?.[charA.id] || [];
  for (const m of mems) {
    reasons.push({ label: m.reason, value: m.value });
  }

  const rawSum = reasons.reduce((acc, r) => acc + r.value, 0);
  const total = Math.max(-100, Math.min(100, rawSum));
  return { total, reasons };
}

export function adjustCharacterRelation(
  charA: Character,
  charB: Character,
  delta: number,
  reason: string,
  expiresYear: number
) {
  if (!charA.relations) charA.relations = {};
  if (!charB.relations) charB.relations = {};
  charA.relations[charB.id] = Math.max(-100, Math.min(100, (charA.relations[charB.id] || 0) + Math.round(delta * 0.85)));
  charB.relations[charA.id] = Math.max(-100, Math.min(100, (charB.relations[charA.id] || 0) + delta));
  addCharacterMemory(charB, charA.id, reason, delta, expiresYear);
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

export function performCharacterDiplomacyAction(
  state: GameState,
  actorCountryId: string,
  sourceCharId: string,
  targetCharId: string,
  action: CharacterInteractionKind
): { ok: boolean; msg: string } {
  const actorC = state.countries[actorCountryId];
  const sourceChar = state.characters[sourceCharId];
  const targetChar = state.characters[targetCharId];
  if (!actorC || !sourceChar || !targetChar || sourceChar.id === targetChar.id) {
    return { ok: false, msg: 'Geçersiz kişi veya karakter.' };
  }
  if (!targetChar.isAlive) {
    return { ok: false, msg: `${targetChar.name} hayatta değil.` };
  }

  const targetC = state.countries[targetChar.countryId];
  const currentYear = getScenarioYearFromState(state);
  const dateStr = formatGameDate(state);

  if (action === 'gift') {
    const cost = targetChar.countryId === actorCountryId ? 900 : 1800;
    if (actorC.economy.secretTreasury < cost && actorC.economy.treasury < cost) {
      return { ok: false, msg: `Hediye takdimi için ${cost.toLocaleString('tr-TR')} kişisel servet veya hazine gerekli.` };
    }
    if (actorC.economy.secretTreasury >= cost) actorC.economy.secretTreasury -= cost;
    else actorC.economy.treasury -= cost;

    const delta = 14 + Math.round((sourceChar.stats.diplomacy || 20) * 0.15);
    adjustCharacterRelation(sourceChar, targetChar, delta, 'Zarif Diplomatik Hediye', currentYear + 4);
    if (targetChar.countryId === actorCountryId) {
      targetChar.opinionOfLeader = Math.min(100, targetChar.opinionOfLeader + delta);
    } else if (targetC) {
      // Gifts to foreign leaders or their spouse/children softly warm bilateral relations too
      const dipBoost = targetChar.id === targetC.leaderId ? 6 : 4;
      if (actorC.relations[targetC.id]) {
        actorC.relations[targetC.id].score = Math.min(100, actorC.relations[targetC.id].score + dipBoost);
      }
      if (targetC.relations[actorC.id]) {
        targetC.relations[actorC.id].score = Math.min(100, targetC.relations[actorC.id].score + dipBoost);
      }
    }
    return {
      ok: true,
      msg: `${targetChar.name} adına özel hediye takdim edildi (+${delta} Kişisel İlişki).`,
    };
  }

  if (action === 'talk') {
    const cost = 400;
    if (actorC.economy.treasury < cost) {
      return { ok: false, msg: 'Resmi görüşme ve davet için 400 hazine gerekli.' };
    }
    actorC.economy.treasury -= cost;
    const baseGain = 9 + Math.round((sourceChar.stats.diplomacy || 20) * 0.14);
    adjustCharacterRelation(sourceChar, targetChar, baseGain, 'Samimi Görüşme & Davet', currentYear + 3);
    if (targetChar.countryId === actorCountryId) {
      targetChar.opinionOfLeader = Math.min(100, targetChar.opinionOfLeader + 8);
    } else if (targetC && actorC.relations[targetC.id]) {
      actorC.relations[targetC.id].score = Math.min(100, actorC.relations[targetC.id].score + 3);
      if (targetC.relations[actorC.id]) {
        targetC.relations[actorC.id].score = Math.min(100, targetC.relations[actorC.id].score + 3);
      }
    }
    return {
      ok: true,
      msg: `${sourceChar.name} ile ${targetChar.name} arasında özel görüşme yapıldı (+${baseGain} Kişisel İlişki).`,
    };
  }

  if (action === 'bond') {
    const cost = 1200;
    if (actorC.economy.secretTreasury < cost && actorC.economy.treasury < cost) {
      return { ok: false, msg: 'Ailevi yakınlaşma / davet için 1.200 bütçe gerekli.' };
    }
    if (actorC.economy.secretTreasury >= cost) actorC.economy.secretTreasury -= cost;
    else actorC.economy.treasury -= cost;

    const delta = 16;
    adjustCharacterRelation(sourceChar, targetChar, delta, 'Ailevi Yakınlık & Dostluk Bağı', currentYear + 5);
    if (targetC && targetC.id !== actorC.id) {
      // Also warms relation with that person's leader/parent/spouse
      const foreignLeader = state.characters[targetC.leaderId];
      if (foreignLeader && foreignLeader.id !== targetChar.id) {
        adjustCharacterRelation(sourceChar, foreignLeader, 6, `${targetChar.name} ile Kurulan Dostluk`, currentYear + 3);
      }
      if (actorC.relations[targetC.id]) {
        actorC.relations[targetC.id].score = Math.min(100, actorC.relations[targetC.id].score + 5);
      }
      if (targetC.relations[actorC.id]) {
        targetC.relations[actorC.id].score = Math.min(100, targetC.relations[actorC.id].score + 5);
      }
    }
    return {
      ok: true,
      msg: `${targetChar.name} ile güçlü kişisel dostluk bağı kuruldu (+${delta} İlişki).`,
    };
  }

  if (action === 'secret_meeting') {
    const cost = 750;
    if (actorC.economy.secretTreasury < cost && actorC.economy.treasury < cost) {
      return { ok: false, msg: 'Gizli buluşma için 750 bütçe gerekli.' };
    }
    if (actorC.economy.secretTreasury >= cost) actorC.economy.secretTreasury -= cost;
    else actorC.economy.treasury -= cost;

    const delta = 15 + Math.round((sourceChar.stats.intrigue || 20) * 0.14);
    adjustCharacterRelation(sourceChar, targetChar, delta, 'Gizli Kuliste Güven İnşası', currentYear + 5);
    targetChar.secretPactActive = true;
    if (targetChar.countryId === actorCountryId) {
      targetChar.opinionOfLeader = Math.min(100, targetChar.opinionOfLeader + 10);
    }
    return {
      ok: true,
      msg: `${targetChar.name} ile gizli buluşma gerçekleştirildi (+${delta} Kişisel Bağ, Gizli Kanal Açıldı).`,
    };
  }

  if (action === 'election_pact') {
    const curRel = computeCharacterRelation(state, sourceChar, targetChar).total;
    if (curRel < 22) {
      return {
        ok: false,
        msg: `Seçim ve kriz desteği paktı için en az +22 kişisel ilişki gerekli (Mevcut: ${curRel}).`,
      };
    }
    const cost = 1500;
    if (actorC.economy.secretTreasury < cost && actorC.economy.treasury < cost) {
      return { ok: false, msg: 'Seçim / Kriz Paktı için 1.500 bütçe gerekli.' };
    }
    if (actorC.economy.secretTreasury >= cost) actorC.economy.secretTreasury -= cost;
    else actorC.economy.treasury -= cost;

    targetChar.electionPactCountryId = actorCountryId;
    targetChar.secretPactActive = true;
    adjustCharacterRelation(sourceChar, targetChar, 12, 'Seçim & Zor Gün Desteği Paktı', currentYear + 6);
    if (targetC && targetC.id !== actorC.id && actorC.relations[targetC.id]) {
      actorC.relations[targetC.id].score = Math.min(100, actorC.relations[targetC.id].score + 6);
    }
    return {
      ok: true,
      msg: `${targetChar.name} seçim desteği ve olası kriz/kayıp anında yardım sözü verdi!`,
    };
  }

  if (action === 'share_secret') {
    const cost = 900;
    if (actorC.economy.secretTreasury < cost) {
      return { ok: false, msg: 'Gizli dosya paylaşımı için 900 gizli kasa gerekli.' };
    }
    actorC.economy.secretTreasury -= cost;
    adjustCharacterRelation(sourceChar, targetChar, 18, 'Karşılıklı Gizli Dosya Paylaşımı', currentYear + 6);
    if (!targetChar.sharedSecrets) targetChar.sharedSecrets = [];
    targetChar.sharedSecrets.push(`SHARE_${state.day}_${sourceChar.id}`);
    sourceChar.stats.intrigue = Math.min(100, (sourceChar.stats.intrigue || 25) + 1);
    return {
      ok: true,
      msg: `${targetChar.name} ile gizli istihbarat dosyaları paylaşıldı (+18 İlişki, +1 Kurnazlık).`,
    };
  }

  // 'pressure': diplomatic/personal pressure & warning
  adjustCharacterRelation(sourceChar, targetChar, -18, 'Sert Baskı & Uyarı', currentYear + 3);
  if (targetChar.countryId === actorCountryId) {
    targetChar.opinionOfLeader = Math.max(-100, targetChar.opinionOfLeader - 15);
  } else if (targetC) {
    if (!targetC.diplomaticIncidents) targetC.diplomaticIncidents = [];
    targetC.diplomaticIncidents.push({
      day: state.day,
      type: 'character_pressure',
      actorId: actorC.id,
      penalty: 12,
      label: `${sourceChar.name} -> ${targetChar.name} sert baskı`,
    });
    if (actorC.relations[targetC.id]) {
      actorC.relations[targetC.id].score = Math.max(-100, actorC.relations[targetC.id].score - 6);
    }
    if (targetC.relations[actorC.id]) {
      targetC.relations[actorC.id].score = Math.max(-100, targetC.relations[actorC.id].score - 8);
    }
  }
  state.news.unshift({
    id: `n_charpress_${state.day}_${targetChar.id}`,
    day: state.day,
    dateStr,
    category: 'diplomacy',
    title: `${targetChar.name} ile Diplomatik Gerilim`,
    body: `${sourceChar.name}, ${targetChar.name} üzerinde doğrudan siyasi baskı kurdu.`,
    countryId: actorC.id,
  });
  return {
    ok: true,
    msg: `${targetChar.name} üzerine sert baskı uygulandı (-18 Kişisel İlişki).`,
  };
}

export function exposeForeignAffairScandal(
  state: GameState,
  actorCountryId: string,
  sourceChar: Character,
  targetChar: Character,
  child?: Character
): NewsItem {
  const actorC = state.countries[actorCountryId];
  const targetC = state.countries[targetChar.countryId];
  const currentYear = getScenarioYearFromState(state);
  const dateStr = formatGameDate(state);

  if (child) {
    child.isSecret = false;
    child.isIllegitimate = true;
    child.secrecy = 0;
  }

  if (actorC) {
    actorC.legitimacy = Math.max(0, actorC.legitimacy - 20);
    actorC.stability = Math.max(0, actorC.stability - 12);
    actorC.unrest = Math.min(100, actorC.unrest + 14);
    for (const fac of actorC.factions) {
      if (!fac.isPlayerControlled) fac.loyalty = Math.max(0, fac.loyalty - 10);
    }
  }

  if (sourceChar.spouseId && state.characters[sourceChar.spouseId]?.isAlive) {
    const ownSpouse = state.characters[sourceChar.spouseId];
    ownSpouse.opinionOfLeader = Math.max(-100, ownSpouse.opinionOfLeader - 50);
    adjustCharacterRelation(ownSpouse, sourceChar, -55, 'İhanet ve Gayriresmi Çocuk Skandalı', currentYear + 15);
  }

  if (actorC && targetC && actorC.id !== targetC.id) {
    if (!actorC.relations[targetC.id]) {
      actorC.relations[targetC.id] = {
        score: -50, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0,
        militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: state.day,
      };
    }
    if (!targetC.relations[actorC.id]) {
      targetC.relations[actorC.id] = {
        score: -50, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: 0,
        militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: state.day,
      };
    }
    actorC.relations[targetC.id].score = Math.max(-100, actorC.relations[targetC.id].score - 45);
    targetC.relations[actorC.id].score = Math.max(-100, targetC.relations[actorC.id].score - 55);
    targetC.relations[actorC.id].casusBelliUntilDay = state.day + 365 * 2;
    targetC.relations[actorC.id].allianceUntilDay = 0;
    actorC.relations[targetC.id].allianceUntilDay = 0;

    if (!targetC.diplomaticIncidents) targetC.diplomaticIncidents = [];
    targetC.diplomaticIncidents.push({
      day: state.day,
      type: 'royal_affair_scandal',
      actorId: actorC.id,
      penalty: 35,
      label: `${sourceChar.name} & ${targetChar.name} gayriresmi ilişki skandalı`,
    });

    const foreignLeader = state.characters[targetC.leaderId];
    if (foreignLeader && foreignLeader.isAlive && foreignLeader.id !== targetChar.id) {
      adjustCharacterRelation(foreignLeader, sourceChar, -65, 'Aile Onurunu Sarsan Yasak İlişki', currentYear + 15);
    }
  }

  const newsItem: NewsItem = {
    id: `n_affair_scandal_${state.day}_${targetChar.id}_${Math.floor(Math.random() * 999)}`,
    day: state.day,
    dateStr,
    category: 'intrigue',
    isHeadline: true,
    title: child
      ? `SKANDAL MANŞET: ${actorC?.nameTR || ''} Lideri ile ${targetChar.name} Gayriresmi Çocuk İfşa Oldu!`
      : `SKANDAL MANŞET: ${actorC?.nameTR || ''} ve ${targetC?.nameTR || ''} Aileleri Arasında Yasak İlişki!`,
    body: child
      ? `${sourceChar.name} ile ${targetC?.nameTR || ''} ailesinden ${targetChar.name} arasındaki gizli ilişkiden doğan gayriresmi çocuk (${child.name}) dünya basınına sızdı! (-20 Meşruiyet, -12 Refah, +14 Huzursuzluk, ${targetC?.nameTR || 'Rakip'} Savaş Sebebi kazandı)`
      : `${sourceChar.name} ile ${targetC?.nameTR || ''} ailesinden ${targetChar.name} arasındaki gizli entrika ilişkisi istihbarat tarafından yakalandı ve manşetlere taşındı! (-20 Meşruiyet, -45 İlişki)`,
    countryId: actorCountryId,
  };
  state.news.unshift(newsItem);
  return newsItem;
}

export function initiateCharacterAffairIntrigue(
  state: GameState,
  actorCountryId: string,
  sourceCharId: string,
  targetCharId: string,
  options?: { forceCaught?: boolean; guaranteeChild?: boolean }
): { ok: boolean; msg: string; caught?: boolean; childId?: string } {
  const actorC = state.countries[actorCountryId];
  const sourceChar = state.characters[sourceCharId];
  const targetChar = state.characters[targetCharId];
  if (!actorC || !sourceChar || !targetChar || sourceChar.id === targetChar.id) {
    return { ok: false, msg: 'Geçersiz karakter veya ülke.' };
  }
  if (!sourceChar.isAlive || !targetChar.isAlive) {
    return { ok: false, msg: 'Karakter hayatta değil.' };
  }
  if (targetChar.age < 18) {
    return { ok: false, msg: `${targetChar.name} henüz reşit değil.` };
  }
  const isImmediateFamily =
    sourceChar.spouseId === targetChar.id ||
    sourceChar.fatherId === targetChar.id ||
    sourceChar.motherId === targetChar.id ||
    sourceChar.childrenIds.includes(targetChar.id) ||
    targetChar.childrenIds.includes(sourceChar.id);
  if (isImmediateFamily) {
    return { ok: false, msg: 'Birinci derece aile üyeleriyle bu eylem yapılamaz.' };
  }

  const targetC = state.countries[targetChar.countryId];
  if (!targetC) return { ok: false, msg: 'Hedef ülke bulunamadı.' };

  const relScore = computeCharacterRelation(state, sourceChar, targetChar).total;
  if (relScore < 5 && (sourceChar.stats.intrigue || 20) < 25) {
    return {
      ok: false,
      msg: `${targetChar.name} ile gizli yakınlaşma için kişisel ilişkinin en az +5 olması gerekir (Mevcut: ${relScore}). Önce Hediye veya Yakınlaş kullanın.`,
    };
  }

  const cost = 1200;
  if (actorC.economy.secretTreasury < cost && actorC.economy.treasury < cost) {
    return { ok: false, msg: `Gizli buluşma ve entrika örtbası için ${cost.toLocaleString('tr-TR')} bütçe gerekli.` };
  }
  if (actorC.economy.secretTreasury >= cost) actorC.economy.secretTreasury -= cost;
  else actorC.economy.treasury -= cost;

  const currentYear = getScenarioYearFromState(state);
  if (!sourceChar.affairPartnerIds) sourceChar.affairPartnerIds = [];
  if (!targetChar.affairPartnerIds) targetChar.affairPartnerIds = [];
  if (!sourceChar.affairPartnerIds.includes(targetChar.id)) sourceChar.affairPartnerIds.push(targetChar.id);
  if (!targetChar.affairPartnerIds.includes(sourceChar.id)) targetChar.affairPartnerIds.push(sourceChar.id);

  adjustCharacterRelation(sourceChar, targetChar, 18, 'Gizli Entrika & Yakınlaşma', currentYear + 6);

  // Determine whether an illegitimate child is born from this affair
  const existingSharedChild = Object.values(state.characters).find(
    (ch) =>
      ch.isIllegitimate &&
      ((ch.realFatherId === sourceChar.id && ch.realMotherId === targetChar.id) ||
        (ch.realMotherId === sourceChar.id && ch.realFatherId === targetChar.id))
  );
  const childChance = options?.guaranteeChild ? 1 : existingSharedChild ? 0.35 : 0.72;
  let newChild: Character | undefined;

  if (Math.random() < childChance) {
    const gender: 'male' | 'female' = Math.random() > 0.5 ? 'male' : 'female';
    const childId = `CHAR_ILL_${state.day}_${Math.floor(Math.random() * 9999)}`;
    const childName = generateRandomPartyLeaderName({
      countryId: actorC.id,
      region: actorC.region,
      civilizationId: sourceChar.civilizationId || actorC.civilizationId,
      gender,
    });
    const sourceIsMale = sourceChar.dna.gender === 'male';
    newChild = {
      id: childId,
      name: childName,
      age: 0,
      isAlive: true,
      role: 'civilian',
      countryId: actorC.id,
      originCountryId: targetC.id,
      fatherId: null,
      motherId: null,
      realFatherId: sourceIsMale ? sourceChar.id : targetChar.id,
      realMotherId: sourceIsMale ? targetChar.id : sourceChar.id,
      spouseId: null,
      childrenIds: [],
      isSecret: true,
      isIllegitimate: true,
      biologicalParentCountryId: targetC.id,
      secrecy: 64,
      isLegitimized: false,
      education: 'none',
      traits: ['underground_ties'],
      stats: { management: 26, admin: 26, military: 24, finance: 27, diplomacy: 31, intrigue: 36 },
      ambition: 64,
      opinionOfLeader: 78,
      memories: {},
      civilizationId: sourceChar.civilizationId || actorC.civilizationId,
      religionId: sourceChar.religionId || actorC.religionId,
      dna: generateChildDNA(sourceChar.dna, targetChar.dna, gender),
    };
    state.characters[childId] = newChild;
    sourceChar.childrenIds.push(childId);
    targetChar.childrenIds.push(childId);
  }

  // Catch probability based on foreign security chief, intel budget & player's intrigue
  const targetIntelDef =
    (targetC.cabinet?.securityChiefSkill || 25) * 0.004 + (targetC.economy?.spending.intel || 25) * 0.003;
  const actorStealth = (sourceChar.stats.intrigue || 20) * 0.005 + (actorC.mediaControl || 30) * 0.0015;
  const catchProb = Math.max(0.14, Math.min(0.68, 0.28 + targetIntelDef - actorStealth + (relScore < 15 ? 0.1 : 0)));
  const isCaught = options?.forceCaught ?? Math.random() < catchProb;

  if (isCaught) {
    exposeForeignAffairScandal(state, actorCountryId, sourceChar, targetChar, newChild);
    return {
      ok: true,
      caught: true,
      childId: newChild?.id,
      msg: newChild
        ? `YAKALANDI! ${targetChar.name} ile gizli ilişkiniz ve gayriresmi çocuk (${newChild.name}) manşetlere çıktı (-20 Meşruiyet, -45 İlişki, Casus Belli)!`
        : `YAKALANDI! ${targetChar.name} ile gizli ilişkiniz basına sızdı ve manşetlere çıktı (-20 Meşruiyet, -45 İlişki)!`,
    };
  }

  return {
    ok: true,
    caught: false,
    childId: newChild?.id,
    msg: newChild
      ? `${targetChar.name} (${targetC.nameTR}) ile gizli ilişki yürütüldü; gayriresmi çocuk (${newChild.name}) gizli kayıtlara eklendi (İfşa Riski Aktif!).`
      : `${targetChar.name} (${targetC.nameTR}) ile gizli entrika ilişkisi kuruldu (+18 Kişisel Bağ, İfşa Riski Aktif).`,
  };
}

export function applyElectionAllyPacts(
  state: GameState,
  countryId: string,
  lostElection: boolean
): { voteBonus: number; secretAidTotal: number; helperNames: string[] } {
  const c = state.countries[countryId];
  if (!c) return { voteBonus: 0, secretAidTotal: 0, helperNames: [] };

  const pactAllies = Object.values(state.characters).filter(
    (ch) => ch.isAlive && ch.electionPactCountryId === countryId
  );
  if (pactAllies.length === 0) return { voteBonus: 0, secretAidTotal: 0, helperNames: [] };

  const helperNames = pactAllies.map((a) => a.name).slice(0, 4);
  if (!lostElection) {
    const voteBonus = Math.min(12, pactAllies.length * 3);
    return { voteBonus, secretAidTotal: 0, helperNames };
  }

  // Election was lost -> allies wire emergency secret funds for comeback/civil war!
  const secretAidTotal = Math.min(18000, pactAllies.length * 3500);
  c.economy.secretTreasury += secretAidTotal;
  return { voteBonus: 0, secretAidTotal, helperNames };
}
