import { LeaderPsychState, PortraitDNA } from '../types/game';

const SKIN_TONES = ['#fce4d6', '#f8d5c2', '#eeb99f', '#e5b293', '#d99b78', '#b87a56', '#8c5535', '#5d3722'];
const HAIR_COLORS = ['#1c1917', '#3f2e21', '#6b4423', '#a16207', '#78716c', '#d4d4d8'];
const HAIR_STYLES_MALE: PortraitDNA['hairStyle'][] = ['short', 'slickBack', 'sidePart', 'bald'];
const HAIR_STYLES_FEMALE: PortraitDNA['hairStyle'][] = ['long', 'bun', 'sidePart', 'short'];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function generateSeededPeopleDNA(
  peopleOrCountryId: string,
  gender?: 'male' | 'female',
  outfit?: PortraitDNA['outfit'],
  seedExtra = ''
): PortraitDNA {
  const key = peopleOrCountryId.toLowerCase();
  const h = hashSeed(`${peopleOrCountryId}|${seedExtra}`);
  const g = gender || (h % 5 === 0 ? 'female' : 'male');

  let skinPool = SKIN_TONES;
  let hairPool = HAIR_COLORS.slice(0, 4);
  if (key.includes('east_asia') || key.includes('jpn') || key.includes('chn') || key.includes('kor') || key.includes('sino')) {
    skinPool = ['#fce4d6', '#f8d5c2', '#eeb99f'];
    hairPool = ['#1c1917', '#1c1917', '#3f2e21'];
  } else if (key.includes('africa') || key.includes('nig') || key.includes('eth') || key.includes('ken') || key.includes('zaf')) {
    skinPool = ['#b87a56', '#8c5535', '#5d3722'];
    hairPool = ['#1c1917', '#1c1917', '#3f2e21'];
  } else if (key.includes('nordic') || key.includes('germ') || key.includes('slav') || key.includes('celt') || key.includes('anglo')) {
    skinPool = ['#fce4d6', '#f8d5c2', '#eeb99f'];
    hairPool = ['#3f2e21', '#6b4423', '#a16207'];
  } else if (key.includes('arab') || key.includes('turk') || key.includes('persian') || key.includes('medit')) {
    skinPool = ['#f8d5c2', '#eeb99f', '#e5b293', '#d99b78'];
    hairPool = ['#1c1917', '#3f2e21', '#6b4423'];
  }

  const faceShapes: PortraitDNA['faceShape'][] = ['oval', 'square', 'round'];
  const eyeStyles: PortraitDNA['eyeStyle'][] = ['calm', 'stern', 'cunning'];
  const facialHairs: PortraitDNA['facialHair'][] = ['none', 'none', 'mustache', 'beard', 'goatee'];
  const accs: PortraitDNA['accessory'][] = ['none', 'none', 'glasses', 'medals', 'none'];

  return {
    gender: g,
    skinTone: skinPool[h % skinPool.length] || SKIN_TONES[0],
    faceShape: faceShapes[(h >>> 3) % faceShapes.length],
    eyeStyle: eyeStyles[(h >>> 6) % eyeStyles.length],
    hairStyle: g === 'male' ? HAIR_STYLES_MALE[(h >>> 9) % HAIR_STYLES_MALE.length] : HAIR_STYLES_FEMALE[(h >>> 9) % HAIR_STYLES_FEMALE.length],
    hairColor: hairPool[(h >>> 12) % hairPool.length] || HAIR_COLORS[0],
    facialHair: g === 'male' ? facialHairs[(h >>> 15) % facialHairs.length] : 'none',
    outfit: outfit || 'suit',
    accessory: accs[(h >>> 18) % accs.length],
  };
}

