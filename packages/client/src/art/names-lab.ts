// Names Lab (open /names-lab.html?names=Goku,Naruto): what a name looks like and
// how it fights — portrait, idle/attack/cast frames and the forged skills.
// Visual QA for character design and skill variety. Overrides (per row, "|"-separated):
// rank=E|D|C|B|A|S, outfit=, weapon=, hw=, hv=, acc=, body=, stance=, s.<style field>=.
import { analyzeName } from '@fate/name-engine';
import { forgeJob, neutralDeeds } from '@fate/skill-forge';
import type { NameGenome, SkillDef } from '@fate/shared';
import { renderPortrait } from './portrait';
import { LookInput, renderPose, lookSeed } from './character/sheet';
import { makeKit } from './character/kit';
import { buildAnims, POSE_ANIMS } from './character/pose';
import { hashStr, rng } from './core/rng';
import { HAIR_STYLES } from '@fate/shared';
import type { Appearance, AppearanceStyle } from '@fate/shared';
import { HEAD_VARIANTS } from './character/style';
import { resOf } from './core/res';

const DEFAULT = ['Goku', 'Naruto', 'Luffy', 'Messi', 'Thor', 'Zeus', 'Pikachu', 'Tree', 'Banana', 'Sarah', 'Bob', 'Kevin', 'Dragon', 'Shadow', 'Batman', 'Elsa'];
const q = new URLSearchParams(location.search);
const names = (q.get('names')?.split(',').map((s) => s.trim()).filter(Boolean)) ?? DEFAULT;
const root = document.getElementById('root')!;
const ZOOM = Number(q.get('zoom') ?? 3);
const DEMO = q.get('demo') === '1';
const SHOW_POSES = q.get('poses') !== '0';
const ONLY = q.get('only'); // e.g. only=sprite hides portrait + skills

/** demo=1: random design-v2 detail per row so every variant gets seen. */
function demoStyle(app: Appearance, i: number): Appearance {
  const R = rng(0x5eed + i * 977 + Number(q.get('seed') ?? 0));
  const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(R() * xs.length) % xs.length];
  const hex = () => '#' + Math.floor(R() * 0xffffff).toString(16).padStart(6, '0');
  const headwear = pick(['headband', 'hat', 'crown', 'helmet', 'horns', 'ears', 'none', 'hood', 'halo'] as const);
  const hvList = HEAD_VARIANTS[headwear];
  const style: AppearanceStyle = {
    hairTint: R() < 0.5 ? hex() : undefined,
    hairFx: pick(['none', 'none', 'glow', 'float', 'flicker'] as const),
    brows: pick(['soft', 'sharp', 'thick', 'angled', 'thin'] as const),
    eyeColor: R() < 0.7 ? hex() : undefined,
    mark: pick(['none', 'scar', 'whiskers', 'freckles', 'tattoo', 'stripes', 'gem', 'blush', 'eyepatch'] as const),
    facialHair: pick(['none', 'none', 'stubble', 'goatee', 'full', 'mustache'] as const),
    headVariant: hvList ? pick(hvList) : undefined,
    sleeves: pick(['none', 'short', 'long', 'torn'] as const),
    collar: pick(['none', 'high', 'v', 'fur', 'mantle', 'round'] as const),
    trim: hex(),
    emblem: pick(['none', 'circle', 'star', 'bolt', 'leaf', 'flame', 'wave', 'number', 'sigil', 'crest'] as const),
    wrists: pick(['none', 'wraps', 'bands', 'bracers', 'gloves'] as const),
    feet: pick(['shoes', 'boots', 'sandals', 'barefoot', 'cleats', 'greaves'] as const),
    stance: pick(['martial', 'casual', 'regal', 'sneaky', 'feral', 'arcane', 'athletic', 'heavy', 'swagger'] as const),
    bodyTint: R() < 0.15 ? hex() : undefined,
  };
  return {
    ...app, headwear,
    hairStyle: q.get('hair') ? Number(q.get('hair')) : q.get('hairseq') ? i % HAIR_STYLES.length : (i * 5 + Math.floor(R() * 3)) % HAIR_STYLES.length,
    outfit: pick(['robe', 'armor', 'jacket', 'gi', 'cloak', 'vest', 'dress', 'fur', 'apron', 'jersey'] as const),
    accessory: pick(['none', 'scarf', 'cape', 'wings', 'tail', 'mask', 'belt', 'necklace'] as const),
    style,
  };
}

