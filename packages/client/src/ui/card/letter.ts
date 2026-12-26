// The rank itself, as an object you could own: cracked stone for E, a crowned golden sun for S.
import type { Rank } from '@fate/shared';
import { INK, LABEL, TITLE, darken, glow, layer, lighten, linear, mix, poly, rgba, rng, sparkle, starPath, type G, type Pt } from './paint';

interface Metal { face: [number, string][]; side: string; edge: string; halo: number }
const METAL: Record<Rank, Metal> = {
  E: { face: [[0, '#e9e6e0'], [0.5, '#b3b2b4'], [1, '#7f818c']], side: '#45454f', edge: '#ffffff', halo: 0 },
  D: { face: [[0, '#d6f7a8'], [0.5, '#7cc45c'], [1, '#3f8a45']], side: '#1d4a2a', edge: '#f4ffd8', halo: 0.25 },
  C: { face: [[0, '#d4f1ff'], [0.46, '#6cbdf2'], [0.5, '#3f8fd4'], [1, '#6cc4f0']], side: '#133c6a', edge: '#ffffff', halo: 0.4 },
  B: { face: [[0, '#f0dcff'], [0.46, '#b07cf8'], [0.5, '#7a3fd4'], [1, '#c48aff']], side: '#32106c', edge: '#ffffff', halo: 0.55 },
  A: { face: [[0, '#fff0b8'], [0.44, '#ffb03c'], [0.5, '#ee6a1c'], [0.8, '#ff9a34'], [1, '#ffd27a']], side: '#7a1f0a', edge: '#fff8dc', halo: 0.75 },
  S: { face: [[0, '#fffdf0'], [0.3, '#ffe88a'], [0.47, '#ffd23c'], [0.5, '#e09412'], [0.72, '#ffcf3e'], [1, '#fff6c0']], side: '#8a4a06', edge: '#ffffff', halo: 1 },
};
export const letterLight = (r: Rank): string => METAL[r].face[1][1];

const W = 900, H = 900;

