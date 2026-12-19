// ---------------------------------------------------------------------------
// Rank-tiered fantasy gear on the bust (design v3): shoulder pieces, a trimmed
// gorget / brooch with gems, a back piece peeking out behind the head
// (ribbons, banner, mini / energy wings, an ornate ring), a hair ornament and
// an earring. Everything comes from resolveGear(), so it agrees with the
// in-game sprite; E-rank looks plain, S-rank is gilded, gem-set and glowing.
// Body pieces are in body units (portrait units before the chibi body
// transform), head pieces in head-local units (see hair.ts).
// ---------------------------------------------------------------------------
import type { Model } from './model';
import { Painter, Ctx2, V, spline, ellipse, lock, taper, tone, Tone, css, mix, linGrad, radGrad, glowDot, twinkle } from './paint';
import { CX } from './body';

const NECK_Y = 77;
const HEAVY = new Set(['knight', 'infernal', 'royal', 'celestial']);

/** Hard cel shading for a part: shadow crescent on the lower right, light sliver on the upper left. */
function cel(s: Ctx2, paths: Path2D[], T: Tone, d = 1.1) {
  const sh = new Path2D(); sh.rect(-200, -200, 400, 400);
  for (const p of paths) sh.addPath(p, new DOMMatrix([1, 0, 0, 1, -d * 0.7, -d]));
  s.fillStyle = css(T.lo, 0.95); s.fill(sh, 'evenodd');
  const hl = new Path2D(); hl.rect(-200, -200, 400, 400);
  for (const p of paths) hl.addPath(p, new DOMMatrix([1, 0, 0, 1, d * 0.5, d * 0.7]));
  s.fillStyle = css(T.hi, 0.75); s.fill(hl, 'evenodd');
}

/** Faceted gem with a metal bezel, a hard facet split and a catch light. */
export function gem(P: Painter, M: Model, cx: number, cy: number, r: number, shape: 'round' | 'drop' | 'diamond' = 'round') {
  const G = M.gemT, Mt = M.metalT;
  const x = P.x;
  if (M.gear.glow) { x.save(); x.globalCompositeOperation = 'lighter'; glowDot(x, cx, cy, r * 3, mix(G.hi, [255, 255, 255], 0.2), 0.45); x.restore(); }
  const bez = shape === 'drop' ? spline([[cx, cy - r * 1.5, 0], [cx + r * 1.15, cy + r * 0.2], [cx, cy + r * 1.3], [cx - r * 1.15, cy + r * 0.2]])
    : shape === 'diamond' ? spline([[cx, cy - r * 1.45, 0], [cx + r * 1.2, cy, 0], [cx, cy + r * 1.45, 0], [cx - r * 1.2, cy, 0]]) : ellipse(cx, cy, r * 1.3, r * 1.3);
  // drawn directly (no layer): bezel ink, fill, highlight
  x.save(); x.lineJoin = 'round';
  x.strokeStyle = css(Mt.ink); x.lineWidth = P.lw * 1.2; x.stroke(bez);
  x.fillStyle = css(Mt.base); x.fill(bez);
  x.clip(bez); x.fillStyle = css(Mt.hi); x.fill(ellipse(cx - r * 0.5, cy - r * 0.6, r * 0.8, r * 0.5));
  x.restore();
  const k = 0.72;
  const stone = shape === 'drop' ? spline([[cx, cy - r * 1.5 * k, 0], [cx + r * 1.15 * k, cy + r * 0.2 * k], [cx, cy + r * 1.3 * k], [cx - r * 1.15 * k, cy + r * 0.2 * k]])
    : shape === 'diamond' ? spline([[cx, cy - r * 1.05, 0], [cx + r * 0.85, cy, 0], [cx, cy + r * 1.05, 0], [cx - r * 0.85, cy, 0]]) : ellipse(cx, cy, r * 0.95, r * 0.95);
  x.save();
  x.fillStyle = css(G.base); x.fill(stone);
  x.clip(stone);
  x.fillStyle = css(G.deep); x.fillRect(cx, cy - r * 2, r * 2, r * 4);
  x.fillStyle = css(G.lo); x.fillRect(cx - r * 2, cy + r * 0.15, r * 4, r * 2);
  x.fillStyle = css(mix(G.hi, [255, 255, 255], 0.5)); x.fill(ellipse(cx - r * 0.35, cy - r * 0.4, r * 0.42, r * 0.3, -0.5));
  x.restore();
}

