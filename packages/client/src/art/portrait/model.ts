// Everything the bust painter needs, derived once from a LookInput.
import { EARS3, HAIR_STYLES, HATS3, HELMETS3, type Appearance, type HairStyleId } from '@fate/shared';
import type { LookInput } from '../character/sheet';
import { resolveStyle, type FullStyle } from '../character/style';
import { RGB, hexToRgb, mix, luminance, ELEMENT_HEX, RANK_HEX } from '../core/color';
import { rng, Rng } from '../core/rng';
import { tone, Tone } from './paint';
import { resolveGear, type Gear } from '../character/gear';

export type Expr = {
  lid: number;          // 0 open .. 0.5 half closed (upper lid drop)
  squint: number;       // lower lid raise 0..0.3
  browTilt: number;     // + = inner ends down (angry/determined), - = worried/raised
  browRaise: number;    // units up
  browAsym: number;     // far brow extra raise (swagger)
  mouth: 'smile' | 'grin' | 'open' | 'smirk' | 'flat' | 'fang' | 'cat' | 'calm';
  look: number;         // iris shift toward the far side (units)
  pupil: number;        // pupil scale
};

export interface Model {
  look: LookInput;
  app: Appearance;
  st: FullStyle;
  seed: number;
  R: Rng;
  hair: HairStyleId;
  head: Appearance['headwear'];
  variant: string;      // resolved headVariant ('' for none)
  creature: boolean;
  skin: Tone; hairT: Tone; prim: Tone; sec: Tone; acc: Tone; trim: Tone; metal: Tone; gold: Tone;
  hairTint: RGB | null;
  iris: RGB;
  glow: RGB; elem: RGB; elem2: RGB; rankC: RGB;
  rank: string; rankTier: number; // 0 (E) .. 5 (S)
  expr: Expr;
  shoulder: number;     // half-width of the shoulders
  neck: number;         // half-width of the neck
  headK: number;        // head scale
  fem: boolean;         // softer jaw / lashes (derived from cues, purely stylistic)
  gear: Gear;           // rank-tiered fantasy gear (shared with the sprite)
  metalT: Tone;         // gear trim metal (or the cloth trim for novice gear)
  gemT: Tone;           // gear gem colour
  lashV: number;        // seeded lash variant 0..2
  irisV: number;        // seeded iris variant 0..3
}

const METAL: Record<string, [number, number, number]> = { bronze: [206, 134, 74], silver: [206, 216, 232], gold: [246, 196, 72] };

const HAT_FALLBACK: Record<string, string[]> = {
  headband: ['cloth-band'],
  hat: ['wizard', 'top', 'cap', 'beret', 'tricorn', 'witch', 'wide', 'beanie', 'chef', 'fedora'],
  crown: ['spiked', 'circlet', 'laurel'],
  helmet: ['visor', 'winged', 'horned', 'open'],
  horns: ['curled', 'straight', 'small', 'antlers'],
  ears: ['cat', 'fox', 'wolf', 'rabbit', 'bear', 'mouse'],
};
const VARIANT_OF: Record<string, string> = {};
for (const [k, vs] of Object.entries(HAT_FALLBACK)) for (const v of vs) VARIANT_OF[v] = k;
for (const v of HATS3) VARIANT_OF[v] = 'hat';
for (const v of HELMETS3) VARIANT_OF[v] = 'helmet';
for (const v of EARS3) VARIANT_OF[v] = 'ears';
VARIANT_OF['plate-band'] = VARIANT_OF['sweatband'] = VARIANT_OF['bandana'] = 'headband';

function headVariant(app: Appearance, st: FullStyle, R: Rng): string {
  const h = app.headwear;
  const v = st.headVariant;
  if (v && VARIANT_OF[v] === h) return v;
  const opts = HAT_FALLBACK[h];
  if (!opts) return '';
  if (h === 'hat') {
    if (app.outfit === 'robe' || app.outfit === 'dress') return st.stance === 'sneaky' ? 'witch' : 'wizard';
    if (app.outfit === 'apron') return 'chef';
    if (app.outfit === 'jersey') return 'cap';
  }
  if (h === 'helmet' && app.outfit === 'fur') return 'horned';
  return opts[Math.floor(R() * opts.length) % opts.length];
}

