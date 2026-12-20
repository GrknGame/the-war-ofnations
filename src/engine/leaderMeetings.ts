import { GameState, NewsItem, PendingLeaderMeeting } from '../types/game';
import { worldToLonLat } from '../components/globeRenderer';
import { formatGameDate, getCurrentYear } from './dynasty';
import { triggerContextualLeaderDialogue } from './leaderDialogues';

const EARTH_RADIUS_KM = 6371;
const DEG2RAD = Math.PI / 180;

function haversineKm(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const dLat = (lat2 - lat1) * DEG2RAD;
  const dLon = (lon2 - lon1) * DEG2RAD;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * DEG2RAD) * Math.cos(lat2 * DEG2RAD) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return Math.round(EARTH_RADIUS_KM * c);
}

export function getCountryCapitalWorldPoint(state: GameState, countryId: string): { x: number; y: number } | null {
  const ownProvs = Object.values(state.provinces).filter((p) => p.owner === countryId);
  if (ownProvs.length === 0) return null;
  const cap = ownProvs.find((p) => p.isCapital) || ownProvs.sort((a, b) => b.population - a.population)[0];
  return { x: cap.cx, y: cap.cy };
}

export function computeCountryDistanceKm(state: GameState, countryAId: string, countryBId: string): number {
  const a = getCountryCapitalWorldPoint(state, countryAId);
  const b = getCountryCapitalWorldPoint(state, countryBId);
  if (!a || !b) return 2500;
  const llA = worldToLonLat(a.x, a.y);
  const llB = worldToLonLat(b.x, b.y);
  return Math.max(250, haversineKm(llA.lonDeg, llA.latDeg, llB.lonDeg, llB.latDeg));
}

export function estimateLeaderMeetingTravel(
  state: GameState,
  fromCountryId: string,
  targetCountryId: string
): { distanceKm: number; travelDays: number; travelMode: PendingLeaderMeeting['travelMode'] } {
  const distanceKm = computeCountryDistanceKm(state, fromCountryId, targetCountryId);
  const year = getCurrentYear(state);
  const travelMode: PendingLeaderMeeting['travelMode'] =
    year >= 1960 ? 'jet' : year >= 1930 ? 'early_air' : 'rail_sea';

  let baseDays = 2;
  if (distanceKm < 800) {
    baseDays = travelMode === 'jet' ? 2 : travelMode === 'early_air' ? 3 : 5;
  } else if (distanceKm < 2200) {
    baseDays = travelMode === 'jet' ? 4 : travelMode === 'early_air' ? 6 : 10;
  } else if (distanceKm < 5000) {
    baseDays = travelMode === 'jet' ? 7 : travelMode === 'early_air' ? 11 : 17;
  } else if (distanceKm < 9000) {
    baseDays = travelMode === 'jet' ? 11 : travelMode === 'early_air' ? 17 : 26;
  } else if (distanceKm < 13000) {
    baseDays = travelMode === 'jet' ? 15 : travelMode === 'early_air' ? 23 : 34;
  } else {
    baseDays = travelMode === 'jet' ? 20 : travelMode === 'early_air' ? 29 : 42;
  }

  return { distanceKm, travelDays: baseDays, travelMode };
}

export function getTravelModeLabel(mode: PendingLeaderMeeting['travelMode'], lang: 'tr' | 'en' = 'tr'): string {
  if (mode === 'jet') return lang === 'en' ? 'Official Jet' : 'Resmî Uçak';
  if (mode === 'early_air') return lang === 'en' ? 'Prop Aircraft' : 'Uçuş & Protokol';
  return lang === 'en' ? 'Rail / Ship' : 'Tren / Vapur';
}

