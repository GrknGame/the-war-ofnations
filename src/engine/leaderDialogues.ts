import {
  ActiveLeaderDialogueModal,
  Country,
  EventFrequency,
  GameState,
  Language,
  LeaderDialogueChoiceSpec,
  NewsItem,
  PortraitDNA,
} from '../types/game';
import { addMoney, spendMoney } from './currency';
import { formatGameDate, getCurrentYear } from './dynasty';
import { adjustCharacterRelation } from './relations';
import { declareWar, recordDiplomaticHistory } from './diplomacy';

const NAVAL_TYPE_SET = new Set<string>([
  'navy',
  'carrier',
  'submarine',
  'naval_transport_light',
  'naval_transport_medium',
  'naval_transport_heavy',
]);

function getPlayerLeaderGreeting(state: GameState, playerC: Country, lang: 'tr' | 'en'): string {
  const rawName = state.characters[playerC.leaderId]?.name?.trim();
  const countryLabel = getCountryLabel(playerC, lang);
  if (rawName) {
    return lang === 'en' ? rawName : `Sayın ${rawName}`;
  }
  return lang === 'en' ? `Leader of ${countryLabel}` : `Sayın ${countryLabel} Lideri`;
}

function dispatchNeighborCounterDeployment(
  state: GameState,
  partnerC: Country,
  borderProvId: number | undefined,
  isNavalWarning: boolean,
  lang: 'tr' | 'en'
): { deployed: boolean; unitName?: string; targetName?: string; isNaval?: boolean } {
  if (borderProvId === undefined) return { deployed: false };
  const borderProv = state.provinces[borderProvId];
  if (!borderProv) return { deployed: false };

  const ownedProvs = Object.values(state.provinces).filter(
    (p) => (p.occupiedBy || p.owner) === partnerC.id
  );
  if (ownedProvs.length === 0) return { deployed: false };

  const distToBorder = (p: { cx: number; cy: number }) =>
    Math.hypot(p.cx - borderProv.cx, p.cy - borderProv.cy);

  const directNeighbors = ownedProvs.filter((p) => borderProv.neighbors.includes(p.id));
  const coastalOwned = ownedProvs.filter(
    (p) => p.terrain === 'coastal' || Boolean(p.isSeaCoast) || Boolean(p.portAnchor)
  );

  // Pick target province for neighbor reinforcement
  let targetProv = borderProv;
  if (isNavalWarning) {
    const seaCandidates = coastalOwned.length > 0 ? coastalOwned : ownedProvs;
    seaCandidates.sort((a, b) => distToBorder(a) - distToBorder(b));
    targetProv = seaCandidates[0];
  } else if (directNeighbors.length > 0) {
    directNeighbors.sort((a, b) => distToBorder(a) - distToBorder(b));
    targetProv = directNeighbors[0];
  } else {
    ownedProvs.sort((a, b) => distToBorder(a) - distToBorder(b));
    targetProv = ownedProvs[0];
  }

  const idleUnits = Object.values(state.armies).filter(
    (a) =>
      a.ownerId === partnerC.id &&
      a.manpower > 0 &&
      !a.inBattleId &&
      a.provinceId !== targetProv.id &&
      a.destinationProvinceId !== targetProv.id &&
      a.targetProvinceId !== targetProv.id
  );
  if (idleUnits.length === 0) return { deployed: false };

  const navalUnits = idleUnits.filter((a) => NAVAL_TYPE_SET.has(a.unitType));
  const landUnits = idleUnits.filter((a) => !NAVAL_TYPE_SET.has(a.unitType));

  const sortByNearest = (list: typeof idleUnits) =>
    list.sort((a, b) => {
      const pa = state.provinces[a.provinceId];
      const pb = state.provinces[b.provinceId];
      const da = pa ? Math.hypot(pa.cx - targetProv.cx, pa.cy - targetProv.cy) : 99999;
      const db = pb ? Math.hypot(pb.cx - targetProv.cx, pb.cy - targetProv.cy) : 99999;
      return da - db;
    });

  // Naval warning prefers naval fleet counter-response; falls back to coastal garrison
  if (isNavalWarning && navalUnits.length > 0 && targetProv.portAnchor) {
    sortByNearest(navalUnits);
    const chosen = navalUnits[0];
    const startP = state.provinces[chosen.provinceId];
    const sx = chosen.seaX ?? startP?.portAnchor?.x ?? startP?.cx ?? targetProv.portAnchor.x;
    const sy = chosen.seaY ?? startP?.portAnchor?.y ?? startP?.cy ?? targetProv.portAnchor.y;
    const dist = Math.hypot(targetProv.portAnchor.x - sx, targetProv.portAnchor.y - sy);
    const spd = chosen.unitType === 'submarine' ? 28 : chosen.unitType === 'carrier' ? 24 : 26;
    chosen.seaX = sx;
    chosen.seaY = sy;
    chosen.isAtOpenSea = true;
    chosen.targetSeaX = targetProv.portAnchor.x;
    chosen.targetSeaY = targetProv.portAnchor.y;
    chosen.seaWaypoints = [{ x: targetProv.portAnchor.x, y: targetProv.portAnchor.y }];
    chosen.targetProvinceId = null;
    chosen.destinationProvinceId = targetProv.id;
    chosen.routeQueue = [];
    chosen.isNavalTransport = true;
    chosen.orderType = 'defend';
    chosen.moveDaysRemaining = Math.max(1, Math.ceil(dist / spd));
    chosen.moveProgress = 0;
    return {
      deployed: true,
      unitName: chosen.name,
      targetName: lang === 'en' ? `${targetProv.name} waters` : `${targetProv.name} açıkları`,
      isNaval: true,
    };
  }

  const candidates = landUnits.length > 0 ? landUnits : [];
  if (candidates.length === 0) return { deployed: false };
  sortByNearest(candidates);

  // BFS shortest path through partnerC-controlled provinces to ensure valid marching route
  const findOwnedPath = (startId: number, goalId: number): number[] | null => {
    if (startId === goalId) return [];
    const visited = new Set<number>([startId]);
    const queue: number[][] = [[startId]];
    let steps = 0;
    while (queue.length > 0 && steps < 400) {
      steps++;
      const path = queue.shift()!;
      const curId = path[path.length - 1];
      const curP = state.provinces[curId];
      if (!curP) continue;
      for (const nId of curP.neighbors) {
        if (visited.has(nId)) continue;
        const np = state.provinces[nId];
        if (!np || (np.occupiedBy || np.owner) !== partnerC.id) continue;
        const nextPath = [...path, nId];
        if (nId === goalId) return nextPath.slice(1);
        visited.add(nId);
        queue.push(nextPath);
      }
    }
    return null;
  };

  for (const unit of candidates.slice(0, 6)) {
    const path = findOwnedPath(unit.provinceId, targetProv.id);
    if (path && path.length > 0) {
      unit.targetProvinceId = path[0];
      unit.routeQueue = path.slice(1);
      unit.destinationProvinceId = targetProv.id;
      unit.isNavalTransport = false;
      unit.orderType = 'defend';
      unit.stance = 'defend';
      unit.moveProgress = 0;
      return {
        deployed: true,
        unitName: unit.name,
        targetName: targetProv.name,
        isNaval: false,
      };
    }
  }

  return { deployed: false };
}

export type ContextualDialogueKind =
  | 'diplomatic_action'
  | 'treaty_summit'
  | 'trade_summit'
  | 'war_crisis'
  | 'intel_crisis'
  | 'domestic_cabinet';

function getUiLang(explicit?: Language): 'tr' | 'en' {
  if (explicit === 'en' || explicit === 'tr') return explicit;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem('twon_settings_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.language === 'en') return 'en';
      }
    }
  } catch {
    // ignore storage errors
  }
  return 'tr';
}

function getCountryLabel(c: Country, lang: 'tr' | 'en'): string {
  if (c.customName) return c.customName;
  return lang === 'en' ? c.nameEN || c.nameTR : c.nameTR;
}

function getSpeakerForCountry(
  state: GameState,
  targetC: Country,
  preferFigure = false,
  lang: 'tr' | 'en' = 'tr'
) {
  const cLabel = getCountryLabel(targetC, lang);
  const leader = state.characters[targetC.leaderId];
  if (preferFigure) {
    const figure = Object.values(state.characters).find(
      (ch) =>
        ch.countryId === targetC.id &&
        ch.id !== targetC.leaderId &&
        ch.isAlive &&
        (ch.role === 'general' || ch.role === 'minister' || ch.role === 'heir' || ch.role === 'spouse')
    );
    if (figure) {
      const roleLabel =
        figure.role === 'general'
          ? lang === 'en'
            ? 'Chief of Staff / Force Commander'
            : 'Genelkurmay / Kuvvet Komutanı'
          : figure.role === 'minister'
          ? lang === 'en'
            ? 'Foreign & Strategic Affairs Minister'
            : 'Dışişleri & Strateji Temsilcisi'
          : figure.role === 'heir'
          ? lang === 'en'
            ? 'Crown Heir / Senior Envoy'
            : 'Veliaht / Kıdemli Temsilci'
          : lang === 'en'
          ? 'Senior State Envoy'
          : 'Kıdemli Devlet Temsilcisi';
      return {
        charId: figure.id,
        name: figure.name,
        title: `${cLabel} · ${roleLabel}`,
        dna: figure.dna,
        age: figure.age,
      };
    }
  }
  if (leader) {
    const govTitle =
      targetC.government === 'monarchy' || targetC.government === 'absolute_monarchy'
        ? lang === 'en'
          ? 'Monarch / Sovereign'
          : 'Hükümdar / Devlet Başkanı'
        : targetC.government === 'military_dict'
        ? lang === 'en'
          ? 'Military Council Chair'
          : 'Askerî Konsey Başkanı'
        : targetC.government === 'one_party'
        ? lang === 'en'
          ? 'State & Party Leader'
          : 'Devlet & Parti Lideri'
        : lang === 'en'
        ? 'Head of State'
        : 'Devlet Başkanı';
    return {
      charId: leader.id,
      name: leader.name,
      title: `${cLabel} · ${govTitle}`,
      dna: leader.dna,
      age: leader.age,
    };
  }
  return {
    charId: `ENVOY_${targetC.id}`,
    name: lang === 'en' ? `${cLabel} Envoy` : `${cLabel} Temsilcisi`,
    title: lang === 'en' ? `${cLabel} · Foreign Delegation` : `${cLabel} · Dışişleri Heyeti`,
    dna: {
      gender: 'male',
      skinTone: '#d9a787',
      faceShape: 'oval',
      eyeStyle: 'calm',
      hairStyle: 'sidePart',
      hairColor: '#2c221e',
      facialHair: 'none',
      outfit: 'suit',
      accessory: 'none',
    } as PortraitDNA,
    age: 48,
  };
}

function getDomesticAdvisorSpeaker(state: GameState, playerC: Country, lang: 'tr' | 'en') {
  const cLabel = getCountryLabel(playerC, lang);
  const candidates = Object.values(state.characters).filter(
    (ch) =>
      ch.countryId === playerC.id &&
      ch.id !== playerC.leaderId &&
      ch.isAlive &&
      (ch.role === 'minister' || ch.role === 'general' || ch.role === 'heir' || ch.role === 'spouse')
  );
  if (candidates.length > 0) {
    const pick = candidates[(state.day + candidates.length) % candidates.length];
    const roleTitle =
      pick.role === 'general'
        ? lang === 'en'
          ? 'Chief of General Staff'
          : 'Genelkurmay Başkanı'
        : pick.role === 'minister'
        ? lang === 'en'
          ? 'Senior Cabinet Minister'
          : 'Kabine Kıdemli Bakanı'
        : pick.role === 'heir'
        ? lang === 'en'
          ? 'Dynastic Heir & Council Advisor'
          : 'Veliaht & Konsey Danışmanı'
        : lang === 'en'
        ? 'First Consort & Privy Counselor'
        : 'Başdanışman';
    return {
      charId: pick.id,
      name: pick.name,
      title: `${cLabel} · ${roleTitle}`,
      dna: pick.dna,
      age: pick.age,
      role: pick.role,
    };
  }
  return {
    charId: `CABINET_${playerC.id}`,
    name: lang === 'en' ? 'National Security Undersecretary' : 'Milli Güvenlik & Kabine Müsteşarı',
    title: lang === 'en' ? `${cLabel} · Cabinet Briefing` : `${cLabel} · Kabine Brifingi`,
    dna: {
      gender: 'male',
      skinTone: '#d9a787',
      faceShape: 'square',
      eyeStyle: 'stern',
      hairStyle: 'slickBack',
      hairColor: '#3a3230',
      facialHair: 'none',
      outfit: 'suit',
      accessory: 'glasses',
    } as PortraitDNA,
    age: 52,
    role: 'minister' as const,
  };
}

