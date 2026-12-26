// The world behind the character: a sky from the name's own element and colours, its light, its weather.
import type { Rank } from '@fate/shared';
import { RANK_INDEX } from '@fate/shared';
import { CARD_H, CARD_W, INK, boltPath, darken, glow, hexToRgb, layer, lighten, linear, mix, poly, rgba, sparkle, starPath, type G, type Pt, type Rng } from './paint';

/** top, middle, horizon */
const SKY: Record<string, [string, string, string]> = {
  fire: ['#1c0610', '#8a1f1a', '#ff9a3c'], water: ['#04132f', '#0c5688', '#54d6e0'], earth: ['#1e1210', '#7a4a26', '#eab766'],
  wind: ['#0a2338', '#1f7f8c', '#c2f5d2'], lightning: ['#0d0828', '#40289a', '#a78bff'], ice: ['#081a40', '#2f74ba', '#d2f6ff'],
  light: ['#2c1540', '#b85c6e', '#ffe2a2'], dark: ['#080512', '#33165c', '#9a4fae'], nature: ['#062018', '#1f6b3a', '#c4e86a'],
  void: ['#07030f', '#4a0f70', '#f050c4'], metal: ['#0d131c', '#42546c', '#c4d4e2'], spirit: ['#170a30', '#74389a', '#ffb4dc'],
};
export const HORIZON = 1052;
const TAU = Math.PI * 2;

export interface Mood { top: string; mid: string; low: string; glow: string; element: string; second: string | null }
export function moodOf(elements: string[], primary: string, glowC: string, rank: Rank): Mood {
  const els = elements.filter((e) => SKY[e]);
  // a name with no element paints the sky in its own colour
  const base = els[0] ? SKY[els[0]] : [mix(darken(primary, 0.8), '#0a0a24', 0.5), mix(darken(primary, 0.3), '#40508a', 0.35), lighten(primary, 0.55)] as const;
  const grey = rank === 'E' ? 0.22 : 0;
  // opposite colours mix to mud: those names only get a touch of their own
  const own = (c: string, t: number) => { const o = mix(c, primary, t); return chroma(o) < chroma(c) * 0.72 ? mix(c, primary, t * 0.25) : o; };
  const tone = (c: string, t: number) => mix(own(c, t), '#7c7f96', grey);
  return {
    top: base[0], mid: tone(base[1], 0.34), low: mix(tone(base[2], 0.2), els[1] ? SKY[els[1]][2] : base[2], 0.3),
    glow: mix(glowC, base[2], 0.45), element: els[0] ?? 'none', second: els[1] ?? null,
  };
}

const chroma = (c: string) => { const [r, g, b] = hexToRgb(c); return Math.max(r, g, b) - Math.min(r, g, b); };

export function paintSky(g: G, m: Mood): void {
  g.fillStyle = linear(g, 0, 0, 0, HORIZON + 40, [[0, m.top], [0.5, m.mid], [0.86, mix(m.mid, m.low, 0.6)], [1, m.low]]);
  g.fillRect(0, 0, CARD_W, CARD_H);
  glow(g, 690, 900, 760, m.low, 0.75, 0.8);
  glow(g, 690, 860, 420, lighten(m.glow, 0.3), chroma(m.glow) > 20 ? 0.55 : 0.4);
}

/** Beams from behind the letter: a hint for the low ranks, a sunburst for S. */
export function paintRays(g: G, x: number, y: number, rank: Rank, color: string): void {
  const ri = RANK_INDEX[rank];
  if (!ri) return;
  const n = 10 + ri * 3, a = [0, 0.07, 0.1, 0.15, 0.24, 0.36][ri];
  const { c, g: l } = layer(CARD_W, HORIZON + 260, 0.5);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU + 0.11, w = (TAU / n) * (i % 2 ? 0.16 : 0.27);
    l.fillStyle = rgba(color, i % 2 ? a * 0.6 : a);
    poly(l, [[x, y], [x + Math.cos(ang - w) * 1900, y + Math.sin(ang - w) * 1900], [x + Math.cos(ang + w) * 1900, y + Math.sin(ang + w) * 1900]]); l.fill();
  }
  // the beams thin out with distance
  const f = l.createRadialGradient(x, y, 60, x, y, 1150);
  f.addColorStop(0, '#000'); f.addColorStop(0.5, 'rgba(0,0,0,.55)'); f.addColorStop(1, 'rgba(0,0,0,0)');
  l.globalCompositeOperation = 'destination-in'; l.fillStyle = f; l.fillRect(0, 0, CARD_W, HORIZON + 260);
  g.save(); g.globalCompositeOperation = 'lighter'; g.drawImage(c, 0, 0, CARD_W, HORIZON + 260); g.restore();
}

