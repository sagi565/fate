// The Fate Card: 1080x1920, one sentence you can read across a room. "I got [S]. What are you?"
// Pure drawing on a 2D context at any scale. The figure and the glyphs are painted beforehand (render.ts).
//
// Apps cover the edges of a 9:16 post: captions the bottom ~15%, buttons the right edge from the middle down.
// So everything that matters ends at y = 1632 and x = 968; below that there is only the wordmark.
import { GAME_NAME, GAME_TAGLINE, RANK_INDEX } from '@fate/shared';
import type { CardAttack, CardData } from './data';
import { GAME_ADDRESS, RANK_CALL, factsLine } from './data';
import { BODY, CARD_H, CARD_W, INK, LABEL, TITLE, darken, fit, glow, hexOr, lighten, linear, mix, put, readable, rgba, rng, spacing, sparkle, wrap, type G } from './paint';
import { HORIZON, moodOf, paintGround, paintRays, paintScenery, paintSky, paintWeather } from './sky';
import { letterLight, paintHonours, paintLetter, paintTrophy } from './letter';

export { CARD_W, CARD_H };

export interface Figure { canvas: HTMLCanvasElement; /** the painted part, in canvas pixels */ box: { x: number; y: number; w: number; h: number } }
export interface CardArt { figure: Figure | null; /** one per attack */ glyphs: (CanvasImageSource | null)[] }

const LETTER = { x: 350, y: 532, cap: 556, w: 500 };
const SAFE_L = 106, SAFE_R = 968, MID = (SAFE_L + SAFE_R) / 2;

/** Text with a dark contour, readable on any sky. */
function inked(g: G, t: string, fill: string | CanvasGradient, line: number, ink = INK): void {
  g.lineJoin = 'round'; g.miterLimit = 2; g.lineWidth = line; g.strokeStyle = ink; g.strokeText(t, 0, 0); g.fillStyle = fill; g.fillText(t, 0, 0);
}

function headline(g: G, d: CardData): void {
  const pale = lighten(letterLight(d.rank), 0.55);
  spacing(g, 6);
  const f = fit(g, 'I got', (s) => `900 ${s}px ${TITLE}`, 92, 60, 420);
  put(g, f, SAFE_L - 14, 196, 'left', (t) => inked(g, t, '#ffffff', 18));
  spacing(g, 0);
  const call = RANK_CALL[d.rank];
  g.font = `700 74px ${LABEL}`;
  let size = 74, lines: string[] | null = null;
  for (; size >= 40 && !lines; size -= 4) { g.font = `700 ${size}px ${LABEL}`; lines = wrap(g, call, 355, 3); }
  if (lines && lines.length > 2) { size = Math.min(size, 62); g.font = `700 ${size}px ${LABEL}`; } // three lines stay clear of the name
  (lines ?? [call]).forEach((l, i, all) => put(g, { text: l, size, sx: 1, width: 0 }, SAFE_L - 14, (all.length > 2 ? 928 : 922) + (i - (all.length - 1) / 2) * (size * 1.08) + size * 0.4, 'left', (t) => inked(g, t, pale, 15)));
}

function figure(g: G, d: CardData, art: CardArt, scale: number): void {
  const ri = RANK_INDEX[d.rank], light = hexOr(d.look.palette.glow, '#ffffff');
  const cx = 716, feet = HORIZON + 6;
  // the light it stands in
  glow(g, cx, feet, 400, mix(light, letterLight(d.rank), 0.5), 0.55 + ri * 0.07, 0.2);
  g.fillStyle = rgba(INK, 0.5); g.beginPath(); g.ellipse(cx, feet - 6, 190, 24, 0, 0, 7); g.fill();
  if (!art.figure) return;
  const { canvas, box } = art.figure;
  const k = Math.min(676 / box.h, 600 / box.w);
  const w = box.w * k, h = box.h * k, x = Math.min(1040 - w, Math.max(430, cx - w / 2)), y = feet - h;
  // a halo in the rank's light parts the character from the letter behind it
  g.save(); g.shadowColor = rgba(ri >= 4 ? '#fff3c8' : mix(light, '#ffffff', 0.4), 0.55 + ri * 0.08); g.shadowBlur = (26 + ri * 9) * scale;
  g.drawImage(canvas, box.x, box.y, box.w, box.h, x, y, w, h);
  g.shadowColor = rgba(INK, 0.8); g.shadowBlur = 14 * scale; g.shadowOffsetX = -6 * scale; g.shadowOffsetY = 6 * scale;
  g.drawImage(canvas, box.x, box.y, box.w, box.h, x, y, w, h); g.restore();
}