// ---------------------------------------------------------------- back piece (portrait units, behind everything)
export function paintBackPiece(P: Painter, M: Model) {
  const G = M.gear;
  const bp = G.backPiece;
  if (bp === 'none') return;
  const x = P.x;
  const gc = M.gemT, Mt = M.metalT;
  const W = M.shoulder * 0.86;
  if (bp === 'ring') {
    // ornate ring behind the head, gem-studded, with a soft inner glow
    const cx = 50, cy = 36, r = 33;
    x.save(); x.globalCompositeOperation = 'lighter';
    x.strokeStyle = css(gc.hi, 0.35); x.lineWidth = 5; x.beginPath(); x.arc(cx, cy, r - 1, 0, Math.PI * 2); x.stroke();
    x.restore();
    const ring = new Path2D(); ring.arc(cx, cy, r + 1.6, 0, Math.PI * 2); ring.arc(cx, cy, r - 1.6, 0, Math.PI * 2, true);
    P.part([ring], css(Mt.base), Mt.ink, (s) => {
      s.fillStyle = linGrad(s, cx - r, cy - r, cx + r, cy + r, [[0, Mt.hi], [0.5, Mt.base], [1, Mt.lo]]); s.fillRect(cx - r - 4, cy - r - 4, r * 2 + 8, r * 2 + 8);
      s.strokeStyle = css(Mt.deep, 0.8); s.lineWidth = 0.4; s.beginPath(); s.arc(cx, cy, r, 0, Math.PI * 2); s.stroke();
    }, { lw: 0.8 });
    const spikes: Path2D[] = [];
    const studs: [number, number, boolean][] = [];
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 4;
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      if (i % 2 === 0) spikes.push(spline([[px + Math.cos(a + 1.57) * 2.2, py + Math.sin(a + 1.57) * 2.2, 0], [px + Math.cos(a) * 7, py + Math.sin(a) * 7, 0], [px - Math.cos(a + 1.57) * 2.2, py - Math.sin(a + 1.57) * 2.2, 0]]));
      studs.push([px, py, i % 2 === 0]);
    }
    // spikes on the cardinal points, gems all round
    P.part(spikes, css(Mt.base), Mt.ink, (s) => cel(s, spikes, Mt, 0.7), { lw: 0.7 });
    for (const [px, py, big] of studs) gem(P, M, px, py, big ? 1.7 : 1.1, big ? 'diamond' : 'round');
    return;
  }
  if (bp === 'energy-wings' || bp === 'mini-wings') {
    if (M.app.accessory === 'wings') return;
    const energy = bp === 'energy-wings';
    const dark = M.look.elements.some((e) => e === 'dark' || e === 'void');
    for (const side of [-1, 1] as const) {
      const bx = 52 + side * (W * 0.55), by = 80;
      const span = energy ? 1 : 0.62;
      const feathers: V[][] = [];
      for (let i = 0; i < 4; i++) {
        const a = (-80 + i * 22) * Math.PI / 180; // from up to out
        const len = (energy ? 44 : 30) * span * (1 - i * 0.12);
        const tx = bx + side * Math.cos(a + Math.PI / 2) * 0 + side * Math.sin(Math.PI / 2 + a) * len * 0.15 + side * Math.cos(a) * len, ty = by + Math.sin(a) * len;
        feathers.push(lock(bx + side * i * 1.6, by + i * 2.4, tx, ty, energy ? 16 - i * 2.2 : 13 - i * 2, side * (dark ? -0.14 : 0.16), 0));
      }
      if (energy) {
        x.save(); x.globalCompositeOperation = 'lighter';
        for (const f of feathers) {
          const p = spline(f);
          x.fillStyle = linGrad(x, bx, by, bx + side * 40, by - 40, [[0, gc.hi, 0.75], [0.6, gc.base, 0.45], [1, gc.base, 0.08]]);
          x.fill(p);
          x.strokeStyle = css(mix(gc.hi, [255, 255, 255], 0.5), 0.7); x.lineWidth = 0.5; x.stroke(p);
        }
        x.restore();
      } else {
        const T = dark ? tone(mix(M.prim.deep, [40, 24, 60], 0.5)) : tone(mix([250, 248, 255], gc.hi, 0.12), 0.7);
        P.part(feathers.slice().reverse().map((f) => spline(f)), css(T.base), T.ink, (s) => {
          s.fillStyle = css(T.lo, 0.8); s.fill(spline([[bx, by + 4], [bx + side * 30, by - 6], [bx + side * 30, by + 10]]));
        }, { lw: 0.8 });
      }
    }
    return;
  }
  if (bp === 'ribbons') {
    // two sash ribbons streaming down-and-out from behind the shoulders, V-cut tails
    const C = M.acc;
    for (const side of [-1, 1] as const) {
      const bx = 52 + side * (W * 0.42), by = 74;
      const o = (dx: number, dy: number, k?: number): V => [bx + side * dx, by + dy, k];
      const pts: V[] = [o(-2, 0), o(8, -2), o(15, 6), o(17, 16), o(22, 26), o(26, 36, 0), o(21, 33), o(17, 38, 0), o(14, 26), o(9, 16), o(3, 8)];
      P.part([spline(pts)], css(C.base), C.ink, (s) => {
        s.fillStyle = css(C.lo, 0.95); s.fill(spline([o(12, 4), o(17, 12), o(20, 24), o(16, 22), o(12, 12)]));
        s.strokeStyle = css(Mt.base); s.lineWidth = 0.9; s.stroke(spline([o(14, 27), o(18, 31.5), o(23, 34)], false));
      }, { lw: 0.8 });
    }
    return;
  }
  if (bp === 'banner') {
    const C = M.prim, Wd = tone([120, 84, 56]);
    const px = 52 - W * 0.62;
    P.part([spline([[px - 0.9, 104, 0], [px - 0.9, 12, 0], [px + 0.9, 12, 0], [px + 0.9, 104, 0]])], css(Wd.base), Wd.ink, undefined, { lw: 0.7 });
    const flag = spline([[px, 16, 0], [px - 17, 18], [px - 19, 30, 0], [px - 12, 27], [px - 8, 34, 0], [px, 31, 0]]);
    P.part([flag], css(C.base), C.ink, (s) => {
      s.fillStyle = css(C.lo); s.fill(spline([[px - 9, 18], [px - 19, 30], [px - 12, 27], [px - 8, 34]]));
      s.fillStyle = css(Mt.base); s.fillRect(px - 20, 16, 20, 1.4);
    }, { lw: 0.8 });
    gem(P, M, px - 7, 23.5, 1.6, 'diamond');
    P.part([ellipse(px, 11.4, 1.8, 1.8)], css(Mt.base), Mt.ink, undefined, { lw: 0.6 });
  }
}