function adjustCountryPairRelation(state: GameState, aId: string, bId: string, delta: number) {
  const cA = state.countries[aId];
  const cB = state.countries[bId];
  if (!cA || !cB || aId === bId || delta === 0) return;
  if (!cA.relations[bId]) {
    cA.relations[bId] = {
      score: 0,
      atWar: false,
      allianceUntilDay: 0,
      nonAggressionUntilDay: 0,
      militaryAccess: false,
      embargo: false,
      casusBelliUntilDay: 0,
      truceUntilDay: 0,
      lastEnvoyDay: 0,
    };
  }
  if (!cB.relations[aId]) {
    cB.relations[aId] = {
      score: 0,
      atWar: false,
      allianceUntilDay: 0,
      nonAggressionUntilDay: 0,
      militaryAccess: false,
      embargo: false,
      casusBelliUntilDay: 0,
      truceUntilDay: 0,
      lastEnvoyDay: 0,
    };
  }
  cA.relations[bId].score = Math.max(-100, Math.min(100, cA.relations[bId].score + delta));
  cB.relations[aId].score = Math.max(-100, Math.min(100, cB.relations[aId].score + delta));
}

function buildTwoTurnSummit(
  lang: 'tr' | 'en',
  speakerName: string,
  targetName: string,
  playerName: string,
  relScore: number,
  topicNoteTR: string,
  topicNoteEN: string,
  finalOptions: LeaderDialogueChoiceSpec[]
): LeaderDialogueChoiceSpec[] {
  const softRec = relScore >= -15;
  const calmRec = relScore < -15;
  if (lang === 'en') {
    const buildStage2Options = (tone: 'warm' | 'firm' | 'tense'): LeaderDialogueChoiceSpec[] => [
      {
        id: `clause_guarantees_${tone}`,
        label: 'Demand Written Guarantees & Verification',
        desc: 'Ask the delegation to lock compliance into binding schedules, joint inspectors, and reporting channels.',
        proSummary: 'Builds durable predictability before the final signature',
        conSummary: 'Slows immediate momentum if the envoy resists oversight',
        playerLine: `"Words in a conference hall fade quickly. ${playerName} is willing to move forward, but we require written timelines, joint verification officers, and a clear dispute hotline with ${targetName} before signing."`,
        isRecommended: tone !== 'tense',
        nextStage: {
          stage: 3,
          quote: `"${speakerName} confers briefly with their senior advisors before looking back across the table: 'Your call for verification is demanding, yet serious leaders respect enforceable paper. ${targetName} has placed our final terms inside the red folder—the press corps waits outside, and our cabinet expects an answer today. Choose the binding outcome of this summit.'"`,
          options: finalOptions,
        },
      },
      {
        id: `clause_tradeoff_${tone}`,
        label: 'Link Economic Incentives & Strategic Relief',
        desc: 'Offer commercial opening, customs relief, or energy access in exchange for political compromise.',
        proSummary: 'Sweetens the room and unlocks balanced final clauses',
        conSummary: 'Exposes budget leverage if negotiations sour',
        playerLine: `"Security and prosperity cannot be separated. If ${targetName} demonstrates restraint where it matters most, ${playerName} is ready to broaden trade corridors, calm tariff friction, and keep credit channels steady."`,
        isRecommended: tone === 'warm',
        nextStage: {
          stage: 3,
          quote: `"A perceptible shift crosses ${speakerName}'s expression as notes pass down the table: 'Linking commerce to security gives both capitals something tangible to defend before parliament. Still, hardliners warn we must not trade principle for revenue. This final decision will define ${playerName}–${targetName} relations for years.'"`,
          options: finalOptions,
        },
      },
      {
        id: `clause_redlines_${tone}`,
        label: 'Draw Firm Red Lines & Readiness Posture',
        desc: 'State plainly what breaches will trigger immediate countermeasures and alliance consultation.',
        proSummary: 'Protects core sovereignty and raises diplomatic weight',
        conSummary: 'Narrows room for face-saving retreat in Turn 3',
        playerLine: `"Let every minute recorded in this room be unmistakable: ${playerName} will neither absorb unilateral pressure nor tolerate ambiguity on our vital frontiers. If ${targetName} seeks stability, respect those red lines now."`,
        nextStage: {
          stage: 3,
          tensionScore: Math.min(99, Math.max(52, Math.round(78 - relScore * 0.25))),
          quote: `"Silence settles over the chamber. ${speakerName} closes their folder and speaks evenly: 'Our leadership hears your warning clearly. Any miscalculation now could spill far beyond this hall into borders, markets, and alliances. Before the delegations depart, select the exact course you wish to sign.'"`,
          options: finalOptions,
        },
      },
    ];

    return [
      {
        id: 'opening_constructive',
        label: 'Open with Constructive Statesmanship',
        desc: 'Clarify mutual interests calmly before putting binding clauses on the table.',
        proSummary: 'Opens friendlier counter-terms in Rounds 2 & 3',
        conSummary: 'Hawks expect concrete safeguards next round',
        playerLine: `"Representing ${playerName}, I assure you we seek predictable dialogue, transparent hotlines, and durable equilibrium with ${targetName}. Let us walk through the dossier patiently—every clause matters to our citizens and our history."`,
        isRecommended: softRec,
        nextStage: {
          stage: 2,
          quote: `"${speakerName} listens attentively, setting aside prepared talking points: 'We appreciate that measured statesmanship. Even so, ${topicNoteEN} Our cabinet is sharply divided between cautious engagement and demanding hard guarantees. Before we draft the final protocol, which strategic framework should guide this negotiation?'"`,
          options: buildStage2Options('warm'),
        },
      },
      {
        id: 'opening_pragmatic',
        label: 'Press Practical Terms & Economic Realities',
        desc: 'Cut through ceremonial phrasing and focus directly on budgets, logistics, and timelines.',
        proSummary: 'Grounds the summit in measurable payoffs & levers',
        conSummary: 'Leaves little patience for vague promises',
        playerLine: `"Let us skip ceremonial phrasing. ${playerName} weighs every accord by measurable results—border security, fiscal balance, energy security, and supply chains. Show us what ${targetName} can actually uphold through next year."`,
        isRecommended: calmRec,
        nextStage: {
          stage: 2,
          quote: `"Very well—plain speaking serves both capitals better than polished speeches. ${topicNoteEN} Our delegation brought three substantive frameworks for the middle round before we move to the final signature. Tell us how you wish to structure the bargain."`,
          options: buildStage2Options('firm'),
        },
      },
      {
        id: 'opening_assertive',
        label: 'Speak from Deterrence & Sovereign Resolve',
        desc: 'Remind the other delegation that pressure or delays will not sway national resolve.',
        proSummary: 'Establishes strong leverage heading into Turn 2',
        conSummary: 'Raises stakes & tension across the summit',
        playerLine: `"Make no mistake: ${playerName} negotiates out of strength and readiness, never necessity. ${targetName} must respect our sovereign frontiers and vital strategic interests if these talks are to produce a lasting outcome."`,
        nextStage: {
          stage: 2,
          tensionScore: Math.min(99, Math.max(48, Math.round(74 - relScore * 0.25))),
          quote: `"The room falls quiet before ${speakerName} replies: 'Strong words carry real weight—and real consequences. ${topicNoteEN} Our leadership is monitoring every exchange here closely. Decide how you wish to steer the crucial middle phase before we reach our final vote.'"`,
          options: buildStage2Options('tense'),
        },
      },
    ];
  }

  const buildStage2OptionsTR = (tone: 'warm' | 'firm' | 'tense'): LeaderDialogueChoiceSpec[] => [
    {
      id: `clause_guarantees_${tone}`,
      label: 'Yazılı Teminat & Ortak Denetim Mekanizması İste',
      desc: 'Anlaşmanın uygulanmasını takvime bağla, ortak gözlemci ve acil iletişim hattı şartı koy.',
      proSummary: 'Nihai imza öncesinde güvenilir ve kalıcı bir zemin kurar',
      conSummary: 'Karşı heyet denetime direnirse müzakereyi sertleştirir',
      playerLine: `"Sözlü iyi niyet mesajları kriz anında çabuk silinir. ${playerName} ilerlemeye açık; ancak ${targetName} ile imza atmadan önce yazılı takvim, karşılıklı doğrulama kanalları ve ihlal hâlinde işleyecek açık bir mekanizma görmek istiyoruz."`,
      isRecommended: tone !== 'tense',
      nextStage: {
        stage: 3,
        quote: `"${speakerName} yanındaki müsteşarlarla kısa bir değerlendirme yapıp dosyayı tekrar açar: 'Doğrulama talebiniz sert ama ciddi devletler denetlenebilir metinlere saygı duyar. ${targetName} heyeti nihai teklifleri masanın ortasına bıraktı. Dışarıda basın mensupları bekliyor; bugün bu zirvenin bağlayıcı sonucunu belirleyen imzayı atalım.'"`,
        options: finalOptions,
      },
    },
    {
      id: `clause_tradeoff_${tone}`,
      label: 'Ticaret, Gümrük & Enerji Teşviklerini Masaya Sür',
      desc: 'Siyasi uzlaşma karşılığında ticari koridorlar, gümrük kolaylığı ve kaynak güvencesi öner.',
      proSummary: 'Masadaki havayı yumuşatır, dengeli nihai şartları açar',
      conSummary: 'Görüşme bozulursa mali kaldıraç riski doğurur',
      playerLine: `"Güvenlikle ekonomi birbirinden kopuk düşünülemez. ${targetName} kritik başlıklarda itidal ve öngörülebilirlik gösterirse, ${playerName} ticaret kanallarını genişletmeye, enerji tedarikini güvenceye almaya ve gümrük gerilimini düşürmeye hazırdır."`,
      isRecommended: tone === 'warm',
      nextStage: {
        stage: 3,
        quote: `"${speakerName} ve heyetinin tavrı gözle görülür biçimde yumuşar: 'Ekonomik çıkarı güvenlik dengesiyle birleştirmek iki başkente de kamuoyu önünde savunabileceği somut bir kazanım sunar. Yine de her iki ülkedeki şahin çevreler taviz ihtimaline temkinli bakıyor. Şimdi ${playerName}–${targetName} ilişkilerinin yönünü belirleyecek son kararı verin.'"`,
        options: finalOptions,
      },
    },
    {
      id: `clause_redlines_${tone}`,
      label: 'Kırmızı Çizgileri & Karşılık Senaryolarını Netleştir',
      desc: 'İhlal hâlinde uygulanacak diplomatik, ekonomik ve askerî tedbirleri açıkça kayda geçir.',
      proSummary: 'Egemenlik haklarını korur ve pazarlık ağırlığını yükseltir',
      conSummary: 'Son turda geri adım ve uzlaşma alanını daraltır',
      playerLine: `"Bu salondaki her tutanak satırı net olsun: ${playerName} tek taraflı oldu-bittileri, belirsiz sınır güvencelerini veya gizli baskıyı asla kabul etmez. ${targetName} gerçek bir denge istiyorsa bu kırmızı çizgilere saygı göstermelidir."`,
      nextStage: {
        stage: 3,
        tensionScore: Math.min(99, Math.max(52, Math.round(78 - relScore * 0.25))),
        quote: `"Salona ağır bir sessizlik çöker. ${speakerName} kalemini bırakıp doğrudan gözlerinizin içine bakar: 'Uyarınız eksiksiz biçimde kayda geçti. Bundan sonra yapılacak en küçük yanlış hesap sınır hatlarını, piyasaları ve ittifak dengelerini sarsabilir. Heyetler dağılmadan önce seçtiğiniz kesin yolu bildirin.'"`,
        options: finalOptions,
      },
    },
  ];

  return [
    {
      id: 'opening_constructive',
      label: 'Yapıcı Devlet Aklı & Sağduyu ile Başla',
      desc: 'Bağlayıcı maddelere geçmeden önce karşılıklı güven ve öngörülebilirlik zemini kurun.',
      proSummary: '2. ve 3. turlarda karşı tarafın tutumunu yumuşatır',
      conSummary: 'Şahin çevreler sonraki turda somut teminat bekler',
      playerLine: `"${playerName} adına açıkça ifade ediyorum: Amacımız günübirlik gerilimler değil, ${targetName} ile şeffaf kanallar üzerinden kalıcı denge ve uzun vadeli istikrar kurmaktır. Dosyanın her başlığını sabırla ve ayrıntılarıyla değerlendirelim."`,
      isRecommended: softRec,
      nextStage: {
        stage: 2,
        quote: `"${speakerName} önündeki dosyayı açarak uzun uzun yanıt verir: 'Bu yapıcı devlet aklını not ettik ve takdir ediyoruz. Yine de ${topicNoteTR} Başkentimizdeki kurullar hem ihtiyatlı işbirliğini hem de sert güvenceleri tartışıyor. Nihai metne geçmeden önce bu görüşmenin çerçevesini hangi ilkeyle kuralım?'"`,
        options: buildStage2OptionsTR('warm'),
      },
    },
    {
      id: 'opening_pragmatic',
      label: 'Doğrudan Somut Çıkar & Bütçe Gerçeklerini Konuş',
      desc: 'Diplomatik kalıpları geçip doğrudan kaynak, bütçe, lojistik ve takvim odaklı pazarlığa girin.',
      proSummary: 'Görüşmeyi ölçülebilir kazanım ve şartlara kilitler',
      conSummary: 'Belirsiz vaatlere ve oyalamaya alan bırakmaz',
      playerLine: `"Tören cümlelerini bir kenara bırakalım. ${playerName} her adımı sahadaki güvenliğe, hazine dengesine, enerji arzına ve stratejik stoklara göre ölçer. ${targetName} cephesinin önümüzdeki yıl gerçekten taşıyabileceği şartları masaya koyun."`,
      isRecommended: calmRec,
      nextStage: {
        stage: 2,
        quote: `"Haklısınız, açık ve net konuşmak iki tarafa da ciddi zaman kazandırır. ${topicNoteTR} Heyetimiz nihai imza turundan önce pazarlık yapısını belirleyecek üç ana yaklaşım getirdi. Orta turda hangi stratejiyi işletmek istiyorsunuz?'"`,
        options: buildStage2OptionsTR('firm'),
      },
    },
    {
      id: 'opening_assertive',
      label: 'Caydırıcılık & Egemenlik Kararlılığıyla Söz Al',
      desc: 'Karşı heyete baskı veya oyalama taktiklerinin sonuç vermeyeceğini baştan hissettirin.',
      proSummary: 'Sonraki turlara güçlü pazarlık pozisyonuyla girer',
      conSummary: 'Zirve boyunca tansiyon ve beklenti yükselir',
      playerLine: `"Şunu açıkça bilin: ${playerName} bu masada mecburiyetten değil, kendi iradesi ve caydırıcılığıyla oturuyor. Görüşmeden kalıcı bir sonuç çıkacaksa ${targetName} temel haklarımıza ve kırmızı çizgilerimize baştan saygı göstermelidir."`,
      nextStage: {
        stage: 2,
        tensionScore: Math.min(99, Math.max(48, Math.round(74 - relScore * 0.25))),
        quote: `"Salonda kısa bir sessizliğin ardından ${speakerName} sözü alır: 'Sert ifadeler masadaki ağırlığı hemen değiştirir. ${topicNoteTR} Başkentimizdeki bütün birimler bu zirveyi anbean izliyor. Nihai oylamaya geçmeden önce ara aşamada hangi çizgiyi seçeceksiniz?'"`,
        options: buildStage2OptionsTR('tense'),
      },
    },
  ];
}

