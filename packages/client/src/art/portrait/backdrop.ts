// Element-tinted backdrop with a subtle element motif and a rank-aware glow.
import type { Model } from './model';
import { Ctx2, css, mix, radGrad, linGrad, glowDot, twinkle, spline, ellipse } from './paint';
import { RGB } from '../core/color';
import { rng } from '../core/rng';

function motif(x: Ctx2, el: string, c: RGB, seed: number, amount: number) {
  const R = rng(seed);
  const lite = mix(c, [255, 255, 255], 0.45);
  x.save();
  switch (el) {
    case 'fire': {
      x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const bx = R() * 100, h = 20 + R() * 25;
        x.fillStyle = linGrad(x, bx, 100, bx, 100 - h, [[0, c, 0.35 * amount], [1, c, 0]]);
        x.fill(spline([[bx - 9, 101], [bx - 4, 100 - h * 0.5], [bx + (R() - 0.5) * 8, 100 - h, 0], [bx + 5, 100 - h * 0.45], [bx + 9, 101]]));
      }
      for (let i = 0; i < 16; i++) glowDot(x, R() * 100, 20 + R() * 80, 0.8 + R() * 1.6, lite, (0.5 + R() * 0.5) * amount);
      break;
    }
    case 'water': {
      x.strokeStyle = css(lite, 0.25 * amount); x.lineWidth = 0.8;
      for (let i = 0; i < 10; i++) { const bx = R() * 100, by = R() * 100, r = 1 + R() * 3; x.stroke(ellipse(bx, by, r, r)); }
      for (let k = 0; k < 3; k++) { x.beginPath(); const y = 72 + k * 9; x.moveTo(0, y); for (let i = 0; i <= 10; i++) x.quadraticCurveTo(i * 10 + 5, y + (i % 2 ? 3 : -3), i * 10 + 10, y); x.stroke(); }
      break;
    }
    case 'ice': {
      x.strokeStyle = css(lite, 0.4 * amount); x.lineWidth = 0.6; x.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const bx = R() * 100, by = R() * 100, r = 2 + R() * 4;
        for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + Math.cos(a) * r, by + Math.sin(a) * r); x.stroke(); }
      }
      x.fillStyle = css(lite, 0.18 * amount);
      x.fill(spline([[0, 100, 0], [0, 70, 0], [8, 84, 0], [14, 62, 0], [20, 88, 0], [30, 100, 0]]));
      x.fill(spline([[100, 100, 0], [100, 66, 0], [92, 82, 0], [86, 70, 0], [80, 92, 0], [72, 100, 0]]));
      break;
    }
    case 'lightning': {
      x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        let px = R() * 100, py = 0;
        x.strokeStyle = css(lite, 0.35 * amount); x.lineWidth = 0.9; x.beginPath(); x.moveTo(px, py);
        while (py < 100) { px += (R() - 0.5) * 14; py += 6 + R() * 10; x.lineTo(px, py); }
        x.stroke();
      }
      for (let i = 0; i < 10; i++) twinkle(x, R() * 100, R() * 100, 1 + R() * 1.6, lite, 0.7 * amount);
      break;
    }
    case 'wind': {
      x.strokeStyle = css(lite, 0.3 * amount); x.lineWidth = 1; x.lineCap = 'round';
      for (let i = 0; i < 6; i++) { const by = 10 + R() * 85, bx = R() * 70; x.beginPath(); x.moveTo(bx, by); x.bezierCurveTo(bx + 14, by - 6, bx + 24, by + 4, bx + 30, by - 2); x.arc(bx + 30, by - 4.5, 2.5, Math.PI / 2, -Math.PI * 0.6, true); x.stroke(); }
      break;
    }
    case 'nature': {
      for (let i = 0; i < 9; i++) {
        const bx = R() * 100, by = R() * 100, a = R() * 6, s = 2 + R() * 2.5;
        x.save(); x.translate(bx, by); x.rotate(a);
        x.fillStyle = css(mix(c, [40, 90, 40], 0.3), 0.4 * amount);
        x.fill(spline([[-s, 0, 0], [0, -s * 0.5], [s, 0, 0], [0, s * 0.5]])); x.restore();
      }
      break;
    }
    case 'earth': {
      x.fillStyle = css(mix(c, [60, 40, 30], 0.3), 0.35 * amount);
      for (let i = 0; i < 9; i++) { const bx = R() * 100, by = 40 + R() * 60, s = 1.5 + R() * 3; x.fill(spline([[bx, by - s, 0], [bx + s, by, 0], [bx + s * 0.4, by + s, 0], [bx - s, by + s * 0.4, 0]])); }
      break;
    }
    case 'light': case 'celestial': {
      x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + R() * 0.2; x.fillStyle = css(lite, 0.06 * amount); x.beginPath(); x.moveTo(50, 40); x.lineTo(50 + Math.cos(a - 0.08) * 90, 40 + Math.sin(a - 0.08) * 90); x.lineTo(50 + Math.cos(a + 0.08) * 90, 40 + Math.sin(a + 0.08) * 90); x.fill(); }
      for (let i = 0; i < 8; i++) twinkle(x, R() * 100, R() * 100, 1 + R() * 2, lite, 0.8 * amount);
      break;
    }
    case 'dark': case 'void': {
      for (let i = 0; i < 5; i++) { const bx = R() * 100, by = R() * 100; x.fillStyle = radGrad(x, bx, by, 0, 18, [[0, [10, 4, 20], 0.45 * amount], [1, [10, 4, 20], 0]]); x.fillRect(bx - 18, by - 18, 36, 36); }
      x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 12; i++) glowDot(x, R() * 100, R() * 100, 0.8 + R() * 1.2, lite, 0.6 * amount);
      if (el === 'void') { x.strokeStyle = css(lite, 0.2 * amount); x.lineWidth = 0.7; for (let k = 0; k < 3; k++) x.stroke(ellipse(50, 44, 26 + k * 9, 9 + k * 4, -0.3)); }
      break;
    }
    case 'metal': {
      x.strokeStyle = css(lite, 0.14 * amount); x.lineWidth = 0.6;
      for (let i = 0; i < 6; i++) { const bx = R() * 100, by = R() * 100, r = 3 + R() * 4; x.beginPath(); for (let k = 0; k <= 6; k++) { const a = k * Math.PI / 3; k ? x.lineTo(bx + Math.cos(a) * r, by + Math.sin(a) * r) : x.moveTo(bx + Math.cos(a) * r, by + Math.sin(a) * r); } x.stroke(); }
      break;
    }
    case 'spirit': {
      x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 7; i++) { const bx = R() * 100, by = R() * 100; glowDot(x, bx, by, 2 + R() * 3, lite, 0.5 * amount); }
      break;
    }
    default: {
      x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 8; i++) glowDot(x, R() * 100, R() * 100, 2 + R() * 5, lite, 0.18 * amount);
    }
  }
  x.restore();
}

