// ---------------------------------------------------------------------------
// Gear materials: resolves the Gear of a look once per kit and appends the
// gear-specific materials (metal trims by rank, theme armour plate, element
// gems, runes, energy) to a copy of the kit's material table.
// ---------------------------------------------------------------------------
import type { Appearance } from '@fate/shared';
import type { Mat } from '../../core/raster';
import { RGB, hexToRgb, mix, ramp, adjust, luminance } from '../../core/color';
import type { Kit } from '../kit';
import { resolveGear, Gear, GearTheme } from '../gear';

export interface GearKit {
  gear: Gear;
  /** kit.mats + gear materials (use as raster material table) */
  mats: (Mat | null)[];
  m: {
    trim: number;     // rank metal (bronze/silver/gold) or stitched cloth at E/D
    trimDk: number;   // darker metal (inner bevel / chains)
    plate: number;    // theme armour plate
    plateDk: number;  // lames / under-plates
    gem: number;      // element gem (lit, spec)
    gemE: number;     // glowing gem (emissive)
    rune: number;     // glowing runes / edge light (emissive, bloom)
    energy: number;   // translucent energy (wings, auras)
    energyCore: number;
    energySoft: number;
    tail: number;     // coat tail outer cloth
    lining: number;   // coat tail lining
    feather: number;  // wings / feather ornaments
    flower: number;
    blade: number;    // weapon steel by rank
    grip: number;     // weapon grip wrap
    shaft: number;    // staff / pole
  };
}

const METAL: Record<Gear['trimMetal'], RGB> = {
  none: [150, 112, 80], bronze: [206, 128, 64], silver: [206, 216, 232], gold: [250, 198, 70],
};

function plateColor(t: GearTheme, prim: RGB, sec: RGB, tier: number): RGB {
  switch (t) {
    case 'knight': return mix([190, 200, 218], prim, 0.12);
    case 'royal': return mix([236, 238, 248], sec, 0.12);
    case 'infernal': return mix([66, 44, 70], prim, 0.3);
    case 'celestial': return [240, 240, 250];
    case 'frost': return [186, 226, 248];
    case 'tech': return mix([98, 110, 132], prim, 0.2);
    case 'storm': return mix([80, 92, 140], prim, 0.3);
    case 'sea': return mix([70, 170, 190], prim, 0.3);
    case 'nature': return mix([120, 150, 70], sec, 0.3);
    case 'shadow': return mix([48, 40, 64], prim, 0.25);
    case 'beast': return mix([150, 100, 64], sec, 0.2);
    case 'martial': return mix(prim, [40, 30, 40], 0.3);
    case 'sport': return mix(sec, [255, 255, 255], 0.3);
    default: return tier >= 3 ? mix([184, 194, 210], sec, 0.15) : mix([120, 80, 54], sec, 0.2);
  }
}

const cache = new WeakMap<Kit, Map<string, GearKit>>();