function nameplate(g: G, d: CardData): void {
  const light = readable(hexOr(d.look.palette.glow, '#ffffff'), 0.7), rc = readable(letterLight(d.rank), 0.6);
  spacing(g, 2);
  const f = fit(g, d.name, (s) => `900 ${s}px ${TITLE}`, 176, 40, SAFE_R - SAFE_L, 0.8);
  // Q and J reach below the line: such a name stands a little higher
  const cap = f.size * 0.7, tail = Math.max(0, g.measureText(f.text).actualBoundingBoxDescent - f.size * 0.06);
  const y = Math.min(1062 + cap + (123 - cap) * 0.5, 1204 - tail);
  put(g, f, MID, y, 'center', (t) => {
    g.save(); g.translate(0, f.size * 0.045); inked(g, t, INK, f.size * 0.17); g.restore();
    inked(g, t, linear(g, 0, -cap, 0, 0, [[0, '#ffffff'], [0.5, mix('#ffffff', light, 0.35)], [1, light]]), f.size * 0.11);
  });
  spacing(g, 3);
  const facts = fit(g, factsLine(d).toUpperCase(), (s) => `600 ${s}px ${LABEL}`, 31, 20, SAFE_R - SAFE_L);
  put(g, facts, MID, 1241, 'center', (t) => { g.fillStyle = rc; g.fillText(t, 0, 0); });
  spacing(g, 0);
}

function attackRow(g: G, a: CardAttack, glyph: CanvasImageSource | null, y: number, h: number): void {
  const x = SAFE_L, w = SAFE_R - SAFE_L, c = readable(hexOr(a.color, '#c9c4d6'), 0.5), s = h * 0.2;
  g.save();
  // a blade of the skill's colour that fades out to the right
  g.beginPath(); g.moveTo(x + s, y); g.lineTo(x + w, y); g.lineTo(x + w - s, y + h); g.lineTo(x, y + h); g.closePath();
  g.fillStyle = linear(g, x, 0, x + w, 0, [[0, rgba(darken(c, 0.25), 0.85)], [0.45, rgba(darken(c, 0.5), 0.5)], [1, rgba(darken(c, 0.6), 0.12)]]); g.fill();
  g.fillStyle = linear(g, x, 0, x + w, 0, [[0, rgba(lighten(c, 0.4), 0.9)], [1, rgba(c, 0)]]); g.fillRect(x + s, y, w - s, 3);
  g.restore();
  glow(g, x + h * 0.62, y + h / 2, h * 0.72, lighten(c, 0.2), 0.6);
  const i = h * 0.94;
  if (glyph) g.drawImage(glyph, x + h * 0.62 - i / 2, y + h / 2 - i / 2, i, i);
  const tx = x + h * 1.3, tw = SAFE_R - tx - 26;
  const big = h * 0.46, small = h * 0.33;
  put(g, fit(g, a.name, (z) => `700 ${z}px ${LABEL}`, big, big * 0.7, tw), tx, y + h * 0.47, 'left', (t) => inked(g, t, '#ffffff', 7, rgba(INK, 0.6)));
  put(g, fit(g, a.line, (z) => `700 ${z}px ${BODY}`, small, small * 0.82, tw), tx, y + h * 0.83, 'left', (t) => { g.fillStyle = mix(readable(c, 0.75), '#ffffff', 0.45); g.fillText(t, 0, 0); });
}