export function paintBackdrop(x: Ctx2, M: Model) {
  const el = M.elem, el2 = M.elem2;
  const tier = M.rankTier;
  const deep = mix(el, [14, 10, 26], 0.78);
  const midC = mix(el, [40, 30, 70], 0.45);
  x.fillStyle = radGrad(x, 50, 42, 4, 80, [[0, mix(midC, M.glow, 0.25)], [0.55, mix(midC, deep, 0.5)], [1, deep]]);
  x.fillRect(0, 0, 100, 100);
  if (M.look.elements.length > 1) {
    x.fillStyle = radGrad(x, 100, 100, 0, 70, [[0, el2, 0.4], [1, el2, 0]]); x.fillRect(0, 0, 100, 100);
  }
  motif(x, M.look.elements[0] ?? 'none', el, M.seed, 1);
  if (M.look.elements[1]) motif(x, M.look.elements[1], el2, M.seed ^ 77, 0.5);
  // rank glow behind the head
  const rc = tier >= 4 ? mix(M.rankC, M.glow, 0.3) : M.glow;
  const a = [0.16, 0.2, 0.26, 0.32, 0.45, 0.6][tier] ?? 0.2;
  x.save(); x.globalCompositeOperation = 'lighter';
  x.fillStyle = radGrad(x, 50, 40, 2, 46, [[0, rc, a], [0.5, rc, a * 0.35], [1, rc, 0]]); x.fillRect(0, 0, 100, 100);
  if (tier >= 5) {
    for (let i = 0; i < 16; i++) { const t = i / 16 * Math.PI * 2; x.fillStyle = css(M.rankC, 0.07); x.beginPath(); x.moveTo(50, 40); x.lineTo(50 + Math.cos(t - 0.05) * 80, 40 + Math.sin(t - 0.05) * 80); x.lineTo(50 + Math.cos(t + 0.05) * 80, 40 + Math.sin(t + 0.05) * 80); x.fill(); }
  }
  x.restore();
}