// ---- far scenery ------------------------------------------------------------
function ridge(g: G, R: Rng, y: number, amp: number, step: number, color: string, sharp: boolean): void {
  const pts: Pt[] = [[-60, CARD_H]];
  for (let x = -60; x <= CARD_W + 60; x += step * (0.7 + R() * 0.6)) pts.push([x, y - R() * amp - (pts.length % 2 ? amp * 0.5 : 0)]);
  pts.push([CARD_W + 80, y], [CARD_W + 80, CARD_H]);
  g.fillStyle = color; g.beginPath(); g.moveTo(...pts[0]);
  if (sharp) pts.slice(1).forEach((p) => g.lineTo(...p));
  else for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
  g.lineTo(CARD_W + 80, CARD_H); g.closePath(); g.fill();
}
function cloud(g: G, R: Rng, x: number, y: number, w: number, color: string, a: number): void {
  g.save(); g.fillStyle = rgba(color, a); g.beginPath();
  for (let i = 0; i < 7; i++) { const t = i / 6, r = w * (0.09 + 0.11 * Math.sin(t * Math.PI)) * (0.8 + R() * 0.5); g.moveTo(x + (t - 0.5) * w + r, y); g.arc(x + (t - 0.5) * w, y - r * 0.4, r, 0, TAU); }
  g.roundRect(x - w / 2, y - w * 0.04, w, w * 0.1, w * 0.05); g.fill(); g.restore();
}