/** Paints the letter with its box centred on (cx, cy): `cap` tall and never wider than `maxW`. */
export function paintLetter(g: G, rank: Rank, cx: number, cy: number, cap: number, maxW: number, scale: number): void {
  const M = METAL[rank];
  const em = cap / 0.7;
  const { c: face, g: f } = layer(W, H, scale);
  f.font = `900 ${em}px ${TITLE}`; f.textAlign = 'left'; f.textBaseline = 'alphabetic';
  const b = f.measureText(rank);
  const bw = b.actualBoundingBoxRight + b.actualBoundingBoxLeft, bh = b.actualBoundingBoxAscent + b.actualBoundingBoxDescent;
  const sy = cap / bh, sx = Math.min(sy, maxW / bw);
  const w = bw * sx;
  const stamp = (t: G, dx = 0, dy = 0) => {
    t.save(); t.font = f.font; t.textAlign = 'left'; t.textBaseline = 'alphabetic';
    t.translate(W / 2 + dx, H / 2 + dy); t.scale(sx, sy); t.translate(-bw / 2 + b.actualBoundingBoxLeft, bh / 2 - b.actualBoundingBoxDescent);
    t.fillText(rank, 0, 0); t.restore();
  };
  const top = H / 2 - cap / 2, bot = H / 2 + cap / 2, left = W / 2 - w / 2;
  f.fillStyle = '#fff'; stamp(f);
  const mask = layer(W, H, scale); mask.g.drawImage(face, 0, 0, W, H);

  // surface
  f.globalCompositeOperation = 'source-atop';
  f.fillStyle = linear(f, 0, top, w * 0.12, bot, M.face); f.fillRect(0, 0, W, H);
  const R = rng(`letter${rank}`);
  if (rank === 'E' || rank === 'D') for (let i = 0; i < 260; i++) { f.fillStyle = rgba(i % 2 ? '#ffffff' : M.side, 0.05 + R() * 0.16); f.beginPath(); f.ellipse(left + R() * w, top + R() * cap, 2 + R() * 9, 1.5 + R() * 4, rank === 'D' ? 0 : R() * 3, 0, 7); f.fill(); }
  else for (let i = 0; i < (rank === 'C' ? 5 : 9); i++) { // cut facets
    const y = top + R() * cap, h = 26 + R() * 90; f.fillStyle = rgba(i % 3 ? '#ffffff' : M.side, i % 3 ? 0.13 : 0.1); poly(f, [[0, y], [W, y - 330], [W, y - 330 + h], [0, y + h]]); f.fill();
  }
  // bevel: a lit edge up-left and a shaded one down-right, both cut from the letter's own shape
  const edge = (dx: number, dy: number, color: string, a: number) => {
    const e = layer(W, H, scale); e.g.drawImage(mask.c, 0, 0, W, H);
    e.g.globalCompositeOperation = 'source-in'; e.g.fillStyle = color; e.g.fillRect(0, 0, W, H);
    e.g.globalCompositeOperation = 'destination-out'; e.g.drawImage(mask.c, dx, dy, W, H);
    f.globalAlpha = a; f.drawImage(e.c, 0, 0, W, H); f.globalAlpha = 1;
  };
  edge(-9, -11, M.side, 0.55); edge(8, 10, M.edge, 0.95);

  if (rank === 'E') { // cracks, and a bite out of the corner
    f.lineJoin = 'round'; f.lineCap = 'round';
    const crack = (p: Pt[]) => { f.strokeStyle = '#3a3943'; f.lineWidth = 9; poly(f, p, false); f.stroke(); f.strokeStyle = rgba('#ffffff', 0.7); f.lineWidth = 3; f.save(); f.translate(6, 5); poly(f, p, false); f.stroke(); f.restore(); };
    crack([[left + 20, top + 190], [left + 90, top + 225], [left + 105, top + 280], [left + 170, top + 300], [left + 190, top + 345], [left + 260, top + 350]]);
    crack([[left + 105, top + 280], [left + 80, top + 345], [left + 110, top + 400]]);
    crack([[left + w - 60, bot], [left + w - 105, bot - 60], [left + w - 90, bot - 110], [left + w - 150, bot - 150]]);
    f.globalCompositeOperation = 'destination-out'; poly(f, [[left + w - 92, top - 30], [left + w - 70, top + 36], [left + w - 34, top + 46], [left + w - 20, top + 100], [left + w + 60, top + 110], [left + w + 60, top - 30]]); f.fill();
  }
  f.globalCompositeOperation = 'source-over';

  // body behind the face: thick sides and a dark contour, stamped from the final shape
  const solid = (color: string) => { const s = layer(W, H, scale); s.g.drawImage(face, 0, 0, W, H); s.g.globalCompositeOperation = 'source-in'; s.g.fillStyle = color; s.g.fillRect(0, 0, W, H); return s.c; };
  const ink = solid(mix(M.side, INK, 0.75)), side = solid(M.side), sideLit = solid(mix(M.side, M.face[1][1], 0.35));
  const depth = 30;
  g.save(); g.translate(cx, cy);
  if (rank === 'E') g.rotate(-0.085);
  g.translate(-W / 2, -H / 2);
  g.save(); g.shadowColor = rgba(INK, 0.55); g.shadowBlur = 50 * scale; g.shadowOffsetX = 20 * scale; g.shadowOffsetY = 40 * scale; g.drawImage(ink, 0, 0, W, H); g.restore();
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; g.drawImage(ink, Math.cos(a) * 12, Math.sin(a) * 12, W, H); g.drawImage(ink, Math.cos(a) * 12 + depth * 0.7, Math.sin(a) * 12 + depth, W, H); }
  for (let i = depth; i > 0; i -= 2) g.drawImage(i > depth - 5 ? sideLit : side, i * 0.7, i, W, H);
  g.drawImage(face, 0, 0, W, H);
  g.restore();
  if (rank === 'S') for (const [x, y, r] of [[-w * 0.44, -cap * 0.33, 54], [w * 0.02, cap * 0.0, 34], [-w * 0.42, cap * 0.36, 40]]) sparkle(g, cx + x, cy + y, r, '#ffe680', 1);
  else if (rank === 'A' || rank === 'B') sparkle(g, cx - w * 0.3, cy - cap * 0.4, rank === 'A' ? 44 : 38, M.face[1][1], 1);
}