export function checkBorderTroopBuildupDialogue(
  state: GameState,
  countryId: string,
  provinceId: number,
  explicitLang?: Language,
  isNavalMove?: boolean
): boolean {
  if (countryId !== state.playerCountryId) return false;
  if (state.pendingModals.leaderDialogue || state.pendingModals.decisionEvent || state.pendingModals.policyDecision) {
    return false;
  }

  const lang = getUiLang(explicitLang);
  const playerC = state.countries[countryId];
  const prov = state.provinces[provinceId];
  if (!playerC || !prov) return false;

  const provControllerId = prov.occupiedBy || prov.owner;
  const isPlayerProv = provControllerId === countryId;
  // Land armies only trigger inside player/occupied border provinces; naval fleets may also sail off a foreign neighbor's coast
  if (!isPlayerProv && !isNavalMove) return false;

  if (!state.borderDialogueCooldowns) state.borderDialogueCooldowns = {};

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem('twon_settings_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.borderAlertsEnabled === false) return false;
      }
    }
  } catch {
    // ignore storage errors
  }

  let alarmedCountry: Country | null = null;
  let bestThreatScore = -9999;

  const candidateOwnerIds: string[] = [];
  if (isNavalMove && !isPlayerProv) {
    candidateOwnerIds.push(provControllerId);
  }
  for (const nId of prov.neighbors) {
    const np = state.provinces[nId];
    if (!np) continue;
    candidateOwnerIds.push(np.occupiedBy || np.owner);
  }

  for (const nOwnerId of candidateOwnerIds) {
    if (!nOwnerId || nOwnerId === countryId || nOwnerId.startsWith('REB_') || nOwnerId.startsWith('CIV_')) continue;
    const neighborC = state.countries[nOwnerId];
    if (!neighborC || neighborC.isExileMode || neighborC.isPlayer) continue;
    if (neighborC.vassalOf === countryId || playerC.vassalOf === neighborC.id) continue;

    const rel = playerC.relations[nOwnerId];
    if (rel?.atWar) continue;
    if ((rel?.allianceUntilDay || 0) > state.day) continue;
    if (rel?.militaryAccess) continue;

    const lastCooldown = state.borderDialogueCooldowns[nOwnerId] ?? -999;
    if (state.day - lastCooldown < 45) continue;

    const alarmWeight = 100 - (rel?.score ?? 0) + (neighborC.globalRank <= 35 ? 15 : 0);
    if (alarmWeight > bestThreatScore) {
      bestThreatScore = alarmWeight;
      alarmedCountry = neighborC;
    }
  }

  if (!alarmedCountry) return false;

  const relScore = playerC.relations[alarmedCountry.id]?.score ?? 0;
  const tensionScore = Math.max(25, Math.min(98, Math.round(64 - relScore * 0.35)));
  const speaker = getSpeakerForCountry(state, alarmedCountry, false, lang);
  const provName = prov.name;
  const targetName = getCountryLabel(alarmedCountry, lang);
  const playerName = getCountryLabel(playerC, lang);
  const playerGreeting = getPlayerLeaderGreeting(state, playerC, lang);

  state.borderDialogueCooldowns[alarmedCountry.id] = state.day;

  const ignoreOption: LeaderDialogueChoiceSpec =
    lang === 'en'
      ? {
          id: 'ignore_border_warning',
          label: 'Do Not Respond (Stay Silent)',
          desc: `Leave ${targetName}'s message unanswered and keep your forces in place. Their command may respond by reinforcing their ${isNavalMove ? 'coast' : 'border'}.`,
          proSummary: 'No concessions; forces hold position',
          conSummary: `Relation -12; ${targetName} may deploy counter-forces`,
          relationDelta: -12,
          ignoreBorderWarning: true,
        }
      : {
          id: 'ignore_border_warning',
          label: 'Cevap Verme (Sessiz Kal)',
          desc: `${targetName} çağrısını yanıtsız bırakıp birliklerinizi yerinde tutun. Karşı taraf buna karşılık kendi ${isNavalMove ? 'kıyı hattına' : 'sınırına'} birlik veya gemi kaydırabilir.`,
          proSummary: 'Taviz verilmez; birlikler pozisyonunu korur',
          conSummary: `İlişki -12; ${targetName} karşılık olarak kuvvet sevk edebilir`,
          relationDelta: -12,
          ignoreBorderWarning: true,
        };

  const finalOptions: LeaderDialogueChoiceSpec[] =
    lang === 'en'
      ? [
          {
            id: 'reassure_pullback',
            label: isNavalMove
              ? 'Reassure & Pull Fleet Back to Home Waters'
              : 'Reassure & Pull Forces Back from Border',
            desc: isNavalMove
              ? `Notify ${targetName} the deployment is routine and withdraw ships from their coastal approaches.`
              : `Notify ${targetName} that the deployment is defensive and shift units to an interior province.`,
            proSummary: 'Relation +14, Welfare +1, 6-month non-aggression',
            conSummary: isNavalMove
              ? `Vessels near ${provName} pull back`
              : `Forces in ${provName} pull back inland`,
            relationDelta: 14,
            stabilityDelta: 1,
            grantNonAggressionDays: 180,
            pullBackArmiesFromProvId: prov.id,
            isRecommended: relScore < 20,
          },
          {
            id: 'joint_patrol_summit',
            label: isNavalMove
              ? 'Propose Naval Hotline & Safe Passage Protocol'
              : 'Propose Emergency Hotline & Joint Border Patrol',
            desc: isNavalMove
              ? `Keep vessels on station while establishing direct naval communications with ${targetName}.`
              : `Keep troops in place while establishing transparency and direct military talks with ${targetName}.`,
            proSummary: 'Relation +8, Legitimacy +2, calms tension',
            conSummary: 'Diplomatic delegation & field expense',
            budgetCostBase: 180,
            relationDelta: 8,
            legitimacyDelta: 2,
            isRecommended: relScore >= 20,
          },
          {
            id: 'firm_deterrence',
            label: isNavalMove ? 'Assert Freedom of Navigation Rights' : 'Assert Sovereign Defense Rights',
            desc: isNavalMove
              ? 'State firmly that your naval vessels operate lawfully and are not subject to foreign veto.'
              : 'Firmly state that troop movements within your sovereign territory are not open to foreign veto.',
            proSummary: 'Army Morale +4, Welfare +1',
            conSummary: 'Neighbor Relation -10, friction rises',
            relationDelta: -10,
            moraleDelta: 4,
            stabilityDelta: 1,
          },
          ignoreOption,
          {
            id: 'border_ultimatum',
            label: 'Issue Stern Note & Demand Concessions',
            desc: 'Leverage military presence and demand the neighbor stand down immediately.',
            proSummary: 'Gain Casus Belli, Army Morale +5',
            conSummary: 'Relation -26, Risk of Immediate War, Unrest +2',
            relationDelta: -26,
            moraleDelta: 5,
            unrestDelta: 2,
            grantCasusBelli: true,
            riskWar: true,
          },
        ]
      : [
          {
            id: 'reassure_pullback',
            label: isNavalMove
              ? 'Güvence Ver & Filoyu Geri Çek'
              : 'Güvence Ver & Birlikleri Sınır Gerisine Çek',
            desc: isNavalMove
              ? `${targetName} kıyı hattındaki seyrin rutin olduğunu bildirip gemileri açık deniz gerisine çekin.`
              : `${targetName} sınırındaki askeri yığınağın savunma amaçlı olduğunu bildirip birlikleri bir iç bölgeye çekin.`,
            proSummary: 'İlişki +14, Refah +1, 6 ay saldırmazlık güvencesi',
            conSummary: isNavalMove
              ? `${provName} yakınındaki gemiler geri çekilir`
              : `${provName} bölgesindeki birlikler iç hatta kaydırılır`,
            relationDelta: 14,
            stabilityDelta: 1,
            grantNonAggressionDays: 180,
            pullBackArmiesFromProvId: prov.id,
            isRecommended: relScore < 20,
          },
          {
            id: 'joint_patrol_summit',
            label: isNavalMove
              ? 'Deniz İletişim Hattı & Güvenli Geçiş Protokolü Öner'
              : 'Acil Diplomatik Görüşme & Ortak Sınır Devriyesi Öner',
            desc: isNavalMove
              ? `Gemileri yerinden oynatmadan ${targetName} donanmasıyla doğrudan temas ve bildirim hattı kurun.`
              : `Birlikleri yerinden oynatmadan ${targetName} heyetiyle şeffaflık ve iletişim hattı kurun.`,
            proSummary: 'İlişki +8, Meşruiyet +2, gerilim yatışır',
            conSummary: 'Diplomatik heyet & saha maliyeti',
            budgetCostBase: 180,
            relationDelta: 8,
            legitimacyDelta: 2,
            isRecommended: relScore >= 20,
          },
          {
            id: 'firm_deterrence',
            label: isNavalMove ? 'Seyrüsefer Özgürlüğü Hakkımızı Vurgula' : 'Egemen Savunma Hakkımızı Vurgula',
            desc: isNavalMove
              ? 'Gemilerimizin uluslararası deniz hakları çerçevesinde hareket ettiğini açıkça bildirin.'
              : 'Kendi topraklarımızda birlik konuşlandırmanın tamamen egemenlik hakkımız olduğunu sert bir dille iletin.',
            proSummary: 'Ordu Morali +4, İç İstikrar +1',
            conSummary: 'Komşu ile ilişki -10, gerilim artar',
            relationDelta: -10,
            moraleDelta: 4,
            stabilityDelta: 1,
          },
          ignoreOption,
          {
            id: 'border_ultimatum',
            label: 'Sert Nota & Taviz Talep Et',
            desc: 'Sahadaki askeri üstünlüğü masaya koyup karşı taraftan stratejik geri adım isteyin.',
            proSummary: 'Casus Belli kazanılır, Ordu Morali +5',
            conSummary: 'İlişki -26, Savaş çıkma riski, Huzursuzluk +2',
            relationDelta: -26,
            moraleDelta: 5,
            unrestDelta: 2,
            grantCasusBelli: true,
            riskWar: true,
          },
        ];

  const stage1Options = [
    ...buildTwoTurnSummit(
      lang,
      speaker.name,
      targetName,
      playerName,
      relScore,
      isNavalMove
        ? `${provName} açıklarındaki donanma hareketliliği deniz radarlarımızda ve kıyı birliklerimizde alarm seviyesini yükseltti.`
        : `${provName} hattındaki askeri hareketlilik garnizonlarımızda alarm seviyesini yükseltti.`,
      isNavalMove
        ? `naval fleet movements off the ${provName} sector have raised alert levels along our coastal command.`
        : `military deployments along the ${provName} sector have raised readiness alerts in our garrisons.`,
      finalOptions
    ),
    ignoreOption,
  ];

  state.pendingModals.leaderDialogue = {
    id: `DLG_BORDER_${state.day}_${alarmedCountry.id}_${prov.id}${isNavalMove ? '_NAV' : ''}`,
    kind: 'border_tension',
    countryId: alarmedCountry.id,
    speakerCharId: speaker.charId,
    speakerName: speaker.name,
    speakerTitle: speaker.title,
    speakerDna: speaker.dna,
    speakerAge: speaker.age,
    contextProvinceId: prov.id,
    contextProvinceName: provName,
    contextIsNaval: Boolean(isNavalMove),
    tensionScore,
    stage: 1,
    totalStages: 3,
    transcript: [],
    title:
      lang === 'en'
        ? isNavalMove
          ? `${targetName} Naval Alarm — Urgent Talks Requested`
          : `${targetName} Border Alarm — Urgent Talks Requested`
        : isNavalMove
        ? `${targetName} Deniz Tedirginliği — Acil Görüşme Talebi`
        : `${targetName} Sınır Tedirginliği — Acil Görüşme Talebi`,
    quote:
      lang === 'en'
        ? isNavalMove
          ? `"${playerGreeting}, your naval vessels approaching the ${provName} coastline have triggered serious alarm inside our defense ministry. Coastal radar and maritime patrols report warships moving within range of our ports. Before we order counter-deployments, explain your intent."`
          : `"${playerGreeting}, your forces moving onto the ${provName} frontier have triggered serious alarm across our defense ministry. Border posts report armored columns and supply convoys massing within striking distance of our cities. Before our high command orders general mobilization, explain the intent behind this deployment."`
        : isNavalMove
        ? `"${playerGreeting}, ${provName} kıyı hattı yakınlarına savaş gemileri ve donanma unsurları sevk etmeniz başkentimizde ve deniz kuvvetlerimizde ciddi tedirginlik yarattı. Kıyı radarlarımız unsurlarınızın limanlarımıza yakınlaştığını rapor ediyor. Biz de karşı kuvvet sevk etmeden önce soruyoruz: kıyı hattımızda bir harekât mı planlıyorsunuz, yoksa bunu diplomasiyle açıklığa kavuşturmaya hazır mısınız?"`
        : `"${playerGreeting}, ${provName} hattına yeni askeri birlikler sevk etmeniz başkentimizde ve genelkurmayımızda ciddi tedirginlik yarattı. Sınır karakollarımız lojistik kolların ve zırhlı unsurların yerleşim yerlerimize yakınlaştığını rapor ediyor. Biz de karşı yığınak emri vermeden önce soruyoruz: sınırımızda bir harekât mı planlıyorsunuz, yoksa bu adımı diplomasiyle açıklığa kavuşturmaya hazır mısınız?"`,
    options: stage1Options,
  };

  return true;
}