export function scheduleLeaderMeeting(
  state: GameState,
  targetCountryId: string,
  lang: 'tr' | 'en' = 'tr'
): { ok: boolean; msg: string; meeting?: PendingLeaderMeeting } {
  const playerC = state.countries[state.playerCountryId];
  const targetC = state.countries[targetCountryId];
  if (!playerC || !targetC || targetCountryId === playerC.id) {
    return { ok: false, msg: lang === 'en' ? 'Invalid country.' : 'Geçersiz ülke seçimi.' };
  }
  if (!Array.isArray(state.pendingLeaderMeetings)) {
    state.pendingLeaderMeetings = [];
  }

  const existing = state.pendingLeaderMeetings.find((m) => m.targetCountryId === targetCountryId);
  if (existing) {
    if (existing.status === 'arrived') {
      const opened = openArrivedLeaderMeeting(state, existing.id, lang);
      return opened;
    }
    const rem = Math.max(1, existing.arrivalDay - state.day);
    return {
      ok: false,
      msg:
        lang === 'en'
          ? `Delegation is already traveling to ${targetC.nameEN} (${rem}d remaining).`
          : `Heyet zaten ${targetC.nameTR} yolunda (${rem} gün kaldı).`,
    };
  }

  const { distanceKm, travelDays, travelMode } = estimateLeaderMeetingTravel(
    state,
    playerC.id,
    targetCountryId
  );
  const targetLeaderName = state.characters[targetC.leaderId]?.name || (lang === 'en' ? targetC.nameEN : targetC.nameTR);

  const meeting: PendingLeaderMeeting = {
    id: `mtg_${state.day}_${targetCountryId}_${Math.floor(Math.random() * 999)}`,
    targetCountryId,
    targetLeaderName,
    distanceKm,
    travelDays,
    departedDay: state.day,
    arrivalDay: state.day + travelDays,
    travelMode,
    status: 'traveling',
    lang,
  };
  state.pendingLeaderMeetings.push(meeting);

  return {
    ok: true,
    meeting,
    msg:
      lang === 'en'
        ? `Delegation departed for ${targetC.nameEN} (${distanceKm.toLocaleString('en-US')} km · ${travelDays} days).`
        : `${targetC.nameTR} ziyareti için heyet yola çıktı (${distanceKm.toLocaleString('tr-TR')} km · ${travelDays} gün sürecek).`,
  };
}

export function processLeaderMeetingsDaily(state: GameState): NewsItem[] {
  const list = state.pendingLeaderMeetings;
  if (!list || list.length === 0) return [];
  const news: NewsItem[] = [];

  for (const m of list) {
    if (m.status === 'traveling' && state.day >= m.arrivalDay) {
      m.status = 'arrived';
      const targetC = state.countries[m.targetCountryId];
      news.push({
        id: `n_mtg_arr_${state.day}_${m.targetCountryId}`,
        day: state.day,
        dateStr: formatGameDate(state),
        category: 'diplomacy',
        title: `${targetC?.nameTR || m.targetCountryId}: Heyet Vardı, Görüşme Hazır`,
        body: `${m.distanceKm.toLocaleString('tr-TR')} km yolculuk tamamlandı. ${m.targetLeaderName} ile liderler zirvesini Dışişleri panelinden başlatabilirsiniz.`,
        countryId: m.targetCountryId,
        actionTab: 'diplomacy',
      });
    }
  }
  return news;
}

export function openArrivedLeaderMeeting(
  state: GameState,
  meetingId: string,
  lang: 'tr' | 'en' = 'tr'
): { ok: boolean; msg: string } {
  const list = state.pendingLeaderMeetings || [];
  const idx = list.findIndex((m) => m.id === meetingId);
  if (idx === -1) {
    return { ok: false, msg: lang === 'en' ? 'Meeting not found.' : 'Görüşme kaydı bulunamadı.' };
  }
  const m = list[idx];
  if (m.status !== 'arrived') {
    const rem = Math.max(1, m.arrivalDay - state.day);
    return {
      ok: false,
      msg:
        lang === 'en'
          ? `Delegation still en route (${rem}d left).`
          : `Heyet henüz varmadı (${rem} gün kaldı).`,
    };
  }
  const opened = triggerContextualLeaderDialogue(state, 'diplomatic_action', m.targetCountryId, {
    force: true,
    lang,
  });
  if (!opened) {
    return {
      ok: false,
      msg: lang === 'en' ? 'A dialogue window is already open.' : 'Açık bir görüşme penceresi zaten var.',
    };
  }
  state.pendingLeaderMeetings = list.filter((x) => x.id !== meetingId);
  return {
    ok: true,
    msg:
      lang === 'en'
        ? `Summit started with ${m.targetLeaderName}.`
        : `${m.targetLeaderName} ile liderler görüşmesi başlatıldı.`,
  };
}

export function cancelLeaderMeeting(
  state: GameState,
  meetingId: string,
  lang: 'tr' | 'en' = 'tr'
): { ok: boolean; msg: string } {
  state.pendingLeaderMeetings = (state.pendingLeaderMeetings || []).filter((m) => m.id !== meetingId);
  return {
    ok: true,
    msg: lang === 'en' ? 'Diplomatic visit cancelled.' : 'Diplomatik ziyaret iptal edildi.',
  };
}
