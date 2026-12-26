// Headwear for the bust painter (head-local units, see hair.ts).
import type { Model } from './model';
import { Painter, Ctx2, V, spline, ellipse, lock, taper, tone, Tone, css, mix, linGrad, radGrad, glowDot, twinkle } from './paint';
import { RGB } from '../core/color';
import { paintWearEars, paintWearHat, wearEars, wearHat } from './wear';

export interface HeadPlan {
  /** region where hair may be painted (head-local); undefined = everywhere */
  hairClip?: Path2D;
  casters: Path2D[];
  top: number;
  back?: () => void;   // before back hair
  mid?: () => void;    // after the face, before the front hair (ears, horns)
  front?: () => void;  // after the front hair
}

const below = (pts: V[]): Path2D => spline([[-90, pts[0][1], 0], ...pts, [90, pts[pts.length - 1][1], 0], [90, 200, 0], [-90, 200, 0]]);

function shadeGrad(s: Ctx2, T: Tone, x0: number, y0: number, x1: number, y1: number) {
  s.fillStyle = linGrad(s, x0, y0, x1, y1, [[0, T.hi, 0.6], [0.45, T.base, 0], [1, T.deep, 0.65]]);
  s.fillRect(-90, -90, 180, 180);
}

function band(P: Painter, M: Model, T: Tone, y: number, h: number, o: { plate?: boolean; tails?: boolean; terry?: boolean } = {}) {
  const top: V[] = [[-21.4, y + 3.5], [-12, y - 1.5], [3, y - 2.6], [14.5, y - 1], [21, y + 3]];
  const bot: V[] = [[21.2, y + 3 + h], [14.5, y - 1 + h], [3, y - 2.6 + h], [-12, y - 1.5 + h], [-21.6, y + 3.5 + h]];
  if (o.tails) {
    const t1 = taper([[-20.5, y + 2.5], [-27, y + 1.2], [-33, y + 5.5], [-40, y + 6], [-44, y + 10]], 4.2, 3.4);
    const t2 = taper([[-20.5, y + 3.5], [-26, y + 8], [-28.5, y + 15], [-34, y + 19], [-36, y + 24]], 4, 3.2);
    P.part([t2, t1], css(T.base), T.ink, (s) => { shadeGrad(s, T, -20, y, -40, y + 22); s.fillStyle = css(T.deep, 0.35); s.fill(t2); });
  }
  P.part([spline([...top, ...bot])], css(T.base), T.ink, (s) => {
    shadeGrad(s, T, -20, y - 3, 20, y + h + 3);
    if (o.terry) { s.strokeStyle = css(T.lo, 0.5); s.lineWidth = 0.35; for (let i = -20; i < 21; i += 1.4) { s.beginPath(); s.moveTo(i, y - 4); s.lineTo(i + 0.4, y + h + 4); s.stroke(); } s.fillStyle = css(M.trim.base); s.fill(spline([[-21.5, y + 3.5 + h * 0.4], [3, y - 2.6 + h * 0.4], [21, y + 3 + h * 0.4], [21, y + 3 + h * 0.62], [3, y - 2.6 + h * 0.62], [-21.5, y + 3.5 + h * 0.62]])); }
    s.fillStyle = css(T.hi, 0.35); s.fill(spline([[-18, y + 2], [3, y - 1.8], [18, y + 1.6], [3, y - 0.8]]));
  });
  if (o.tails) P.part([ellipse(-21, y + 3 + h * 0.4, 2.6, 3)], css(T.base), T.ink, (s) => shadeGrad(s, T, -23, y, -19, y + 6));
  if (o.plate) {
    const Mt = M.metal;
    const p = spline([[-2, y - 3.2, 0.3], [12.6, y - 2.4, 0.3], [12.4, y + h + 0.6, 0.3], [-2, y + h - 0.2, 0.3]]);
    P.part([p], css(Mt.base), Mt.ink, (s) => {
      s.fillStyle = linGrad(s, -2, y - 3, 12, y + h, [[0, mix(Mt.hi, [255, 255, 255], 0.5)], [0.45, Mt.base], [1, Mt.deep]]); s.fill(p);
      s.strokeStyle = css(Mt.deep, 0.9); s.lineWidth = 0.6; s.lineCap = 'round';
      const cx = 5.3, cy = y + h / 2 - 1;
      // original engraving (a diamond with a split line), never a real-world village mark
      s.beginPath(); s.moveTo(cx - 2.4, cy); s.lineTo(cx, cy - 1.9); s.lineTo(cx + 2.4, cy); s.lineTo(cx, cy + 1.9); s.closePath(); s.stroke();
      s.beginPath(); s.moveTo(cx - 4, cy); s.lineTo(cx + 4, cy); s.stroke();
      s.fillStyle = css(Mt.deep); for (const [a, b] of [[-0.6, y - 1.6], [11, y - 1], [-0.6, y + h - 1.4], [11, y + h - 0.6]]) s.fill(ellipse(a, b, 0.45, 0.45));
    });
  }
}

/** The hat's own colour when the name asks for one. */
const hatOwn = (M: Model): Tone | undefined => (M.st.hatTint ? tone(M.st.hatTint) : undefined);
function hatColor(M: Model): Tone {
  const own = hatOwn(M);
  if (own) return own;
  return M.app.outfit === 'robe' || M.app.outfit === 'dress' ? M.prim : M.sec;
}