function scaled(src: HTMLCanvasElement, s: number, cls = ''): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const k = resOf(src);
  c.width = Math.round((src.width / k) * s); c.height = Math.round((src.height / k) * s); c.className = cls;
  const x = c.getContext('2d')!; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

export function lookOf(g: NameGenome): LookInput {
  return { appearance: g.appearance, palette: g.palette, elements: g.elements, rank: g.birthRank, rankPower: g.rankPower, flags: g.flags };
}

function skillsOf(g: NameGenome): SkillDef[] {
  const a = forgeJob({ genome: g, jobIndex: 0, rank: g.birthRank, rankPower: g.rankPower, level: 1, deeds: neutralDeeds() } as never);
  const b = forgeJob({ genome: g, jobIndex: 1, rank: g.birthRank, rankPower: g.rankPower, level: 10, deeds: neutralDeeds(), previousSkills: a.newSkills } as never);
  return [...a.newSkills, ...b.newSkills];
}

/** rank=E|D|C|B|A|S: per-row birth rank override (view one look across all ranks). */
function applyRank(g: NameGenome, i: number) {
  const l = q.get('rank')?.split('|');
  if (l) (g as unknown as { birthRank: string }).birthRank = l[i % l.length];
}

/** QA overrides: hw, hv, outfit, acc, weapon, stance, rank, plus any style field as s.<field>=value. */
function applyOverrides(a: Appearance, i: number) {
  const list = (k: string) => q.get(k)?.split('|');
  const at = (k: string) => { const l = list(k); return l ? l[i % l.length] : undefined; };
  const m = a as unknown as Record<string, unknown>;
  if (at('hw')) m.headwear = at('hw');
  if (at('outfit')) m.outfit = at('outfit');
  if (at('acc')) m.accessory = at('acc');
  if (at('weapon')) m.weapon = at('weapon');
  if (at('body')) m.bodyType = at('body');
  const st: Record<string, unknown> = { ...(a.style ?? {}) };
  let touched = false;
  for (const [k] of q.entries()) if (k.startsWith('s.')) { st[k.slice(2)] = at(k); touched = true; }
  if (at('hv')) { st.headVariant = at('hv'); touched = true; }
  if (at('stance')) { st.stance = at('stance'); touched = true; }
  if (touched) a.style = st as unknown as AppearanceStyle;
}
const GRID = q.get('grid') === '1';
const gridEl = document.createElement('div');
if (GRID) { gridEl.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px'; root.appendChild(gridEl); }
const ANIM = q.get('anim') ?? 'idle';
if (q.get('strip') === '1') { gridEl.style.flexDirection = 'column'; gridEl.style.flexWrap = 'nowrap'; gridEl.style.alignItems = 'flex-start'; }
const FRAME = Number(q.get('frame') ?? 0);
names.forEach((n, ni) => {
  if (GRID) {
    const g0 = analyzeName(n);
    if (DEMO) g0.appearance = demoStyle(g0.appearance, ni);
    if (q.get('hair') && !DEMO) { const hl = q.get('hair')!.split('|'); g0.appearance = { ...g0.appearance, hairStyle: Number(hl[ni % hl.length]) }; }
    if (q.get('hairseq') && !DEMO) g0.appearance = { ...g0.appearance, hairStyle: ni % HAIR_STYLES.length };
    applyOverrides(g0.appearance, ni);
    applyRank(g0, ni);
    const L0 = lookOf(g0);
    const sd = lookSeed(L0); const se = hashStr(sd);
    const k0 = makeKit(L0.appearance, L0.palette, L0.elements, sd);
    const an = buildAnims(L0.appearance, se % 3) as unknown as Record<string, { frames: unknown[] }>;
    const fr = (an[ANIM] ?? an.idle).frames;
    let cv: HTMLCanvasElement;
    if (q.get('strip') === '1') {
      // every frame of the anim side by side
      cv = document.createElement('canvas'); cv.className = 'stage';
      cv.width = 48 * ZOOM * fr.length; cv.height = 64 * ZOOM;
      const cx = cv.getContext('2d')!;
      fr.forEach((p, i) => cx.drawImage(scaled(renderPose(k0, L0, p as never, se, Math.min(8, ZOOM)), ZOOM), i * 48 * ZOOM, 0));
    } else cv = scaled(renderPose(k0, L0, fr[Math.min(FRAME, fr.length - 1)] as never, se, Math.min(8, ZOOM)), ZOOM, 'stage');
    const box = document.createElement('div'); box.style.cssText = 'display:flex;flex-direction:column;font-size:10px;color:#bbb';
    cv.style.flexShrink = '0'; box.style.flexShrink = '0';
    box.appendChild(cv);
    const a0 = g0.appearance;
    box.appendChild(Object.assign(document.createElement('div'), { textContent: `${n} ${g0.birthRank} · ${HAIR_STYLES[a0.hairStyle % HAIR_STYLES.length]} · ${a0.headwear}${a0.style?.headVariant ? ':' + a0.style.headVariant : ''} · ${a0.style?.stance ?? ''}` }));
    gridEl.appendChild(box);
    return;
  }
  const g = analyzeName(n);
  if (DEMO) g.appearance = demoStyle(g.appearance, ni);
  if (q.get('hair') && !DEMO) g.appearance = { ...g.appearance, hairStyle: Number(q.get('hair')) };
  applyOverrides(g.appearance, ni);
  applyRank(g, ni);
  const look = lookOf(g);
  const row = document.createElement('div'); row.className = 'name';
  const meta = document.createElement('div'); meta.className = 'meta';
  const a = g.appearance;
  const sty = a.style ? Object.entries(a.style).filter(([, v]) => v !== undefined && v !== 'none').map(([k, v]) => `${k}:${v}`).join(' · ') : '';
  meta.innerHTML = `<b>${g.display}</b> <span class="k">${g.birthRank} · ${g.archetype}</span><div class="k">${g.elements.join(' / ')}</div><div class="k">${g.concept}</div><div class="k">${a.outfit} · ${a.headwear} · ${a.accessory} · ${a.weapon} · hair ${a.hairStyle} ${HAIR_STYLES[a.hairStyle % HAIR_STYLES.length]}</div><div class="k">${sty}</div>`;
  row.appendChild(meta);
  if (ONLY !== 'sprite') row.appendChild(renderPortrait(look, 160));
  const seedStr = lookSeed(look); const seed = hashStr(seedStr);
  const kit = makeKit(look.appearance, look.palette, look.elements, seedStr);
  const anims = buildAnims(look.appearance, seed % 3);
  const stage = document.createElement('canvas'); stage.className = 'stage';
  const S = ZOOM, W = 48 * S;
  const frames = [anims.idle.frames[0], anims.walk.frames[1], anims.attack.frames[Math.min(2, anims.attack.frames.length - 1)], anims.cast.frames[Math.min(3, anims.cast.frames.length - 1)]];
  stage.width = W * frames.length; stage.height = 64 * S;
  const sx = stage.getContext('2d')!;
  frames.forEach((p, i) => sx.drawImage(scaled(renderPose(kit, look, p, seed, Math.min(8, Math.max(3, S))), S), i * W, 0));
  const col = document.createElement('div'); col.style.display = 'flex'; col.style.flexDirection = 'column'; col.style.gap = '4px'; col.style.alignItems = 'flex-start';
  col.appendChild(stage);
  if (SHOW_POSES) {
    // one key frame of every skill-pose anim (pose:<id>), the impact frame
    const ps = POSE_ANIMS.map((k) => { const f = anims[k].frames; return { k, p: f[Math.min(f.length - 2, k === 'pose:slam' || k === 'pose:kick' || k === 'pose:spin' ? 2 : 1)] }; });
    const s2 = Math.max(2, Math.round(S * 0.66)), W2 = 48 * s2;
    const strip = document.createElement('canvas'); strip.className = 'stage';
    strip.width = W2 * ps.length; strip.height = 64 * s2;
    const x2 = strip.getContext('2d')!;
    ps.forEach(({ k, p }, i) => { x2.drawImage(scaled(renderPose(kit, look, p, seed), s2), i * W2, 0); x2.fillStyle = '#fff'; x2.font = '10px system-ui'; x2.fillText(k.slice(5), i * W2 + 3, 11); });
    col.appendChild(strip);
  }
  row.appendChild(col);
  const sk = document.createElement('div'); sk.className = 'skills';
  for (const s of skillsOf(g)) {
    const d = document.createElement('div');
    d.textContent = `${s.name} — ${s.components.map((c) => `${c.type}:${'visual' in c ? c.visual : ''}`).join(',')} — ${s.description}`;
    sk.appendChild(d);
  }
  if (ONLY !== 'sprite') row.appendChild(sk);
  root.appendChild(row);
});
(window as unknown as { __labReady: boolean }).__labReady = true;
