// Portrait Lab (open /portrait-lab.html?names=Goku,Naruto): the bust painter at
// 220 / 96 / 48 px for real names, and `&demo=1` to sweep every style variant.
// `&rank=S` forces a rank; `&ranks=1` shows each name at every rank E..S.
import { analyzeName } from '@fate/name-engine';
import { HAIR_STYLES, type Appearance, type AppearanceStyle, type NameGenome } from '@fate/shared';
import { renderPortrait } from './portrait';
import type { LookInput } from './character/sheet';
import { rng } from './core/rng';

const DEFAULT = ['Goku', 'Naruto', 'Luffy', 'Messi', 'Thor', 'Zeus', 'Pikachu', 'Tree', 'Banana', 'Sarah', 'Bob', 'Kevin', 'Dragon', 'Shadow', 'Batman', 'Elsa'];
const q = new URLSearchParams(location.search);
const names = (q.get('names')?.split(',').map((s) => s.trim()).filter(Boolean)) ?? DEFAULT;
const sizes = (q.get('sizes')?.split(',').map(Number)) ?? [220, 96, 48];
const root = document.getElementById('root')!;
const lookOf = (g: NameGenome): LookInput => ({ appearance: g.appearance, palette: g.palette, elements: g.elements, rank: g.birthRank, rankPower: g.rankPower, flags: g.flags });

let total = 0, count = 0;
const only = q.get('only')?.split(',');
function card(title: string, sub: string, look: LookInput) {
  if (only && !only.some((o) => title.includes(o))) return;
  const c = document.createElement('div'); c.className = 'card';
  c.innerHTML = `<div><b>${title}</b> <span class="k">${sub}</span></div>`;
  const row = document.createElement('div'); row.className = 'row';
  for (const s of sizes) {
    const t0 = performance.now();
    const cv = renderPortrait(look, s);
    if (s === 160 || s === 220) { total += performance.now() - t0; count++; }
    cv.style.width = `${s}px`; cv.style.height = `${s}px`;
    row.appendChild(cv);
  }
  c.appendChild(row);
  root.appendChild(c);
}

const HV: Record<string, NonNullable<AppearanceStyle['headVariant']>[]> = {
  headband: ['cloth-band', 'plate-band', 'sweatband', 'bandana'],
  hat: ['wizard', 'top', 'cap', 'beret', 'tricorn', 'witch', 'wide', 'beanie', 'chef', 'fedora'],
  crown: ['circlet', 'spiked', 'laurel'],
  helmet: ['visor', 'winged', 'horned', 'open'],
  horns: ['curled', 'antlers', 'straight', 'small'],
  ears: ['cat', 'fox', 'wolf', 'rabbit', 'bear', 'mouse'],
};
const pick = <T,>(R: () => number, xs: readonly T[]) => xs[Math.floor(R() * xs.length) % xs.length];