export function generateRandomDNA(gender?: 'male' | 'female', outfit?: PortraitDNA['outfit']): PortraitDNA {
  const g = gender || (Math.random() > 0.3 ? 'male' : 'female');
  return {
    gender: g,
    skinTone: pick(SKIN_TONES),
    faceShape: pick(['oval', 'square', 'round']),
    eyeStyle: pick(['calm', 'stern', 'cunning']),
    hairStyle: g === 'male' ? pick(HAIR_STYLES_MALE) : pick(HAIR_STYLES_FEMALE),
    hairColor: pick(HAIR_COLORS.slice(0, 4)),
    facialHair: g === 'male' ? pick(['none', 'none', 'mustache', 'beard', 'goatee']) : 'none',
    outfit: outfit || 'suit',
    accessory: pick(['none', 'none', 'none', 'glasses', 'medals']),
  };
}

export function generateChildDNA(parentA: PortraitDNA, parentB: PortraitDNA, gender?: 'male' | 'female'): PortraitDNA {
  const g = gender || (Math.random() > 0.5 ? 'male' : 'female');
  return {
    gender: g,
    skinTone: Math.random() > 0.5 ? parentA.skinTone : parentB.skinTone,
    faceShape: Math.random() > 0.5 ? parentA.faceShape : parentB.faceShape,
    eyeStyle: Math.random() > 0.5 ? parentA.eyeStyle : parentB.eyeStyle,
    hairStyle: g === 'male' ? pick(['short', 'slickBack', 'sidePart']) : pick(['long', 'bun', 'sidePart']),
    hairColor: Math.random() > 0.5 ? parentA.hairColor : parentB.hairColor,
    facialHair: 'none',
    outfit: 'academy',
    accessory: 'none',
  };
}

function shadeHex(hex: string, percent: number): string {
  const safeHex = typeof hex === 'string' && hex.trim() ? hex : '#808080';
  const num = parseInt(safeHex.replace('#', ''), 16);
  if (Number.isNaN(num)) return '#808080';
  const amt = Math.round(2.55 * percent);
  const R = Math.max(0, Math.min(255, (num >> 16) + amt));
  const G = Math.max(0, Math.min(255, ((num >> 8) & 0x00ff) + amt));
  const B = Math.max(0, Math.min(255, (num & 0x0000ff) + amt));
  return `#${((1 << 24) + (R << 16) + (G << 8) + B).toString(16).slice(1)}`;
}

export type PortraitRenderStyle = 'realistic' | 'illustration' | 'simple';
export type PortraitMood = 'calm' | 'stern' | 'tired' | 'determined';

export function derivePortraitMood(psych?: LeaderPsychState): PortraitMood {
  if (!psych) return 'calm';
  if (psych.stress >= 68) return 'tired';
  if (psych.anger >= 58) return 'stern';
  if (psych.happiness >= 68) return 'determined';
  return 'calm';
}

const PORTRAIT_SVG_CACHE = new Map<string, string>();
const MAX_PORTRAIT_CACHE = 450;