function exprOf(st: FullStyle, eyeStyle: number, creature: boolean): Expr {
  const e: Expr = { lid: 0.05, squint: 0.05, browTilt: 0, browRaise: 0, browAsym: 0, mouth: 'smile', look: 0.6, pupil: 1 };
  switch (st.stance) {
    case 'martial': Object.assign(e, { lid: 0.2, squint: 0.14, browTilt: 3.2, browRaise: -0.6, mouth: 'smirk', look: 1 }); break;
    case 'regal': Object.assign(e, { lid: 0.34, squint: 0.04, browTilt: -0.6, browRaise: 0.9, mouth: 'calm', look: 0.3 }); break;
    case 'sneaky': Object.assign(e, { lid: 0.38, squint: 0.2, browTilt: 1.4, browAsym: 1.4, mouth: 'smirk', look: 1.8 }); break;
    case 'feral': Object.assign(e, { lid: 0, squint: 0.16, browTilt: 3.8, browRaise: -0.4, mouth: 'fang', pupil: 0.55 }); break;
    case 'swagger': Object.assign(e, { lid: 0.24, squint: 0.1, browTilt: 0.4, browAsym: 2.2, mouth: 'grin', look: 0.9 }); break;
    case 'arcane': Object.assign(e, { lid: 0.24, browTilt: -0.4, browRaise: 0.6, mouth: 'calm', look: 0.2 }); break;
    case 'athletic': Object.assign(e, { lid: 0.02, browTilt: -0.8, browRaise: 0.8, mouth: 'open' }); break;
    case 'heavy': Object.assign(e, { lid: 0.26, squint: 0.08, browTilt: 2.6, browRaise: -0.4, mouth: 'flat' }); break;
    default: Object.assign(e, { lid: 0.06, browTilt: -0.4, browRaise: 0.3, mouth: 'smile' });
  }
  if (eyeStyle === 4) e.lid = Math.max(e.lid, 0.3);
  if (eyeStyle === 5) { e.pupil *= 0.8; e.browTilt += 0.8; }
  if (creature && (e.mouth === 'smile' || e.mouth === 'open' || e.mouth === 'calm')) e.mouth = 'cat';
  return e;
}

export function buildModel(look: LookInput, seed: number): Model {
  const app = look.appearance;
  const pal = look.palette;
  const st = resolveStyle(app, pal, seed);
  const R = rng(seed ^ 0x9e3779b9);
  const hx = (h: string | undefined, d = '#888888') => hexToRgb(h || d);
  const creature = !!st.bodyTint;
  const skinC = creature ? hx(st.bodyTint) : hx(pal.skin, '#f0c8a8');
  const glow = hx(pal.glow, '#ffffff');
  const hairC = hx(pal.hair, '#3a2a20');
  const irisBase = st.eyeColor ? hx(st.eyeColor) : luminance(glow) > 0.78 ? mix(hairC, [60, 120, 200], 0.45) : glow;
  const hs = Math.max(0, Math.min(HAIR_STYLES.length - 1, Math.floor(app.hairStyle) || 0));
  const rankTier = Math.max(0, 'EDCBAS'.indexOf(look.rank));
  const sh = ({ broad: 38, average: 34, slim: 31, small: 30 }[app.bodyType] ?? 34) * (st.gender === 'female' ? 0.9 : 1);
  const gear = resolveGear({ appearance: app, elements: look.elements, rank: look.rank, rankPower: look.rankPower }, seed);
  const fem = st.gender ? st.gender === 'female' : app.outfit === 'dress' || ['long', 'twintails', 'bob', 'hime', 'waves', 'pigtails', 'braid', 'bun'].includes(HAIR_STYLES[hs]);
  return {
    look, app, st, seed, R,
    hair: HAIR_STYLES[hs],
    head: app.headwear,
    variant: headVariant(app, st, R),
    creature,
    skin: tone(skinC, 0.8),
    hairT: tone(hairC, 1.1),
    prim: tone(hx(pal.primary)), sec: tone(hx(pal.secondary)), acc: tone(hx(pal.accent)),
    trim: tone(hx(st.trim || pal.accent)),
    metal: tone(mix([178, 188, 206], hx(pal.accent), 0.15), 1.3),
    gold: tone([236, 186, 70], 1.2),
    hairTint: st.hairTint ? hx(st.hairTint) : null,
    iris: irisBase,
    glow,
    elem: hx(ELEMENT_HEX[look.elements[0] ?? 'none'] ?? '#c8d0e0'),
    elem2: hx(ELEMENT_HEX[look.elements[1] ?? look.elements[0] ?? 'none'] ?? '#c8d0e0'),
    rankC: hx(RANK_HEX[look.rank] ?? '#8a8f98'),
    rank: look.rank, rankTier,
    expr: exprOf(st, app.eyeStyle, creature),
    shoulder: sh,
    neck: app.bodyType === 'broad' ? 7.4 : app.bodyType === 'slim' ? 5.8 : 6.4,
    headK: app.bodyType === 'small' ? 1.19 : app.bodyType === 'broad' ? 1.1 : 1.15,
    fem,
    gear,
    metalT: gear.trimMetal === 'none' ? tone(hx(st.trim || pal.accent)) : tone(METAL[gear.trimMetal], 1.25),
    gemT: tone(hx(gear.gemColor), 1.1),
    lashV: (seed >>> 3) % 3,
    irisV: (seed >>> 7) % 4,
  };
}
