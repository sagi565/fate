// From card data to a finished picture without stopping the game: the figure is painted in the art
// workers, fonts are awaited, and the drawing itself takes a breath between its steps.
import type { CharacterLook } from '../../contracts';
import { lookSeed, planCharacterSheet, renderPose } from '../../art/character/sheet';
import { FRAME_H, FRAME_W } from '../../art/character/draw';
import { paintInWorkers } from '../../art/paintPool';
import { glyphUrl } from '../core/icons';
import type { CardAttack, CardData } from './data';
import { CARD_H, CARD_W, cardSteps, type CardArt, type Figure } from './draw';

/** Texels per art unit: the figure stands ~700 px tall on the card. */
const RES = 18;
const FONTS = ['900 100px Cinzel', '500 30px Fredoka', '600 30px Fredoka', '700 30px Fredoka', '700 30px Nunito'];

const breath = () => new Promise<void>((r) => {
  // a hidden tab gets no animation frames
  const t = setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r, 0); });
});

async function fontsReady(): Promise<void> {
  if (!document.fonts) return;
  const all = Promise.all(FONTS.map((f) => document.fonts.load(f, 'AaWw09'))).then(() => document.fonts.ready);
  await Promise.race([all, new Promise((r) => setTimeout(r, 4000))]).catch(() => { /* fall back to system fonts */ });
}

function paintedBox(c: HTMLCanvasElement): Figure['box'] {
  const k = 6, w = Math.floor(c.width / k), h = Math.floor(c.height / k);
  const s = document.createElement('canvas'); s.width = w; s.height = h;
  const g = s.getContext('2d', { willReadFrequently: true })!; g.drawImage(c, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 60) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < x0) return { x: 0, y: 0, w: c.width, h: c.height };
  const x = Math.max(0, x0 - 1) * k, y = Math.max(0, y0 - 1) * k;
  return { x, y, w: Math.min(c.width, (x1 + 2) * k) - x, h: Math.min(c.height, (y1 + 1) * k) - y };
}

function paintFigure(look: CharacterLook): Promise<Figure> {
  const plan = planCharacterSheet(look), first = plan.anims.idle.start;
  const c = document.createElement('canvas'); c.width = FRAME_W * RES; c.height = FRAME_H * RES;
  const g = c.getContext('2d')!;
  const done = () => ({ canvas: c, box: paintedBox(c) });
  const here = () => { g.drawImage(renderPose(plan.kit, look, plan.poses[first].pose, plan.seed, RES), 0, 0); };
  return new Promise((resolve, reject) => {
    let settled = false;
    const settle = (paint: () => void) => { if (settled) return; settled = true; clearTimeout(late); try { paint(); resolve(done()); } catch (e) { reject(e); } };
    // a crowded map can keep the workers busy for a while: then one frame is painted right here
    const late = setTimeout(() => settle(here), 5000);
    const taken = paintInWorkers({
      key: `card|${lookSeed(look)}|${RES}`, src: { look }, K: RES, frames: [first], core: 1,
      onFrame: (_i, bmp) => settle(() => g.drawImage(bmp, 0, 0)), onFail: () => settle(here), alive: () => !settled,
    });
    if (!taken) settle(here);
  });
}

async function glyphOf(a: CardAttack): Promise<HTMLImageElement | null> {
  try { const i = new Image(); i.src = glyphUrl(a.glyph, { primary: a.color, secondary: a.color2 }); await i.decode(); return i; } catch { return null; }
}

const cache = new Map<string, Promise<HTMLCanvasElement>>();
/** The finished 1080x1920 card. The last few stay ready, so opening one again is instant. */
export function renderCard(d: CardData): Promise<HTMLCanvasElement> {
  const key = JSON.stringify(d);
  let p = cache.get(key);
  if (p) return p;
  p = (async () => {
    const [figure, glyphs] = await Promise.all([
      paintFigure(d.look).catch((e) => { console.warn('[card] figure', e); return null; }),
      Promise.all(d.attacks.map(glyphOf)), fontsReady(),
    ]);
    const c = document.createElement('canvas'); c.width = CARD_W; c.height = CARD_H;
    const g = c.getContext('2d', { alpha: false })!;
    for (const s of cardSteps(g, d, { figure, glyphs } as CardArt)) { s(); await breath(); }
    return c;
  })();
  cache.set(key, p);
  p.catch(() => cache.delete(key));
  if (cache.size > 4) cache.delete(cache.keys().next().value!);
  return p;
}

export const toPng = (c: HTMLCanvasElement): Promise<Blob> =>
  new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/png'));