function buildDomesticCabinetDialogue(state: GameState, playerC: Country, lang: 'tr' | 'en'): ActiveLeaderDialogueModal {
  const speaker = getDomesticAdvisorSpeaker(state, playerC, lang);
  const cLabel = getCountryLabel(playerC, lang);
  const inflation = playerC.economy.inflation || 0;
  const unrest = playerC.unrest || 0;
  const oil = playerC.economy.resources.oil || 0;

  let topic: 'inflation' | 'unrest' | 'defense' = 'defense';
  if (inflation >= 14) topic = 'inflation';
  else if (unrest >= 28) topic = 'unrest';
  else if (oil < 40) topic = 'defense';
  else topic = state.day % 2 === 0 ? 'inflation' : 'unrest';

  if (topic === 'inflation') {
    const finalOpts: LeaderDialogueChoiceSpec[] =
      lang === 'en'
        ? [
            {
              id: 'cab_subsidize_market',
              label: 'Launch Strategic Food & Fuel Stabilization Package',
              desc: 'Release strategic reserves and subsidize key staples to calm markets immediately.',
              proSummary: 'Welfare +3, Food +40, Unrest -4, Advisor Loyalty +8',
              conSummary: 'Direct treasury expenditure',
              budgetCostBase: 320,
              stabilityDelta: 3,
              foodDelta: 40,
              unrestDelta: -4,
              relationDelta: 8,
              isRecommended: true,
            },
            {
              id: 'cab_fiscal_austerity',
              label: 'Enforce Strict Budget Restraint & Tax Audit',
              desc: 'Clamp down on shadow spending and replenish treasury reserves at the cost of public grumbling.',
              proSummary: 'Treasury inflow, Legitimacy +2',
              conSummary: 'Welfare -2, Unrest +3, Advisor Loyalty +2',
              budgetGainBase: 390,
              legitimacyDelta: 2,
              stabilityDelta: -2,
              unrestDelta: 3,
              relationDelta: 2,
            },
            {
              id: 'cab_defer_cabinet',
              label: 'Hold Course & Preserve Military Readiness',
              desc: 'Keep strategic reserves untouched and redirect administrative morale toward security forces.',
              proSummary: 'Army Morale +4, Budget Neutral',
              conSummary: 'Unrest +2, Minister Skepticism (-4)',
              moraleDelta: 4,
              unrestDelta: 2,
              relationDelta: -4,
            },
          ]
        : [
            {
              id: 'cab_subsidize_market',
              label: 'Stratejik Gıda & Piyasa Destek Paketi Aç',
              desc: 'Hazineden kaynak ayırarak temel gıda arzını güçlendirin ve piyasa tansiyonunu hızla düşürün.',
              proSummary: 'Refah +3, Gıda +40, Huzursuzluk -4, Kabine Sadakati +8',
              conSummary: 'Doğrudan hazine maliyeti',
              budgetCostBase: 320,
              stabilityDelta: 3,
              foodDelta: 40,
              unrestDelta: -4,
              relationDelta: 8,
              isRecommended: true,
            },
            {
              id: 'cab_fiscal_austerity',
              label: 'Sıkı Mali Disiplin & Vergi Denetimi Uygula',
              desc: 'Kayıt dışı harcamaları kesip hazineyi güçlendirin; halktan kısa vadeli tepki göze alınır.',
              proSummary: 'Hazineye gelir, Meşruiyet +2',
              conSummary: 'Refah -2, Huzursuzluk +3',
              budgetGainBase: 390,
              legitimacyDelta: 2,
              stabilityDelta: -2,
              unrestDelta: 3,
              relationDelta: 2,
            },
            {
              id: 'cab_defer_cabinet',
              label: 'Mevcut Rotayı Koru & Ordu Hazırlığını Öncele',
              desc: 'Bütçeyi dağıtmadan komuta kademesinin moralini tahkim edin.',
              proSummary: 'Ordu Morali +4, Nötr Bütçe',
              conSummary: 'Huzursuzluk +2, Kabine Görüşü -4',
              moraleDelta: 4,
              unrestDelta: 2,
              relationDelta: -4,
            },
          ];

    return {
      id: `DLG_CABINET_${state.day}_${playerC.id}`,
      kind: 'domestic_cabinet',
      countryId: playerC.id,
      speakerCharId: speaker.charId,
      speakerName: speaker.name,
      speakerTitle: speaker.title,
      speakerDna: speaker.dna,
      speakerAge: speaker.age,
      tensionScore: Math.min(92, Math.max(30, Math.round(inflation * 2.5))),
      stage: 1,
      totalStages: 3,
      transcript: [],
      title:
        lang === 'en'
          ? `${cLabel} Cabinet Briefing — Price & Supply Pressures`
          : `${cLabel} Kabine Brifingi — Piyasa & Enflasyon Basıncı`,
      quote:
        lang === 'en'
          ? `"Markets and households are feeling living-cost pressure. Wholesale grain merchants are holding back inventory, unions are petitioning for relief, and the central treasury faces competing demands. How should our administration frame the policy debate before we draft the decree?"`
          : `"Piyasalarda fiyat baskısı ve geçim endişesi yükseliyor. Toptancı birlikleri stok maliyetlerinden şikâyetçi, işçi temsilcileri ise alım gücü için acil adım bekliyor. Kararnameyi imzalamadan önce kabine masasında nasıl bir stratejik yön belirleyelim?"`,
      options: buildTwoTurnSummit(
        lang,
        speaker.name,
        cLabel,
        cLabel,
        25,
        'Bütçe dengesi ile toplumsal hoşnutsuzluk arasındaki makas daralıyor.',
        'the margin between fiscal stability and social discontent is narrowing.',
        finalOpts
      ),
    };
  }

  const finalSecurityOpts: LeaderDialogueChoiceSpec[] =
    lang === 'en'
      ? [
          {
            id: 'cab_fuel_reserves',
            label: 'Procure Emergency Oil & Logistics Reserves',
            desc: 'Secure fuel buffers for mechanized forces and strategic infrastructure.',
            proSummary: 'Oil +45, Army Morale +4, Advisor Loyalty +7',
            conSummary: 'Treasury procurement outlay',
            budgetCostBase: 290,
            oilDelta: 45,
            moraleDelta: 4,
            relationDelta: 7,
            isRecommended: oil < 45,
          },
          {
            id: 'cab_civic_reform',
            label: 'Fund Provincial Cohesion & Civic Services',
            desc: 'Defuse regional discontent and boost government legitimacy nationwide.',
            proSummary: 'Legitimacy +4, Welfare +2, Unrest -5',
            conSummary: 'Public administration cost',
            budgetCostBase: 250,
            legitimacyDelta: 4,
            stabilityDelta: 2,
            unrestDelta: -5,
            relationDelta: 5,
            isRecommended: oil >= 45,
          },
          {
            id: 'cab_war_bond',
            label: 'Issue National Defense & Treasury Bonds',
            desc: 'Raise immediate liquidity for state coffers while appealing to patriotic duty.',
            proSummary: 'Treasury inflow, Army Morale +2',
            conSummary: 'Legitimacy -1, slight public strain (Unrest +2)',
            budgetGainBase: 360,
            moraleDelta: 2,
            legitimacyDelta: -1,
            unrestDelta: 2,
            relationDelta: -2,
          },
        ]
      : [
          {
            id: 'cab_fuel_reserves',
            label: 'Acil Petrol & Lojistik Stoğu Tedarik Et',
            desc: 'Mekanize birlikler ve stratejik altyapı için akaryakıt tamponunu güvenceye alın.',
            proSummary: 'Petrol +45, Ordu Morali +4, Danışman Sadakati +7',
            conSummary: 'Hazine tedarik gideri',
            budgetCostBase: 290,
            oilDelta: 45,
            moraleDelta: 4,
            relationDelta: 7,
            isRecommended: oil < 45,
          },
          {
            id: 'cab_civic_reform',
            label: 'Vilayet Hizmetleri & Toplumsal Uyum Paketi',
            desc: 'Bölgesel hoşnutsuzluğu azaltıp ülke genelinde meşruiyeti yükseltin.',
            proSummary: 'Meşruiyet +4, Refah +2, Huzursuzluk -5',
            conSummary: 'Kamu yönetimi bütçe gideri',
            budgetCostBase: 250,
            legitimacyDelta: 4,
            stabilityDelta: 2,
            unrestDelta: -5,
            relationDelta: 5,
            isRecommended: oil >= 45,
          },
          {
            id: 'cab_war_bond',
            label: 'Milli Savunma & Hazine Tahvili Çıkar',
            desc: 'Devlet kasasına hızlı likidite sağlarken seferberlik ruhunu canlı tutun.',
            proSummary: 'Hazineye gelir, Ordu Morali +2',
            conSummary: 'Meşruiyet -1, Huzursuzluk +2',
            budgetGainBase: 360,
            moraleDelta: 2,
            legitimacyDelta: -1,
            unrestDelta: 2,
            relationDelta: -2,
          },
        ];

  return {
    id: `DLG_CABINET_${state.day}_${playerC.id}`,
    kind: 'domestic_cabinet',
    countryId: playerC.id,
    speakerCharId: speaker.charId,
    speakerName: speaker.name,
    speakerTitle: speaker.title,
    speakerDna: speaker.dna,
    speakerAge: speaker.age,
    tensionScore: Math.min(92, Math.max(28, Math.round(unrest + 24))),
    stage: 1,
    totalStages: 3,
    transcript: [],
    title:
      lang === 'en'
        ? `${cLabel} Security & Readiness Council`
        : `${cLabel} Güvenlik & Komuta Konseyi`,
    quote:
      lang === 'en'
        ? `"Commanders and provincial governors have convened in emergency session. Fuel logistics are straining garrison readiness, while several provinces request infrastructure funding to maintain order. Before issuing executive orders, set our strategic priority."`
        : `"Kuvvet komutanları ve vilayet valileri acil gündemle toplandı. Lojistik raporları yakıt rezervlerinin kritik rol oynadığını, taşra raporları ise yerel hizmetlerin iç huzur için belirleyici olduğunu gösteriyor. Emirleri yayımlamadan önce kabineye hangi önceliği verelim?"`,
    options: buildTwoTurnSummit(
      lang,
      speaker.name,
      cLabel,
      cLabel,
      20,
      'Savunma hazırlığı ile iç refah arasında kaynak paylaşımı aciliyet kazandı.',
      'resource allocation between defense readiness and civic cohesion has become urgent.',
      finalSecurityOpts
    ),
  };
}

