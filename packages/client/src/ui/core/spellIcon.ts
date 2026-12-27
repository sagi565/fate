// The icon of an invented attack is the attack: one run of the spell is recorded in a few
// frames, framed so that it fills the square, and played on a loop.
import { SpellRun, spellById, type Spell } from '@fate/shared';
import { paintArt } from '../../fx/spellArt';

interface Bit { art: string; glow: number; x: number; y: number; w: number; h: number; rot: number; a: number }
interface Film { frames: Bit[][]; best: number; cx: number; cy: number; zoom: number; art: Map<string, HTMLCanvasElement> }
const films = new Map<string, Film | null>();
const N = 40;

function record(spell: Spell): Film | null {
  const all: { bits: Bit[]; score: number }[] = [];
  const target = { x: 130, y: -22 };
  const run = new SpellRun(spell, 7, 0, 0, 1, target, { caster: () => ({ x: 0, y: 0 }), target: () => target, foes: () => [{ id: 't', x: 130, y: 0, w: 34, h: 44 }] });
  for (let k = 0; k < 30 * 3 && !run.done; k++) {
    run.step(k / 30);
    const bits = run.live.filter((c) => c.piece.art[0] !== 'hero' && c.alpha > 0.03 && c.w > 1).map((c) => ({ art: c.piece.art[Math.floor(c.age * 9 + c.i) % c.piece.art.length]!, glow: c.piece.glow, x: c.x, y: c.y, w: c.w, h: c.h, rot: c.rot, a: c.alpha }));
    if (bits.length || all.length) all.push({ bits, score: bits.reduce((s, b) => s + Math.min(2500, b.w * b.h) * b.a, 0) });
  }
  while (all.length && !all[all.length - 1]!.bits.length) all.pop();
  if (!all.length) return null;
  // frame the things themselves, weighted by how much of the picture they are
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const top = Math.max(...all.map((f) => f.score));
  for (const f of all) if (f.score > top * 0.3) for (const b of f.bits) if (b.a > 0.3) { const rx = Math.min(60, b.w / 2), ry = Math.min(60, b.h / 2); x0 = Math.min(x0, b.x - rx); x1 = Math.max(x1, b.x + rx); y0 = Math.min(y0, b.y - ry); y1 = Math.max(y1, b.y + ry); }
  const span = Math.max(34, Math.min(170, Math.max(x1 - x0, y1 - y0)));
  const frames = Array.from({ length: Math.min(N, all.length) }, (_, i) => all[Math.floor((i / Math.min(N, all.length)) * all.length)]!);
  const best = frames.reduce((m, f, i) => (f.score > frames[m]!.score ? i : m), 0);
  return { frames: frames.map((f) => f.bits), best, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, zoom: 1 / span, art: new Map() };
}

function filmOf(id: string): Film | null {
  const spell = spellById(id);
  if (!spell) return null;
  let f = films.get(id);
  if (f === undefined) {
    f = record(spell);
    if (f) for (const a of spell.art) for (const glow of [0, 1]) f.art.set(`${a.id}:${glow}`, paintArt(a, 128, glow, 4));
    if (films.size > 200) films.clear();
    films.set(id, f);
  }
  return f;
}

export const hasFilm = (id: string | undefined): id is string => !!id && !!filmOf(id);

/** Paint into a square of side `S`. t 0..1; `still`: the fullest moment. */
export function drawFilm(g: CanvasRenderingContext2D, id: string, S: number, t: number, still: boolean): void {
  const f = filmOf(id);
  if (!f) return;
  const k = f.zoom * S * 0.92, bits = f.frames[still ? f.best : Math.min(f.frames.length - 1, Math.floor(t * f.frames.length))]!;
  g.save();
  g.translate(S / 2, S / 2); g.scale(k, k); g.translate(-f.cx, -f.cy);
  for (const b of bits) {
    const img = f.art.get(`${b.art}:${b.glow > 0.5 ? 1 : 0}`);
    if (!img) continue;
    g.save(); g.globalAlpha *= b.a; g.translate(b.x, b.y); g.rotate(b.rot); g.scale((b.w / 100) * 1.28, (b.h / 100) * 1.28);
    g.drawImage(img, -50, -50, 100, 100); g.restore();
  }
  g.restore();
}