// ---- what the rank has earned ----------------------------------------------
function laurel(g: G, cx: number, cy: number, r: number, color: string, side: -1 | 1): void {
  for (let i = 0; i < 9; i++) {
    const a = Math.PI / 2 + side * (0.35 + i * 0.27), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r, s = 62 - Math.abs(i - 4) * 4;
    for (const o of [-1, 1]) {
      g.save(); g.translate(x, y); g.rotate(a + side * (Math.PI / 2) + o * 0.55 * side); g.fillStyle = linear(g, 0, -s * 0.3, 0, s * 0.3, [[0, lighten(color, 0.45)], [1, darken(color, 0.25)]]);
      g.strokeStyle = rgba(INK, 0.45); g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.5, -s * 0.42, s * 1.15, 0); g.quadraticCurveTo(s * 0.5, s * 0.42, 0, 0); g.stroke(); g.fill(); g.restore();
    }
  }
}
function crown(g: G, cx: number, y: number, w: number): void {
  const h = w * 0.62, x = cx - w / 2;
  g.save(); g.translate(cx, y); g.rotate(0.16); g.translate(-cx, -y);
  g.beginPath(); g.moveTo(x + w * 0.08, y);
  g.lineTo(x, y - h * 0.72); g.lineTo(x + w * 0.27, y - h * 0.4); g.lineTo(cx, y - h); g.lineTo(x + w * 0.73, y - h * 0.4); g.lineTo(x + w, y - h * 0.72); g.lineTo(x + w * 0.92, y);
  g.quadraticCurveTo(cx, y + h * 0.16, x + w * 0.08, y); g.closePath();
  g.lineJoin = 'round'; g.lineWidth = 26; g.strokeStyle = '#4a2204'; g.stroke();
  g.fillStyle = linear(g, x, y - h, x + w * 0.3, y, [[0, '#fffbe0'], [0.45, '#ffd84a'], [0.55, '#f0a81c'], [1, '#ffe27a']]); g.fill();
  g.fillStyle = '#c87a10'; g.beginPath(); g.moveTo(x + w * 0.065, y - h * 0.16); g.quadraticCurveTo(cx, y, x + w * 0.935, y - h * 0.16); g.lineTo(x + w * 0.925, y - h * 0.06); g.quadraticCurveTo(cx, y + h * 0.1, x + w * 0.075, y - h * 0.06); g.fill();
  for (const [bx, by, r, c] of [[x, y - h * 0.76, 0.055, '#fff3b0'], [cx, y - h * 1.04, 0.07, '#ff4a6a'], [x + w, y - h * 0.76, 0.055, '#fff3b0'], [cx, y - h * 0.32, 0.075, '#ff4a6a'], [x + w * 0.25, y - h * 0.22, 0.045, '#6ae0ff'], [x + w * 0.75, y - h * 0.22, 0.045, '#6ae0ff']] as const) {
    g.fillStyle = '#4a2204'; g.beginPath(); g.arc(bx, by, w * r + 7, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(bx, by, w * r, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(bx - w * r * 0.3, by - w * r * 0.35, w * r * 0.3, 0, 7); g.fill();
  }
  g.restore();
}

export function paintHonours(g: G, rank: Rank, cx: number, cy: number, cap: number): void {
  const M = METAL[rank], c = M.face[1][1], r = cap * 0.62;
  glow(g, cx, cy, cap * 1.15, c, M.halo * 0.75);
  if (rank === 'E' || rank === 'D') return;
  g.save();
  if (rank === 'S') { // a sun of blades
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, l = i % 2 ? 1.15 : 1.36, w = 0.05; g.fillStyle = rgba(i % 2 ? '#fff2b8' : '#ffcf48', 0.75); poly(g, [[cx + Math.cos(a - w) * r * 0.98, cy + Math.sin(a - w) * r * 0.98], [cx + Math.cos(a) * r * l, cy + Math.sin(a) * r * l], [cx + Math.cos(a + w) * r * 0.98, cy + Math.sin(a + w) * r * 0.98]]); g.fill(); }
  }
  const rings: [number, number, number][] = rank === 'C' ? [[1, 5, 0.5]] : rank === 'B' ? [[1, 9, 0.7], [0.93, 3, 0.6]] : rank === 'A' ? [[0.95, 12, 0.85], [0.87, 4, 0.7]] : [[0.96, 18, 1], [0.88, 5, 0.9]];
  for (const [k, w, a] of rings) { g.strokeStyle = rgba(lighten(c, 0.25), a); g.lineWidth = w; g.beginPath(); g.arc(cx, cy, r * k, 0, 7); g.stroke(); }
  if (rank === 'B') for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.fillStyle = lighten(c, 0.35); starPath(g, cx + Math.cos(a) * r, cy + Math.sin(a) * r, i % 2 ? 17 : 28, i % 2 ? 8 : 12, 4); g.fill(); }
  if (rank === 'A' || rank === 'S') { laurel(g, cx, cy, r * 0.98, rank === 'S' ? '#ffd040' : '#ffb84a', -1); laurel(g, cx, cy, r * 0.98, rank === 'S' ? '#ffd040' : '#ffb84a', 1); }
  g.restore();
}