export function paintVignette(x: Ctx2, M: Model) {
  x.fillStyle = radGrad(x, 50, 46, 34, 78, [[0, [6, 4, 12], 0], [1, [6, 4, 12], 0.55]]);
  x.fillRect(0, 0, 100, 100);
  if (M.rankTier >= 4) {
    x.strokeStyle = css(M.rankC, M.rankTier >= 5 ? 0.5 : 0.3); x.lineWidth = 1.2;
    x.strokeRect(0.6, 0.6, 98.8, 98.8);
  }
}

/** Aura particles in front of the bust (kept off the face). */
export function paintAura(x: Ctx2, M: Model) {
  const st = M.app.auraStyle;
  if (!st || st === 'none') return;
  const R = rng(M.seed ^ 0xa0a);
  const g = mix(M.glow, [255, 255, 255], 0.3);
  const spot = (): [number, number] => {
    for (;;) {
      const px = 4 + R() * 92, py = 6 + R() * 90;
      if (px > 26 && px < 74 && py > 14 && py < 74) continue;
      return [px, py];
    }
  };
  x.save();
  const n = 4 + M.rankTier;
  switch (st) {
    case 'sparks': x.globalCompositeOperation = 'lighter'; for (let i = 0; i < n + 3; i++) { const [a, b] = spot(); twinkle(x, a, b, 1 + R() * 1.8, g, 0.9); } break;
    case 'motes': x.globalCompositeOperation = 'lighter'; for (let i = 0; i < n + 4; i++) { const [a, b] = spot(); glowDot(x, a, b, 1.2 + R() * 1.8, g, 0.8); } break;
    case 'halo': x.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const [a, b] = spot(); glowDot(x, a, b, 2 + R() * 2.5, mix(g, [255, 230, 150], 0.4), 0.5); } break;
    case 'flames': {
      x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) {
        const [a, b] = spot(); const h = 3 + R() * 4;
        x.fillStyle = linGrad(x, a, b, a, b - h, [[0, M.elem, 0.8], [1, g, 0]]);
        x.fill(spline([[a - 1.2, b], [a - 0.6, b - h * 0.5], [a + (R() - 0.5) * 1.5, b - h, 0], [a + 1, b - h * 0.5], [a + 1.2, b]]));
      }
      break;
    }
    case 'electric': {
      x.globalCompositeOperation = 'lighter'; x.strokeStyle = css(g, 0.85); x.lineWidth = 0.6;
      for (let i = 0; i < Math.ceil(n / 2) + 1; i++) {
        let [a, b] = spot(); x.beginPath(); x.moveTo(a, b);
        for (let k = 0; k < 4; k++) { a += (R() - 0.5) * 6; b += (R() - 0.5) * 6; x.lineTo(a, b); }
        x.stroke();
      }
      break;
    }
    case 'frost': {
      x.strokeStyle = css(mix(g, [220, 240, 255], 0.5), 0.8); x.lineWidth = 0.4;
      for (let i = 0; i < n; i++) { const [a, b] = spot(); const r = 1.2 + R() * 1.6; for (let k = 0; k < 3; k++) { const t = k * Math.PI / 3; x.beginPath(); x.moveTo(a - Math.cos(t) * r, b - Math.sin(t) * r); x.lineTo(a + Math.cos(t) * r, b + Math.sin(t) * r); x.stroke(); } }
      break;
    }
    case 'leaves': {
      for (let i = 0; i < n; i++) {
        const [a, b] = spot(); const sz = 1.6 + R() * 1.4;
        x.save(); x.translate(a, b); x.rotate(R() * 6);
        x.fillStyle = css(mix([90, 180, 80], M.acc.base, 0.2), 0.85);
        x.fill(spline([[-sz, 0, 0], [0, -sz * 0.55], [sz, 0, 0], [0, sz * 0.55]])); x.restore();
      }
      break;
    }
    case 'shadow': {
      for (let i = 0; i < 3; i++) { const a = R() < 0.5 ? R() * 20 : 80 + R() * 20, b = 70 + R() * 30; x.fillStyle = radGrad(x, a, b, 0, 16, [[0, [12, 4, 24], 0.55], [1, [12, 4, 24], 0]]); x.fillRect(a - 16, b - 16, 32, 32); }
      x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) { const [a, b] = spot(); glowDot(x, a, b, 1 + R(), mix(M.glow, [160, 80, 255], 0.5), 0.6); }
      break;
    }
  }
  x.restore();
}