export function paintScenery(g: G, m: Mood, R: Rng): void {
  const far = mix(m.mid, m.low, 0.35), near = mix(m.top, m.mid, 0.55);
  const lite = lighten(m.low, 0.45);
  switch (m.element) {
    case 'fire':
      ridge(g, R, 1030, 190, 210, rgba(far, 0.6), true); ridge(g, R, 1090, 110, 130, near, true);
      for (let i = 0; i < 9; i++) { // tongues of flame along the horizon
        const x = i * 135 + R() * 60 - 40, h = 150 + R() * 210, w = 50 + R() * 40;
        g.fillStyle = linear(g, x, HORIZON + 40, x, HORIZON - h, [[0, rgba('#ffb347', 0.75)], [0.5, rgba('#ff6a2a', 0.4)], [1, rgba('#ff3a1a', 0)]]);
        g.beginPath(); g.moveTo(x - w, HORIZON + 40); g.bezierCurveTo(x - w * 1.2, HORIZON - h * 0.4, x + w * 0.5, HORIZON - h * 0.5, x + w * 0.2, HORIZON - h); g.bezierCurveTo(x + w * 1.3, HORIZON - h * 0.45, x + w * 1.1, HORIZON - h * 0.2, x + w, HORIZON + 40); g.fill();
      }
      break;
    case 'water':
      for (let k = 0; k < 4; k++) {
        const y = 890 + k * 58, p = R() * 6; g.fillStyle = rgba(mix(lite, m.mid, 0.25 + k * 0.2), 0.42); g.beginPath(); g.moveTo(-10, CARD_H);
        for (let x = -10; x <= CARD_W + 20; x += 18) g.lineTo(x, y + Math.sin(x / (120 - k * 12) + p) * (26 - k * 3));
        g.lineTo(CARD_W + 20, CARD_H); g.fill();
      }
      break;
    case 'wind': case 'light':
      for (let i = 0; i < 9; i++) cloud(g, R, R() * CARD_W, 780 + R() * 300, 300 + R() * 340, m.element === 'light' ? '#fff0d0' : '#eafff4', 0.16 + R() * 0.16);
      if (m.element === 'wind') { // long gusts curling at the tip
        g.lineCap = 'round';
        for (let i = 0; i < 7; i++) { const y = 200 + i * 120 + R() * 60, x = R() * 560 - 80, w = 300 + R() * 330; g.strokeStyle = rgba('#ffffff', 0.13 + R() * 0.13); g.lineWidth = 5 + R() * 7; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + w * 0.4, y - 60, x + w * 0.7, y + 50, x + w, y - 10); g.arc(x + w, y - 45, 35, Math.PI / 2, -Math.PI * 0.75, true); g.stroke(); }
      }
      break;
    case 'lightning':
      for (let i = 0; i < 8; i++) cloud(g, R, R() * CARD_W, 60 + R() * 130, 420 + R() * 300, darken(m.mid, 0.45), 0.6);
      ridge(g, R, 1060, 230, 230, rgba(near, 0.75), true); ridge(g, R, 1095, 110, 150, darken(near, 0.3), true);
      break;
    case 'ice':
      for (const [k, col, a] of [[1, lite, 0.35], [0, mix(lite, m.mid, 0.4), 0.8]] as const) for (let i = 0; i < 12; i++) {
        const x = i * 100 + R() * 50 - 20, h = (k ? 400 : 240) * (0.5 + R() * 0.7), w = 36 + R() * 34, t = (R() - 0.5) * 60;
        g.fillStyle = rgba(col, a); poly(g, [[x - w, 1190], [x - w * 0.8 + t, 1190 - h * 0.7], [x + t, 1190 - h], [x + w * 0.8 + t * 0.7, 1190 - h * 0.62], [x + w, 1190]]); g.fill();
        g.fillStyle = rgba('#ffffff', a * 0.4); poly(g, [[x - w * 0.8 + t, 1190 - h * 0.7], [x + t, 1190 - h], [x + t * 0.5, 1190]]); g.fill();
      }
      break;
    case 'nature':
      ridge(g, R, 1010, 90, 130, rgba(far, 0.8), false);
      for (let i = 0; i < 13; i++) { // a wall of firs
        const x = i * 92 + R() * 40 - 30, h = 300 + R() * 230; g.fillStyle = i % 2 ? near : mix(near, m.mid, 0.45);
        for (let k = 0; k < 4; k++) { const w = (100 - k * 20) * (h / 330), y = 1200 - (h * k) / 4.6; poly(g, [[x - w, y], [x, y - h * 0.42], [x + w, y]]); g.fill(); }
      }
      break;
    case 'dark':
      glow(g, 850, 330, 330, lite, 0.45); g.fillStyle = mix(lite, '#ffffff', 0.35); g.beginPath(); g.arc(850, 330, 112, 0, TAU); g.fill();
      g.fillStyle = rgba(m.mid, 0.25); for (const [x, y, r] of [[815, 300, 24], [885, 370, 34], [880, 280, 13], [800, 375, 12]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
      ridge(g, R, 1030, 210, 170, rgba(near, 0.7), true); ridge(g, R, 1090, 130, 90, darken(near, 0.35), true);
      break;
    case 'void':
      g.lineWidth = 7;
      for (let k = 0; k < 6; k++) { g.save(); g.translate(690, 760); g.rotate(-0.35 + k * 0.05); g.strokeStyle = rgba(k % 2 ? lite : m.low, 0.42 - k * 0.05); g.beginPath(); g.ellipse(0, 0, 250 + k * 85, 120 + k * 74, 0, k, k + 4.6); g.stroke(); g.restore(); }
      for (let i = 0; i < 16; i++) { const s = 14 + R() * 44; g.fillStyle = rgba(R() < 0.5 ? m.low : near, 0.5); g.fillRect(R() * CARD_W, 160 + R() * 900, s * (1 + R() * 3), s * 0.5); }
      break;
    case 'metal':
      for (const [x, y, r, a] of [[930, 300, 210, 0.2], [40, 1000, 260, 0.22], [1010, 900, 150, 0.16]] as const) { // great wheels turning behind the sky
        g.fillStyle = rgba(lite, a); g.beginPath();
        for (let i = 0; i < 48; i++) { const an = (i / 48) * TAU, rr = Math.floor(i / 2) % 2 ? r : r * 0.86; g.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); }
        g.closePath(); g.moveTo(x + r * 0.5, y); g.arc(x, y, r * 0.5, 0, TAU, true); g.fill();
      }
      ridge(g, R, 1080, 120, 120, rgba(near, 0.8), true);
      break;
    case 'spirit':
      g.lineCap = 'round';
      for (let i = 0; i < 8; i++) { const x = R() * CARD_W, h = 380 + R() * 420, s = (R() - 0.5) * 260; g.strokeStyle = linear(g, x, 1100, x, 1100 - h, [[0, rgba(lite, 0.42)], [1, rgba(lite, 0)]]); g.lineWidth = 26 + R() * 46; g.beginPath(); g.moveTo(x, 1120); g.bezierCurveTo(x + s, 1100 - h * 0.3, x - s, 1100 - h * 0.65, x + s * 0.4, 1100 - h); g.stroke(); }
      break;
    default: // earth, or no element: open hills under big clouds
      for (let i = 0; i < 6; i++) cloud(g, R, R() * CARD_W, 260 + R() * 560, 260 + R() * 300, '#ffffff', 0.1 + R() * 0.1);
      ridge(g, R, 1010, 200, 190, rgba(far, 0.85), m.element === 'earth'); ridge(g, R, 1070, 110, 170, mix(near, m.mid, 0.4), m.element === 'earth');
  }
}