export function triggerContextualLeaderDialogue(
  state: GameState,
  kind: ContextualDialogueKind,
  targetCountryId: string,
  opts?: {
    actionId?: string;
    detailLabel?: string;
    succeeded?: boolean;
    force?: boolean;
    cooldownDays?: number;
    lang?: Language;
  }
): boolean {
  if (state.pendingModals.leaderDialogue || state.pendingModals.decisionEvent || state.pendingModals.policyDecision) {
    return false;
  }

  const lang = getUiLang(opts?.lang);
  const playerC = state.countries[state.playerCountryId];
  if (!playerC || playerC.isExileMode) return false;

  if (kind === 'domestic_cabinet') {
    if (!state.contextualDialogueCooldowns) state.contextualDialogueCooldowns = {};
    const key = `domestic_cabinet:${playerC.id}`;
    const lastDay = state.contextualDialogueCooldowns[key] ?? -999;
    const cooldown = opts?.cooldownDays ?? 18;
    if (!opts?.force && state.day - lastDay < cooldown) return false;
    state.contextualDialogueCooldowns[key] = state.day;
    state.lastLeaderDialogueDay = state.day;
    state.pendingModals.leaderDialogue = buildDomesticCabinetDialogue(state, playerC, lang);
    return true;
  }

  const targetC = state.countries[targetCountryId];
  if (!targetC || targetC.id === playerC.id || targetC.isExileMode) return false;

  if (!state.contextualDialogueCooldowns) state.contextualDialogueCooldowns = {};
  const cooldownKey = `${kind}:${targetC.id}`;
  const defaultCooldown =
    kind === 'war_crisis'
      ? 2
      : kind === 'intel_crisis'
      ? 10
      : kind === 'treaty_summit'
      ? 12
      : kind === 'trade_summit'
      ? 15
      : 14;
  const cooldown = opts?.cooldownDays ?? defaultCooldown;
  const lastDay = state.contextualDialogueCooldowns[cooldownKey] ?? -999;
  if (!opts?.force && state.day - lastDay < cooldown) return false;

  const relScore = playerC.relations[targetC.id]?.score ?? 0;
  const targetName = getCountryLabel(targetC, lang);
  const playerName = getCountryLabel(playerC, lang);
  const useFigure = kind === 'intel_crisis' || kind === 'trade_summit';
  const speaker = getSpeakerForCountry(state, targetC, useFigure, lang);

  let title = '';
  let quote = '';
  let tensionScore = Math.max(12, Math.min(96, Math.round(52 - relScore * 0.4)));
  let finalOptions: LeaderDialogueChoiceSpec[] = [];
  let topicTR = '';
  let topicEN = '';

  if (kind === 'war_crisis') {
    tensionScore = Math.max(76, Math.min(99, Math.round(82 - relScore * 0.18)));
    const isWarDecl = opts?.actionId === 'declare_war';
    const isUltimatum = opts?.actionId === 'ultimatum';
    title =
      lang === 'en'
        ? isWarDecl
          ? `${targetName} — Wartime Emergency Hotline`
          : isUltimatum
          ? `${targetName} — Response to Ultimatum`
          : `${targetName} — Sanctions & Crisis Backchannel`
        : isWarDecl
        ? `${targetName} — Savaş İlanı & Kırmızı Hat`
        : isUltimatum
        ? `${targetName} — Ültimatom Sonrası Acil Temas`
        : `${targetName} — Yaptırım & Kriz Kanalı`;
    quote =
      lang === 'en'
        ? isWarDecl
          ? `"Your declaration of war has reverberated across every chancellery in the region. Mobilization bells are ringing on both sides, yet neutral envoys are holding open an emergency hotline between ${playerName} and ${targetName}. State your posture as the first shots are readied."`
          : `"Your ultimatum and coercive measures are forcing an immediate reckoning in our capital. Civilian markets are shaken and military commanders await orders. Tell us clearly how you intend to carry this crisis forward."`
        : isWarDecl
        ? `"${playerName} ile ${targetName} arasında savaş ilanı bütün bölgede alarm zillerini çaldırdı. İki tarafta da seferberlik emirleri hazırlanırken tarafsız arabulucular son bir kırmızı hat açık tuttu. İlk kurşunlar atılmadan önce bu savaşın siyasi çerçevesini nasıl kuracaksınız?"`
        : `"Başkentimize yönelttiğiniz sert baskı, yaptırım ve ültimatom hamlesi kararlılığımızı sınıyor. Komuta kadememiz teyakkuza geçerken dışişleri kanalımız hâlâ açık: bu krizi nasıl sonlandıracaksınız?"`;
    topicTR = 'Sahadaki askerî hareketlilik geri dönülemez bir eşiğe yaklaşıyor.';
    topicEN = 'Military escalations on the ground are approaching a point of no return.';
    finalOptions =
      lang === 'en'
        ? [
            {
              id: 'war_rally_home_front',
              label: 'Issue Uncompromising Wartime Address',
              desc: 'Rally armed forces and public resolve with zero diplomatic retreat.',
              proSummary: 'Army Morale +7, Legitimacy +3',
              conSummary: 'Relation -15, War Exhaustion +2',
              moraleDelta: 7,
              legitimacyDelta: 3,
              relationDelta: -15,
              warExhaustionDelta: 2,
              isRecommended: true,
            },
            {
              id: 'war_humanitarian_corridor',
              label: 'Guarantee Civilian & Trade Corridors via Mediators',
              desc: 'Signal disciplined rules of engagement to reassure international observers.',
              proSummary: 'Legitimacy +4, Welfare +2, Relation +6',
              conSummary: 'Logistics & diplomatic coordination cost',
              budgetCostBase: 220,
              legitimacyDelta: 4,
              stabilityDelta: 2,
              relationDelta: 6,
            },
            {
              id: 'war_demand_reparations',
              label: 'Demand Immediate Financial Concessions',
              desc: 'Use crisis leverage to extract war chest contributions and press claims.',
              proSummary: 'Treasury inflow, Army Morale +3',
              conSummary: 'Relation -18, Unrest +2',
              budgetGainBase: 410,
              moraleDelta: 3,
              relationDelta: -18,
              unrestDelta: 2,
            },
          ]
        : [
            {
              id: 'war_rally_home_front',
              label: 'Tavizsiz Kararlılık & Seferberlik Hitabı Yap',
              desc: 'Silahlı kuvvetlerin ve kamuoyunun moralini en üst seviyeye taşıyın.',
              proSummary: 'Ordu Morali +7, Meşruiyet +3',
              conSummary: 'İlişki -15, Savaş Yorgunluğu +2',
              moraleDelta: 7,
              legitimacyDelta: 3,
              relationDelta: -15,
              warExhaustionDelta: 2,
              isRecommended: true,
            },
            {
              id: 'war_humanitarian_corridor',
              label: 'Arabulucular Üzerinden Sivil & Ticaret Koridoru Aç',
              desc: 'Uluslararası kamuoyuna kontrollü güç ve hukuka saygı mesajı verin.',
              proSummary: 'Meşruiyet +4, Refah +2, İlişki +6',
              conSummary: 'Saha koordinasyon & heyet gideri',
              budgetCostBase: 220,
              legitimacyDelta: 4,
              stabilityDelta: 2,
              relationDelta: 6,
            },
            {
              id: 'war_demand_reparations',
              label: 'Acil Tazminat & Stratejik Taviz Baskısı Kur',
              desc: 'Kriz anındaki caydırıcılığı hazineye nakit kazanca dönüştürün.',
              proSummary: 'Hazineye nakit katkı, Ordu Morali +3',
              conSummary: 'İlişki -18, Huzursuzluk +2',
              budgetGainBase: 410,
              moraleDelta: 3,
              relationDelta: -18,
              unrestDelta: 2,
            },
          ];
  } else if (kind === 'intel_crisis') {
    tensionScore = Math.max(68, Math.min(96, Math.round(74 - relScore * 0.25)));
    const caught = opts?.succeeded === false;
    title =
      lang === 'en'
        ? caught
          ? `${targetName} — Covert Network Compromised`
          : `${targetName} — Secret Backchannel Contact`
        : caught
        ? `${targetName} — İstihbarat Hücresi Deşifre Oldu`
        : `${targetName} — Gizli İstihbarat & Arka Kapı Teması`;
    quote =
      lang === 'en'
        ? caught
          ? `"Our counter-intelligence intercepted encrypted dispatches and operatives linked to ${playerName}. This dossier has not yet been handed to the press or the World Council—how do you intend to handle this breach behind closed doors?"`
          : `"Signals from your clandestine operation have reached senior figures inside ${targetName}. Neither side wants an open diplomatic scandal, yet intelligence leverage rarely sits idle. Clarify your message."`
        : caught
        ? `"Karşı istihbarat servisimiz ${playerName} bağlantılı şifreli evrakları ve bir saha hücresini ele geçirdi. Dosya henüz basına ya da Dünya Konseyi'ne verilmiş değil; kapalı kapılar ardında bu krizi nasıl yöneteceğinizi bilmek istiyoruz."`
        : `"Yürüttüğünüz gizli operasyonun sinyalleri ${targetName} güvenlik halkasının en üst katmanına ulaştı. Kimse açık bir skandal istemiyor ancak istihbarat üstünlüğü masada duruyor. Arka kapı mesajınızı netleştirin."`;
    topicTR = 'İstihbarat dosyası basına sızdırılmadan önce iki başkent arasında hassas bir denge var.';
    topicEN = 'a delicate window exists before the intelligence dossier leaks into open diplomacy.';
    finalOptions =
      lang === 'en'
        ? [
            {
              id: 'intel_plausible_denial',
              label: 'Deny Involvement & Burn Covert Assets',
              desc: 'Maintain official deniability while absorbing operational losses internally.',
              proSummary: 'Legitimacy +2, Relation stays intact (-4)',
              conSummary: 'Unrest +2, operational disarray',
              legitimacyDelta: 2,
              relationDelta: -4,
              unrestDelta: 2,
              isRecommended: !caught,
            },
            {
              id: 'intel_quiet_settlement',
              label: 'Pay Quiet Hush Settlement via Third Party',
              desc: 'Resolve the incident behind closed doors before press leaks escalate.',
              proSummary: 'Relation +8, Unrest -2',
              conSummary: 'Covert hush funds outlay',
              budgetCostBase: 270,
              relationDelta: 8,
              unrestDelta: -2,
              isRecommended: caught,
            },
            {
              id: 'intel_leverage_dossier',
              label: 'Weaponize Dossier for Strategic Leverage',
              desc: 'Threaten selective disclosures to extract financial or security concessions.',
              proSummary: 'Treasury gain, Army Morale +3, Casus Belli',
              conSummary: 'Relation -20, severe escalation risk',
              budgetGainBase: 360,
              moraleDelta: 3,
              relationDelta: -20,
              grantCasusBelli: true,
            },
          ]
        : [
            {
              id: 'intel_plausible_denial',
              label: 'Resmen Reddet & Saha Bağlantısını Kes',
              desc: 'Devlet sorumluluğunu reddederek resmi meşruiyeti koruyun.',
              proSummary: 'Meşruiyet +2, Sınırlı ilişki kaybı (-4)',
              conSummary: 'Huzursuzluk +2, saha ağı zayıflar',
              legitimacyDelta: 2,
              relationDelta: -4,
              unrestDelta: 2,
              isRecommended: !caught,
            },
            {
              id: 'intel_quiet_settlement',
              label: 'Üçüncü Kanaldan Sessiz Uzlaşma & Örtbas',
              desc: 'Basına yansımadan kapalı kapılar ardında diplomatik bedelle krizi kapatın.',
              proSummary: 'İlişki +8, Huzursuzluk -2',
              conSummary: 'Gizli örtbas bütçesi gideri',
              budgetCostBase: 270,
              relationDelta: 8,
              unrestDelta: -2,
              isRecommended: caught,
            },
            {
              id: 'intel_leverage_dossier',
              label: 'Elde Edilen Dosyayı Stratejik Şantaja Çevir',
              desc: 'İstihbarat üstünlüğünü kullanarak hazineye ve askeri pozisyona kazanç yazın.',
              proSummary: 'Hazineye kazanç, Ordu Morali +3, Casus Belli',
              conSummary: 'İlişki -20, ciddi tırmanma riski',
              budgetGainBase: 360,
              moraleDelta: 3,
              relationDelta: -20,
              grantCasusBelli: true,
            },
          ];
  } else if (kind === 'treaty_summit') {
    tensionScore = Math.max(10, Math.min(72, Math.round(35 - relScore * 0.3)));
    title =
      lang === 'en'
        ? `${targetName} — Treaty Protocol Annex Talks`
        : `${targetName} — Anlaşma Ek Protokol Zirvesi`;
    quote =
      lang === 'en'
        ? `"Both parliaments and ministries are reviewing the draft treaty between ${playerName} and ${targetName}. Legal envoys point out that treaties without clear enforcement clauses rarely outlive political storms. How should our plenipotentiaries frame the annex?"`
        : `"${playerName} ile ${targetName} arasında masaya konan anlaşma taslağı meclis ve bakanlık kurullarında ayrıntılı biçimde inceleniyor. Hukukçularımız, uygulama ek protokolü olmayan metinlerin ilk krizde sarsıldığını belirtiyor. Temsilcilerimiz bu zirvede nasıl bir çerçeve çizsin?"`;
    topicTR = 'Anlaşmanın uzun vadeli geçerliliği eklenecek güvenlik veya ekonomi maddesine bağlı.';
    topicEN = 'the treaty’s durability depends on which enforcement clause we bind into the final text.';
    finalOptions =
      lang === 'en'
        ? [
            {
              id: 'treaty_shared_security',
              label: 'Attach Mutual Non-Aggression & Border Guarantees',
              desc: 'Anchor the agreement with 1-year non-aggression assurances and public legitimacy.',
              proSummary: 'Relation +12, Legitimacy +3, 1-year Non-Aggression',
              conSummary: 'Joint commission secretariat cost',
              budgetCostBase: 190,
              relationDelta: 12,
              legitimacyDelta: 3,
              grantNonAggressionDays: 365,
              isRecommended: true,
            },
            {
              id: 'treaty_customs_bonus',
              label: 'Add Customs Rebate & Transit Fee Clause',
              desc: 'Prioritize direct treasury revenue alongside the new treaty framework.',
              proSummary: 'Treasury inflow, Relation +5',
              conSummary: 'Minor bureaucratic friction (Welfare -1)',
              budgetGainBase: 310,
              relationDelta: 5,
              stabilityDelta: -1,
            },
            {
              id: 'treaty_resource_clause',
              label: 'Include Strategic Oil & Food Stockpile Swap',
              desc: 'Pair diplomacy with immediate resilience in fuel and grain stockpiles.',
              proSummary: 'Oil +25, Food +35, Relation +8',
              conSummary: 'Logistics subsidy outlay',
              budgetCostBase: 260,
              oilDelta: 25,
              foodDelta: 35,
              relationDelta: 8,
            },
          ]
        : [
            {
              id: 'treaty_shared_security',
              label: 'Karşılıklı Saldırmazlık & Sınır Güvencesi Ekle',
              desc: 'Anlaşmayı 1 yıllık saldırmazlık taahhüdü ve kurumsal güvenceyle pekiştirin.',
              proSummary: 'İlişki +12, Meşruiyet +3, 1 yıl saldırmazlık',
              conSummary: 'Ortak komisyon sekreterya gideri',
              budgetCostBase: 190,
              relationDelta: 12,
              legitimacyDelta: 3,
              grantNonAggressionDays: 365,
              isRecommended: true,
            },
            {
              id: 'treaty_customs_bonus',
              label: 'Gümrük & Transit Gelir Paylaşımı Maddesi Koy',
              desc: 'Anlaşmanın yanına doğrudan hazine geliri üretecek ticari madde ekleyin.',
              proSummary: 'Hazineye gelir, İlişki +5',
              conSummary: 'Bürokratik yük (Refah -1)',
              budgetGainBase: 310,
              relationDelta: 5,
              stabilityDelta: -1,
            },
            {
              id: 'treaty_resource_clause',
              label: 'Stratejik Petrol & Gıda Takası Hükmü Ekle',
              desc: 'Diplomatik anlaşmayı enerji ve gıda stoğu takviyesiyle destekleyin.',
              proSummary: 'Petrol +25, Gıda +35, İlişki +8',
              conSummary: 'Lojistik destek maliyeti',
              budgetCostBase: 260,
              oilDelta: 25,
              foodDelta: 35,
              relationDelta: 8,
            },
          ];
  } else if (kind === 'trade_summit') {
    tensionScore = Math.max(12, Math.min(68, Math.round(32 - relScore * 0.25)));
    title =
      lang === 'en'
        ? `${targetName} — Trade & Supply Delegation`
        : `${targetName} — Ticaret & Tedarik Heyeti Görüşmesi`;
    quote =
      lang === 'en'
        ? `"Our shipping chambers and customs authorities welcome the commercial contract with ${playerName}. Because global freight rates and commodity reserves fluctuate sharply, both ministries seek clarity on port tariffs and strategic buffers before clearing the vessels."`
        : `"Liman idarelerimiz ve ticaret odalarımız ${playerName} ile imzalanan sözleşmeyi memnuniyetle karşıladı. Küresel navlun ve emtia stokları hızla oynarken gümrük ve stok kuralları baştan bağlanmalı. Ticaret heyetimiz hangi eksende anlaşmaya otursun?"`;
    topicTR = 'Sevkiyatların gümrük önceliği ve fizikî stok payı ticari kârlılığı belirleyecek.';
    topicEN = 'port clearance priority and physical buffer clauses will shape the deal’s returns.';
    finalOptions =
      lang === 'en'
        ? [
            {
              id: 'trade_reserve_build',
              label: 'Lock In Strategic Oil & Grain Buffer',
              desc: 'Convert part of the commercial flow into physical reserves for national security.',
              proSummary: 'Oil +30, Food +30, Relation +7',
              conSummary: 'Port storage & insurance fee',
              budgetCostBase: 240,
              oilDelta: 30,
              foodDelta: 30,
              relationDelta: 7,
              isRecommended: true,
            },
            {
              id: 'trade_export_rebate',
              label: 'Prioritize Immediate Hard-Currency Settlement',
              desc: 'Optimize tariff settlements to maximize short-term treasury surplus.',
              proSummary: 'Immediate treasury revenue, Welfare +1',
              conSummary: 'No extra commodity stockpile gained',
              budgetGainBase: 380,
              stabilityDelta: 1,
              relationDelta: 3,
            },
            {
              id: 'trade_domestic_tariff',
              label: 'Protect Domestic Producers with Quotas',
              desc: 'Cap foreign inflow to shield domestic guilds, though partner merchants may complain.',
              proSummary: 'Legitimacy +2, Welfare +2',
              conSummary: 'Partner Relation -6',
              legitimacyDelta: 2,
              stabilityDelta: 2,
              relationDelta: -6,
            },
          ]
        : [
            {
              id: 'trade_reserve_build',
              label: 'Sevkiyata Ek Petrol & Tahıl Tamponu Bağla',
              desc: 'Ticari anlaşma çerçevesinde ulusal stokları doğrudan güçlendirin.',
              proSummary: 'Petrol +30, Gıda +30, İlişki +7',
              conSummary: 'Liman depolama & sigorta gideri',
              budgetCostBase: 240,
              oilDelta: 30,
              foodDelta: 30,
              relationDelta: 7,
              isRecommended: true,
            },
            {
              id: 'trade_export_rebate',
              label: 'Hızlı Döviz & Gümrük Tahsilatı Protokolü Yap',
              desc: 'Kısa vadeli hazine gelirini en üst düzeye çıkarın.',
              proSummary: 'Hazineye yüksek gelir, Refah +1',
              conSummary: 'Ek fiziki emtia stoğu alınmaz',
              budgetGainBase: 380,
              stabilityDelta: 1,
              relationDelta: 3,
            },
            {
              id: 'trade_domestic_tariff',
              label: 'Yerli Üreticiyi Koru & Kota Sınırı Getir',
              desc: 'İç piyasayı koruyun; ancak ortak ülke tüccarları tepki gösterebilir.',
              proSummary: 'Meşruiyet +2, Refah +2',
              conSummary: 'Ortak ile ilişki -6',
              legitimacyDelta: 2,
              stabilityDelta: 2,
              relationDelta: -6,
            },
          ];
  } else {
    title =
      lang === 'en'
        ? `${targetName} — Bilateral Envoy Consultation`
        : `${targetName} — İkili Diplomasi Görüşmesi`;
    quote =
      lang === 'en'
        ? `"Your diplomatic outreach has prompted high-level consultations inside ${targetName}. Our senior advisors are weighing whether ${playerName} seeks a long-term partnership, transactional trade, or rigid spheres of influence."`
        : `"Attığınız diplomatik adım ${targetName} başkentinde üst düzey istişare başlattı. Dışişleri kurullarımız ${playerName} hükümetinin uzun vadeli ortaklık mı, yalnızca çıkar bazlı ticaret mi yoksa katı nüfuz sınırları mı aradığını netleştirmek istiyor."`;
    topicTR = 'Görüşmenin tonu önümüzdeki aylardaki elçilik ve ticaret atmosferini belirleyecek.';
    topicEN = 'the tone of this consultation will set the diplomatic climate for months ahead.';
    finalOptions =
      lang === 'en'
        ? [
            {
              id: 'dip_warm_embassy',
              label: 'Expand Cultural & Trade Attachés',
              desc: 'Invest in sustained bilateral goodwill and public confidence.',
              proSummary: 'Relation +11, Welfare +2, Legitimacy +2',
              conSummary: 'Embassy expansion budget',
              budgetCostBase: 200,
              relationDelta: 11,
              stabilityDelta: 2,
              legitimacyDelta: 2,
              isRecommended: relScore >= -10,
            },
            {
              id: 'dip_pragmatic_trade',
              label: 'Keep Relations Pragmatic & Revenue-Focused',
              desc: 'Avoid heavy political commitments while securing favorable commerce terms.',
              proSummary: 'Treasury inflow, Relation +4',
              conSummary: 'Limited long-term strategic trust',
              budgetGainBase: 290,
              relationDelta: 4,
            },
            {
              id: 'dip_firm_redlines',
              label: 'Set Clear Red Lines from a Position of Strength',
              desc: 'Signal that cooperation will proceed strictly on your national terms.',
              proSummary: 'Army Morale +4, Legitimacy +2',
              conSummary: 'Relation -9',
              moraleDelta: 4,
              legitimacyDelta: 2,
              relationDelta: -9,
            },
          ]
        : [
            {
              id: 'dip_warm_embassy',
              label: 'Kültür & Ticaret Ataşeliklerini Genişlet',
              desc: 'İki başkent arasındaki güveni ve karşılıklı itibarı kalıcı biçimde güçlendirin.',
              proSummary: 'İlişki +11, Refah +2, Meşruiyet +2',
              conSummary: 'Elçilik genişleme bütçesi',
              budgetCostBase: 200,
              relationDelta: 11,
              stabilityDelta: 2,
              legitimacyDelta: 2,
              isRecommended: relScore >= -10,
            },
            {
              id: 'dip_pragmatic_trade',
              label: 'Pragmatik & Ticari Kazanç Odaklı Çizgide Kal',
              desc: 'Siyasi taahhüt almadan hazineye katkı sağlayacak çerçeveyi seçin.',
              proSummary: 'Hazineye gelir, İlişki +4',
              conSummary: 'Uzun vadeli stratejik bağ sınırlı kalır',
              budgetGainBase: 290,
              relationDelta: 4,
            },
            {
              id: 'dip_firm_redlines',
              label: 'Ulusal Kırmızı Çizgileri Güçlü Biçimde Hatırlat',
              desc: 'Diplomasinin yalnızca eşit ve tavizsiz şartlarla yürüyeceğini vurgulayın.',
              proSummary: 'Ordu Morali +4, Meşruiyet +2',
              conSummary: 'İlişki -9',
              moraleDelta: 4,
              legitimacyDelta: 2,
              relationDelta: -9,
            },
          ];
  }

  state.contextualDialogueCooldowns[cooldownKey] = state.day;
  state.lastLeaderDialogueDay = state.day;
  state.pendingModals.leaderDialogue = {
    id: `DLG_CTX_${kind}_${state.day}_${targetC.id}`,
    kind,
    countryId: targetC.id,
    speakerCharId: speaker.charId,
    speakerName: speaker.name,
    speakerTitle: speaker.title,
    speakerDna: speaker.dna,
    speakerAge: speaker.age,
    tensionScore,
    stage: 1,
    totalStages: 3,
    transcript: [],
    title,
    quote,
    options: buildTwoTurnSummit(
      lang,
      speaker.name,
      targetName,
      playerName,
      relScore,
      topicTR,
      topicEN,
      finalOptions
    ),
  };
  return true;
}