// ---------------------------------------------------------------- shoulders + chest (body units)
function pauldron(P: Painter, M: Model, side: 1 | -1) {
  const G = M.gear;
  const W = M.shoulder;
  const sx = side < 0 ? CX - W + 2.6 : CX + W * 0.9 - 1.6, sy = 86;
  const r = (6.6 + G.tier * 0.55) * (side < 0 ? 1 : 0.9);
  const x = P.x;
  const heavy = HEAVY.has(G.theme);
  const Mt = M.metalT;
  const plateT = G.shoulders === 'cloth' ? (heavy ? M.prim : M.sec)
    : G.shoulders === 'crystal' ? tone(mix(M.metalT.base, M.gemT.base, 0.25), 1.1)
    : heavy ? tone(mix([196, 204, 220], M.prim.base, 0.3), 1.2) : tone(mix(M.prim.base, [190, 196, 210], 0.35), 1.15);
  x.save();
  x.translate(sx, sy); x.scale(side, 1);
  // outward is +x, up is -y
  if (G.shoulders === 'spiked') {
    const sp: Path2D[] = [];
    for (let i = 0; i < (G.tier >= 5 ? 3 : 2); i++) {
      const bx = -r * 0.2 + i * r * 0.45;
      sp.push(spline([[bx - r * 0.24, -r * 0.55, 0], [bx + r * 0.45, -r * (1.75 - i * 0.25), 0], [bx + r * 0.32, -r * 0.4, 0]]));
    }
    P.part(sp, css(Mt.base), Mt.ink, (s) => { s.fillStyle = css(Mt.hi, 0.85); for (let i = 0; i < 3; i++) s.fillRect(-r * 0.4 + i * r * 0.45, -r * 2, r * 0.18, r * 2); }, { lw: 0.8 });
  }
  if (G.shoulders === 'winged') {
    const fe: Path2D[] = [];
    for (let i = 0; i < 3; i++) fe.push(spline(lock(-r * 0.1 + i * r * 0.3, -r * 0.4, r * (0.3 + i * 0.55), -r * (2 - i * 0.35), r * 0.5, 0.12, 0)));
    const F = tone(mix([250, 250, 255], Mt.hi, 0.3), 0.7);
    P.part(fe, css(F.base), F.ink, (s) => { s.fillStyle = css(F.lo, 0.8); s.fillRect(0, -r * 3, r * 2, r * 1.6); }, { lw: 0.7 });
  }
  if (G.shoulders === 'crystal') {
    const cr: Path2D[] = [];
    const shards: [number, number, number][] = [[-r * 0.1, -r * 1.9, r * 0.32], [r * 0.4, -r * 1.5, r * 0.26], [r * 0.85, -r * 1.05, r * 0.22]];
    for (const [tx, ty, w] of shards) cr.push(spline([[tx - w * 1.3, -r * 0.45, 0], [tx - w, ty + w * 1.4, 0], [tx, ty, 0], [tx + w, ty + w * 1.4, 0], [tx + w * 1.3, -r * 0.45, 0]]));
    const Gt = M.gemT;
    if (G.glow) { x.save(); x.globalCompositeOperation = 'lighter'; glowDot(x, r * 0.3, -r * 1.3, r * 1.6, Gt.hi, 0.5); x.restore(); }
    P.part(cr, css(Gt.base), Gt.ink, (s) => {
      s.fillStyle = css(Gt.lo); for (const [tx] of shards) s.fillRect(tx, -r * 3, r * 0.5, r * 3);
      s.fillStyle = css(mix(Gt.hi, [255, 255, 255], 0.5), 0.9); for (const [tx, ty, w] of shards) s.fillRect(tx - w * 0.55, ty + w * 1.2, w * 0.3, r);
    }, { lw: 0.7 });
  }
  if (G.shoulders === 'cloth') {
    const cap = spline([[-r * 0.95, -r * 0.05], [-r * 0.3, -r * 0.72], [r * 0.55, -r * 0.62], [r * 1.02, r * 0.1], [r * 0.95, r * 0.62, 0], [-r * 0.6, r * 0.5, 0]]);
    P.part([cap], css(plateT.base), plateT.ink, (s) => cel(s, [cap], plateT), { lw: 0.9 });
    // trim band along the hem
    const hem = spline([[-r * 0.62, r * 0.42], [r * 0.2, r * 0.52], [r * 0.96, r * 0.58]], false);
    x.save(); x.lineCap = 'round';
    x.strokeStyle = css(Mt.ink); x.lineWidth = 2.2; x.stroke(hem);
    x.strokeStyle = css(Mt.base); x.lineWidth = 1.3; x.stroke(hem);
    x.restore();
  } else {
    // layered plates: lower lame, then the main dome
    const lame = spline([[-r * 0.55, r * 0.2], [r * 0.35, r * 0.28], [r * 1.12, r * 0.42], [r * 1.08, r * 0.98, 0], [r * 0.25, r * 0.86], [-r * 0.42, r * 0.8, 0]]);
    const dome = spline([[-r * 0.98, -r * 0.1], [-r * 0.35, -r * 0.8], [r * 0.55, -r * 0.74], [r * 1.08, -r * 0.08], [r * 1.04, r * 0.5, 0], [r * 0.2, r * 0.36], [-r * 0.72, r * 0.42, 0]]);
    P.part([lame], css(plateT.base), plateT.ink, (s) => cel(s, [lame], plateT, 0.8), { lw: 0.8 });
    P.part([dome], css(plateT.base), plateT.ink, (s) => {
      cel(s, [dome], plateT, 1.3);
      s.fillStyle = css([255, 255, 255], 0.55); s.fill(ellipse(-r * 0.2, -r * 0.45, r * 0.42, r * 0.14, -0.3));
    }, { lw: 0.9 });
    if (G.trimMetal !== 'none' || G.tier >= 2) {
      const rim = spline([[-r * 0.72, r * 0.36], [r * 0.2, r * 0.3], [r * 1.02, r * 0.44]], false);
      const rim2 = spline([[-r * 0.86, -r * 0.12], [-r * 0.3, -r * 0.68], [r * 0.52, -r * 0.62], [r * 0.98, -r * 0.06]], false);
      x.save(); x.lineCap = 'round';
      for (const p of G.tier >= 4 ? [rim, rim2] : [rim]) {
        x.strokeStyle = css(Mt.ink); x.lineWidth = 2; x.stroke(p);
        x.strokeStyle = css(Mt.base); x.lineWidth = 1.15; x.stroke(p);
        x.strokeStyle = css(Mt.hi, 0.8); x.lineWidth = 0.4; x.stroke(p);
      }
      x.restore();
    }
    if (G.tier >= 1 && G.gems < 2) for (const [a, b] of [[-r * 0.45, r * 0.05], [r * 0.6, r * 0.1]]) P.part([ellipse(a, b, 0.7, 0.7)], css(Mt.base), Mt.ink, undefined, { lw: 0.5 });
  }
  if (G.glow) {
    // emissive rune line across the plate
    x.save(); x.globalCompositeOperation = 'lighter';
    x.strokeStyle = css(mix(M.gemT.hi, [255, 255, 255], 0.3), 0.85); x.lineWidth = 0.55; x.lineCap = 'round';
    x.beginPath(); x.moveTo(-r * 0.55, -r * 0.15); x.lineTo(-r * 0.2, -r * 0.35); x.lineTo(r * 0.15, -r * 0.1); x.lineTo(r * 0.5, -r * 0.32); x.lineTo(r * 0.8, -r * 0.05); x.stroke();
    x.restore();
  }
  x.restore();
  if (G.gems >= 2 && G.shoulders !== 'cloth') gem(P, M, sx + side * r * 0.12, sy - r * 0.12, r * (side < 0 ? 0.2 : 0.18), G.tier >= 5 ? 'diamond' : 'round');
}