function brimHat(P: Painter, M: Model, T: Tone, brim: Path2D, crown: Path2D, bandP: Path2D | null, bandC: Tone) {
  P.part([brim], css(T.base), T.ink, (s) => { shadeGrad(s, T, -20, -20, 20, -6); s.fillStyle = css(T.deep, 0.4); s.fill(crown); });
  P.part([crown], css(T.base), T.ink, (s) => shadeGrad(s, T, -14, -40, 16, -12));
  if (bandP) P.part([bandP], css(bandC.base), bandC.ink, (s) => shadeGrad(s, bandC, -14, -20, 16, -12), { lw: 0.8 });
}

export function planHeadwear(P: Painter, M: Model): HeadPlan {
  const v = M.variant;
  const h = M.head;
  const plan: HeadPlan = { casters: [], top: 0 };
  const furT = M.creature ? M.skin : M.hairT;
  const wear = wearHat(v);
  if (wear) {
    plan.top = wear.top * 2.62;
    if (wear.caps) { plan.hairClip = below([[-30, -10], [0, -12.5], [30, -10]]); plan.casters.push(ellipse(2, -11, 21, 4.6)); }
    plan.front = () => paintWearHat(P, M, v);
    return plan;
  }
  if (wearEars(v)) { plan.top = -30; plan[v === 'elephant' || v === 'pig' ? 'front' : 'mid'] = () => paintWearEars(P, M, v); return plan; }
  switch (h) {
    case 'none': return plan;
    case 'halo': {
      plan.top = -40;
      plan.front = () => {
        const x = P.x;
        const g = mix(M.glow, [255, 236, 160], 0.4);
        x.save(); x.globalCompositeOperation = 'lighter';
        glowDot(x, -2, -36, 20, g, 0.4);
        x.strokeStyle = css(g, 0.5); x.lineWidth = 4.5; x.stroke(ellipse(-2, -36, 15, 4.4, -0.08));
        x.restore();
        x.strokeStyle = css(mix(g, [255, 255, 255], 0.6)); x.lineWidth = 1.6; x.stroke(ellipse(-2, -36, 15, 4.4, -0.08));
      };
      return plan;
    }
    case 'leaves': {
      plan.top = -32;
      plan.front = () => {
        const L = tone(mix([78, 168, 70], M.acc.base, 0.15));
        const leaf = (bx: number, by: number, tx: number, ty: number) => spline([[bx, by, 0], [(bx + tx) / 2 + (ty - by) * 0.3, (by + ty) / 2 - (tx - bx) * 0.3], [tx, ty, 0], [(bx + tx) / 2 - (ty - by) * 0.3, (by + ty) / 2 + (tx - bx) * 0.3]]);
        const ls = [leaf(-4, -21, -14, -33), leaf(-3, -21, 3, -35), leaf(-1, -21, 10, -30), leaf(-14, -14, -24, -20), leaf(12, -15, 19, -22)];
        P.line(spline([[-4, -18], [-3.5, -24], [-2, -28]], false), [90, 120, 50], 0.8);
        P.part(ls, css(L.base), L.ink, (s) => { shadeGrad(s, L, -10, -34, 10, -18); s.strokeStyle = css(L.hi, 0.7); s.lineWidth = 0.4; s.beginPath(); s.moveTo(-4, -21); s.lineTo(-13, -32); s.moveTo(-3, -21); s.lineTo(2.6, -33.6); s.moveTo(-1, -21); s.lineTo(9.4, -29.4); s.stroke(); });
      };
      return plan;
    }
    case 'hood': {
      const T = hatOwn(M) ?? (M.app.outfit === 'cloak' || M.app.outfit === 'robe' ? M.prim : M.sec);
      plan.top = -30;
      const outer: V[] = [[-27, 44, 0], [-29.5, 20], [-29.5, 0], [-26, -16], [-14, -28.5], [2, -30.5], [17, -25.5], [26.5, -11], [27.5, 8], [25.5, 26], [27, 44, 0]];
      const inner: V[] = [[21, 44, 0], [20.6, 24], [21.6, 2], [16.5, -15.5], [2, -22], [-12, -19], [-21.4, -6], [-22.8, 12], [-21.4, 28], [-22, 44, 0]];
      plan.hairClip = spline([...inner, [-60, 60, 0], [60, 60, 0]]);
      plan.back = () => P.part([spline([...outer, [12, 48], [-14, 48]])], css(T.base), T.ink, (s) => { s.fillStyle = css(T.deep, 0.75); s.fillRect(-50, -40, 100, 90); });
      plan.front = () => {
        P.part([spline([...outer, ...inner])], css(T.base), T.ink, (s) => {
          shadeGrad(s, T, -24, -26, 26, 20);
          s.strokeStyle = css(T.lo, 0.8); s.lineWidth = 0.6;
          s.stroke(spline([[-25, 14], [-26, -8], [-13, -25], [6, -27]], false));
          s.stroke(spline([[24.5, 30], [24, 10], [20, -14]], false));
          s.strokeStyle = css(M.trim.base, 0.95); s.lineWidth = 1.1; s.stroke(spline(inner.slice(1, -1).map(([a, b]) => [a + (a < 0 ? -0.9 : 0.9), b] as V), false));
        });
      };
      plan.casters.push(spline([[-21, -6], [-12, -19], [2, -22], [16.5, -15.5], [21.6, 2], [18, -10], [2, -17], [-12, -14]]));
      return plan;
    }
    case 'strawhat': {
      plan.top = -34;
      plan.hairClip = below([[-30, -13], [0, -11], [30, -12.5]]);
      const T = tone([232, 196, 110], 0.9);
      const brim = ellipse(1, -13.5, 33, 8.5, 0.05);
      plan.casters.push(ellipse(1, -12, 30, 7, 0.05));
      plan.front = () => {
        const crown = spline([[-19, -14], [-19.5, -26], [-8, -34], [8, -34], [20.5, -26], [20, -13]]);
        brimHat(P, M, T, brim, crown, spline([[-19.2, -20], [0, -18.6], [20.2, -19.6], [20.1, -14.6], [0, -13.4], [-19.1, -15]]), tone([206, 52, 56]));
        const x = P.x; x.save(); x.clip(brim); x.strokeStyle = css(T.lo, 0.5); x.lineWidth = 0.35;
        for (let i = 0; i < 9; i++) x.stroke(ellipse(1, -13.5, 17 + i * 2, 3.5 + i * 0.6, 0.05));
        x.restore();
      };
      return plan;
    }
    case 'headband': {
      const T = v === 'sweatband' ? tone(mix([244, 242, 236], M.prim.base, 0.25), 0.8) : v === 'bandana' ? hatOwn(M) ?? M.acc : M.sec;
      if (v === 'bandana') {
        plan.top = -24;
        plan.hairClip = below([[-22, -5], [0, -9], [22, -5]]);
        plan.front = () => {
          P.part([spline(lock(-20, -2, -33, 10, 4.6, -0.2)), spline(lock(-20, -3, -34, 0, 4, 0.15))], css(T.base), T.ink, (s) => shadeGrad(s, T, -20, -4, -34, 10));
          const cap = spline([[-21.6, 0], [-21.6, -12], [-12, -22], [2, -23.5], [15, -19], [21.5, -6], [21.4, -2], [10, -5.6], [0, -6.4], [-12, -4]]);
          P.part([cap], css(T.base), T.ink, (s) => {
            shadeGrad(s, T, -16, -22, 18, -2);
            s.fillStyle = css(mix(T.hi, [255, 255, 255], 0.5), 0.85);
            for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 6 + (i * 7 % 13); s.fill(ellipse(Math.cos(a) * r, -12 + Math.sin(a) * r * 0.6, 0.7, 0.6)); }
          });
          P.part([ellipse(-21, -1, 3, 3.4)], css(T.base), T.ink, (s) => shadeGrad(s, T, -24, -4, -18, 2));
        };
        plan.casters.push(spline([[-21.6, 0], [-12, -4], [0, -6.4], [10, -5.6], [21.4, -2]], false));
        return plan;
      }
      plan.top = -20;
      const y = v === 'sweatband' ? -9.5 : -8.4;
      const hh = v === 'sweatband' ? 6 : 4.2;
      plan.front = () => band(P, M, T, y, hh, { plate: v === 'plate-band', tails: v === 'cloth-band' || v === 'plate-band', terry: v === 'sweatband' });
      return plan;
    }
    case 'crown': {
      const G = M.gold;
      if (v === 'circlet') {
        plan.top = -20;
        plan.front = () => {
          P.part([spline([[-21.3, -2.4], [-12, -7.6], [3, -9], [14.5, -7.4], [20.9, -3.2], [20.9, -1.6], [14.5, -5.6], [3, -7.2], [-12, -5.8], [-21.4, -0.6]])], css(G.base), G.ink, (s) => shadeGrad(s, G, -20, -9, 20, -1), { lw: 0.8 });
          glowDot(P.x, 4, -6.5, 5, M.glow, 0.6);
          P.part([spline([[4, -10.4, 0], [6.4, -7, 0.6], [4, -3.4, 0], [1.6, -7, 0.6]])], css(mix(M.acc.base, M.glow, 0.3)), G.ink, (s) => { s.fillStyle = '#fff'; s.fill(ellipse(3.3, -7.8, 0.6, 1)); }, { lw: 0.8 });
        };
        return plan;
      }
      if (v === 'laurel') {
        plan.top = -22;
        plan.front = () => {
          const ls: Path2D[] = [];
          for (let i = 0; i < 7; i++) {
            const t = i / 6;
            const bx = -20 + t * 32, by = -3 - Math.sin(t * Math.PI * 0.9) * 8 - t * 2;
            ls.push(spline([[bx, by, 0], [bx - 1.6, by - 2.8], [bx - 4.2, by - 3.6, 0], [bx - 2.4, by - 0.6]]));
            ls.push(spline([[bx, by, 0], [bx - 1.6, by + 2.4], [bx - 4.4, by + 2.8, 0], [bx - 2.6, by + 0.4]]));
          }
          P.part(ls, css(G.base), G.ink, (s) => shadeGrad(s, G, -20, -14, 14, 0), { lw: 0.7 });
        };
        return plan;
      }
      plan.top = -36;
      plan.front = () => {
        const pts: V[] = [[-15, -12.6, 0]];
        const n = 5;
        for (let i = 0; i < n; i++) {
          const x0 = -15 + i * 6.6, mid = x0 + 3.3;
          pts.push([x0 + 0.6, -19 - i * 0.2, 0], [mid, -29 - (i === 2 ? 3 : 0), 0], [x0 + 6, -19.4 - i * 0.2, 0]);
        }
        pts.push([18, -13.6, 0], [2, -10.6]);
        P.part([spline(pts)], css(G.base), G.ink, (s) => { shadeGrad(s, G, -14, -32, 18, -12); s.fillStyle = css(G.deep, 0.5); s.fillRect(-20, -17, 40, 1); });
        for (let i = 0; i < n; i++) P.part([ellipse(-11.7 + i * 6.6, -29.4 - (i === 2 ? 3 : 0), 1.3, 1.3)], css(G.hi), G.ink, undefined, { lw: 0.6 });
        P.part([ellipse(1.8, -15, 1.8, 2), ellipse(-8.4, -15.2, 1.3, 1.5), ellipse(11.4, -15.4, 1.3, 1.5)], css(mix(M.acc.base, M.glow, 0.25)), G.ink, (s) => { s.fillStyle = 'rgba(255,255,255,0.8)'; s.fillRect(-10, -16.4, 22, 0.6); }, { lw: 0.6 });
      };
      return plan;
    }
    case 'helmet': {
      const T = hatOwn(M) ?? tone(mix(M.metal.base, M.prim.base, 0.25), 1.3);
      plan.top = v === 'horned' ? -38 : v === 'winged' ? -34 : v === 'open' ? -34 : -26;
      const edge: V[] = [[-23, 8], [-21, -4], [-10, -8.6], [4, -9.8], [16, -8], [22.4, -1], [22.6, 8]];
      plan.hairClip = below([[-30, 9], [-23, 9], [-21, -3], [-10, -7.6], [4, -8.8], [16, -7], [22.4, 0], [30, 9]]);
      plan.casters.push(spline(edge, false));
      const dome = spline([...edge, [23.8, -8], [18, -20], [4, -25.2], [-12, -22.6], [-22.6, -13]]);
      plan.mid = () => {
        if (v === 'horned') {
          const B = tone([232, 222, 196], 0.9);
          P.part([spline([[-18, -10, 0], [-30, -16], [-34, -32, 0], [-26, -22], [-15, -16]]), spline([[18, -12, 0], [27, -20], [29, -34, 0], [23, -24], [15, -18]])], css(B.base), B.ink, (s) => shadeGrad(s, B, -30, -34, 0, -10));
        }
        if (v === 'winged') {
          const W = tone([240, 240, 248], 0.8);
          for (const sd of [-1, 1]) {
            const bx = sd * 20, by = -10;
            P.part([spline([[bx, by + 2, 0], [bx + sd * 6, by - 8], [bx + sd * 13, by - 20, 0], [bx + sd * 8, by - 13], [bx + sd * 11, by - 14, 0], [bx + sd * 6, by - 8], [bx + sd * 8, by - 6, 0], [bx + sd * 2, by - 2]])], css(W.base), W.ink, (s) => shadeGrad(s, W, bx, by - 20, bx + sd * 12, by));
          }
        }
      };
      plan.front = () => {
        P.part([dome], css(T.base), T.ink, (s) => {
          s.fillStyle = radGrad(s, -8, -16, 1, 30, [[0, mix(T.hi, [255, 255, 255], 0.45)], [0.35, T.base], [1, T.deep]]); s.fillRect(-40, -40, 80, 60);
          s.strokeStyle = css(M.trim.base); s.lineWidth = 1.6; s.stroke(spline(edge.map(([a, b]) => [a, b - 1.2] as V), false));
          s.strokeStyle = css(T.deep, 0.8); s.lineWidth = 0.6; s.stroke(spline([[2, -9], [4, -18], [3.6, -25]], false));
          s.fillStyle = css(T.deep); for (const [a, b] of [[-17, -2], [-6, -6], [10, -6.6], [19, -2.4]]) s.fill(ellipse(a, b, 0.6, 0.6));
        });
        if (v === 'visor') {
          const vis = spline([[-21.6, 4], [-12, 1.4], [4, 0.6], [16, 1.6], [22.6, 4], [22, 15], [12, 16.6], [0, 16.4], [-12, 15.6], [-21.6, 14]]);
          const x = P.x;
          x.save(); x.fillStyle = css(mix(M.glow, M.elem, 0.5), 0.3); x.fill(vis);
          x.fillStyle = linGrad(x, -20, 2, 20, 16, [[0, [255, 255, 255], 0.35], [0.3, [255, 255, 255], 0], [0.7, [255, 255, 255], 0], [0.8, [255, 255, 255], 0.3], [1, [255, 255, 255], 0]]); x.fill(vis);
          x.strokeStyle = css(T.ink); x.lineWidth = P.lw * 1.4; x.stroke(vis); x.restore();
        }
        if (v === 'open') {
          P.part([spline([[3.4, -9.4, 0], [6.6, -9.6, 0], [7, 11, 0.4], [5, 13, 0], [3.4, 11, 0.4]])], css(T.base), T.ink, (s) => shadeGrad(s, T, 3, -9, 7, 12), { lw: 0.8 });
          const Pl = tone([206, 50, 56]);
          P.part([spline([[-2, -24, 0], [-10, -34], [-26, -34, 0], [-18, -28], [-28, -26, 0], [-12, -22], [-4, -21]])], css(Pl.base), Pl.ink, (s) => shadeGrad(s, Pl, -26, -34, -2, -21));
        }
      };
      return plan;
    }
    case 'horns': {
      const darkHair = (M.hairT.base[0] + M.hairT.base[1] + M.hairT.base[2]) / 3 < 90;
      const dark = !darkHair && M.look.elements.some((e) => e === 'dark' || e === 'void' || e === 'fire');
      const B = dark ? tone(mix([90, 60, 80], M.prim.deep, 0.3), 1.1) : tone(mix([236, 226, 202], M.prim.base, 0.08), 0.9);
      plan.top = v === 'antlers' ? -50 : v === 'straight' ? -42 : v === 'curled' ? -32 : -27;
      plan.mid = () => {
        let ps: Path2D[] = [];
        if (v === 'curled') ps = [
          taper([[-7, -19], [-17, -27], [-28, -22], [-31, -10], [-26, -1], [-20, -4], [-21, -10], [-25, -10]], 7, 2.4),
          taper([[12, -19], [20, -25], [27, -19], [28, -10], [25, -5]], 5.6, 2),
        ];
        else if (v === 'antlers') {
          const a = (sd: number, bx: number) => [
            taper([[bx, -18], [bx + sd * 3, -30], [bx + sd * 2, -42], [bx + sd * 6, -52]], 3.6, 1.2),
            taper([[bx + sd * 2.6, -27], [bx + sd * 9, -32], [bx + sd * 13, -40]], 2.4, 0.9),
            taper([[bx + sd * 2.4, -38], [bx - sd * 2, -44], [bx - sd * 3, -49]], 2, 0.8),
          ];
          ps = [...a(-1, -8), ...a(1, 9)];
        } else if (v === 'straight') ps = [taper([[-8, -16], [-10, -26], [-14, -40]], 6.4, 0.3), taper([[9, -17], [11, -27], [14, -39]], 5.6, 0.3)];
        else ps = [taper([[-8, -17], [-9, -22], [-11, -27]], 5, 0.6), taper([[10, -17], [11, -22], [13, -26]], 4.4, 0.6)];
        P.part(ps, css(B.base), B.ink, (s) => {
          shadeGrad(s, B, -24, -44, 22, -8);
          s.fillStyle = linGrad(s, 0, -16, 0, -50, [[0, B.deep, 0.5], [0.5, B.deep, 0], [1, B.hi, 0.4]]); s.fillRect(-40, -60, 80, 50);
          if (v === 'curled' || v === 'straight') {
            s.strokeStyle = css(B.lo, 0.85); s.lineWidth = 0.5;
            const rings = v === 'curled' ? [[-15, -25.5, 0.2], [-21, -26.4, 0], [-26, -24, -0.6], [-29.4, -17, -1.2], [-30, -10, -1.6], [19, -23.6, 0.6], [24, -21, 1]] : [[-9.6, -24, 0], [-11, -29, 0], [10.6, -25, 0], [11.8, -30, 0]];
            for (const [a, b, r] of rings) { s.save(); s.translate(a, b); s.rotate(r); s.beginPath(); s.moveTo(-3.4, -0.6); s.quadraticCurveTo(0, 1, 3.4, -0.6); s.stroke(); s.restore(); }
          }
        });
      };
      return plan;
    }
    case 'ears': {
      const cowl = M.app.accessory === 'mask' && !M.creature;
      const T = cowl ? tone(mix(M.prim.deep, [26, 22, 34], 0.4), 1) : furT;
      const inner: RGB = mix(T.base, [255, 150, 170], 0.55);
      plan.top = v === 'rabbit' ? -54 : v === 'fox' ? -40 : v === 'mouse' ? -36 : -34;
      if (cowl) {
        plan.hairClip = below([[-60, 60], [60, 60]]);
        plan.front = () => {
          const p = spline([[-21.6, 18], [-22.4, 0], [-20, -12], [-12, -21.8], [2, -23.4], [15, -18.4], [21.4, -6], [21.8, 6], [20.6, 14], [14, 16.6], [10.6, 19.4, 0.4], [6.4, 19.8], [2, 17.6], [-6, 17.4], [-14, 18.6], [-19.6, 21]]);
          P.part([p], css(T.base), T.ink, (s) => {
            shadeGrad(s, T, -18, -22, 22, 20);
            s.fillStyle = css(T.hi, 0.35); s.fill(spline([[-16, -12], [-6, -19], [4, -19.6], [-6, -16]]));
            s.strokeStyle = css(T.lo, 0.9); s.lineWidth = 0.6; s.stroke(spline([[9, 2], [10.4, 12], [10.6, 18]], false));
          });
          const g = mix(M.glow, [255, 255, 255], 0.6);
          const x = P.x;
          x.save(); x.globalCompositeOperation = 'lighter'; glowDot(x, -6.4, 9.6, 6, M.glow, 0.35); glowDot(x, 13, 9.4, 4.4, M.glow, 0.35); x.restore();
          x.fillStyle = css(g);
          x.fill(spline([[-11.6, 10.4, 0], [-7, 7.4], [-1.6, 8.6, 0], [-6.4, 11.4]]));
          x.fill(spline([[9.4, 8.8, 0], [13, 7.4], [16.6, 9.8, 0], [13, 11]]));
        };
      }
      const ear = (pts: V[], inn: V[] | null, tip?: V[]) => {
        P.part([spline(pts)], css(T.base), T.ink, (s) => {
          shadeGrad(s, T, -20, -40, 20, -10);
          if (inn && !cowl) { s.fillStyle = css(inner); s.fill(spline(inn)); s.fillStyle = css(mix(inner, T.deep, 0.4), 0.6); s.fill(spline(inn.map(([a, b, k]) => [a + 0.8, b + 1.2, k] as V))); }
          if (tip) { s.fillStyle = css(v === 'fox' ? [250, 246, 238] : mix(T.deep, [20, 14, 20], 0.6)); s.fill(spline(tip)); }
        });
      };
      plan.mid = () => {
        switch (v) {
          case 'cat':
            ear([[-20, -8], [-23, -32, 0], [-6, -20]], cowl ? null : [[-18.4, -12], [-21.4, -28, 0], [-10, -19]]);
            ear([[6, -20], [17.5, -33, 0], [19.5, -8]], [[9, -19.6], [16.8, -29, 0], [17.4, -11]]);
            break;
          case 'fox':
            ear([[-21, -6], [-27, -38, 0], [-5, -20]], [[-19, -11], [-24, -33, 0], [-10, -19]], [[-27, -38, 0], [-23.6, -30], [-21, -32]]);
            ear([[5, -20], [19.6, -39, 0], [20.4, -6]], [[9, -19], [18.4, -33, 0], [18.4, -10]], [[19.6, -39, 0], [17, -32], [20.2, -31]]);
            break;
          case 'wolf':
            ear([[-20, -6], [-29, -32, 0], [-6, -21]], [[-18, -11], [-25.6, -28, 0], [-11, -20]]);
            ear([[6, -21], [22, -33, 0], [20.4, -7]], [[9.6, -20], [19.8, -29, 0], [18.4, -11]]);
            break;
          case 'rabbit':
            ear([[-14, -14], [-20, -36], [-17, -54, 0.6], [-10, -44], [-7, -20]], [[-13, -18], [-17.4, -36], [-15.6, -49, 0.6], [-11, -40], [-9.6, -21]]);
            ear([[4, -19], [11, -40], [18, -50, 0.6], [17, -36], [11, -17]], [[6.4, -20], [12, -37], [16.4, -45, 0.6], [15, -34], [10, -19]]);
            break;
          case 'bear':
            ear([[-21, -12], [-23.6, -22], [-17, -28], [-10, -22]], [[-19.6, -14], [-21, -21], [-17, -24], [-12.6, -20.6]]);
            ear([[8, -21], [13, -28], [20, -24.4], [19.4, -13]], [[10.4, -20.6], [13.6, -24.6], [18, -22], [17.6, -15]]);
            break;
          case 'mouse':
            ear([[-17, -14], [-29, -16], [-34, -28], [-26, -37], [-15, -32], [-11, -22]], [[-17.4, -18], [-27, -19], [-30, -27.6], [-24.6, -33], [-17, -29.6], [-14.4, -22]]);
            ear([[8, -21], [14, -34], [24, -35], [28, -25], [19.6, -13]], [[10.4, -21.6], [15.6, -31], [22.6, -31.6], [24.6, -24.6], [18.6, -16]]);
            break;
        }
      };
      return plan;
    }
    case 'hat': {
      const T = hatColor(M);
      const bandC = M.trim;
      switch (v) {
        case 'wizard': case 'witch': {
          plan.top = -62;
          plan.hairClip = below([[-30, -14], [0, -12], [30, -12]]);
          const wide = v === 'witch' ? 34 : 29;
          const brim = ellipse(1, -13, wide, v === 'witch' ? 6.4 : 7.2, 0.05);
          plan.casters.push(ellipse(2, -11, wide - 5, 6, 0.05));
          plan.front = () => {
            const crown = v === 'witch'
              ? spline([[-20, -14, 0.5], [-12, -32], [-7, -46], [-16, -52], [-29, -50, 0], [-12, -57.5], [-1, -50], [8, -32], [21, -13, 0.5]])
              : spline([[-20.5, -14, 0.5], [-14, -30], [-9, -44], [-14, -56], [-26, -61, 0], [-4, -55], [5, -40], [10, -28], [21.5, -13, 0.5]]);
            brimHat(P, M, T, brim, crown, spline([[-20, -20], [1, -19], [20.6, -19.6], [21, -14], [1, -12.6], [-20.2, -14.4]]), bandC);
            if (v === 'witch') P.part([spline([[-1, -20.6, 0], [5, -20.6, 0], [5, -13.6, 0], [-1, -13.4, 0]])], css(M.gold.base), M.gold.ink, (s) => { s.fillStyle = css(bandC.base); s.fillRect(0.4, -19, 3.2, 4.2); }, { lw: 0.7 });
            else { twinkle(P.x, -6, -36, 3, mix(M.gold.base, [255, 255, 255], 0.4)); twinkle(P.x, 4, -28, 2, mix(M.gold.base, [255, 255, 255], 0.4)); P.x.fillStyle = css(M.gold.hi); P.x.beginPath(); P.x.arc(2, -16.6, 2.2, 0.6, 5.2); P.x.arc(3.2, -16.8, 1.8, 5.0, 0.8, true); P.x.fill(); }
          };
          return plan;
        }
        case 'top': {
          plan.top = -50;
          plan.hairClip = below([[-30, -14], [0, -13], [30, -13]]);
          const brim = spline([[-24, -14], [-20, -18], [1, -19.6], [22, -17.6], [26, -13], [20, -10.4], [1, -9.6], [-20, -10.6]]);
          plan.casters.push(spline([[-20, -11], [1, -9.6], [20, -10.4]], false));
          plan.front = () => brimHat(P, M, T, brim, spline([[-19, -15, 0.4], [-20, -46, 0.4], [-3, -48.6], [19.5, -46, 0.4], [20, -14.6, 0.4], [1, -13]]), spline([[-19.2, -22], [1, -20.4], [20.2, -22], [20.1, -16], [1, -14.4], [-19.1, -16]]), bandC);
          return plan;
        }
        case 'cap': {
          plan.top = -27;
          const capEdge: V[] = [[-21.6, -2], [-12, -6], [2, -8], [14, -6.5], [21, -3]];
          plan.hairClip = below([[-30, -1], ...capEdge, [30, -2]]);
          plan.casters.push(spline([[4, -7], [20, -6], [34, -2]], false));
          plan.front = () => {
            const crown = spline([...capEdge, [22.4, -12], [16, -22], [2, -26], [-12, -23.6], [-21.6, -13]]);
            P.part([crown], css(T.base), T.ink, (s) => { s.fillStyle = radGrad(s, -6, -18, 1, 28, [[0, T.hi], [0.4, T.base], [1, T.deep]]); s.fillRect(-30, -30, 60, 30); s.strokeStyle = css(T.lo, 0.8); s.lineWidth = 0.5; s.stroke(spline([[2, -8], [4, -18], [2, -26]], false)); });
            const vis = spline([[2, -8.6], [16, -8.6], [30, -5], [34, -2.6], [26, -1.6], [14, -4.2], [3, -5.4]]);
            P.part([vis], css(T.base), T.ink, (s) => { shadeGrad(s, T, 2, -9, 34, -2); s.fillStyle = css(T.deep, 0.5); s.fill(spline([[3, -5.6], [14, -4.4], [26, -1.8], [34, -2.6], [26, -0.8], [14, -3], [3, -4.6]])); });
            P.part([ellipse(2, -25.8, 1.8, 1.1)], css(bandC.base), bandC.ink, undefined, { lw: 0.6 });
            if (M.st.emblem !== 'none') { const g = mix(bandC.base, [255, 255, 255], 0.2); P.x.fillStyle = css(g); P.x.fill(ellipse(5, -15, 4, 4)); P.x.fillStyle = css(T.base); P.x.font = 'bold 5px system-ui'; P.x.textAlign = 'center'; P.x.textBaseline = 'middle'; P.x.fillText(String.fromCharCode(65 + M.seed % 26), 5, -14.8); }
          };
          return plan;
        }
        case 'beret': {
          plan.top = -30;
          plan.hairClip = below([[-30, -10], [-22, -10], [0, -14], [24, -12], [30, -12]]);
          plan.front = () => {
            P.part([spline([[-24, -12], [-26, -20], [-14, -29], [6, -29], [20, -22], [22, -13], [6, -12.6], [-10, -10.6]])], css(T.base), T.ink, (s) => { shadeGrad(s, T, -20, -28, 20, -10); s.fillStyle = css(T.deep, 0.5); s.fill(spline([[-22, -12.4], [6, -13.4], [21, -13.6], [6, -11.4], [-10, -10]])); });
            P.part([spline([[-4, -28.6, 0], [-3.4, -32.4], [-1.4, -28.8, 0]])], css(T.base), T.ink, undefined, { lw: 0.6 });
          };
          return plan;
        }
        case 'tricorn': {
          plan.top = -38;
          plan.hairClip = below([[-30, -14], [0, -12], [30, -12]]);
          plan.casters.push(ellipse(3, -11, 24, 5));
          plan.front = () => {
            const crown = spline([[-19, -14], [-18, -28], [2, -33], [19, -27], [20, -13]]);
            P.part([crown], css(T.base), T.ink, (s) => shadeGrad(s, T, -14, -32, 16, -12));
            const brim = spline([[-33, -24, 0], [-20, -18], [-6, -15], [6, -10, 0], [16, -16], [30, -24, 0], [24, -14], [8, -6], [6, -7, 0], [2, -6], [-16, -10], [-28, -16]]);
            P.part([brim], css(T.base), T.ink, (s) => { shadeGrad(s, T, -30, -24, 30, -6); });
            const x = P.x; x.save(); x.lineCap = 'round'; x.strokeStyle = css(M.gold.ink); x.lineWidth = 1.6 + P.lw; x.stroke(spline([[-33, -24], [-20, -18], [-6, -15], [6, -10.4], [16, -16], [30, -24]], false));
            x.strokeStyle = css(M.gold.base); x.lineWidth = 1.4; x.stroke(spline([[-33, -24], [-20, -18], [-6, -15], [6, -10.4], [16, -16], [30, -24]], false)); x.restore();
            const sk = tone([240, 236, 226], 0.8);
            P.part([ellipse(-3, -21.4, 3, 2.8)], css(sk.base), sk.ink, (s) => { s.fillStyle = css(sk.ink); s.fill(ellipse(-4.2, -21.6, 0.8, 0.9)); s.fill(ellipse(-1.8, -21.6, 0.8, 0.9)); }, { lw: 0.6 });
          };
          return plan;
        }
        case 'wide': {
          plan.top = -34;
          plan.hairClip = below([[-30, -14], [0, -12], [30, -12]]);
          const brim = spline([[-36, -12], [-30, -18], [0, -21], [30, -18.6], [37, -12.6], [28, -7.6], [0, -5.6], [-28, -7.8]]);
          plan.casters.push(spline([[-30, -8], [0, -5.6], [30, -8]], false));
          plan.front = () => brimHat(P, M, T, brim, spline([[-19.4, -15, 0.4], [-19, -31], [-8, -34.6], [2, -31.4], [11, -34.6], [20, -31], [20.6, -14.6, 0.4]]), spline([[-19.4, -20.5], [1, -19.6], [20.4, -20.6], [20.6, -15.4], [1, -13.6], [-19.4, -15.6]]), bandC);
          return plan;
        }
        case 'beanie': {
          plan.top = -30;
          plan.hairClip = below([[-30, -4], [-22, -4], [0, -8], [22, -4], [30, -4]]);
          plan.casters.push(spline([[-22, -2], [0, -6], [22, -2]], false));
          plan.front = () => {
            P.part([spline([[-21.8, -5], [-22, -16], [-12, -26], [2, -28], [16, -23], [22.6, -12], [22.4, -5]])], css(T.base), T.ink, (s) => {
              shadeGrad(s, T, -18, -28, 20, -4);
              s.strokeStyle = css(T.lo, 0.6); s.lineWidth = 0.5;
              for (let i = -18; i <= 20; i += 3.4) { s.beginPath(); s.moveTo(i, -6); s.quadraticCurveTo(i * 0.7, -18, i * 0.3, -27); s.stroke(); }
            });
            P.part([spline([[-22.6, -1], [-22.6, -8.4], [0, -12.6], [23, -8], [23, -0.6], [0, -5]])], css(T.base), T.ink, (s) => {
              shadeGrad(s, T, -20, -12, 20, 0);
              s.strokeStyle = css(T.lo, 0.8); s.lineWidth = 0.45; for (let i = -21; i <= 22; i += 1.5) { s.beginPath(); s.moveTo(i, -12); s.lineTo(i, 0); s.stroke(); }
            });
            P.part([ellipse(1, -29, 4.6, 4.2)], css(bandC.base), bandC.ink, (s) => shadeGrad(s, bandC, -3, -33, 5, -25));
          };
          return plan;
        }
        case 'chef': {
          plan.top = -52;
          plan.hairClip = below([[-30, -12], [0, -11], [30, -11]]);
          plan.front = () => {
            const W2 = tone([248, 246, 242], 0.7);
            const puff: V[] = [[-19, -18], [-25, -30], [-21, -44], [-9, -51], [2, -47], [13, -52], [25, -42], [25, -30], [20, -18]];
            P.part([spline(puff)], css(W2.base), W2.ink, (s) => { shadeGrad(s, W2, -18, -48, 20, -18); s.strokeStyle = css(W2.lo, 0.8); s.lineWidth = 0.5; s.stroke(spline([[-4, -24], [-6, -36], [-2, -46]], false)); s.stroke(spline([[8, -24], [10, -36], [8, -44]], false)); });
            P.part([spline([[-19.6, -21], [1, -20], [20.4, -21], [20.6, -12.6], [1, -11.2], [-19.6, -12.8]])], css(W2.base), W2.ink, (s) => shadeGrad(s, W2, -16, -21, 16, -11));
          };
          return plan;
        }
        default: { // fedora
          plan.top = -36;
          plan.hairClip = below([[-30, -14], [0, -12], [30, -12]]);
          const brim = spline([[-27, -13], [-22, -17], [0, -19.6], [22, -17.6], [28, -12], [22, -8.4], [6, -7], [-22, -9.6]]);
          plan.casters.push(spline([[-22, -9.6], [6, -7], [22, -8.4]], false));
          plan.front = () => brimHat(P, M, T, brim, spline([[-19.4, -14.6, 0.4], [-18, -28], [-8, -34], [0, -30], [7, -34.6], [18, -29], [20.4, -14.6, 0.4]]), spline([[-19.2, -19], [1, -18], [20.2, -19], [20.4, -14.4], [1, -12.8], [-19.4, -14.6]]), bandC);
          return plan;
        }
      }
    }
  }
  return plan;
}

