import { Character, GameState, NewsItem } from '../types/game';
import { generateChildDNA, generateRandomDNA } from '../visuals/portrait';
import { addCharacterMemory } from './relations';

const FIRST_NAMES_M = ['Mehmet', 'Mustafa', 'Selim', 'Alparslan', 'Kaan', 'Orhan', 'Demir', 'Yavuz', 'Turgut', 'Ahmet', 'Alexander', 'Marcus', 'Ivan', 'Lucas', 'Tariq'];
const FIRST_NAMES_F = ['Ayşe', 'Fatma', 'Defne', 'Zeynep', 'Nilüfer', 'Halide', 'Selin', 'Elena', 'Sophia', 'Clara', 'Nadia'];

export function getCurrentYear(state: GameState): number {
  const baseYear = parseInt(state.scenarioId, 10) || 2026;
  return baseYear + Math.floor(state.day / 365);
}

export function formatGameDate(state: GameState): string {
  const baseDate =
    state.scenarioId === '1914'
      ? new Date(1914, 6, 28)
      : state.scenarioId === '1920'
      ? new Date(1920, 3, 23)
      : state.scenarioId === '1939'
      ? new Date(1939, 8, 1)
      : new Date(2026, 0, 1);
  const d = new Date(baseDate.getTime() + state.day * 86400000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${day}.${m}.${y}`;
}

export function arrangeMarriage(
  state: GameState,
  countryId: string,
  option: 'faction' | 'oligarch' | 'foreign',
  targetCountryId?: string,
  targetOrgId?: string
): { ok: boolean; msg: string } {
  const country = state.countries[countryId];
  const leader = country ? state.characters[country.leaderId] : null;
  if (!country || !leader || !leader.isAlive) return { ok: false, msg: 'Lider bulunamadı.' };
  if (leader.spouseId && state.characters[leader.spouseId]?.isAlive) {
    return { ok: false, msg: 'Lider zaten evli.' };
  }

  const chosenGrp =
    option === 'faction' && targetOrgId ? state.armedGroups?.[targetOrgId] : undefined;

  const spouseGender = leader.dna.gender === 'male' ? 'female' : 'male';
  const sName =
    spouseGender === 'female'
      ? FIRST_NAMES_F[Math.floor(Math.random() * FIRST_NAMES_F.length)]
      : FIRST_NAMES_M[Math.floor(Math.random() * FIRST_NAMES_M.length)];

  const familyLast = chosenGrp
    ? chosenGrp.leader.name.split(' ').slice(-1)[0] || 'Soyu'
    : leader.name.split(' ').slice(-1)[0] || 'Han';

  const spouseId = `CHAR_SP_${Date.now()}_${Math.floor(Math.random() * 999)}`;
  const spouse: Character = {
    id: spouseId,
    name: `${sName} ${familyLast}`,
    age: Math.max(20, leader.age - 4),
    isAlive: true,
    role: 'spouse',
    countryId,
    fatherId: null,
    motherId: null,
    spouseId: leader.id,
    childrenIds: [],
    traits: [option === 'oligarch' ? 'econ_professor' : 'charismatic_orator'],
    stats: {
      management: 26,
      admin: 25,
      military: chosenGrp ? 28 : 18,
      finance: option === 'oligarch' ? 38 : 26,
      diplomacy: option === 'foreign' ? 40 : 28,
      intrigue: chosenGrp ? 38 : 29,
    },
    ambition: 45,
    opinionOfLeader: 75,
    memories: {},
    dna: generateRandomDNA(spouseGender, option === 'foreign' ? 'royal' : 'suit'),
  };

  state.characters[spouseId] = spouse;
  leader.spouseId = spouseId;

  if (option === 'faction') {
    if (chosenGrp && state.statelessOrg?.active) {
      state.statelessOrg.orgRelations = state.statelessOrg.orgRelations || {};
      const prev = state.statelessOrg.orgRelations[chosenGrp.id] || {
        score: 0,
        status: 'neutral' as const,
        lastMeetDay: -999,
        supportReceived: 0,
      };
      const nextScore = Math.min(100, prev.score + 35);
      const nextStatus = nextScore >= 45 ? 'ally' : nextScore >= 20 && prev.status === 'neutral' ? 'pact' : prev.status === 'rival' && nextScore >= 0 ? 'neutral' : prev.status;
      state.statelessOrg.orgRelations[chosenGrp.id] = {
        ...prev,
        score: nextScore,
        status: nextStatus,
        lastMeetDay: state.day,
      };
      state.statelessOrg.morale = Math.min(100, state.statelessOrg.morale + 5);
      state.statelessOrg.orgPower = Math.min(100, (state.statelessOrg.orgPower ?? 15) + 4);
      state.statelessOrg.actionLog.unshift({
        day: state.day,
        textTR: `Hanedan evliliği: ${chosenGrp.name} ailesiyle bağ kuruldu (+35 ilişki, Güç +4).`,
        textEN: `Dynastic marriage: linked with ${chosenGrp.name} (+35 relation, Power +4).`,
      });
      return { ok: true, msg: `${leader.name}, ${chosenGrp.name} ailesinden ${spouse.name} ile evlendi (+35 İlişki).` };
    } else if (country.factions.length > 0) {
      const topFaction = [...country.factions].sort((a, b) => b.power - a.power)[0];
      topFaction.loyalty = Math.min(100, topFaction.loyalty + 35);
      country.stability = Math.min(100, country.stability + 4);
    }
  } else if (option === 'oligarch') {
    country.economy.secretTreasury += 25000;
    country.mediaControl = Math.min(100, country.mediaControl + 15);
  } else if (option === 'foreign' && targetCountryId && state.countries[targetCountryId]) {
    const tCountry = state.countries[targetCountryId];
    if (!country.relations[targetCountryId]) {
      country.relations[targetCountryId] = {
        score: 40, atWar: false, allianceUntilDay: 0, nonAggressionUntilDay: state.day + 365 * 5,
        militaryAccess: false, embargo: false, casusBelliUntilDay: 0, truceUntilDay: 0, lastEnvoyDay: state.day
      };
    } else {
      country.relations[targetCountryId].score = Math.min(100, country.relations[targetCountryId].score + 45);
      country.relations[targetCountryId].nonAggressionUntilDay = state.day + 365 * 5;
    }
    if (tCountry.relations[countryId]) {
      tCountry.relations[countryId].score = Math.min(100, tCountry.relations[countryId].score + 45);
      tCountry.relations[countryId].nonAggressionUntilDay = state.day + 365 * 5;
    }
  }

  return { ok: true, msg: `${leader.name} ve ${spouse.name} evlendi.` };
}

export function haveChild(
  state: GameState,
  countryId: string,
  childName: string,
  gender: 'male' | 'female',
  education: 'military' | 'economics' | 'religious' | 'spoiled'
): { ok: boolean; msg: string } {
  const country = state.countries[countryId];
  const leader = country ? state.characters[country.leaderId] : null;
  if (!country || !leader || !leader.isAlive) return { ok: false, msg: 'Lider bulunamadı.' };
  const spouse = leader.spouseId ? state.characters[leader.spouseId] : null;
  if (!spouse || !spouse.isAlive) return { ok: false, msg: 'Önce evlenmelisiniz.' };

  const legitimateChildren = leader.childrenIds.filter((id) => !state.characters[id]?.isSecret);
  const lastBirth = leader.lastChildBirthDay ?? spouse.lastChildBirthDay;
  if (lastBirth !== undefined && state.day - lastBirth < 300) {
    const remainingDays = 300 - (state.day - lastBirth);
    return {
      ok: false,
      msg: `Gebelik ve doğum süreci devam ediyor. Yeni çocuk için yaklaşık ${remainingDays} gün (~${Math.max(1, Math.ceil(remainingDays / 30))} ay) beklemelisiniz.`,
    };
  }

  const mother = leader.dna.gender === 'female' ? leader : spouse;
  const father = leader.dna.gender === 'male' ? leader : spouse;
  if (mother.age > 50 || father.age > 74) {
    return { ok: false, msg: 'Biyolojik yaş sınırı nedeniyle yeni çocuk dünyaya getirilemiyor.' };
  }
  if (legitimateChildren.length >= 10) {
    return { ok: false, msg: 'Ailenin biyolojik bakım ve doğum kapasitesi (10 çocuk) doldu.' };
  }

  // Realistic fertility probability drop-off after 4 children or age 40+
  let conceptionChance = 1.0;
  if (legitimateChildren.length >= 4) {
    conceptionChance -= (legitimateChildren.length - 3) * 0.1;
  }
  if (mother.age >= 40) {
    conceptionChance -= (mother.age - 39) * 0.07;
  }
  if (conceptionChance < 1.0 && Math.random() > Math.max(0.22, conceptionChance)) {
    leader.lastChildBirthDay = state.day - 210; // ~90 day retry window
    return { ok: false, msg: 'Bu dönem çocuk sahibi olma girişimi sonuçsuz kaldı; birkaç ay sonra tekrar deneyebilirsiniz.' };
  }

  const childId = `CHAR_CH_${Date.now()}_${Math.floor(Math.random() * 999)}`;
  const cleanName = childName.trim() || (gender === 'male' ? 'Şehzade Alp' : 'Asena');
  const child: Character = {
    id: childId,
    name: cleanName,
    age: 0,
    isAlive: true,
    role: legitimateChildren.length === 0 ? 'heir' : 'civilian',
    countryId,
    fatherId: father.id,
    motherId: mother.id,
    spouseId: null,
    childrenIds: [],
    education,
    traits: [],
    stats: {
      management: 20 + (education === 'economics' ? 6 : 2),
      admin: 20 + (education === 'economics' ? 6 : 2),
      military: 20 + (education === 'military' ? 10 : 1),
      finance: 20 + (education === 'economics' ? 10 : 2),
      diplomacy: 22,
      intrigue: 20 + (education === 'spoiled' ? 6 : 2),
    },
    ambition: education === 'spoiled' ? 75 : 45,
    opinionOfLeader: education === 'spoiled' ? 40 : 85,
    memories: {},
    dna: generateChildDNA(leader.dna, spouse.dna, gender),
  };

  state.characters[childId] = child;
  leader.childrenIds.push(childId);
  spouse.childrenIds.push(childId);
  leader.lastChildBirthDay = state.day;
  spouse.lastChildBirthDay = state.day;
  return { ok: true, msg: `${cleanName} dünyaya geldi!` };
}

export function setChildEducation(
  state: GameState,
  childId: string,
  education: 'military' | 'economics' | 'religious' | 'spoiled'
) {
  const c = state.characters[childId];
  if (!c || c.age >= 18) return;
  c.education = education;
  if (education === 'military') c.dna.outfit = 'academy';
  else if (education === 'economics') c.dna.outfit = 'suit';
  else if (education === 'religious') c.dna.outfit = 'traditional';
}

export function processDynastyYearly(state: GameState): NewsItem[] {
  const news: NewsItem[] = [];
  const year = getCurrentYear(state);
  const dateStr = formatGameDate(state);

  for (const char of Object.values(state.characters)) {
    if (!char.isAlive) continue;
    char.age += 1;

    // 18th birthday graduation / Regency Reckoning
    if (char.age === 18) {
      if (char.education === 'military') {
        char.stats.military = Math.min(100, char.stats.military + 14);
        char.dna.outfit = 'military';
      } else if (char.education === 'economics') {
        char.stats.finance = Math.min(100, char.stats.finance + 14);
        char.stats.management = Math.min(100, char.stats.management + 10);
        char.dna.outfit = 'suit';
      } else if (char.education === 'religious') {
        char.stats.diplomacy = Math.min(100, char.stats.diplomacy + 10);
        char.dna.outfit = 'traditional';
      } else if (char.education === 'spoiled') {
        char.ambition = 85;
        char.stats.management = Math.max(12, char.stats.management - 6);
      }

      const c = state.countries[char.countryId];
      if (c && c.leaderId === char.id && c.regentId) {
        // Underage ruler turns 18 -> end regency
        c.regentId = null;
        c.throneLoyalty = 100;
        if (c.isPlayer) {
          news.push({
            id: `n_regent_end_${state.day}`,
            day: state.day,
            dateStr,
            category: 'politics',
            title: `${char.name} 18 Yaşına Bastı — Tam Yetki Devri!`,
            body: `Naip dönemi sona erdi. Tüm savaş, vergi ve kabine yetkileri genç hükümdarın eline geçti.`,
            countryId: c.id,
          });
        }
      }
    }

    // Autonomous AI family marriage at 22+
    if (char.age >= 22 && !char.spouseId && char.role !== 'leader' && Math.random() < 0.15) {
      const g = char.dna.gender === 'male' ? 'female' : 'male';
      const sId = `CHAR_AUTOSP_${char.id}`;
      const sName = g === 'female' ? FIRST_NAMES_F[Math.floor(Math.random() * FIRST_NAMES_F.length)] : FIRST_NAMES_M[Math.floor(Math.random() * FIRST_NAMES_M.length)];
      state.characters[sId] = {
        id: sId,
        name: sName,
        age: char.age - 1,
        isAlive: true,
        role: 'civilian',
        countryId: char.countryId,
        fatherId: null,
        motherId: null,
        spouseId: char.id,
        childrenIds: [],
        traits: [],
        stats: { management: 24, admin: 24, military: 22, finance: 24, diplomacy: 25, intrigue: 23 },
        ambition: 40,
        opinionOfLeader: 60,
        memories: {},
        dna: generateRandomDNA(g, 'suit'),
      };
      char.spouseId = sId;
    }

    // Autonomous grandchild birth
    if (
      char.age >= 23 &&
      char.age <= 42 &&
      char.spouseId &&
      char.role !== 'leader' &&
      char.childrenIds.length < 2 &&
      Math.random() < 0.2
    ) {
      const spouse = state.characters[char.spouseId];
      if (spouse && spouse.isAlive) {
        const g = Math.random() > 0.5 ? 'male' : 'female';
        const gId = `CHAR_GC_${char.id}_${char.childrenIds.length}`;
        const gName = g === 'male' ? FIRST_NAMES_M[Math.floor(Math.random() * FIRST_NAMES_M.length)] : FIRST_NAMES_F[Math.floor(Math.random() * FIRST_NAMES_F.length)];
        state.characters[gId] = {
          id: gId,
          name: `${gName} ${char.name.split(' ').slice(-1)[0] || ''}`,
          age: 0,
          isAlive: true,
          role: 'civilian',
          countryId: char.countryId,
          fatherId: char.dna.gender === 'male' ? char.id : spouse.id,
          motherId: char.dna.gender === 'female' ? char.id : spouse.id,
          spouseId: null,
          childrenIds: [],
          education: 'economics',
          traits: [],
          stats: { management: 22, admin: 22, military: 22, finance: 22, diplomacy: 22, intrigue: 22 },
          ambition: 45,
          opinionOfLeader: 65,
          memories: {},
          dna: generateChildDNA(char.dna, spouse.dna, g),
        };
        char.childrenIds.push(gId);
      }
    }

    // Natural death (65-95) + rare illness/plot risk
    let deathChance = 0;
    if (char.age >= 95) deathChance = 1;
    else if (char.age >= 85) deathChance = 0.25;
    else if (char.age >= 75) deathChance = 0.1;
    else if (char.age >= 65) deathChance = 0.04;
    else if (char.age >= 40) deathChance = 0.002; // rare illness/plot

    if (Math.random() < deathChance) {
      handleCharacterDeath(state, char, year, dateStr, news);
    }
  }

  return news;
}

export function handleCharacterDeath(
  state: GameState,
  char: Character,
  year: number,
  dateStr: string,
  news: NewsItem[]
) {
  char.isAlive = false;
  const country = state.countries[char.countryId];
  if (!country || country.leaderId !== char.id) return;

  const isDynastic =
    country.government === 'monarchy' ||
    country.government === 'absolute_monarchy' ||
    country.government === 'military_dict';

  const livingChildren = (char.childrenIds || [])
    .map((id) => state.characters[id])
    .filter((c) => c && c.isAlive && !c.isSecret);

  if (isDynastic && livingChildren.length > 0) {
    const heir = livingChildren[0];
    heir.role = 'leader';
    country.leaderId = heir.id;

    // Sibling reactions
    for (let i = 1; i < livingChildren.length; i++) {
      const sib = livingChildren[i];
      if (sib.opinionOfLeader >= 40) {
        sib.role = 'general';
        addCharacterMemory(sib, heir.id, 'Sadık Hanedan Kardeşi', 25, 9999);
      } else if (sib.opinionOfLeader < -20 && sib.ambition > 60) {
        sib.role = 'rebel';
        country.unrest = Math.min(100, country.unrest + 25);
        news.push({
          id: `n_sib_rebel_${state.day}_${sib.id}`,
          day: state.day,
          dateStr,
          category: 'politics',
          title: `Taht Kavgası: ${sib.name} İsyan Başlattı!`,
          body: `${heir.name} başa geçince hırslı kardeşi ${sib.name} muhalif örgütlere katıldı.`,
          countryId: country.id,
        });
      }
    }

    if (heir.age < 18) {
      // Trigger Regency Council Crisis for player!
      country.throneLoyalty = 78;
      if (country.isPlayer) {
        state.pendingModals.regencyChoice = {
          heirId: heir.id,
          countryId: country.id,
        };
        state.speed = 0;
      } else {
        country.regentId = 'marshal';
      }
      news.push({
        id: `n_regency_${state.day}_${country.id}`,
        day: state.day,
        dateStr,
        category: 'politics',
        title: `${char.name} Vefat Etti — Çocuk Varis & Naip Konseyi`,
        body: `${heir.name} (${heir.age} yaş) tahta çıktı. 18 yaşına kadar ülkeyi Naip Konseyi yönetecek.`,
        countryId: country.id,
      });
    } else {
      news.push({
        id: `n_succ_${state.day}_${country.id}`,
        day: state.day,
        dateStr,
        category: 'politics',
        title: `${country.nameTR} Taht Devri: ${heir.name}`,
        body: `${char.name} (${char.age}) vefat etti. Varis ${heir.name} liderliği devraldı.`,
        countryId: country.id,
      });
    }
  } else {
    // Republic / One-party / No heir -> New successor generated or heir runs in party congress
    const successor = livingChildren.find((c) => c.age >= 18);
    if (successor) {
      successor.role = 'leader';
      country.leaderId = successor.id;
      news.push({
        id: `n_succ_p_${state.day}_${country.id}`,
        day: state.day,
        dateStr,
        category: 'politics',
        title: `Parti Kongresi: ${successor.name} Yeni Genel Başkan`,
        body: `${char.name} vefat etti; ${successor.name} partinin ve devletin başına geçti.`,
        countryId: country.id,
      });
    } else {
      const newId = `CHAR_NEW_${year}_${country.id}`;
      const newName = `${FIRST_NAMES_M[Math.floor(Math.random() * FIRST_NAMES_M.length)]} ${char.name.split(' ').slice(-1)[0] || 'Soylu'}`;
      state.characters[newId] = {
        id: newId,
        name: newName,
        age: 38 + Math.floor(Math.random() * 14),
        isAlive: true,
        role: 'leader',
        countryId: country.id,
        fatherId: null,
        motherId: null,
        spouseId: null,
        childrenIds: [],
        traits: ['charismatic_orator'],
        stats: { management: 27, admin: 26, military: 25, finance: 28, diplomacy: 27, intrigue: 26 },
        ambition: 55,
        opinionOfLeader: 100,
        memories: {},
        dna: generateRandomDNA('male', country.government === 'military_dict' ? 'military' : 'suit'),
      };
      country.leaderId = newId;
      news.push({
        id: `n_new_ldr_${state.day}_${country.id}`,
        day: state.day,
        dateStr,
        category: 'politics',
        title: `${country.nameTR}: Yeni Lider ${newName}`,
        body: `${char.name} hayatını kaybetti. Kongre sonucu ${newName} iktidara geldi.`,
        countryId: country.id,
      });
    }
  }
}