export function gearKitOf(kit: Kit, app: Appearance, rank: string, elements: string[], rankPower = 50): GearKit {
  let per = cache.get(kit);
  if (!per) { per = new Map(); cache.set(kit, per); }
  const key = rank + '|' + elements.join('+') + '|' + rankPower;
  const hit = per.get(key);
  if (hit) return hit;
  const gear = resolveGear({ appearance: app, elements, rank, rankPower }, kit.seed);
  const mats = kit.mats.slice();
  const add = (base: RGB, o: Partial<Mat> & { contrast?: number } = {}) => { mats.push({ ...o, ramp: ramp(base, o.contrast ?? 1) }); return mats.length - 1; };
  const rampOf = (i: number) => kit.mats[i]!.ramp;
  const prim = rampOf(kit.id.prim)[2], sec = rampOf(kit.id.sec)[2], acc = rampOf(kit.id.acc)[2];
  const gemC = hexToRgb(gear.gemColor);
  const t = gear.tier;
  // E/D: stitched cloth instead of metal; tier 0 trims are mellowed toward the cloth
  const metal = METAL[gear.trimMetal];
  const trim = gear.trimMetal === 'none' ? (t === 0 ? mix(sec, [214, 196, 160], 0.5) : mix(acc, [236, 220, 180], 0.35)) : metal;
  // keep trims readable: cloth / plate that sits too close to the trim metal gets a deeper shade
  const dist = (a: RGB, b: RGB) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const apart = (c: RGB, from: RGB) => {
    if (dist(c, from) >= 95) return c;
    for (const alt of [sec, acc, mix(c, [70, 30, 90], 0.6)]) if (dist(alt, from) >= 110 && luminance(alt) > 0.12) return alt;
    return mix(c, [70, 30, 90], 0.6);
  };
  const tailBase = t <= 1 ? mix(prim, [170, 150, 120], 0.3) : apart(prim, trim);
  // plates keep their metal family: tint toward the outfit colour / deepen instead of swapping hue
  const pc = plateColor(gear.theme, prim, sec, t);
  const plateBase = dist(pc, trim) >= 80 ? pc : [mix(pc, prim, 0.45), adjust(mix(pc, [70, 80, 120], 0.45), -0.12)].find((x) => dist(x, trim) >= 80) ?? adjust(pc, -0.25);
  const metalPlate = gear.theme !== 'beast' && gear.theme !== 'nature' && (gear.heavy || t >= 3);
  const m = {
    trim: add(trim, { kind: gear.trimMetal !== 'none' ? 'metal' : 'cloth', spec: gear.trimMetal !== 'none', contrast: gear.trimMetal === 'none' ? 0.9 : 1.25 }),
    trimDk: add(adjust(trim, -0.18), { kind: 'metal', spec: true, contrast: 1.1 }),
    plate: add(plateBase, { kind: metalPlate ? 'metal' : 'leather', spec: gear.heavy || t >= 3, contrast: 1.2 }),
    plateDk: add(adjust(plateBase, -0.14), { kind: metalPlate ? 'metal' : 'leather', spec: true, contrast: 1.1 }),
    gem: add(gemC, { kind: 'gem', spec: true, contrast: 1.35, rim: false }),
    gemE: add(mix(gemC, [255, 255, 255], 0.25), { emissive: true, bloom: t >= 5, rim: false, spec: true }),
    rune: add(mix(gemC, [255, 255, 255], 0.45), { emissive: true, rim: false, outline: false }),
    energy: add(mix(gemC, [255, 255, 255], 0.15), { emissive: true, rim: false, outline: false, alpha: 0.62 }),
    energySoft: add(adjust(gemC, -0.05, 0.15), { emissive: true, bloom: false, rim: false, outline: false, alpha: 0.2 }),
    energyCore: add(mix(gemC, [255, 255, 255], 0.7), { emissive: true, rim: false, outline: false, alpha: 0.9 }),
    tail: add(tailBase, { flatten: 0.1 }),
    lining: add(luminance(sec) > 0.75 ? adjust(sec, -0.12) : mix(sec, [30, 24, 50], 0.18), { flatten: 0.15 }),
    feather: add(gear.theme === 'infernal' || gear.theme === 'shadow' ? mix([60, 40, 80], prim, 0.3) : gear.theme === 'nature' ? [130, 200, 90] : gear.theme === 'frost' ? [210, 240, 255] : mix([252, 250, 244], gemC, 0.12), { contrast: 0.9, flatten: 0.15 }),
    flower: add(luminance(acc) > 0.3 ? acc : mix(acc, [255, 160, 200], 0.6), { flatten: 0.2 }),
    blade: add(t >= 5 ? [228, 236, 248] : t >= 3 ? [200, 212, 228] : t >= 1 ? [176, 184, 196] : [150, 150, 156], { kind: 'metal', spec: true, contrast: 1.3 }),
    grip: add(t >= 3 ? mix(prim, [40, 30, 50], 0.35) : [104, 70, 50], { kind: 'leather', contrast: 0.9 }),
    shaft: add(t >= 4 ? mix(prim, [40, 30, 50], 0.25) : t >= 2 ? [130, 84, 56] : [158, 112, 70], { kind: 'leather' }),
  };
  const out: GearKit = { gear, mats, m };
  per.set(key, out);
  return out;
}