/** Face masks (accessory). */
export function paintMask(P: Painter, M: Model) {
  if (M.app.accessory !== 'mask') return;
  if (M.head === 'ears' && !M.creature) return; // drawn as a cowl with the ears
  const T = tone(mix(M.prim.deep, [26, 22, 34], 0.4), 1);
  if (M.st.stance === 'sneaky' || M.app.outfit === 'cloak' || M.look.elements.includes('dark') && M.head !== 'ears') {
    // cloth face mask over nose and mouth
    const p = spline([[-20.8, 17.4], [-8, 20], [9.8, 17.4], [20.2, 17.8], [19, 22.6], [12.4, 27.6], [4.6, 30.8], [-5, 28.8], [-13.6, 25], [-19.8, 21]]);
    P.part([p], css(T.base), T.ink, (s) => {
      shadeGrad(s, T, -18, 17, 20, 30);
      s.strokeStyle = css(T.lo, 0.8); s.lineWidth = 0.5;
      s.stroke(spline([[9.8, 18], [9.2, 22], [6.6, 27]], false));
      s.stroke(spline([[-12, 23.4], [-4, 26], [4, 27.6]], false));
    });
    return;
  }
  // domino / cowl mask over the eyes
  const p = spline([[-22, 2.6], [-12, 1.2], [-4, 2.4], [3, 5.6], [8, 2.6], [18, 1.2], [21.8, 3.8], [20.8, 15.6], [15.4, 21], [8.6, 18.6], [3.4, 17.6], [-4, 21.4], [-14, 21.4], [-21.6, 15]]);
  const holes = new Path2D();
  spline([[-1, 11.4], [-6.8, 6.4], [-12.8, 11.6], [-6.8, 16]], true, 1, holes);
  spline([[8.4, 11.6], [12.9, 7.2], [17.6, 11.4], [12.9, 15.2]], true, 1, holes);
  const x = P.x;
  x.save();
  const c = P.canvas;
  void c;
  P.part([p], css(T.base), T.ink, (s) => {
    shadeGrad(s, T, -18, 2, 20, 16);
    s.globalCompositeOperation = 'destination-out'; s.fillStyle = '#000'; s.fill(holes); s.globalCompositeOperation = 'source-atop';
  });
  x.fillStyle = css(mix(M.glow, [255, 255, 255], 0.5), 0.95);
  x.fill(holes);
  x.restore();
}