// ---- weather in front of the scenery ---------------------------------------
function mote(g: G, el: string, R: Rng, x: number, y: number, s: number, m: Mood): void {
  const lite = lighten(m.low, 0.5), a = 0.45 + R() * 0.55;
  switch (el) {
    case 'fire': glow(g, x, y, s * 1.6, '#ff7a2a', a * 0.7); g.fillStyle = rgba('#ffe0a0', a); g.beginPath(); g.ellipse(x, y, s * 0.22, s * 0.42, R() - 0.5, 0, TAU); g.fill(); break;
    case 'water': g.strokeStyle = rgba('#e4fbff', a * 0.75); g.lineWidth = Math.max(2, s * 0.09); g.beginPath(); g.arc(x, y, s * 0.62, 0, TAU); g.stroke(); g.beginPath(); g.arc(x, y, s * 0.4, Math.PI * 1.05, Math.PI * 1.45); g.stroke(); break;
    case 'nature': g.save(); g.translate(x, y); g.rotate(R() * TAU); g.fillStyle = rgba(R() < 0.5 ? '#d9f27c' : '#6fc85a', a); g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 0.8, s, 0); g.quadraticCurveTo(0, s * 0.8, -s, 0); g.fill(); g.restore(); break;
    case 'ice': g.save(); g.translate(x, y); g.rotate(R()); g.strokeStyle = rgba('#ffffff', a); g.lineWidth = Math.max(1.6, s * 0.1); g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); g.moveTo(0, 0); g.lineTo(0, -s * 0.8); g.moveTo(-s * 0.2, -s * 0.68); g.lineTo(0, -s * 0.46); g.lineTo(s * 0.2, -s * 0.68); } g.stroke(); g.restore(); break;
    case 'earth': g.save(); g.translate(x, y); g.rotate(R() * TAU); g.fillStyle = rgba(mix(m.mid, '#2a1a10', R() * 0.5), a); poly(g, [[-s * 0.7, -s * 0.2], [-s * 0.1, -s * 0.6], [s * 0.6, -s * 0.25], [s * 0.5, s * 0.4], [-s * 0.3, s * 0.5]]); g.fill(); g.fillStyle = rgba('#ffe2b0', a * 0.35); poly(g, [[-s * 0.7, -s * 0.2], [-s * 0.1, -s * 0.6], [s * 0.6, -s * 0.25], [0, 0]]); g.fill(); g.restore(); break;
    case 'void': g.fillStyle = rgba(R() < 0.5 ? '#ff8ae0' : '#8af0ff', a * 0.8); g.fillRect(x, y, s * (0.4 + R()), s * 0.3); break;
    case 'dark': glow(g, x, y, s * 1.5, '#c07aff', a * 0.7); g.fillStyle = rgba('#f0dcff', a); g.beginPath(); g.arc(x, y, s * 0.16, 0, TAU); g.fill(); break;
    case 'wind': g.save(); g.translate(x, y); g.rotate(-0.2 + R() * 0.3); g.fillStyle = rgba('#ffffff', a * 0.7); g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 0.5, s, 0); g.quadraticCurveTo(0, -s * 0.12, -s, 0); g.fill(); g.restore(); break;
    case 'metal': g.fillStyle = rgba('#ffe6b0', a); starPath(g, x, y, s * 0.45, s * 0.12, 4); g.fill(); break;
    case 'spirit': glow(g, x, y, s * 1.7, '#ffb0e4', a * 0.8); g.fillStyle = rgba('#ffffff', a); g.beginPath(); g.arc(x, y, s * 0.2, 0, TAU); g.fill(); break;
    case 'lightning': if (s > 24 || R() < 0.65) return mote(g, 'none', R, x, y, s, m); g.save(); g.translate(x, y); g.rotate(R() * TAU); g.strokeStyle = rgba('#fff6c0', a); g.lineWidth = Math.max(1.5, s * 0.12); g.lineJoin = 'round'; poly(g, [[-s * 0.6, -s * 0.15], [-s * 0.1, s * 0.2], [s * 0.05, -s * 0.2], [s * 0.6, s * 0.12]], false); g.stroke(); g.restore(); glow(g, x, y, s, lite, a * 0.35); break;
    default: // dust in the light; now and then a glint
      if (s < 26 && R() < 0.2) sparkle(g, x, y, s, lite, a);
      else { glow(g, x, y, s * 1.1, lite, a * 0.5); g.fillStyle = rgba('#fffaf0', a * 0.8); g.beginPath(); g.arc(x, y, Math.min(4.5, s * 0.17), 0, TAU); g.fill(); }
  }
}