export function renderPortraitSVG(
  dna: PortraitDNA,
  age: number,
  options?: {
    isAlive?: boolean;
    regimeOutfitOverride?: PortraitDNA['outfit'];
    isCoupScar?: boolean;
    style?: PortraitRenderStyle;
    mood?: PortraitMood;
    flagColors?: [string, string];
  }
): string {
  const isAlive = options?.isAlive !== false;
  const outfit = options?.regimeOutfitOverride || dna.outfit;
  const style: PortraitRenderStyle = options?.style || 'realistic';
  const mood: PortraitMood = options?.mood || 'calm';
  const ageBracket = age < 14 ? 10 : Math.floor(age / 5) * 5;
  const flagA = options?.flagColors?.[0] || '';
  const flagB = options?.flagColors?.[1] || '';

  const cacheKey = `${dna.gender}|${dna.skinTone}|${dna.faceShape}|${dna.eyeStyle}|${dna.hairStyle}|${dna.hairColor}|${dna.facialHair}|${outfit}|${dna.accessory}|${ageBracket}|${isAlive ? 1 : 0}|${options?.isCoupScar ? 1 : 0}|${style}|${mood}|${flagA}|${flagB}`;
  const cached = PORTRAIT_SVG_CACHE.get(cacheKey);
  if (cached) return cached;

  const skin = dna.skinTone || '#eeb99f';
  const skinShadow = shadeHex(skin, -16);
  const skinDeepShadow = shadeHex(skin, -26);
  const skinLight = shadeHex(skin, 9);

  // Smooth 5-year aging hair stages
  let hairColor = dna.hairColor || '#1c1917';
  let templeGray = false;
  if (ageBracket >= 70) hairColor = '#e2e8f0';
  else if (ageBracket >= 60) hairColor = '#cbd5e1';
  else if (ageBracket >= 50) {
    hairColor = '#94a3b8';
    templeGray = true;
  } else if (ageBracket >= 40) {
    templeGray = true;
  }

  const uid = hashSeed(cacheKey).toString(36);
  const bgTop =
    flagA ||
    (outfit === 'military' ? '#1e293b' : outfit === 'royal' ? '#451a03' : outfit === 'academy' ? '#172554' : '#1e293b');
  const bgBot = flagB || (outfit === 'royal' ? '#1c1917' : '#0b1220');

  const bgGradient =
    style === 'simple'
      ? `<rect width="120" height="120" fill="${bgTop}"/>`
      : `<defs>
          <linearGradient id="pbg_${uid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${bgTop}"/>
            <stop offset="100%" stop-color="${bgBot}"/>
          </linearGradient>
          <radialGradient id="plight_${uid}" cx="0.45" cy="0.35" r="0.65">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.16"/>
            <stop offset="100%" stop-color="#000000" stop-opacity="0.32"/>
          </radialGradient>
          <radialGradient id="pskin_${uid}" cx="0.44" cy="0.35" r="0.62">
            <stop offset="0%" stop-color="${skinLight}"/>
            <stop offset="55%" stop-color="${skin}"/>
            <stop offset="100%" stop-color="${skinShadow}"/>
          </radialGradient>
        </defs>
        <rect width="120" height="120" fill="url(#pbg_${uid})"/>
        <rect width="120" height="120" fill="url(#plight_${uid})"/>`;

  const isChild = age < 14;
  const headPath = isChild
    ? 'M42,36 C42,20 78,20 78,36 C79,52 72,68 60,70 C48,68 41,52 42,36 Z'
    : dna.faceShape === 'square'
    ? 'M38,34 C38,16 82,16 82,34 L81,56 C80,68 68,75 60,76 C52,75 40,68 39,56 Z'
    : dna.faceShape === 'round'
    ? 'M37,38 C37,16 83,16 83,38 C83,60 73,74 60,75 C47,74 37,60 37,38 Z'
    : 'M39,35 C39,16 81,16 81,35 C81,57 71,74 60,76 C49,74 39,57 39,35 Z';

  // Outfit SVG
  let outfitSvg = '';
  if (outfit === 'military') {
    outfitSvg = `
      <path d="M12,120 C16,90 35,82 60,82 C85,82 104,90 108,120 Z" fill="#2f3e2e"/>
      <path d="M44,82 L60,114 L76,82 Z" fill="#e2e8f0"/>
      <path d="M57,84 L63,84 L62,108 L60,112 L58,108 Z" fill="#1e293b"/>
      <path d="M40,83 L48,118 L34,118 Z" fill="#1f291e"/>
      <path d="M80,83 L72,118 L86,118 Z" fill="#1f291e"/>
      <rect x="20" y="84" width="16" height="6" rx="2" fill="#d97706"/>
      <rect x="84" y="84" width="16" height="6" rx="2" fill="#d97706"/>
      <circle cx="48" cy="100" r="1.8" fill="#fbbf24"/>
      <circle cx="72" cy="100" r="1.8" fill="#fbbf24"/>
    `;
  } else if (outfit === 'royal') {
    outfitSvg = `
      <path d="M12,120 C16,88 35,82 60,82 C85,82 104,90 108,120 Z" fill="#7f1d1d"/>
      <path d="M45,82 L60,115 L75,82 Z" fill="#fef3c7"/>
      <path d="M36,83 L84,120 L74,120 L30,88 Z" fill="#f59e0b" opacity="0.9"/>
    `;
  } else if (outfit === 'traditional') {
    outfitSvg = `
      <path d="M12,120 C16,90 35,82 60,82 C85,82 104,90 108,120 Z" fill="#334155"/>
      <path d="M46,82 L60,104 L74,82 Z" fill="#f8fafc"/>
      <path d="M44,82 C44,96 76,96 76,82" fill="none" stroke="#d97706" stroke-width="2.5"/>
    `;
  } else if (outfit === 'academy') {
    outfitSvg = `
      <path d="M16,120 C20,92 38,85 60,85 C82,85 100,92 104,120 Z" fill="#1e3a8a"/>
      <path d="M48,85 L60,106 L72,85 Z" fill="#f8fafc"/>
      <rect x="26" y="88" width="12" height="4" rx="1" fill="#fbbf24"/>
      <rect x="82" y="88" width="12" height="4" rx="1" fill="#fbbf24"/>
    `;
  } else {
    outfitSvg = `
      <path d="M12,120 C16,90 35,82 60,82 C85,82 104,90 108,120 Z" fill="#1e293b"/>
      <path d="M45,82 L60,114 L75,82 Z" fill="#f8fafc"/>
      <path d="M57,84 L63,84 L62,110 L60,114 L58,110 Z" fill="#b91c1c"/>
      <path d="M43,82 L55,114 L40,104 Z" fill="#0f172a"/>
      <path d="M77,82 L65,114 L80,104 Z" fill="#0f172a"/>
    `;
  }

  // Hair SVG
  let hairSvg = '';
  let backHairSvg = '';
  if (dna.hairStyle === 'long') {
    backHairSvg = `<path d="M32,38 C28,62 30,84 36,92 L84,92 C90,84 92,62 88,38 C86,16 34,16 32,38 Z" fill="${hairColor}"/>`;
    hairSvg = `<path d="M36,36 C38,18 82,18 84,36 C74,26 48,26 36,36 Z" fill="${hairColor}"/>`;
  } else if (dna.hairStyle === 'bun') {
    backHairSvg = `<circle cx="60" cy="14" r="10" fill="${hairColor}"/>`;
    hairSvg = `<path d="M38,37 C38,16 82,16 82,37 C72,27 48,27 38,37 Z" fill="${hairColor}"/>`;
  } else if (dna.hairStyle === 'slickBack') {
    hairSvg = `<path d="M38,38 C36,15 84,15 82,38 C78,24 68,21 60,21 C52,21 42,24 38,38 Z" fill="${hairColor}"/>`;
  } else if (dna.hairStyle === 'sidePart') {
    hairSvg = `<path d="M38,38 C36,14 82,15 82,38 C76,28 58,24 44,30 C41,31 39,34 38,38 Z" fill="${hairColor}"/>`;
  } else if (dna.hairStyle === 'short') {
    hairSvg = `<path d="M39,36 C38,16 82,16 81,36 C74,26 46,26 39,36 Z" fill="${hairColor}"/>`;
  } else if (dna.hairStyle === 'bald') {
    hairSvg = `<path d="M38,38 C39,32 42,29 42,38 Z M82,38 C81,32 78,29 78,38 Z" fill="${hairColor}"/>`;
  }
  if (templeGray && dna.hairStyle !== 'bald') {
    hairSvg += `<path d="M38,35 L41,38 M82,35 L79,38" stroke="#cbd5e1" stroke-width="1.6" stroke-linecap="round"/>`;
  }

  // Eyes & Mood
  const browY =
    mood === 'stern' || dna.eyeStyle === 'stern'
      ? 'M44,41 L55,43.5 M76,41 L65,43.5'
      : mood === 'tired'
      ? 'M44,42 L55,40.5 M76,42 L65,40.5'
      : dna.eyeStyle === 'cunning'
      ? 'M44,42 Q50,38 55,42 M65,42 Q70,38 76,42'
      : 'M44,41 Q50,39 55,41 M65,41 Q70,39 76,41';

  const irisColor = dna.hairColor === '#a16207' ? '#2563eb' : dna.hairColor === '#6b4423' ? '#3f6212' : '#1e293b';
  const eyesSvg =
    style === 'simple'
      ? `<path d="${browY}" stroke="${hairColor}" stroke-width="1.8" fill="none"/>
         <circle cx="50" cy="46" r="2.2" fill="#0f172a"/><circle cx="70" cy="46" r="2.2" fill="#0f172a"/>`
      : `<path d="${browY}" stroke="${shadeHex(hairColor, -22)}" stroke-width="2" fill="none" stroke-linecap="round"/>
         <ellipse cx="50" cy="46" rx="4.2" ry="2.6" fill="#ffffff"/>
         <ellipse cx="70" cy="46" rx="4.2" ry="2.6" fill="#ffffff"/>
         <circle cx="50" cy="46" r="2.1" fill="${irisColor}"/>
         <circle cx="70" cy="46" r="2.1" fill="${irisColor}"/>
         <circle cx="50" cy="46" r="1.0" fill="#09090b"/>
         <circle cx="70" cy="46" r="1.0" fill="#09090b"/>
         <circle cx="50.8" cy="45.2" r="0.7" fill="#ffffff"/>
         <circle cx="70.8" cy="45.2" r="0.7" fill="#ffffff"/>`;

  const mouthPath =
    mood === 'determined'
      ? 'M53,64 Q60,67.5 67,63.5'
      : mood === 'stern'
      ? 'M54,65 L66,65'
      : mood === 'tired'
      ? 'M54,66 Q60,64 66,66'
      : 'M53,64 Q60,66.8 67,64';

  // Facial hair
  let facialHairSvg = '';
  if (dna.gender === 'male' && age >= 18) {
    if (dna.facialHair === 'mustache') {
      facialHairSvg = `<path d="M50,60 Q60,56 70,60 Q65,63 60,61 Q55,63 50,60 Z" fill="${hairColor}"/>`;
    } else if (dna.facialHair === 'toothbrush') {
      facialHairSvg = `<rect x="56" y="58" width="8" height="3.5" rx="1" fill="${hairColor}"/>`;
    } else if (dna.facialHair === 'beard') {
      facialHairSvg = `<path d="M40,54 C40,70 50,78 60,78 C70,78 80,70 80,54 C76,62 68,66 60,66 C52,66 44,62 40,54 Z" fill="${hairColor}" opacity="0.9"/>
      <path d="M51,60 Q60,57 69,60" stroke="${hairColor}" stroke-width="3" fill="none"/>`;
    } else if (dna.facialHair === 'goatee') {
      facialHairSvg = `<path d="M52,64 C52,74 56,77 60,77 C64,77 68,74 68,64 C64,67 56,67 52,64 Z" fill="${hairColor}"/>`;
    }
  }

  // Realistic 5-year aging & stress lines
  let wrinklesSvg = '';
  if (style !== 'simple') {
    if (ageBracket >= 45 || mood === 'tired') {
      wrinklesSvg += `<path d="M44,50 Q50,51.5 54,49.5 M66,49.5 Q70,51.5 76,50" stroke="${skinShadow}" stroke-width="0.9" fill="none" opacity="0.55"/>`;
    }
    if (ageBracket >= 55) {
      wrinklesSvg += `<path d="M48,57 L45.5,64 M72,57 L74.5,64 M50,28 Q60,26.5 70,28" stroke="${skinShadow}" stroke-width="1" fill="none" opacity="0.55"/>`;
    }
    if (ageBracket >= 68) {
      wrinklesSvg += `<path d="M49,31 Q60,29.5 71,31" stroke="${skinDeepShadow}" stroke-width="0.85" fill="none" opacity="0.45"/>`;
    }
  }

  // Accessories
  let accSvg = '';
  if (dna.accessory === 'glasses') {
    accSvg += `
      <circle cx="50" cy="46" r="6.5" fill="none" stroke="#cbd5e1" stroke-width="1.3"/>
      <circle cx="70" cy="46" r="6.5" fill="none" stroke="#cbd5e1" stroke-width="1.3"/>
      <line x1="56.5" y1="46" x2="63.5" y2="46" stroke="#cbd5e1" stroke-width="1.3"/>
    `;
  }
  if (dna.accessory === 'kalpak' && age >= 16) {
    accSvg += `<path d="M35,31 C35,14 44,10 60,10 C76,10 85,14 85,31 Z" fill="#1c1917" stroke="#44403c" stroke-width="1"/>`;
  }
  if (dna.accessory === 'medals') {
    accSvg += `<rect x="74" y="92" width="12" height="4" fill="#dc2626"/><circle cx="80" cy="99" r="3" fill="#fbbf24"/>`;
  }
  if (dna.accessory === 'scar' || options?.isCoupScar) {
    accSvg += `<path d="M67,38 L75,54" stroke="#991b1b" stroke-width="1.4" stroke-linecap="round" opacity="0.8"/>`;
  }

  const filterAttr = !isAlive ? 'filter="grayscale(100%) sepia(35%)"' : '';
  const headFill = style === 'simple' ? skin : `url(#pskin_${uid})`;
  const studioShading =
    style === 'realistic'
      ? `<ellipse cx="47" cy="54" rx="5" ry="2.6" fill="#d9534f" opacity="0.1"/>
         <ellipse cx="73" cy="54" rx="5" ry="2.6" fill="#d9534f" opacity="0.1"/>
         <ellipse cx="60" cy="32" rx="12" ry="5" fill="${skinLight}" opacity="0.34"/>
         <path d="M44,58 C48,68 54,73 60,74 C66,73 72,68 76,58 C72,65 66,69 60,70 C54,69 48,65 44,58 Z" fill="${skinShadow}" opacity="0.38"/>
         <path d="M51,70 Q60,77 69,70 L69,75 Q60,81 51,75 Z" fill="${skinDeepShadow}" opacity="0.35"/>`
      : style === 'illustration'
      ? `<ellipse cx="60" cy="33" rx="10" ry="4" fill="${skinLight}" opacity="0.24"/>
         <path d="M51,70 Q60,76 69,70 L69,74 Q60,79 51,74 Z" fill="${skinShadow}" opacity="0.32"/>`
      : '';

  const svg = `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%;display:block;border-radius:8px;">
    ${bgGradient}
    <g ${filterAttr}>
      ${backHairSvg}
      ${outfitSvg}
      <path d="M51,70 L51,86 C54,90 66,90 69,86 L69,70 Z" fill="${skinShadow}"/>
      <ellipse cx="38" cy="49" rx="3.5" ry="6" fill="${skinShadow}"/>
      <ellipse cx="82" cy="49" rx="3.5" ry="6" fill="${skinShadow}"/>
      <path d="${headPath}" fill="${headFill}" stroke="${skinShadow}" stroke-width="0.7"/>
      ${studioShading}
      <path d="M60,43 L57.8,54.5 Q60,56.2 62.2,54.5" fill="none" stroke="${skinShadow}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>
      <ellipse cx="60" cy="55.3" rx="2.8" ry="1.1" fill="${skinShadow}" opacity="0.28"/>
      <path d="${mouthPath}" fill="none" stroke="#8f4c42" stroke-width="1.75" stroke-linecap="round"/>
      <path d="M55.5,67.2 Q60,68.8 64.5,67.2" fill="none" stroke="${skinShadow}" stroke-width="0.9" opacity="0.4" stroke-linecap="round"/>
      ${eyesSvg}
      ${wrinklesSvg}
      ${facialHairSvg}
      ${hairSvg}
      ${accSvg}
    </g>
  </svg>`;

  if (PORTRAIT_SVG_CACHE.size >= MAX_PORTRAIT_CACHE) {
    const firstKey = PORTRAIT_SVG_CACHE.keys().next().value;
    if (firstKey) PORTRAIT_SVG_CACHE.delete(firstKey);
  }
  PORTRAIT_SVG_CACHE.set(cacheKey, svg);
  return svg;
}