export function processLeaderDialoguesDaily(state: GameState, freq: EventFrequency = 'normal'): NewsItem[] {
  const news: NewsItem[] = [];
  if (state.pendingModals.leaderDialogue || state.pendingModals.decisionEvent || state.pendingModals.policyDecision) {
    return news;
  }

  const playerC = state.countries[state.playerCountryId];
  if (!playerC || playerC.isExileMode) return news;

  if (freq === 'off') return news;
  const minCooldown = freq === 'frequent' ? 150 : freq === 'rare' ? 520 : 300;
  const lastDay = state.lastLeaderDialogueDay ?? -100;
  if (state.day < 45 || state.day - lastDay < minCooldown) {
    return news;
  }
  // Check only periodically with realistic chance so time flows peacefully without constant popups
  if (state.day % 15 !== 0) return news;
  const rollChance = freq === 'frequent' ? 0.28 : freq === 'rare' ? 0.1 : 0.16;
  if (Math.random() > rollChance) return news;

  const lang = getUiLang();

  const severeDomesticCrisis =
    (playerC.economy.inflation || 0) >= 28 ||
    (playerC.unrest || 0) >= 48 ||
    (playerC.economy.resources.oil || 0) < 16;
  if (severeDomesticCrisis) {
    if (triggerContextualLeaderDialogue(state, 'domestic_cabinet', playerC.id, { cooldownDays: minCooldown, lang })) {
      return news;
    }
  }

  const neighborIds = new Set<string>();
  for (const p of Object.values(state.provinces)) {
    if (p.owner !== playerC.id) continue;
    for (const nId of p.neighbors) {
      const np = state.provinces[nId];
      if (np && np.owner !== playerC.id && !np.owner.startsWith('REB_')) {
        neighborIds.add(np.owner);
      }
    }
  }

  const candidates = Object.values(state.countries).filter(
    (c) =>
      c.id !== playerC.id &&
      !c.isPlayer &&
      !c.isExileMode &&
      !c.id.startsWith('REB_') &&
      !playerC.relations[c.id]?.atWar &&
      (neighborIds.has(c.id) || c.globalRank <= 30 || (playerC.relations[c.id]?.allianceUntilDay || 0) > state.day)
  );
  if (candidates.length === 0) return news;

  const prioritized = candidates.filter((c) => neighborIds.has(c.id) || c.globalRank <= 22);
  const pool = prioritized.length > 0 ? prioritized : candidates;
  const targetC = pool[(state.day * 7 + playerC.id.charCodeAt(0)) % pool.length];
  const rel = playerC.relations[targetC.id]?.score ?? 0;
  const targetName = getCountryLabel(targetC, lang);
  const playerName = getCountryLabel(playerC, lang);

  const useFigure = state.day % 3 === 0;
  const speaker = getSpeakerForCountry(state, targetC, useFigure, lang);
  const isWarm = rel >= 25;
  const isTense = rel <= -25;

  let title = '';
  let quote = '';
  let topicTR = '';
  let topicEN = '';
  let finalOptions: LeaderDialogueChoiceSpec[] = [];

  if (isTense) {
    title = lang === 'en' ? `${targetName} Tension Summit` : `${targetName} ile Gerilim Zirvesi`;
    quote =
      lang === 'en'
        ? `"Mistrust between our capitals has reached a dangerous threshold. Frontier incidents, heated press statements, and trade bottlenecks threaten to spiral out of control. Speaking plainly for ${targetName}: either we define mutual red lines here, or diplomatic channels close completely."`
        : `"İki başkent arasındaki güvensizlik tehlikeli bir eşiğe ulaştı. Sınır hattındaki sürtüşmeler, sert basın açıklamaları ve ticari engeller kontrol dışına çıkma riski taşıyor. ${targetName} adına açık konuşuyorum: ya burada karşılıklı kırmızı çizgilerde uzlaşırız ya da diplomatik kanallar tamamen kapanır."`;
    topicTR = 'İlişkilerdeki sertleşmenin kalıcı krize dönüşmesini önlemek ya da rest çekmek sizin elinizde.';
    topicEN = 'whether this chill hardens into permanent hostility rests on the final choice.';
    finalOptions =
      lang === 'en'
        ? [
            {
              id: 'deescalate_pact',
              label: 'Establish De-escalation & Dialogue Table',
              desc: `Sign a diplomatic reassurance package with ${targetName} to ease tensions.`,
              proSummary: 'Relation +12, Legitimacy +2, stability preserved',
              conSummary: 'Treasury outlay, military hawks displeased (Morale -2)',
              budgetCostBase: 260,
              relationDelta: 12,
              legitimacyDelta: 2,
              moraleDelta: -2,
              isRecommended: true,
            },
            {
              id: 'economic_leverage',
              label: 'Seek Trade Concessions for Political Settlement',
              desc: 'Keep trade doors open and secure direct treasury proceeds at the summit.',
              proSummary: 'Treasury inflow, Relation +5',
              conSummary: 'Domestic criticism over concessions (Legitimacy -2)',
              budgetGainBase: 320,
              relationDelta: 5,
              legitimacyDelta: -2,
            },
            {
              id: 'hardline_response',
              label: 'Hold Hardline Stance & Signal Deterrence',
              desc: 'Declare we will never yield under pressure or retreat from national interests.',
              proSummary: 'Welfare +2, Army Morale +4',
              conSummary: 'Relation -14, risk of diplomatic isolation',
              relationDelta: -14,
              stabilityDelta: 2,
              moraleDelta: 4,
            },
          ]
        : [
            {
              id: 'deescalate_pact',
              label: 'Karşılıklı Yumuşama & Diyalog Masası Kur',
              desc: `${targetName} heyetiyle tansiyonu düşürecek diplomatik güvence paketi imzalayın.`,
              proSummary: 'İlişki +12, Meşruiyet +2, iç refah korunur',
              conSummary: 'Hazine gideri, ordu şahinleri rahatsız olabilir (Moral -2)',
              budgetCostBase: 260,
              relationDelta: 12,
              legitimacyDelta: 2,
              moraleDelta: -2,
              isRecommended: true,
            },
            {
              id: 'economic_leverage',
              label: 'Ticari Taviz Karşılığı Siyasi Uzlaşma İste',
              desc: 'Ekonomik işbirliği kapısını açık bırakıp masadan hazineye katkı sağlayacak bir düzenleme çıkarın.',
              proSummary: 'Hazineye gelir, İlişki +5',
              conSummary: 'İç kamuoyunda taviz eleştirisi (Meşruiyet -2)',
              budgetGainBase: 320,
              relationDelta: 5,
              legitimacyDelta: -2,
            },
            {
              id: 'hardline_response',
              label: 'Tavizsiz Tutum & Caydırıcılık Mesajı Ver',
              desc: 'Baskılara boyun eğmeyeceğimizi ve ulusal çıkarlarımızdan tek adım geri atmayacağımızı ilan edin.',
              proSummary: 'İç İstikrar +2, Ordu Morali +4',
              conSummary: 'İlişki -14, diplomatik izolasyon riski',
              relationDelta: -14,
              stabilityDelta: 2,
              moraleDelta: 4,
            },
          ];
  } else if (isWarm) {
    title = lang === 'en' ? `${targetName} Strategic Cooperation Talks` : `${targetName} Stratejik İşbirliği Görüşmesi`;
    quote =
      lang === 'en'
        ? `"Now is the moment to turn friendly ties into concrete gains. Global supply shocks and regional rivalries reward nations that coordinate early on energy, food, and defense readiness. How would you like to structure our partnership?"`
        : `"Dostane ilişkilerimizi somut bir kazanıma dönüştürmenin tam zamanı. Küresel tedarik şoklarının ve bölgesel rekabetin arttığı bir dönemde enerji, gıda ve savunma hazırlığında ortak hareket eden ülkeler öne geçer. Ortaklığımızı hangi eksende büyütelim?"`;
    topicTR = 'Hangi alanda derinleşirsek iki ülke dış krizlere karşı daha dirençli hale gelir.';
    topicEN = 'our joint ministries are ready to lock in whichever corridor you prioritize.';
    finalOptions =
      lang === 'en'
        ? [
            {
              id: 'energy_food_corridor',
              label: 'Sign Joint Energy & Food Corridor Deal',
              desc: 'Launch customs relief and strategic commodity swaps.',
              proSummary: 'Oil +25, Food +35, Relation +9',
              conSummary: 'Infrastructure investment outlay',
              budgetCostBase: 280,
              oilDelta: 25,
              foodDelta: 35,
              relationDelta: 9,
              isRecommended: true,
            },
            {
              id: 'joint_military_exercise',
              label: 'Joint Military Drills & Officer Exchange',
              desc: 'Raise combat coordination and readiness across both armed forces.',
              proSummary: 'Army Morale +6, Relation +7, 1-yr Non-Aggression',
              conSummary: 'Exercise logistics & fuel cost',
              budgetCostBase: 210,
              moraleDelta: 6,
              relationDelta: 7,
              grantNonAggressionDays: 365,
            },
            {
              id: 'trade_surplus_focus',
              label: 'Sign Cash Customs & Tariff Protocol Only',
              desc: 'Capture immediate fiscal proceeds without taking on new supply obligations.',
              proSummary: 'Treasury inflow, Relation +3',
              conSummary: 'No strategic stockpile increase',
              budgetGainBase: 420,
              relationDelta: 3,
            },
          ]
        : [
            {
              id: 'energy_food_corridor',
              label: 'Ortak Enerji & Gıda Tedarik Anlaşması İmzala',
              desc: 'Karşılıklı gümrük kolaylığı ve stratejik stok takası başlatın.',
              proSummary: 'Petrol +25, Gıda +35, İlişki +9',
              conSummary: 'Altyapı yatırım maliyeti',
              budgetCostBase: 280,
              oilDelta: 25,
              foodDelta: 35,
              relationDelta: 9,
              isRecommended: true,
            },
            {
              id: 'joint_military_exercise',
              label: 'Ortak Askerî Tatbikat & Subay Değişimi',
              desc: 'İki ülke kuvvetlerinin koordinasyonunu ve muharebe hazırlığını artırın.',
              proSummary: 'Ordu Morali +6, İlişki +7, 1 yıl saldırmazlık',
              conSummary: 'Tatbikat yakıt & lojistik gideri',
              budgetCostBase: 210,
              moraleDelta: 6,
              relationDelta: 7,
              grantNonAggressionDays: 365,
            },
            {
              id: 'trade_surplus_focus',
              label: 'Sadece Gümrük & Ticaret Geliri Protokolü Yap',
              desc: 'Yeni yükümlülük almadan mevcut ticaret hacminden nakit gelir elde edin.',
              proSummary: 'Hazineye nakit katkı, İlişki +3',
              conSummary: 'Stratejik stok artışı sağlanmaz',
              budgetGainBase: 420,
              relationDelta: 3,
            },
          ];
  } else {
    title = lang === 'en' ? `${targetName} Bilateral Diplomacy & Trade Talks` : `${targetName} İkili Diplomasi & Denge Görüşmesi`;
    quote =
      lang === 'en'
        ? `"Regional power balances are shifting rapidly. ${targetName} seeks a clear framework with ${playerName} covering border commerce, counter-smuggling intelligence, and industrial tariffs before other powers intervene."`
        : `"Bölgedeki güç dengeleri hızla değişiyor. ${targetName} olarak başka başkentler devreye girmeden önce ${playerName} ile sınır ticareti, güvenlik bilgi paylaşımı ve gümrük düzeni konusunda net bir çerçeve çizmek istiyoruz."`;
    topicTR = 'Ticaret hacmi ile ulusal güvenlik öncelikleri arasında dengeli bir rota seçmemiz gerekiyor.';
    topicEN = 'we need a clear balance between expanding trade volume and guarding strategic security.';
    finalOptions =
      lang === 'en'
        ? [
            {
              id: 'balanced_commerce',
              label: 'Approve Trade & Border Customs Accord',
              desc: 'Speed up cross-border commerce to lift treasury revenue and living standards.',
              proSummary: 'Treasury inflow, Welfare +2, Relation +7',
              conSummary: 'Lighter customs checks (Unrest +1)',
              budgetGainBase: 340,
              stabilityDelta: 2,
              relationDelta: 7,
              unrestDelta: 1,
              isRecommended: true,
            },
            {
              id: 'intel_security_channel',
              label: 'Open Security & Intelligence Sharing Hotline',
              desc: 'Coordinate quietly against smuggling and cross-border militant activity.',
              proSummary: 'Unrest -3, Legitimacy +2, Relation +5',
              conSummary: 'Operational security budget',
              budgetCostBase: 240,
              unrestDelta: -3,
              legitimacyDelta: 2,
              relationDelta: 5,
            },
            {
              id: 'tariff_protection',
              label: 'Protect Domestic Industry & Raise Tariffs',
              desc: 'Shield home production with customs surcharges, accepting foreign pushback.',
              proSummary: 'Treasury inflow, Legitimacy +1',
              conSummary: 'Relation -9',
              budgetGainBase: 260,
              legitimacyDelta: 1,
              relationDelta: -9,
            },
          ]
        : [
            {
              id: 'balanced_commerce',
              label: 'Ticaret & Sınır Gümrük Anlaşmasını Onayla',
              desc: 'Karşılıklı geçişleri hızlandırıp hazine ve halk refahına doğrudan katkı sağlayın.',
              proSummary: 'Hazine geliri, Refah +2, İlişki +7',
              conSummary: 'Gümrük denetimi hafifler (Huzursuzluk +1)',
              budgetGainBase: 340,
              stabilityDelta: 2,
              relationDelta: 7,
              unrestDelta: 1,
              isRecommended: true,
            },
            {
              id: 'intel_security_channel',
              label: 'Güvenlik & İstihbarat Bilgi Paylaşım Hattı Kur',
              desc: 'Sınır ötesi kaçakçılık ve silahlı gruplara karşı sessiz koordinasyon başlatın.',
              proSummary: 'Huzursuzluk -3, Meşruiyet +2, İlişki +5',
              conSummary: 'Operasyonel bütçe gideri',
              budgetCostBase: 240,
              unrestDelta: -3,
              legitimacyDelta: 2,
              relationDelta: 5,
            },
            {
              id: 'tariff_protection',
              label: 'Yerli Üretimi Koru & Ek Gümrük Vergisi Koy',
              desc: 'İthalatı frenleyip yerli sanayiye alan açın, ancak karşı taraftan tepki bekleyin.',
              proSummary: 'Hazine geliri, Meşruiyet +1',
              conSummary: 'İlişki -9, tüketim dengesi hafif geriler',
              budgetGainBase: 260,
              legitimacyDelta: 1,
              relationDelta: -9,
            },
          ];
  }

  state.lastLeaderDialogueDay = state.day;
  state.pendingModals.leaderDialogue = {
    id: `DLG_LEADER_${state.day}_${targetC.id}`,
    kind: 'diplomatic_encounter',
    countryId: targetC.id,
    speakerCharId: speaker.charId,
    speakerName: speaker.name,
    speakerTitle: speaker.title,
    speakerDna: speaker.dna,
    speakerAge: speaker.age,
    tensionScore: Math.max(10, Math.min(95, Math.round(50 - rel * 0.4))),
    stage: 1,
    totalStages: 3,
    transcript: [],
    title,
    quote,
    options: buildTwoTurnSummit(
      lang,
      speaker.name,
      targetName,
      playerName,
      rel,
      topicTR,
      topicEN,
      finalOptions
    ),
  };

  return news;
}