export function paintShoulderGear(P: Painter, M: Model) {
  if (M.gear.shoulders === 'none') return;
  pauldron(P, M, 1);
  pauldron(P, M, -1);
}

/** Gorget / neckline trim in the gear metal, with a centre gem (or a brooch when a scarf / high collar is in the way). */
export function paintChestGear(P: Painter, M: Model) {
  const G = M.gear;
  if (G.tier < 2) return;
  const Mt = M.metalT;
  const covered = M.app.accessory === 'scarf' || M.st.collar === 'high' || M.st.collar === 'fur' || M.app.accessory === 'cape';
  if (!covered) {
    const outer: V[] = [[CX - 10.6, NECK_Y - 1.6], [CX - 5, NECK_Y + 4.4], [CX + 1, NECK_Y + 6.4], [CX + 7, NECK_Y + 4.2], [CX + 11.6, NECK_Y - 2]];
    const inner: V[] = [[CX + 9.4, NECK_Y - 1.4], [CX + 5.8, NECK_Y + 2], [CX + 1, NECK_Y + 3.4], [CX - 4, NECK_Y + 2.2], [CX - 8.6, NECK_Y - 1.2]];
    const band = spline([...outer, ...inner].map((p, i) => (i === 0 || i === 4 || i === 5 || i === 9 ? [p[0], p[1], 0] : p) as V));
    P.part([band], css(Mt.base), Mt.ink, (s) => {
      s.fillStyle = css(Mt.lo); s.fillRect(CX + 2, NECK_Y - 4, 14, 14);
      s.fillStyle = css(Mt.hi, 0.9); s.fill(spline([[CX - 9, NECK_Y - 0.4], [CX - 4, NECK_Y + 3.8], [CX + 1, NECK_Y + 5], [CX - 4.2, NECK_Y + 2.8]]));
    }, { lw: 0.8 });
    if (G.tier >= 4) {
      // filigree wings beside the centre gem
      for (const sd of [-1, 1] as const) P.part([spline([[CX + 1 + sd * 1.5, NECK_Y + 6.6], [CX + 1 + sd * 5, NECK_Y + 6.4], [CX + 1 + sd * 7.4, NECK_Y + 9.4, 0], [CX + 1 + sd * 4, NECK_Y + 8.2], [CX + 1 + sd * 1.5, NECK_Y + 9]])], css(Mt.base), Mt.ink, (s) => { s.fillStyle = css(Mt.hi, 0.8); s.fillRect(CX - 8, NECK_Y + 5.6, 18, 1.2); }, { lw: 0.6 });
    }
    if (G.gems >= 1) gem(P, M, CX + 1, NECK_Y + 6.8, 1.5 + G.tier * 0.12, G.tier >= 4 ? 'drop' : 'round');
    if (G.gems >= 3) { gem(P, M, CX - 6.4, NECK_Y + 3, 0.8); gem(P, M, CX + 7.8, NECK_Y + 2.8, 0.75); }
  } else if (G.gems >= 1 || G.trimMetal !== 'none') {
    const bx = M.app.accessory === 'scarf' ? CX + 10 : CX + 1, by = M.app.accessory === 'scarf' ? 92 : NECK_Y + 8;
    gem(P, M, bx, by, 1.6 + G.tier * 0.12, G.tier >= 4 ? 'diamond' : 'round');
  }
}