/** Drawn over the letter: the crown of S, the plaster and the prize of E. */
export function paintTrophy(g: G, rank: Rank, cx: number, cy: number, cap: number): void {
  if (rank === 'S') { crown(g, cx + 122, cy - cap / 2 + 6, 176); return; }
  if (rank !== 'E') return;
  // a plaster, applied with care
  g.save(); g.translate(cx - 78, cy + cap * 0.21); g.rotate(-0.62);
  g.fillStyle = rgba(INK, 0.35); g.beginPath(); g.roundRect(-104, -26, 216, 68, 34); g.fill();
  g.fillStyle = '#f2b98a'; g.strokeStyle = '#5a3424'; g.lineWidth = 7; g.beginPath(); g.roundRect(-108, -34, 216, 68, 34); g.fill(); g.stroke();
  g.fillStyle = '#ffe0c0'; g.fillRect(-36, -30, 72, 60); g.fillStyle = '#c98a5e';
  for (const x of [-82, -62, 62, 82]) for (const y of [-12, 12]) { g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fill(); }
  g.restore();
  // the only medal it ever won
  g.save(); g.translate(866, 306); g.rotate(0.16);
  for (const [a, c] of [[-0.3, '#e0435a'], [0.3, '#ff6a7e']] as const) { g.save(); g.rotate(a); g.fillStyle = c; g.strokeStyle = '#4a0f1c'; g.lineWidth = 8; g.lineJoin = 'round'; poly(g, [[-34, 60], [34, 60], [34, 218], [0, 184], [-34, 218]]); g.stroke(); g.fill(); g.restore(); }
  g.lineJoin = 'round'; g.lineWidth = 24; g.strokeStyle = '#5a3206'; starPath(g, 0, 0, 152, 86, 5); g.stroke();
  g.lineWidth = 12; g.strokeStyle = '#ffd84a'; g.stroke(); g.fillStyle = linear(g, -60, -140, 60, 120, [[0, '#fff4b0'], [0.5, '#ffd84a'], [1, '#f0a020']]); g.fill();
  g.fillStyle = '#6a3a06'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 52px ${LABEL}`; g.fillText('I', 0, -40); g.fillText('TRIED', 0, 14);
  g.restore();
}