export function paintWeather(g: G, m: Mood, rank: Rank, R: Rng, front: boolean): void {
  const ri = RANK_INDEX[rank];
  if (m.element === 'lightning' && !front) {
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    for (const [x, lean, w] of [[930, -0.02, 11], [640, 0.1, 6]].slice(0, ri >= 3 ? 2 : 1)) {
      const p = boltPath(R, x, -20, w > 8 ? 660 : 380, lean, 62), last = p.length - 1;
      for (const [k, c, a] of [[7, m.low, 0.13], [4, m.low, 0.25], [2.2, m.low, 0.6], [1, '#ffffff', 1]] as const) {
        g.strokeStyle = rgba(c, a);
        for (let i = 0; i < last; i++) { g.lineWidth = w * k * (1 - (i / last) * 0.7); poly(g, [p[i], p[i + 1]], false); g.stroke(); } // thins out towards the ground
      }
      for (const at of [p[2], p[Math.floor(last * 0.6)]]) { const b = boltPath(R, at[0], at[1], 130, at === p[2] ? 0.9 : -0.9, 34); g.strokeStyle = rgba('#ffffff', 0.75); g.lineWidth = w * 0.34; poly(g, b, false); g.stroke(); }
    }
    g.restore();
  }
  const n = front ? 4 + ri : 16 + ri * 8;
  for (let i = 0; i < n; i++) {
    const el = m.second && i % 3 === 0 ? m.second : m.element;
    // near pieces only along the edges, so the face and the letter stay clean
    const x = front ? (R() < 0.5 ? R() * 90 : CARD_W - R() * 110) : R() * CARD_W, y = front ? 420 + R() * 720 : 60 + R() * 1060;
    mote(g, el, R, x, y, front ? 34 + R() * 30 : 9 + R() * R() * 26, m);
  }
}

/** The dark ground the words stand on. */
export function paintGround(g: G, m: Mood, rankColor: string): void {
  const deep = mix(m.top, INK, 0.45);
  g.fillStyle = linear(g, 0, HORIZON - 70, 0, CARD_H, [[0, rgba(deep, 0)], [0.1, rgba(deep, 0.82)], [0.2, rgba(deep, 0.97)], [1, deep]]);
  g.fillRect(0, HORIZON - 70, CARD_W, CARD_H - HORIZON + 70);
  glow(g, 540, CARD_H + 60, 900, mix(m.mid, rankColor, 0.4), 0.5, 0.5);
}