if (q.get('demo')) {
  const R = rng(+(q.get('seed') ?? 7));
  const base = analyzeName('Kestrel');
  const pals = ['Goku', 'Naruto', 'Elsa', 'Shadow', 'Tree', 'Ember', 'Luna', 'Rex', 'Ivy', 'Storm', 'Coral', 'Onyx'].map((n) => analyzeName(n));
  const mk = (i: number, app: Partial<Appearance>, st: Partial<AppearanceStyle>) => {
    const src = pals[i % pals.length];
    const style: AppearanceStyle = {
      brows: pick(R, ['soft', 'sharp', 'thick', 'angled', 'thin'] as const),
      mark: 'none', facialHair: 'none',
      sleeves: pick(R, ['none', 'short', 'long', 'torn'] as const),
      collar: pick(R, ['none', 'high', 'v', 'fur', 'mantle', 'round'] as const),
      emblem: pick(R, ['none', 'circle', 'star', 'bolt', 'leaf', 'flame', 'wave', 'number', 'sigil', 'crest'] as const),
      wrists: pick(R, ['none', 'wraps', 'bands', 'bracers', 'gloves'] as const),
      feet: 'boots',
      stance: pick(R, ['martial', 'casual', 'regal', 'sneaky', 'feral', 'arcane', 'athletic', 'heavy', 'swagger'] as const),
      hairFx: 'none',
      ...st,
    };
    const appearance: Appearance = { ...src.appearance, eyeStyle: Math.floor(R() * 6), outfit: pick(R, ['robe', 'armor', 'jacket', 'gi', 'cloak', 'vest', 'dress', 'fur', 'apron', 'jersey'] as const), headwear: 'none', accessory: 'none', weapon: 'none', ...app, style };
    return { appearance, palette: src.palette, elements: src.elements, rank: pick(R, ['E', 'D', 'C', 'B', 'A', 'S']), rankPower: 50, flags: [] } as LookInput;
  };
  void base;
  const what = q.get('demo');
  let i = 0;
  if (what === '1' || what === 'hair') HAIR_STYLES.forEach((h, k) => {
    const L = mk(i++, { hairStyle: k }, { hairTint: R() < 0.3 ? pick(R, ['#ff5a3c', '#5ad0ff', '#ffe060', '#c070ff']) : undefined });
    card(h, `${L.appearance.outfit} · eye ${L.appearance.eyeStyle} · ${L.appearance.style!.stance}`, L);
  });
  if (what === '1' || what === 'head') for (const [hw, vs] of Object.entries(HV)) for (const v of vs) {
    const L = mk(i++, { hairStyle: Math.floor(R() * 23), headwear: hw as Appearance['headwear'] }, { headVariant: v });
    card(`${hw}:${v}`, HAIR_STYLES[L.appearance.hairStyle], L);
  }
  if (what === '1' || what === 'head') for (const hw of ['hood', 'halo', 'leaves', 'strawhat'] as const) { const L = mk(i++, { hairStyle: Math.floor(R() * 23), headwear: hw }, {}); card(hw, HAIR_STYLES[L.appearance.hairStyle], L); }
  if (what === '1' || what === 'face') {
    for (const m of ['scar', 'whiskers', 'freckles', 'tattoo', 'stripes', 'gem', 'blush', 'eyepatch'] as const) { const L = mk(i++, { hairStyle: Math.floor(R() * 23) }, { mark: m }); card(`mark:${m}`, L.appearance.style!.stance, L); }
    for (const f of ['stubble', 'goatee', 'full', 'mustache'] as const) { const L = mk(i++, { hairStyle: Math.floor(R() * 23), bodyType: 'broad' }, { facialHair: f }); card(`beard:${f}`, '', L); }
    for (const fx of ['glow', 'float', 'flicker'] as const) { const L = mk(i++, { hairStyle: 12 }, { hairFx: fx, hairTint: '#ffd040' }); card(`fx:${fx}`, '', L); }
    for (let e = 0; e < 6; e++) { const L = mk(i++, { hairStyle: 0, eyeStyle: e }, {}); card(`eye ${e}`, L.appearance.style!.stance, L); }
    for (const st of ['martial', 'casual', 'regal', 'sneaky', 'feral', 'arcane', 'athletic', 'heavy', 'swagger'] as const) { const L = mk(i++, { hairStyle: 1, eyeStyle: 0 }, { stance: st }); card(`stance ${st}`, '', L); }
  }
  if (what === '1' || what === 'kit') {
    for (const a of ['scarf', 'cape', 'wings', 'tail', 'mask', 'belt', 'necklace'] as const) { const L = mk(i++, { hairStyle: Math.floor(R() * 23), accessory: a }, {}); card(`acc:${a}`, L.appearance.outfit, L); }
    for (const w of ['staff', 'sword', 'fists', 'shuriken', 'bow', 'scythe', 'ball', 'pan', 'claws', 'book', 'hammer'] as const) { const L = mk(i++, { hairStyle: Math.floor(R() * 23), weapon: w }, {}); card(`wpn:${w}`, L.appearance.outfit, L); }
    for (const o of ['robe', 'armor', 'jacket', 'gi', 'cloak', 'vest', 'dress', 'fur', 'apron', 'jersey'] as const) { const L = mk(i++, { hairStyle: Math.floor(R() * 23), outfit: o }, {}); card(`outfit:${o}`, `${L.appearance.style!.collar} · ${L.appearance.style!.sleeves}`, L); }
    const pk = analyzeName('Pikachu');
    card('creature: electric mouse', 'bodyTint + mouse ears + blush', { appearance: { ...pk.appearance, hairStyle: 23, headwear: 'ears', style: { brows: 'soft', mark: 'blush', facialHair: 'none', sleeves: 'none', collar: 'none', emblem: 'none', wrists: 'none', feet: 'barefoot', stance: 'casual', headVariant: 'mouse', bodyTint: '#f8d030' } }, palette: { ...pk.palette, hair: '#f8d030' }, elements: ['lightning'], rank: 'S', rankPower: 90 });
    card('creature: fox spirit', 'bodyTint + fox ears', { appearance: { ...pk.appearance, hairStyle: 5, headwear: 'ears', accessory: 'tail', style: { brows: 'soft', mark: 'stripes', facialHair: 'none', sleeves: 'none', collar: 'fur', emblem: 'none', wrists: 'none', feet: 'barefoot', stance: 'feral', headVariant: 'fox', bodyTint: '#f08a3a' } }, palette: { ...pk.palette, hair: '#f08a3a' }, elements: ['fire'], rank: 'A', rankPower: 90 });
  }
} else {
  for (const n of names) {
    const g = analyzeName(n);
    const a = g.appearance;
    const ov: Partial<AppearanceStyle> = {};
    if (q.get('hv')) ov.headVariant = q.get('hv') as AppearanceStyle['headVariant'];
    if (q.get('stance')) ov.stance = q.get('stance') as AppearanceStyle['stance'];
    if (q.get('fx')) ov.hairFx = q.get('fx') as AppearanceStyle['hairFx'];
    if (q.get('tint')) ov.hairTint = '#' + q.get('tint');
    if (q.get('hair') || Object.keys(ov).length) {
      const hi = HAIR_STYLES.indexOf((q.get('hair') ?? '') as never);
      g.appearance = { ...g.appearance, hairStyle: hi >= 0 ? hi : g.appearance.hairStyle, style: { ...(g.appearance.style ?? { brows: 'sharp', mark: 'none', facialHair: 'none', sleeves: 'short', collar: 'v', emblem: 'circle', wrists: 'wraps', feet: 'boots', stance: 'martial' }), ...ov } };
    }
    const rankList = q.get('ranks') === '1' ? ['E', 'D', 'C', 'B', 'A', 'S'] : q.get('rank') ? [q.get('rank')!] : null;
    if (rankList) {
      for (const r of rankList) card(`${g.display} [${r}]`, `${g.archetype} · ${g.elements.join('/')} · ${a.outfit} · ${a.headwear} · ${a.accessory} · ${a.weapon} · ${HAIR_STYLES[a.hairStyle]} · eye ${a.eyeStyle}`, { ...lookOf(g), rank: r });
      continue;
    }
    card(g.display, `${g.birthRank} · ${g.archetype} · ${g.elements.join('/')} · ${a.outfit} · ${a.headwear} · ${a.accessory} · ${a.weapon} · ${HAIR_STYLES[a.hairStyle]} · eye ${a.eyeStyle}`, lookOf(g));
  }
}
const st = document.createElement('div'); st.className = 'stat';
st.textContent = `avg ${(total / Math.max(1, count)).toFixed(1)} ms / large portrait`;
document.body.appendChild(st);
(window as unknown as { __labReady: boolean }).__labReady = true;
// for perf scripts: window.__bench.renderPortrait / analyzeName
(window as unknown as { __bench: unknown }).__bench = { renderPortrait, analyzeName };