export function resolveLeaderDialogue(state: GameState, optionId: string): { ok: boolean; msg: string } {
  const dlg = state.pendingModals.leaderDialogue;
  if (!dlg) return { ok: false, msg: 'Aktif diplomatik görüşme yok.' };
  const opt = dlg.options.find((o) => o.id === optionId);
  if (!opt) return { ok: false, msg: 'Seçenek bulunamadı.' };

  const lang = getUiLang();
  const playerC = state.countries[state.playerCountryId];
  const partnerC = state.countries[dlg.countryId];
  if (!playerC) {
    delete state.pendingModals.leaderDialogue;
    return { ok: false, msg: 'Ülke bulunamadı.' };
  }

  // Advance multi-stage long dialogue before closing modal
  if (opt.nextStage) {
    const playerLeader = state.characters[playerC.leaderId];
    const playerLeaderName = playerLeader?.name || (lang === 'en' ? 'Head of State' : 'Devlet Başkanı');
    const playerCountryTitle = getCountryLabel(playerC, lang);
    const nextTranscript = [
      ...(dlg.transcript || []),
      {
        speaker: dlg.speakerName,
        roleLabel: dlg.speakerTitle,
        text: dlg.quote,
        isPlayer: false,
      },
      {
        speaker: playerLeaderName,
        roleLabel: playerCountryTitle,
        text: opt.playerLine || opt.desc,
        isPlayer: true,
      },
    ];
    state.pendingModals.leaderDialogue = {
      ...dlg,
      stage: opt.nextStage.stage,
      title: opt.nextStage.title || dlg.title,
      speakerName: opt.nextStage.speakerName || dlg.speakerName,
      speakerTitle: opt.nextStage.speakerTitle || dlg.speakerTitle,
      tensionScore: opt.nextStage.tensionScore ?? dlg.tensionScore,
      quote: opt.nextStage.quote,
      transcript: nextTranscript,
      options: opt.nextStage.options,
    };
    return {
      ok: true,
      msg: lang === 'en' ? 'Conversation advanced to next stage.' : 'Görüşme bir sonraki aşamaya geçti.',
    };
  }

  const isDomestic = !partnerC || partnerC.id === playerC.id || dlg.kind === 'domestic_cabinet';

  if (opt.budgetCostBase && opt.budgetCostBase > 0) {
    if (!spendMoney(state, playerC.id, opt.budgetCostBase).ok) {
      addMoney(state, playerC.id, -opt.budgetCostBase);
    }
  }
  if (opt.budgetGainBase && opt.budgetGainBase > 0) {
    addMoney(state, playerC.id, opt.budgetGainBase);
  }
  if (opt.stabilityDelta) {
    playerC.stability = Math.max(0, Math.min(100, playerC.stability + opt.stabilityDelta));
  }
  if (opt.legitimacyDelta) {
    playerC.legitimacy = Math.max(0, Math.min(100, playerC.legitimacy + opt.legitimacyDelta));
  }
  if (opt.unrestDelta) {
    playerC.unrest = Math.max(0, Math.min(100, playerC.unrest + opt.unrestDelta));
  }
  if (opt.warExhaustionDelta) {
    playerC.warExhaustion = Math.max(0, Math.min(100, (playerC.warExhaustion || 0) + opt.warExhaustionDelta));
  }
  if (opt.oilDelta) {
    playerC.economy.resources.oil = Math.max(0, (playerC.economy.resources.oil || 0) + opt.oilDelta);
    playerC.economy.fuelReserve = Math.round(playerC.economy.resources.oil);
  }
  if (opt.foodDelta) {
    playerC.economy.resources.food = Math.max(0, (playerC.economy.resources.food || 0) + opt.foodDelta);
  }
  if (opt.moraleDelta) {
    for (const army of Object.values(state.armies)) {
      if (army.ownerId === playerC.id) {
        army.morale = Math.max(10, Math.min(100, army.morale + opt.moraleDelta));
      }
    }
  }

  if (isDomestic) {
    const advisor = state.characters[dlg.speakerCharId];
    if (advisor && opt.relationDelta) {
      advisor.opinionOfLeader = Math.max(-100, Math.min(100, (advisor.opinionOfLeader ?? 50) + opt.relationDelta));
    }
  } else if (partnerC && opt.relationDelta) {
    adjustCountryPairRelation(state, playerC.id, partnerC.id, opt.relationDelta);
    const pLeader = state.characters[playerC.leaderId];
    const tLeader = state.characters[partnerC.leaderId];
    if (pLeader && tLeader) {
      adjustCharacterRelation(
        pLeader,
        tLeader,
        Math.round(opt.relationDelta * 0.7),
        lang === 'en' ? 'Diplomatic summit' : 'Diplomatik görüşme',
        getCurrentYear(state) + 4
      );
    }
  }

  if (!isDomestic && partnerC && opt.grantNonAggressionDays) {
    adjustCountryPairRelation(state, playerC.id, partnerC.id, 0);
    const until = state.day + opt.grantNonAggressionDays;
    playerC.relations[partnerC.id].nonAggressionUntilDay = Math.max(
      playerC.relations[partnerC.id].nonAggressionUntilDay || 0,
      until
    );
    partnerC.relations[playerC.id].nonAggressionUntilDay = Math.max(
      partnerC.relations[playerC.id].nonAggressionUntilDay || 0,
      until
    );
  }

  if (!isDomestic && partnerC && opt.grantCasusBelli) {
    adjustCountryPairRelation(state, playerC.id, partnerC.id, 0);
    playerC.relations[partnerC.id].casusBelliUntilDay = Math.max(
      playerC.relations[partnerC.id].casusBelliUntilDay || 0,
      state.day + 180
    );
  }

  let pulledBackCount = 0;
  if (!isDomestic && opt.pullBackArmiesFromProvId !== undefined && partnerC) {
    const borderProv = state.provinces[opt.pullBackArmiesFromProvId];
    if (borderProv) {
      const safeInterior =
        borderProv.neighbors
          .map((nid) => state.provinces[nid])
          .filter((np) => {
            if (!np || (np.owner !== playerC.id && np.occupiedBy !== playerC.id)) return false;
            return !np.neighbors.some((nnId) => {
              const nnp = state.provinces[nnId];
              return nnp && (nnp.occupiedBy || nnp.owner) === partnerC.id;
            });
          })[0] ||
        borderProv.neighbors
          .map((nid) => state.provinces[nid])
          .find((np) => np && (np.owner === playerC.id || np.occupiedBy === playerC.id));

      for (const a of Object.values(state.armies)) {
        if (a.ownerId !== playerC.id) continue;
        const movingToBorder =
          a.provinceId === borderProv.id ||
          a.targetProvinceId === borderProv.id ||
          a.destinationProvinceId === borderProv.id;
        if (!movingToBorder) continue;
        if (safeInterior) {
          a.provinceId = safeInterior.id;
          a.targetProvinceId = null;
          a.destinationProvinceId = null;
          a.routeQueue = [];
          a.seaWaypoints = [];
          a.targetSeaX = null;
          a.targetSeaY = null;
          a.isAtOpenSea = false;
          a.moveProgress = 0;
          pulledBackCount++;
        } else {
          a.targetProvinceId = null;
          a.destinationProvinceId = null;
          a.routeQueue = [];
          a.seaWaypoints = [];
          a.targetSeaX = null;
          a.targetSeaY = null;
          a.moveProgress = 0;
        }
      }
    }
  }

  let aiCounterDeployMsg = '';
  if (!isDomestic && opt.ignoreBorderWarning && partnerC) {
    const relAfter = partnerC.relations[playerC.id]?.score ?? 0;
    const baseProb = dlg.contextIsNaval ? 0.62 : 0.68;
    const deployProb = Math.max(
      0.22,
      Math.min(0.92, baseProb - relAfter / 220 + (partnerC.globalRank <= 35 ? 0.1 : 0))
    );
    if (Math.random() < deployProb) {
      const res = dispatchNeighborCounterDeployment(
        state,
        partnerC,
        dlg.contextProvinceId,
        Boolean(dlg.contextIsNaval),
        lang
      );
      if (res.deployed) {
        const pLabel = getCountryLabel(partnerC, lang);
        aiCounterDeployMsg =
          lang === 'en'
            ? `${pLabel} reacted to the silence by dispatching ${res.unitName} toward ${res.targetName}.`
            : `${pLabel} sessizliğinize karşılık ${res.unitName} birliğini ${res.targetName} hattına sevk etti.`;
      }
    }
  }

  let warTriggered = false;
  if (!isDomestic && opt.riskWar && partnerC && !playerC.relations[partnerC.id]?.atWar) {
    const relAfter = playerC.relations[partnerC.id]?.score ?? 0;
    const riskChance = relAfter <= -60 ? 0.55 : relAfter <= -30 ? 0.35 : 0.18;
    if (Math.random() < riskChance) {
      declareWar(state, partnerC.id, playerC.id, 'border_dispute');
      warTriggered = true;
    }
  }

  if (!isDomestic && partnerC) {
    recordDiplomaticHistory(
      state,
      playerC.id,
      partnerC.id,
      dlg.kind === 'border_tension' ? 'border_dialogue' : 'leader_dialogue',
      `${dlg.title}: ${opt.label}${
        warTriggered
          ? lang === 'en'
            ? ' (WAR ERUPTED)'
            : ' (SAVAŞ PATLAK VERDİ)'
          : aiCounterDeployMsg
          ? ` — ${aiCounterDeployMsg}`
          : ''
      }`
    );
  }

  const dateStr = formatGameDate(state);
  const partnerLabel = partnerC ? getCountryLabel(partnerC, lang) : dlg.countryId;
  const summaryNote = warTriggered
    ? lang === 'en'
      ? `${partnerLabel} treated the ultimatum as a casus belli and opened hostilities!`
      : `${partnerLabel} sert ültimatomu savaş ilanı saydı ve cephe açıldı!`
    : opt.ignoreBorderWarning
    ? aiCounterDeployMsg ||
      (lang === 'en'
        ? `You left ${partnerLabel}'s call unanswered; they monitored the situation without deploying extra forces.`
        : `${partnerLabel} çağrısı yanıtsız bırakıldı; karşı taraf şimdilik ek birlik sevk etmedi.`)
    : pulledBackCount > 0
    ? lang === 'en'
      ? `${opt.label} selected — ${pulledBackCount} unit(s) pulled inland.`
      : `${opt.label} seçildi — ${pulledBackCount} birlik sınır gerisine çekildi.`
    : lang === 'en'
    ? `${opt.label} enacted.`
    : `${opt.label} uygulandı.`;

  state.news = [
    {
      id: `n_dlg_${state.day}_${dlg.countryId}`,
      day: state.day,
      dateStr,
      category: (warTriggered ? 'war' : isDomestic ? 'politics' : 'diplomacy') as NewsItem['category'],
      isHeadline: true,
      title: `${dlg.title}`,
      body:
        lang === 'en'
          ? `Decision with ${dlg.speakerName}: "${opt.label}". ${summaryNote}`
          : `${dlg.speakerName} ile görüşmede "${opt.label}" kararı alındı. ${summaryNote}`,
      countryId: dlg.countryId,
    },
    ...state.news,
  ].slice(0, 60);

  delete state.pendingModals.leaderDialogue;
  return { ok: true, msg: summaryNote };
}