// ---------------------------------------------------------------- head pieces (head-local units)
const ORNAMENT_HEAD = new Set(['none', 'headband', 'horns', 'ears', 'halo', 'leaves', 'crown']);

export function paintHairOrnament(P: Painter, M: Model) {
  const o = M.gear.hairOrnament;
  if (o === 'none' || !ORNAMENT_HEAD.has(M.head) || M.hair === 'bald') return;
  const x = P.x;
  const tall = M.hair === 'spiky' || M.hair === 'flare' || M.hair === 'mane' || M.hair === 'afro' || M.hair === 'messy';
  const cx = tall ? -19 : -17.4, cy = tall ? -11 : -11.6;
  const Mt = M.metalT, G = M.gemT;
  switch (o) {
    case 'pin': {
      P.part([spline([[cx - 3.6, cy + 4.4, 0], [cx + 5, cy - 4.6, 0], [cx + 5.8, cy - 3.6, 0], [cx - 2.8, cy + 5.2, 0]])], css(Mt.base), Mt.ink, (s) => { s.fillStyle = css(Mt.hi); s.fillRect(cx - 4, cy - 5, 10, 1); }, { lw: 0.6 });
      gem(P, M, cx - 3.4, cy + 4.8, 1.3);
      gem(P, M, cx + 1.4, cy - 0.6, 0.8);
      break;
    }
    case 'flower': {
      const petalC = tone(mix(G.base, [255, 170, 200], 0.45), 0.9);
      const petals: Path2D[] = [];
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; petals.push(ellipse(cx + Math.cos(a) * 2.6, cy + Math.sin(a) * 2.6, 2.4, 1.7, a)); }
      P.part(petals, css(petalC.base), petalC.ink, (s) => { s.fillStyle = css(petalC.hi, 0.9); s.fill(ellipse(cx - 1.4, cy - 2, 1.4, 0.9)); s.fillStyle = css(petalC.lo); s.fill(ellipse(cx + 2, cy + 2, 2.4, 1.6)); }, { lw: 0.6 });
      P.part([ellipse(cx, cy, 1.3, 1.3)], css([255, 214, 90]), [120, 70, 20], undefined, { lw: 0.5 });
      if (M.gear.tier >= 3) for (const [a, b] of [[cx + 4.4, cy + 3.4], [cx - 4.2, cy + 3.6]]) P.part([ellipse(a, b, 1.6, 0.8, 0.6)], css([110, 190, 90]), [30, 60, 20], undefined, { lw: 0.5 });
      break;
    }
    case 'feather': {
      const F = tone(mix(M.acc.base, [255, 255, 255], 0.3), 0.9);
      const f = lock(cx + 1, cy + 2, cx - 9, cy - 13, 4.4, 0.2, 0);
      P.part([spline(f)], css(F.base), F.ink, (s) => {
        s.fillStyle = css(F.lo); s.fill(spline([[cx + 1, cy + 2], [cx - 4, cy - 5], [cx - 9, cy - 13], [cx - 2, cy - 5]]));
        s.strokeStyle = css(F.deep, 0.9); s.lineWidth = 0.35; s.beginPath(); s.moveTo(cx + 1, cy + 2); s.quadraticCurveTo(cx - 4.4, cy - 4.4, cx - 9, cy - 13); s.stroke();
      }, { lw: 0.6 });
      gem(P, M, cx + 0.8, cy + 1.8, 1.1);
      break;
    }
    case 'ribbon': {
      const C = M.acc;
      const loops = [spline([[cx, cy], [cx - 5, cy - 4.4], [cx - 6.4, cy + 0.6], [cx - 1.4, cy + 1.6]]), spline([[cx, cy], [cx + 4.4, cy - 5.2], [cx + 6.2, cy - 0.6], [cx + 1.4, cy + 1.2]])];
      const tails = [spline([[cx - 0.6, cy + 1], [cx - 3.2, cy + 7.4, 0], [cx - 1.4, cy + 6.4], [cx + 0.2, cy + 7.6, 0], [cx + 0.8, cy + 1]])];
      P.part([...tails, ...loops], css(C.base), C.ink, (s) => { s.fillStyle = css(C.lo); s.fill(ellipse(cx - 3, cy + 0.6, 2.4, 1)); s.fill(ellipse(cx + 3.4, cy - 0.2, 2, 0.9)); s.fillStyle = css(C.hi, 0.85); s.fill(ellipse(cx - 3.6, cy - 2.2, 1.3, 0.6, 0.6)); }, { lw: 0.7 });
      P.part([ellipse(cx, cy + 0.4, 1.4, 1.6)], css(C.base), C.ink, (s) => { s.fillStyle = css(C.hi, 0.7); s.fill(ellipse(cx - 0.4, cy - 0.2, 0.6, 0.6)); }, { lw: 0.6 });
      break;
    }
    case 'crystal': {
      if (M.gear.glow) { x.save(); x.globalCompositeOperation = 'lighter'; glowDot(x, cx, cy - 2, 7, G.hi, 0.6); x.restore(); }
      const sh: Path2D[] = [spline([[cx - 1.6, cy + 2, 0], [cx - 2.6, cy - 3, 0], [cx - 0.4, cy - 7.4, 0], [cx + 1.6, cy - 3, 0], [cx + 0.8, cy + 2, 0]]),
        spline([[cx + 0.8, cy + 2, 0], [cx + 2.2, cy - 1.6, 0], [cx + 4.6, cy - 4, 0], [cx + 4, cy + 0.4, 0], [cx + 2.4, cy + 2.6, 0]])];
      P.part(sh, css(G.base), G.ink, (s) => { s.fillStyle = css(G.lo); s.fillRect(cx - 0.4, cy - 8, 6, 12); s.fillStyle = css(mix(G.hi, [255, 255, 255], 0.5)); s.fillRect(cx - 1.8, cy - 4, 0.7, 5); }, { lw: 0.6 });
      twinkle(x, cx + 4.6, cy - 6, 1.6, [255, 255, 255], 0.9);
      break;
    }
    case 'horns-small': {
      const H = tone(mix(M.hairT.base, [240, 230, 210], 0.6), 0.9);
      const hs = [spline([[-12, -16.8], [-15.4, -24.4], [-13.4, -27.8, 0], [-11.6, -23], [-8.4, -18.6]]), spline([[6.4, -18.6], [9.4, -25], [12.6, -27.2, 0], [11.4, -22.6], [10.2, -17]])];
      P.part(hs, css(H.base), H.ink, (s) => { s.fillStyle = css(H.lo); s.fillRect(-12, -30, 2.4, 14); s.fillRect(10.8, -30, 3, 14); }, { lw: 0.7 });
      break;
    }
  }
}

export function paintEarring(P: Painter, M: Model) {
  if (!M.gear.earring || (M.creature && M.head === 'ears')) return;
  const Mt = M.metalT;
  const ex = -20.8, ey = 17.2;
  P.line(spline([[ex, ey], [ex - 0.2, ey + 2.2]], false), Mt.base, 0.6);
  if ((M.seed >>> 11) % 2) {
    const ring = new Path2D(); ring.arc(ex - 0.2, ey + 3.4, 1.8, 0, Math.PI * 2); ring.arc(ex - 0.2, ey + 3.4, 1.0, 0, Math.PI * 2, true);
    P.part([ring], css(Mt.base), Mt.ink, undefined, { lw: 0.5, evenodd: true });
  } else gem(P, M, ex - 0.2, ey + 3.6, 1.1, 'drop');
}