function details(g: G, d: CardData, art: CardArt): void {
  const quote = d.concept ? `“${d.concept}”` : d.title;
  const n = Math.min(3, d.attacks.length);
  if (!n) { // no attacks known here: what the name means gets the room
    let size = 66, lines: string[] | null = null;
    for (; size > 34 && !lines; size -= 4) { g.font = `italic 700 ${size}px ${BODY}`; lines = wrap(g, quote, SAFE_R - SAFE_L - 40, 3); }
    g.font = `italic 700 ${size + 4}px ${BODY}`;
    (lines ?? [fit(g, quote, (s) => `italic 700 ${s}px ${BODY}`, 38, 30, SAFE_R - SAFE_L).text]).forEach((l, i, all) => put(g, { text: l, size, sx: 1, width: 0 }, MID, 1420 + (i - (all.length - 1) / 2) * size * 1.25, 'center', (t) => { g.fillStyle = '#fff6e2'; g.fillText(t, 0, 0); }));
    if (d.concept && d.title) put(g, fit(g, d.title, (s) => `600 ${s}px ${LABEL}`, 38, 26, SAFE_R - SAFE_L), MID, 1560, 'center', (t) => { g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(t, 0, 0); });
    return;
  }
  put(g, fit(g, quote, (s) => `italic 700 ${s}px ${BODY}`, 38, 28, SAFE_R - SAFE_L), MID, 1287, 'center', (t) => { g.fillStyle = '#fff6e2'; g.fillText(t, 0, 0); });
  const top = 1311, room = 250, gap = n === 3 ? 8 : 14, h = Math.min(114, (room - gap * (n - 1)) / n), y0 = top + (room - (h * n + gap * (n - 1))) / 2;
  d.attacks.slice(0, n).forEach((a, i) => attackRow(g, a, art.glyphs[i] ?? null, y0 + i * (h + gap), h));
}

function footer(g: G, d: CardData): void {
  const rc = readable(letterLight(d.rank), 0.65);
  g.font = `600 36px ${LABEL}`;
  const a = 'Type your name at ', w1 = g.measureText(a).width;
  g.font = `700 40px ${LABEL}`;
  const w2 = g.measureText(GAME_ADDRESS).width, x = MID - (w1 + w2) / 2;
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#ffffff'; g.fillText(GAME_ADDRESS, x + w1, 1614);
  g.fillStyle = rc; g.fillRect(x + w1, 1624, w2, 4);
  g.font = `600 36px ${LABEL}`; g.fillStyle = 'rgba(255,255,255,.78)'; g.fillText(a, x, 1614);
  // below the line apps may cover: the wordmark, nothing anyone needs
  spacing(g, 16);
  put(g, fit(g, GAME_NAME.toUpperCase(), (s) => `900 ${s}px ${TITLE}`, 74, 40, 760), MID + 8, 1770, 'center', (t) => { g.fillStyle = linear(g, 0, -52, 0, 0, [[0, '#fff3c8'], [0.55, '#e8b860'], [1, '#a8702c']]); g.fillText(t, 0, 0); });
  spacing(g, 3);
  put(g, fit(g, `${GAME_TAGLINE}  ·  18+`, (s) => `500 ${s}px ${LABEL}`, 30, 20, 760), MID, 1822, 'center', (t) => { g.fillStyle = 'rgba(255,255,255,.6)'; g.fillText(t, 0, 0); });
  spacing(g, 0);
}

/** The card in order, cut into steps so the caller may breathe between them. */
export function cardSteps(g: G, d: CardData, art: CardArt, scale = 1): (() => void)[] {
  const p = d.look.palette, L = LETTER;
  const m = moodOf(d.look.elements, hexOr(p.primary, '#6a5a8a'), hexOr(p.glow, '#ffffff'), d.rank);
  const R = rng(`${d.name}|${d.rank}`);
  const step = (f: () => void) => () => { g.save(); g.setTransform(scale, 0, 0, scale, 0, 0); g.imageSmoothingQuality = 'high'; f(); g.restore(); };
  return [
    step(() => { paintSky(g, m); paintRays(g, L.x, L.y, d.rank, lighten(letterLight(d.rank), 0.3)); }),
    step(() => { paintScenery(g, m, R); paintWeather(g, m, d.rank, R, false); }),
    step(() => {
      // the letter's corner of the sky is always dark enough to carry it
      glow(g, L.x, L.y, 640, m.top, 0.5);
      paintHonours(g, d.rank, L.x, L.y, L.cap); paintLetter(g, d.rank, L.x, L.y, L.cap, L.w, scale); paintTrophy(g, d.rank, L.x, L.y, L.cap);
    }),
    step(() => { paintGround(g, m, letterLight(d.rank)); figure(g, d, art, scale); paintWeather(g, m, d.rank, R, true); }),
    step(() => { headline(g, d); nameplate(g, d); details(g, d, art); footer(g, d); if (d.rank === 'S') sparkle(g, 936, 1076, 40, '#ffe680', 0.9); }),
  ];
}
export function drawFateCard(g: G, d: CardData, art: CardArt, scale = 1): void { for (const s of cardSteps(g, d, art, scale)) s(); }
