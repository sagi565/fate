// ---------------------------------------------------------------------------
// Raster: a tiny "3D-to-paint" renderer for Fate's procedural sprites.
//
// Shapes are authored in WORLD units (a character frame is 48×64) and painted
// at `res` texels per unit (see ./res.ts), so a 48×64 frame is really a
// 144×192 (res 3) or 192×256 (res 4) painting.
//
// Every primitive writes a MATERIAL id, an analytic edge COVERAGE (signed
// distance → anti-aliased edges) and a lighting value from an implied surface
// normal (spheres, cylinders, cloth tubes). On resolve the lighting runs
// through the material's hue-shifted 5-tone ramp as soft cel shading (smooth
// band transitions plus a gentle painterly gradient), then a soft ink outline,
// thin internal contour lines between parts, a back rim light and an
// emissive bloom are added — a crisp, hand-painted look at any zoom.
// ---------------------------------------------------------------------------
import { RGB, ramp as mkRamp, clamp01 } from './color';
import { artRes, tagRes } from './res';

export interface Mat {
  ramp: RGB[];          // [outline, shadow, base, light, highlight]
  spec?: boolean;       // may reach the highlight step
  emissive?: boolean;   // unlit; feeds the soft glow pass
  bloom?: boolean;      // emissive only: false = bright but no glow halo (eyes, small gems near faces)
  rim?: boolean;        // receives back rim light (default true)
  outline?: boolean;    // gets the outer outline (default true)
  alpha?: number;       // 0..1
  dither?: boolean;     // legacy (pixel era): adds a faint painterly grain
  flatten?: number;     // 0..1 compress lighting toward base (soft fabric)
  /** surface response in character paint mode (Raster.paint); ignored everywhere else */
  kind?: MatKind;
  /** paint mode: neither casts nor receives contact shadows (eyes, ink, thin light) */
  flat?: boolean;
}

export type MatKind = 'cloth' | 'skin' | 'hair' | 'metal' | 'leather' | 'fur' | 'gem';

/** Character paint mode: directional key light, contact shadows, cool bounce and per-material response. */
export interface PaintMode {
  /** slides the reflections on metal (about -1..1); derive it from the pose so it moves smoothly */
  sheen: number;
  /** warm tint of light passing through skin at the shadow edge */
  flesh: RGB;
  /** colour of the light bounced up from the ground */
  bounce: RGB;
}

export interface Transform { ox: number; oy: number; sx: number; sy: number; shear: number }

export interface ShapeOpts {
  g?: number;            // contour group; internal lines appear between groups
  line?: number;         // ramp index used for internal contour (-1 = none). default 0
  lw?: number;           // internal contour width (world units) for this shape; default Raster.lineW
  bias?: number;         // added to lighting
  level?: number;        // force ramp index
  clip?: number;         // only paint where the existing material === clip
  clipAny?: boolean;     // only paint over existing pixels
  under?: boolean;       // only paint empty pixels (draws "behind")
  raw?: boolean;         // ignore transform (frame coordinates)
  rot?: number;          // ellipse only: rotation in radians (clockwise on screen)
  keep?: (lx: number, ly: number) => boolean; // extra mask in LOCAL coordinates
  /** lighting added along a LOCAL axis: [x0, y0, x1, y1, atStart, atEnd] */
  grad?: readonly [number, number, number, number, number, number];
  /** poly only: replaces the tube shading with a lighting value per LOCAL point */
  sh?: (lx: number, ly: number) => number;
}

/** Options of the soft overlay strokes (dab / stroke). */
export interface GlazeOpts {
  /** 0 = crisp anti-aliased edge, 1 = fades from the centre */
  soft?: number;
  /** only over this material */
  clip?: number;
  /** rotation in degrees (dab) */
  rot?: number;
  keep?: (lx: number, ly: number) => boolean;
}

// rotated-grid sub-samples for the `keep` mask
const KSX = [0.375, 0.875, 0.125, 0.625], KSY = [0.125, 0.375, 0.625, 0.875];

/** key light direction (up-left, toward the viewer) */
export const LX = -0.55, LY = -0.62, LZ = 0.56;

/** Occlusion taps [dx, dy (world units, toward the light), weight]: a tight contact ring + a soft cast shadow. */
const AO_TAPS = [
  0, -0.45, 0.13, -0.5, -0.4, 0.13, -0.5, 0.05, 0.08, 0.4, -0.35, 0.05,
  -0.3, -0.95, 0.12, -0.85, -0.95, 0.1, -0.45, -1.5, 0.1, 0.15, -1.3, 0.08, -0.9, -1.6, 0.06, -0.2, -2.05, 0.06,
];

const sstep = (a: number, b: number, v: number) => {
  const t = v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a);
  return t * t * (3 - 2 * t);
};

// Scratch buffers shared by every commit (no per-shape garbage).
let SC_V = new Float32Array(4096), SC_C = new Float32Array(4096), SC_D = new Float32Array(4096);
let SC_L = new Float32Array(4096);
/** KM: `keep` mask per bbox texel. PD / PF: poly() squared distance to the outline, sign flips per row */
let KM = new Uint8Array(4096);
let PD = new Float64Array(4096), PF = new Uint8Array(1024);
function scratch(n: number) {
  if (SC_V.length < n) {
    const m = Math.ceil(n * 1.25);
    SC_V = new Float32Array(m); SC_C = new Float32Array(m); SC_D = new Float32Array(m); SC_L = new Float32Array(m);
  }
  SC_C.fill(0, 0, n); SC_L.fill(0, 0, n);
}

/** scratch buffers of Raster.pillow */
const PIL = { IN: new Uint8Array(0), D2: new Float32Array(0), AX: new Float32Array(0), AY: new Float32Array(0), AW: new Float32Array(0) };

export class Raster {
  /** world-unit size */
  readonly w: number;
  readonly h: number;
  /** texels per world unit */
  readonly K: number;
  /** texel size */
  readonly W: number;
  readonly H: number;
  // top layer
  readonly mat: Uint8Array;
  readonly shade: Float32Array;
  readonly force: Float32Array;
  readonly group: Uint16Array;
  readonly cov: Float32Array;
  /** soft internal contour: strength (0..1) and the ramp index it inks with */
  readonly lineA: Float32Array;
  readonly lineLv: Int8Array;
  // what shows through a partially covered (anti-aliased) top texel
  readonly mat2: Uint8Array;
  readonly shade2: Float32Array;
  readonly force2: Float32Array;
  readonly cov2: Float32Array;
  /** paint order + contour group of the solid shape on top (contact shadows in paint mode) */
  readonly order: Uint16Array;
  readonly layer: Uint16Array;
  private nextOrder = 1;
  /** set by the character painter; null = the plain painterly look of every other sprite */
  paint: PaintMode | null = null;
  mats: (Mat | null)[] = [null];
  T: Transform = { ox: 0, oy: 0, sx: 1, sy: 1, shear: 0 };
  /** internal contour width in world units (outer outline defaults to 0.62) */
  lineW = 0.4;
  /** opt-in: clipped shapes keep the anti-aliased edge of the paint they sit on (facets, bands reaching the silhouette) */
  softClip = false;
  /** clipped details (markings, bellies, highlights) keep the contour lines and the soft edges of the form they are painted on */
  keepInk = false;
  private nextGroup = 1;
  /** signed distance (texels, + inside) written by shape tests */
  private sd = 0;

  constructor(w: number, h: number, res = artRes()) {
    this.w = w; this.h = h; this.K = res;
    this.W = Math.ceil(w * res); this.H = Math.ceil(h * res);
    const n = this.W * this.H;
    this.mat = new Uint8Array(n);
    this.shade = new Float32Array(n);
    this.force = new Float32Array(n).fill(-1);
    this.group = new Uint16Array(n);
    this.cov = new Float32Array(n);
    this.lineA = new Float32Array(n);
    this.lineLv = new Int8Array(n);
    this.mat2 = new Uint8Array(n);
    this.shade2 = new Float32Array(n);
    this.force2 = new Float32Array(n).fill(-1);
    this.cov2 = new Float32Array(n);
    this.order = new Uint16Array(n);
    this.layer = new Uint16Array(n);
  }

  addMat(m: Mat): number { this.mats.push(m); return this.mats.length - 1; }
  /** Convenience: material from a base color. */
  m(base: RGB | string, o: Omit<Mat, 'ramp'> & { contrast?: number } = {}): number {
    return this.addMat({ ...o, ramp: mkRamp(base, o.contrast ?? 1) });
  }
  newGroup(): number { return this.nextGroup++; }

  setT(t: Partial<Transform>) { this.T = { ...this.T, ...t }; }
  resetT() { this.T = { ox: 0, oy: 0, sx: 1, sy: 1, shear: 0 }; }

  /** local -> frame (world-unit) coordinates */
  tx(x: number, y: number): [number, number] {
    const T = this.T;
    return [T.ox + T.sx * (x - T.shear * y), T.oy + T.sy * y];
  }
  /** local (or raw frame) -> texel coordinates */
  private tt(x: number, y: number, raw?: boolean): [number, number] {
    const K = this.K;
    if (raw) return [x * K, y * K];
    const T = this.T;
    return [(T.ox + T.sx * (x - T.shear * y)) * K, (T.oy + T.sy * y) * K];
  }
  private scl(raw?: boolean): number { return raw ? this.K : this.K * (Math.abs(this.T.sx) + Math.abs(this.T.sy)) / 2; }

  // ------------------------------------------------------------------ core
  private commit(
    x0: number, y0: number, x1: number, y1: number,
    m: number, o: ShapeOpts,
    test: (px: number, py: number) => number | null, // lighting value or null (outside); sets this.sd
  ) {
    const W = this.W, H = this.H, K = this.K;
    x0 = Math.max(0, Math.floor(x0) - 1); y0 = Math.max(0, Math.floor(y0) - 1);
    x1 = Math.min(W - 1, Math.ceil(x1) + 1); y1 = Math.min(H - 1, Math.ceil(y1) + 1);
    if (x1 < x0 || y1 < y0) return;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    scratch(bw * bh);
    const V = SC_V, C = SC_C, D = SC_D, L = SC_L;
    const T = this.T;
    let any = false;
    const kp = o.keep;
    const inX = 1 / (K * T.sx), inY = 1 / (K * T.sy), offX = T.ox * K, offY = T.oy * K;
    if (kp) {
      if (KM.length < bw * bh) KM = new Uint8Array(Math.ceil(bw * bh * 1.25));
      for (let y = y0, k = 0; y <= y1; y++) for (let x = x0; x <= x1; x++, k++) {
        const ly = (y + 0.5 - offY) * inY;
        KM[k] = kp((x + 0.5 - offX) * inX + T.shear * ly, ly) ? 1 : 0;
      }
    }
    const gr = o.grad;
    let gx = 0, gy = 0;
    if (gr) { const dx = gr[2] - gr[0], dy = gr[3] - gr[1], l2 = dx * dx + dy * dy || 1e-6; gx = dx / l2; gy = dy / l2; }
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * W + x;
        const mi = this.mat[i];
        // (a texel this same detail already half covers stays open, so chained strokes join without notches)
        if (o.clip !== undefined && mi !== o.clip && !(mi === m && this.cov[i] < 0.999 && this.mat2[i] === o.clip)) continue;
        if (o.clipAny && mi === 0) continue;
        if (o.under && mi !== 0 && !(this.cov[i] < 0.999 && this.mat2[i] === 0)) continue;
        const k = (y - y0) * bw + (x - x0);
        let part = 1;
        if (kp) {
          // texels on the mask's border take their share of 4 sub-samples (smooth cut edges)
          const m0 = KM[k];
          if ((x > x0 && KM[k - 1] !== m0) || (x < x1 && KM[k + 1] !== m0) || (y > y0 && KM[k - bw] !== m0) || (y < y1 && KM[k + bw] !== m0)) {
            part = 0;
            for (let q = 0; q < 4; q++) {
              const ly = (y + KSY[q] - offY) * inY;
              if (kp((x + KSX[q] - offX) * inX + T.shear * ly, ly)) part += 0.25;
            }
            if (part === 0) continue;
          } else if (!m0) continue;
        }
        let v = test(x + 0.5, y + 0.5);
        if (v === null) continue;
        const c = this.sd + 0.5;
        if (c <= 0) continue;
        if (gr) {
          const ly = (y + 0.5 - offY) * inY, lx = (x + 0.5 - offX) * inX + T.shear * ly;
          const t = (lx - gr[0]) * gx + (ly - gr[1]) * gy;
          v += gr[4] + (gr[5] - gr[4]) * (t < 0 ? 0 : t > 1 ? 1 : t);
        }
        V[k] = v; C[k] = (c > 1 ? 1 : c) * part; D[k] = this.sd;
        any = true;
      }
    }
    if (!any) return;
    const g = o.g ?? 0;
    const lineLv = o.line ?? 0;
    // ---- internal contour lines: the shape's rim where it borders another part.
    // Anti-aliased: strength follows the analytic distance to the shape's edge
    // (smooth inner edge) and the share of probe directions that see another
    // part (lines taper off where the neighbouring part ends).
    if (lineLv >= 0 && !o.under && o.clip === undefined) {
      const lw = Math.max(1, K * (o.lw ?? this.lineW));
      const probe = lw + 1.2;
      const pd = Math.ceil(probe * 0.7071);
      const pr = Math.ceil(probe);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const k = (y - y0) * bw + (x - x0);
        if (C[k] <= 0 || D[k] >= lw + 0.5) continue;
        let hits = 0;
        for (let dir = 0; dir < 8; dir++) {
          const diag = dir >= 4;
          const st = diag ? pd : pr;
          const q = dir & 3;
          const nx = x + (diag ? (q & 1 ? st : -st) : q === 0 ? st : q === 1 ? -st : 0);
          const ny = y + (diag ? (q & 2 ? st : -st) : q === 2 ? st : q === 3 ? -st : 0);
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          if (nx >= x0 && nx <= x1 && ny >= y0 && ny <= y1 && C[(ny - y0) * bw + (nx - x0)] > 0) continue;
          let j = ny * W + nx;
          // a sliver thinner than the probe still counts as a neighbour (else its contour comes out dotted)
          if (this.paint && this.mat[j] === 0) j = ((y + ny) >> 1) * W + ((x + nx) >> 1);
          // (paint mode counts what shows through a soft edge too, so lines do not break up along stacked edges)
          const cj = this.paint ? this.cov[j] + this.cov2[j] * (1 - this.cov[j]) : this.cov[j];
          if (this.mat[j] !== 0 && cj > 0.5 && (g === 0 || this.group[j] !== g)) hits++;
        }
        if (!hits) continue;
        const edge = 1 - sstep(lw - 0.6, lw + 0.5, D[k]);
        L[k] = edge * (hits >= 2 ? 1 : 0.55);
      }
    }
    const bias = o.bias ?? 0, lvl = o.level ?? -1;
    const clipping = o.clip !== undefined || !!o.clipAny;
    const ord = clipping || o.under ? 0 : this.nextOrder++;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = (y - y0) * bw + (x - x0);
      const c = C[k];
      if (c <= 0) continue;
      const i = y * W + x;
      const s = V[k] + bias;
      const f = lvl;
      if (o.under && this.mat[i] !== 0) {
        this.mat2[i] = m; this.shade2[i] = s; this.force2[i] = f; this.cov2[i] = c;
        continue;
      }
      const top = this.mat[i];
      if (c >= 0.999 && !(clipping && this.cov[i] < 0.999 && (this.softClip || (this.keepInk && this.mat2[i] === 0)))) {
        this.mat2[i] = 0; this.cov2[i] = 0; this.cov[i] = 1;
      } else if (clipping && top === m && this.mat2[i] === o.clip && this.cov[i] < 0.999) {
        if (c <= this.cov[i]) continue;
        this.cov[i] = c;
      } else if (clipping && this.cov[i] < 0.999) {
        if (c < 0.5) continue; // inside an existing soft edge: keep its coverage
      } else if (top === m && this.cov[i] < 0.999 && !clipping) {
        // two soft edges of the SAME material overlap (arc chains, lock fans, cloud bumps):
        // union their coverage instead of stacking ink on ink (stops stair-stepped, hatched edges)
        const oc = this.cov[i];
        if (c <= oc) continue;
        this.cov[i] = c;
      } else if (top !== 0) {
        // soft edge over existing paint: the old top shows through
        const oc = this.cov[i];
        // only one layer is remembered below the top: keep the one that shows most (no light specks along stacked edges)
        if (oc >= 0.5 || this.cov2[i] * (1 - oc) < oc) { this.mat2[i] = top; this.shade2[i] = this.shade[i]; this.force2[i] = this.force[i]; }
        this.cov2[i] = oc >= 0.999 ? 1 : oc + (1 - oc) * this.cov2[i];
        this.cov[i] = c;
      } else {
        this.mat2[i] = 0; this.cov2[i] = 0; this.cov[i] = c;
      }
      this.mat[i] = m; this.shade[i] = s; this.force[i] = f; this.group[i] = g;
      if (!clipping || (c >= 0.999 && !this.keepInk) || L[k] > 0) { this.lineA[i] = L[k]; this.lineLv[i] = lineLv; }
      if (ord && c >= 0.5) { this.order[i] = ord; this.layer[i] = g; }
      if (this.glz) {
        // the overlay belongs to what is now underneath: only the uncovered share survives
        const o4 = i * 4, left = c >= 0.999 ? 0 : 1 - c;
        if (this.glz[o4 + 3] > 0) { this.glz[o4] *= left; this.glz[o4 + 1] *= left; this.glz[o4 + 2] *= left; this.glz[o4 + 3] *= left; }
      }
    }
  }

  // ------------------------------------------------------------ primitives
  ellipse(cx: number, cy: number, rx: number, ry: number, m: number, o: ShapeOpts = {}) {
    const [X, Y] = this.tt(cx, cy, o.raw);
    const RX = Math.abs(rx * (o.raw ? this.K : this.K * this.T.sx)), RY = Math.abs(ry * (o.raw ? this.K : this.K * this.T.sy));
    if (RX <= 0.05 || RY <= 0.05) return;
    if (o.rot && Math.abs(RX - RY) > 0.01) {
      const c = Math.cos(o.rot), s = Math.sin(o.rot);
      const ex = Math.hypot(RX * c, RY * s), ey = Math.hypot(RX * s, RY * c);
      this.commit(X - ex, Y - ey, X + ex, Y + ey, m, o, (px, py) => {
        const dx = px - X, dy = py - Y;
        const nx = (dx * c + dy * s) / RX, ny = (dy * c - dx * s) / RY;
        const d = nx * nx + ny * ny, q = Math.sqrt(d);
        const gl = Math.hypot(nx / RX, ny / RY);
        this.sd = gl > 1e-6 ? ((1 - q) * q) / gl : Math.min(RX, RY);
        if (this.sd < -0.5) return null;
        const k = d > 1 ? 1 / q : 1, nz = Math.sqrt(1 - Math.min(1, d));
        return 0.5 + 0.5 * ((nx * c - ny * s) * k * LX + (nx * s + ny * c) * k * LY + nz * LZ);
      });
      return;
    }
    this.commit(X - RX, Y - RY, X + RX, Y + RY, m, o, (px, py) => {
      const nx = (px - X) / RX, ny = (py - Y) / RY;
      const d = nx * nx + ny * ny;
      const q = Math.sqrt(d);
      const gx = nx / RX, gy = ny / RY;
      const gl = Math.sqrt(gx * gx + gy * gy);
      this.sd = gl > 1e-6 ? ((1 - q) * q) / gl : Math.min(RX, RY);
      if (this.sd < -0.5) return null;
      const dd = d > 1 ? 1 : d;
      const nz = Math.sqrt(1 - dd);
      const k = d > 1 ? 1 / q : 1;
      return 0.5 + 0.5 * (nx * k * LX + ny * k * LY + nz * LZ);
    });
  }

  /** Tapered capsule (limbs, tails, strands). */
  capsule(x1: number, y1: number, x2: number, y2: number, r1: number, r2: number, m: number, o: ShapeOpts = {}) {
    const [ax, ay] = this.tt(x1, y1, o.raw), [bx, by] = this.tt(x2, y2, o.raw);
    const s = this.scl(o.raw);
    const R1 = r1 * s, R2 = r2 * s;
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-6;
    const R = Math.max(R1, R2);
    if (R <= 0.05) return;
    this.commit(Math.min(ax, bx) - R, Math.min(ay, by) - R, Math.max(ax, bx) + R, Math.max(ay, by) + R, m, o, (px, py) => {
      let t = ((px - ax) * dx + (py - ay) * dy) / L2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cx = ax + dx * t, cy = ay + dy * t;
      const r = R1 + (R2 - R1) * t;
      if (r <= 0) return null;
      const ex = px - cx, ey = py - cy;
      const e = Math.sqrt(ex * ex + ey * ey);
      this.sd = r - e;
      if (this.sd < -0.5) return null;
      const d = Math.min(1, e / r);
      const nx = e > 0 ? (ex / e) * d : 0;
      const ny = e > 0 ? (ey / e) * d : 0;
      const nz = Math.sqrt(Math.max(0, 1 - d * d));
      return 0.5 + 0.5 * (nx * LX + ny * LY + nz * LZ);
    });
  }

  /**
   * Smooth tapered tube along a polyline (tails, necks, serpents, tentacles). Unlike a chain of
   * capsules it is shaded as ONE form: no seams or scallops at the joints. radii: one per point.
   */
  tube(pts: number[], radii: number[], m: number, o: ShapeOpts = {}) {
    const s = this.scl(o.raw), n = pts.length >> 1;
    const X: number[] = [], Y: number[] = [], R: number[] = [];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < n; i++) {
      const [x, y] = this.tt(pts[i * 2], pts[i * 2 + 1], o.raw), r = Math.max(0.02, radii[i] * s);
      X.push(x); Y.push(y); R.push(r);
      x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r);
    }
    x0 = Math.max(0, Math.floor(x0) - 2); y0 = Math.max(0, Math.floor(y0) - 2);
    x1 = Math.min(this.W - 1, Math.ceil(x1) + 2); y1 = Math.min(this.H - 1, Math.ceil(y1) + 2);
    if (x1 < x0 || y1 < y0) return;
    const bw = x1 - x0 + 1, N = bw * (y1 - y0 + 1);
    // nearest point of the whole tube per texel: signed distance + lighting
    // tangents at the joints, blended along each segment so bends shade smoothly
    const TX: number[] = [], TY: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = X[b] - X[a], dy = Y[b] - Y[a], l = Math.hypot(dx, dy) || 1;
      TX.push(dx / l); TY.push(dy / l);
    }
    const D = new Float32Array(N).fill(-1e9), V = new Float32Array(N), Q = new Float32Array(N).fill(1e9);
    for (let i = 0; i + 1 < n; i++) {
      const ax = X[i], ay = Y[i], dx = X[i + 1] - ax, dy = Y[i + 1] - ay, L2 = dx * dx + dy * dy || 1e-6;
      const rm = Math.max(R[i], R[i + 1]) + 2;
      const u0 = Math.max(x0, Math.floor(Math.min(ax, X[i + 1]) - rm)), u1 = Math.min(x1, Math.ceil(Math.max(ax, X[i + 1]) + rm));
      const v0 = Math.max(y0, Math.floor(Math.min(ay, Y[i + 1]) - rm)), v1 = Math.min(y1, Math.ceil(Math.max(ay, Y[i + 1]) + rm));
      for (let y = v0; y <= v1; y++) for (let x = u0; x <= u1; x++) {
        const px = x + 0.5 - ax, py = y + 0.5 - ay;
        let t = (px * dx + py * dy) / L2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const r = R[i] + (R[i + 1] - R[i]) * t, ex = px - dx * t, ey = py - dy * t, e = Math.sqrt(ex * ex + ey * ey);
        const k = (y - y0) * bw + (x - x0);
        if (r - e > D[k]) D[k] = r - e;
        const q = e / r;
        if (q >= Q[k]) continue;
        Q[k] = q;
        const c = e > 0 ? Math.min(1, q) / e : 0;
        let nx = ex * c, ny = ey * c;
        if ((i > 0 || t > 0) && (i + 2 < n || t < 1)) {
          let tx = TX[i] + (TX[i + 1] - TX[i]) * t, ty = TY[i] + (TY[i + 1] - TY[i]) * t;
          const l = Math.hypot(tx, ty) || 1, side = (dx * ey - dy * ex >= 0 ? 1 : -1) * Math.min(1, q);
          tx /= l; ty /= l; nx = -ty * side; ny = tx * side;
        }
        V[k] = 0.5 + 0.5 * (nx * LX + ny * LY + Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)) * LZ);
      }
    }
    this.commit(x0, y0, x1, y1, m, o, (px, py) => {
      const ix = Math.floor(px) - x0, iy = Math.floor(py) - y0;
      if (ix < 0 || iy < 0 || ix >= bw) return null;
      const k = iy * bw + ix;
      if (!(D[k] >= -0.5)) return null;
      this.sd = D[k];
      return V[k];
    });
  }

  /**
   * Filled polygon shaded like a vertical cloth tube. pts = [x0,y0,x1,y1,...]
   * `puff` (world units) shades it as a soft pillow instead: the edge rolls over that far inward.
   */
  poly(pts: number[], m: number, o: ShapeOpts & { cx?: number; hw?: number; flat?: boolean; /** vertical roundness 0..1 (default 0.35 = cloth tube, 1 = dome) */ vy?: number; puff?: number } = {}) {
    const K = this.K;
    const P: number[] = [];
    for (let i = 0; i < pts.length; i += 2) {
      const [x, y] = this.tt(pts[i], pts[i + 1], o.raw);
      P.push(x, y);
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < P.length; i += 2) {
      minX = Math.min(minX, P[i]); maxX = Math.max(maxX, P[i]);
      minY = Math.min(minY, P[i + 1]); maxY = Math.max(maxY, P[i + 1]);
    }
    const cx = o.cx !== undefined ? (o.raw ? o.cx * K : this.tt(o.cx, 0)[0]) : (minX + maxX) / 2;
    const hw = (o.hw !== undefined ? o.hw * K * (o.raw ? 1 : Math.abs(this.T.sx)) : (maxX - minX) / 2 + K);
    const cy = (minY + maxY) / 2, hh = (maxY - minY) / 2 + K;
    const n = P.length / 2;
    if (o.puff && !o.flat) { this.pillow(P, minX, minY, maxX, maxY, cx, hw, cy, hh, o.puff * this.scl(o.raw), m, o); return; }
    // Distance field over the shape's texel box: edges only write near themselves and the
    // inside test is a scanline parity, so many-sided shapes (hair, hems) stay cheap.
    const bx0 = Math.max(0, Math.floor(minX) - 1), by0 = Math.max(0, Math.floor(minY) - 1);
    const bx1 = Math.min(this.W - 1, Math.ceil(maxX) + 1), by1 = Math.min(this.H - 1, Math.ceil(maxY) + 1);
    if (bx1 < bx0 || by1 < by0) return;
    const bw = bx1 - bx0 + 1, bh = by1 - by0 + 1;
    if (PD.length < bw * bh) PD = new Float64Array(Math.ceil(bw * bh * 1.25));
    if (PF.length < bw) PF = new Uint8Array(bw * 2);
    const F = PD, FAR = 1e6;
    F.fill(FAR, 0, bw * bh);
    const reach = Math.max(1, K * (o.lw ?? this.lineW)) + 1.6;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = P[i * 2], yi = P[i * 2 + 1], ex = P[j * 2] - xi, ey = P[j * 2 + 1] - yi;
      const l2 = ex * ex + ey * ey || 1e-6;
      const ya = Math.max(by0, Math.floor(Math.min(yi, yi + ey) - reach)), yb = Math.min(by1, Math.ceil(Math.max(yi, yi + ey) + reach));
      for (let y = ya; y <= yb; y++) {
        const py = y + 0.5;
        // part of the edge within reach of this row
        let t0 = 0, t1 = 1;
        if (ey > 1e-9 || ey < -1e-9) {
          const u = (py - reach - yi) / ey, v = (py + reach - yi) / ey;
          t0 = Math.max(0, Math.min(u, v)); t1 = Math.min(1, Math.max(u, v));
          if (t1 < t0) continue;
        }
        const xa = xi + ex * t0, xb = xi + ex * t1;
        const xs = Math.max(bx0, Math.floor(Math.min(xa, xb) - reach)), xe = Math.min(bx1, Math.ceil(Math.max(xa, xb) + reach));
        const row = (y - by0) * bw - bx0;
        for (let x = xs; x <= xe; x++) {
          const px = x + 0.5;
          let t = ((px - xi) * ex + (py - yi) * ey) / l2;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const qx = xi + ex * t - px, qy = yi + ey * t - py;
          const d2 = qx * qx + qy * qy;
          if (d2 < F[row + x]) F[row + x] = d2;
        }
      }
    }
    for (let y = by0; y <= by1; y++) {
      const py = y + 0.5;
      let any = false;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const yi = P[i * 2 + 1], yj = P[j * 2 + 1];
        if ((yi > py) === (yj > py)) continue;
        const X = ((P[j * 2] - P[i * 2]) * (py - yi)) / (yj - yi) + P[i * 2];
        const k = Math.min(bw - 1, Math.ceil(X - 0.5) - 1 - bx0); // last texel centre left of the crossing
        if (k < 0) continue;
        if (!any) { PF.fill(0, 0, bw); any = true; }
        PF[k] ^= 1;
      }
      const row = (y - by0) * bw;
      let inside = 0;
      for (let k = bw - 1; k >= 0; k--) {
        if (any) inside ^= PF[k];
        const d = Math.sqrt(F[row + k]);
        F[row + k] = inside ? d : -d;
      }
    }
    this.commit(minX, minY, maxX, maxY, m, o, (px, py) => {
      this.sd = F[((py | 0) - by0) * bw + (px | 0) - bx0];
      if (this.sd < -0.5) return null;
      if (o.flat) return 0.62;
      if (o.sh) {
        if (o.raw) return o.sh(px / K, py / K);
        const ly = (py / K - this.T.oy) / this.T.sy;
        return o.sh((px / K - this.T.ox) / this.T.sx + this.T.shear * ly, ly);
      }
      const nx = Math.max(-1, Math.min(1, (px - cx) / hw));
      const ny = ((py - cy) / hh) * (o.vy ?? 0.35);
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      return 0.5 + 0.5 * (nx * LX + ny * LY + nz * LZ);
    });
  }

  /** poly() with soft edges rolling over `puff` texels. Each edge only visits the texels it can affect. */
  private pillow(P: number[], minX: number, minY: number, maxX: number, maxY: number, cx: number, hw: number, cy: number, hh: number, puff: number, m: number, o: ShapeOpts) {
    const x0 = Math.max(0, Math.floor(minX) - 2), y0 = Math.max(0, Math.floor(minY) - 2);
    const x1 = Math.min(this.W - 1, Math.ceil(maxX) + 2), y1 = Math.min(this.H - 1, Math.ceil(maxY) + 2);
    if (x1 < x0 || y1 < y0) return;
    const bw = x1 - x0 + 1, N = bw * (y1 - y0 + 1), n = P.length / 2, reach = Math.max(puff, 2) + 1;
    if (PIL.IN.length < N) for (const k of ['D2', 'AX', 'AY', 'AW', 'IN'] as const) (PIL as Record<string, unknown>)[k] = k === 'IN' ? new Uint8Array(N * 2) : new Float32Array(N * 2);
    const { IN, D2, AX, AY, AW } = PIL;
    IN.fill(0, 0, N); D2.fill(1e9, 0, N); AX.fill(0, 0, N); AY.fill(0, 0, N); AW.fill(0, 0, N);
    for (let y = y0; y <= y1; y++) { // even-odd spans
      const py = y + 0.5, xs: number[] = [];
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const yi = P[i * 2 + 1], yj = P[j * 2 + 1];
        if ((yi > py) !== (yj > py)) xs.push(((P[j * 2] - P[i * 2]) * (py - yi)) / (yj - yi) + P[i * 2]);
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) IN.fill(1, (y - y0) * bw + Math.max(0, Math.min(bw, Math.ceil(xs[k] - 0.5) - x0)), (y - y0) * bw + Math.max(0, Math.min(bw, Math.ceil(xs[k + 1] - 0.5) - x0)));
    }
    // the true outline only decides the anti-aliased rim ...
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = P[i * 2], yi = P[i * 2 + 1], ex = P[j * 2] - xi, ey = P[j * 2 + 1] - yi, l2 = ex * ex + ey * ey || 1e-6;
      const u0 = Math.max(x0, Math.floor(Math.min(xi, xi + ex) - 5)), u1 = Math.min(x1, Math.ceil(Math.max(xi, xi + ex) + 5));
      const v0 = Math.max(y0, Math.floor(Math.min(yi, yi + ey) - 5)), v1 = Math.min(y1, Math.ceil(Math.max(yi, yi + ey) + 5));
      for (let y = v0; y <= v1; y++) for (let x = u0; x <= u1; x++) {
        const k = (y - y0) * bw + (x - x0), px = x + 0.5 - xi, py = y + 0.5 - yi;
        let t = (px * ex + py * ey) / l2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = ex * t - px, qy = ey * t - py, d2 = qx * qx + qy * qy;
        if (d2 < D2[k]) D2[k] = d2;
      }
    }
    // ... the soft roll-over inside reads a lighter outline (corners kept, smooth runs merged)
    const Q: number[] = [P[0], P[1]], step = puff * 0.3;
    for (let i = 1; i < n; i++) {
      const x = P[i * 2], y = P[i * 2 + 1], i1 = (i + 1) % n, ax = x - Q[Q.length - 2], ay = y - Q[Q.length - 1], bx = P[i1 * 2] - x, by = P[i1 * 2 + 1] - y;
      const la = Math.hypot(ax, ay);
      if (la >= step || ax * bx + ay * by < 0.94 * la * Math.hypot(bx, by)) Q.push(x, y);
    }
    // it is smooth, so big shapes solve it on every second texel and interpolate
    const nq = Q.length / 2, reach2 = reach * reach, st = puff >= 5 ? 2 : 1;
    for (let i = 0, j = nq - 1; i < nq; j = i++) {
      const xi = Q[i * 2], yi = Q[i * 2 + 1], ex = Q[j * 2] - xi, ey = Q[j * 2 + 1] - yi, l2 = ex * ex + ey * ey;
      if (l2 < 1e-6) continue;
      const l = Math.sqrt(l2), ux = ex / l, uy = ey / l;
      const u0 = Math.max(x0, Math.floor(Math.min(xi, xi + ex) - reach)), u1 = Math.min(x1, Math.ceil(Math.max(xi, xi + ex) + reach));
      const v0 = Math.max(y0, Math.floor(Math.min(yi, yi + ey) - reach)), v1 = Math.min(y1, Math.ceil(Math.max(yi, yi + ey) + reach));
      for (let y = v0 + ((v0 - y0) % st); y <= v1; y += st) for (let x = u0 + ((u0 - x0) % st); x <= u1; x += st) {
        const k = (y - y0) * bw + (x - x0);
        if (!IN[k] && D2[k] > 20) continue;
        const px = x + 0.5 - xi, py = y + 0.5 - yi, a = -(px * ux + py * uy), b = a + l, h0 = px * uy - py * ux;
        const o2 = a > 0 ? a : b < 0 ? b : 0, d2 = o2 * o2 + h0 * h0;
        if (d2 > reach2) continue;
        if (d2 > 16 && d2 < D2[k]) D2[k] = d2;
        // pull of the whole edge (inverse-square, integrated exactly, so facets never show)
        const h = Math.max(0.35, Math.abs(h0)), sg = h0 < 0 ? 1 : -1, ra = Math.sqrt(a * a + h * h), rb = Math.sqrt(b * b + h * h);
        const along = 1 / ra - 1 / rb, across = (b / rb - a / ra) / h * sg;
        AX[k] += ux * along + uy * across; AY[k] += uy * along - ux * across;
        AW[k] += Math.atan2(l * h, h * h + a * b) / h;
      }
    }
    this.commit(x0, y0, x1, y1, m, o, (px, py) => {
      const ix = Math.floor(px) - x0, iy = Math.floor(py) - y0;
      if (ix < 0 || iy < 0 || ix >= bw || iy > y1 - y0) return null;
      const k = iy * bw + ix, sg = IN[k] ? 1 : -1;
      if (sg < 0 && D2[k] > 0.25) return null;
      const gx = ix - (ix % st), gy = iy - (iy % st);
      let fx = 0, fy = 0, fd = 0, fw = 0;
      for (let c = 0; c < 4; c++) {
        const qx = gx + (c & 1) * st, qy = gy + (c >> 1) * st, w = (1 - Math.abs(ix - qx) / st) * (1 - Math.abs(iy - qy) / st);
        if (w <= 0 || qx >= bw || qy > y1 - y0) continue;
        const q = qy * bw + qx;
        if (!IN[q] && D2[q] > 20) continue;
        if (AW[q] > 0) { const e = ((IN[q] ? 1 : -1) * w) / AW[q]; fx += AX[q] * e; fy += AY[q] * e; }
        fd += Math.min(reach, Math.sqrt(D2[q])) * w; fw += w;
      }
      const dist = D2[k] < 16 || fw <= 0 ? Math.min(reach, Math.sqrt(D2[k])) : fd / fw;
      this.sd = dist * sg;
      const u = Math.min(1, Math.max(0, this.sd) / puff), e = fw > 0 ? ((1 - u) * 1.57) / fw : 0;
      const nx = fx * e + Math.max(-1, Math.min(1, (px - cx) / hw)) * 0.5 * u, ny = fy * e + Math.max(-1, Math.min(1, (py - cy) / hh)) * 0.5 * u;
      const l = Math.hypot(nx, ny), c = l > 1 ? 1 / l : 1;
      return 0.5 + 0.5 * (nx * c * LX + ny * c * LY + Math.sqrt(Math.max(0, 1 - Math.min(1, l * l))) * LZ);
    });
  }

  rect(x: number, y: number, w: number, h: number, m: number, o: ShapeOpts & { flat?: boolean } = {}) {
    this.poly([x, y, x + w, y, x + w, y + h, x, y + h], m, o);
  }

  /** A small round dot (the hi-res successor of a single pixel), explicit ramp index. */
  px(x: number, y: number, m: number, level: number, o: { raw?: boolean; g?: number; under?: boolean; r?: number } = {}) {
    const [X0, Y0] = this.tt(x, y, o.raw);
    const X = X0 + this.K * 0.5, Y = Y0 + this.K * 0.5; // centre of the old pixel cell
    const R = (o.r ?? 0.62) * this.K;
    this.commit(X - R, Y - R, X + R, Y + R, m, { g: o.g, under: o.under, line: -1, level }, (px, py) => {
      const dx = px - X, dy = py - Y;
      this.sd = R - Math.sqrt(dx * dx + dy * dy);
      return this.sd < -0.5 ? null : 0.6;
    });
  }

  /** Thin stroke (1 world unit wide) in local coords with an explicit ramp index. */
  line(x1: number, y1: number, x2: number, y2: number, m: number, level: number, o: { raw?: boolean; g?: number; under?: boolean; w?: number } = {}) {
    const [ax, ay] = this.tt(x1, y1, o.raw), [bx, by] = this.tt(x2, y2, o.raw);
    const h = this.K * 0.5;
    const ox = h, oy = h; // centre of the old pixel cells
    const R = ((o.w ?? 1) * this.K) / 2;
    const Ax = ax + ox, Ay = ay + oy, Bx = bx + ox, By = by + oy;
    const dx = Bx - Ax, dy = By - Ay, L2 = dx * dx + dy * dy || 1e-6;
    this.commit(Math.min(Ax, Bx) - R, Math.min(Ay, By) - R, Math.max(Ax, Bx) + R, Math.max(Ay, By) + R, m, { g: o.g, under: o.under, line: -1, level }, (px, py) => {
      let t = ((px - Ax) * dx + (py - Ay) * dy) / L2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = px - (Ax + dx * t), ey = py - (Ay + dy * t);
      this.sd = R - Math.sqrt(ex * ex + ey * ey);
      return this.sd < -0.5 ? null : 0.6;
    });
  }

  /** Clears texels inside an ellipse (cutouts, mouths, gaps), soft-edged. */
  eraseEllipse(cx: number, cy: number, rx: number, ry: number) {
    const [X, Y] = this.tt(cx, cy);
    const RX = Math.abs(rx * this.T.sx) * this.K, RY = Math.abs(ry * this.T.sy) * this.K;
    if (RX <= 0 || RY <= 0) return;
    for (let y = Math.max(0, Math.floor(Y - RY - 1)); y <= Math.min(this.H - 1, Math.ceil(Y + RY + 1)); y++) {
      for (let x = Math.max(0, Math.floor(X - RX - 1)); x <= Math.min(this.W - 1, Math.ceil(X + RX + 1)); x++) {
        const nx = (x + 0.5 - X) / RX, ny = (y + 0.5 - Y) / RY;
        const q = Math.sqrt(nx * nx + ny * ny);
        const gl = Math.sqrt((nx / RX) ** 2 + (ny / RY) ** 2);
        const sd = gl > 1e-6 ? ((1 - q) * q) / gl : RX;
        const e = clamp01(sd + 0.5);
        if (e <= 0) continue;
        const i = y * this.W + x;
        if (e >= 0.999) { this.mat[i] = 0; this.cov[i] = 0; this.mat2[i] = 0; this.cov2[i] = 0; this.lineA[i] = 0; if (this.glz) this.glz.fill(0, i * 4, i * 4 + 4); }
        else { this.cov[i] *= 1 - e; this.cov2[i] *= 1 - e; }
      }
    }
  }

  /** Darken (delta<0) or lighten existing texels inside an ellipse (cast shadows, AO). */
  shadeEllipse(cx: number, cy: number, rx: number, ry: number, delta: number, groups?: number[]) {
    const [X, Y] = this.tt(cx, cy);
    const RX = Math.abs(rx * this.T.sx) * this.K, RY = Math.abs(ry * this.T.sy) * this.K;
    if (RX <= 0 || RY <= 0) return;
    for (let y = Math.max(0, Math.floor(Y - RY)); y <= Math.min(this.H - 1, Math.ceil(Y + RY)); y++) {
      for (let x = Math.max(0, Math.floor(X - RX)); x <= Math.min(this.W - 1, Math.ceil(X + RX)); x++) {
        const i = y * this.W + x;
        if (!this.mat[i]) continue;
        if (groups && !groups.includes(this.group[i])) continue;
        const nx = (x + 0.5 - X) / RX, ny = (y + 0.5 - Y) / RY;
        const d = nx * nx + ny * ny;
        if (d > 1) continue;
        // soft falloff toward the rim of the shadow
        const k = 1 - sstep(0.55, 1, d);
        if (this.force[i] > 0) { if (k > 0.5) this.force[i] = Math.max(1, Math.min(4, this.force[i] + Math.sign(delta))); }
        else if (this.force[i] < 0) this.shade[i] += delta * k;
      }
    }
  }

  /** Soft color glaze (premultiplied rgb + alpha per texel), lazily allocated. */
  private glz: Float32Array | null = null;

  /**
   * Soft painted glaze over existing texels inside an ellipse (blush, warm/cool
   * tints): fades smoothly to the rim. `groups` limits it to contour groups.
   */
  glazeEllipse(cx: number, cy: number, rx: number, ry: number, color: RGB, alpha: number, groups?: number[]) {
    const [X, Y] = this.tt(cx, cy);
    const RX = Math.abs(rx * this.T.sx) * this.K, RY = Math.abs(ry * this.T.sy) * this.K;
    if (RX <= 0 || RY <= 0) return;
    if (!this.glz) this.glz = new Float32Array(this.W * this.H * 4);
    const G = this.glz;
    for (let y = Math.max(0, Math.floor(Y - RY)); y <= Math.min(this.H - 1, Math.ceil(Y + RY)); y++) {
      for (let x = Math.max(0, Math.floor(X - RX)); x <= Math.min(this.W - 1, Math.ceil(X + RX)); x++) {
        const i = y * this.W + x;
        if (!this.mat[i]) continue;
        if (groups && !groups.includes(this.group[i])) continue;
        const nx = (x + 0.5 - X) / RX, ny = (y + 0.5 - Y) / RY;
        const d = nx * nx + ny * ny;
        if (d >= 1) continue;
        const a = alpha * (1 - sstep(0.15, 1, d));
        const o = i * 4, keep = 1 - a;
        G[o] = G[o] * keep + color[0] * a; G[o + 1] = G[o + 1] * keep + color[1] * a; G[o + 2] = G[o + 2] * keep + color[2] * a;
        G[o + 3] = G[o + 3] * keep + a;
      }
    }
  }

  private overlay(i: number, c: RGB, a: number) {
    const G = this.glz!, o = i * 4, keep = 1 - a;
    G[o] = G[o] * keep + c[0] * a; G[o + 1] = G[o + 1] * keep + c[1] * a; G[o + 2] = G[o + 2] * keep + c[2] * a;
    G[o + 3] = G[o + 3] * keep + a;
  }

  /**
   * Anti-aliased overlay ellipse on top of existing paint. Overlays blend in order and stack
   * without limit, so fine detail (irises, catchlights, glints) keeps clean edges.
   */
  dab(cx: number, cy: number, rx: number, ry: number, color: RGB, alpha: number, o: GlazeOpts = {}) {
    const [X, Y] = this.tt(cx, cy);
    const RX = Math.abs(rx * this.T.sx) * this.K, RY = Math.abs(ry * this.T.sy) * this.K;
    if (RX <= 0.05 || RY <= 0.05) return;
    if (!this.glz) this.glz = new Float32Array(this.W * this.H * 4);
    const a = ((o.rot ?? 0) * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
    const ex = Math.hypot(RX * ca, RY * sa) + 1, ey = Math.hypot(RX * sa, RY * ca) + 1;
    const soft = o.soft ?? 0;
    for (let y = Math.max(0, Math.floor(Y - ey)); y <= Math.min(this.H - 1, Math.ceil(Y + ey)); y++) {
      for (let x = Math.max(0, Math.floor(X - ex)); x <= Math.min(this.W - 1, Math.ceil(X + ex)); x++) {
        const i = y * this.W + x;
        if (!this.mat[i] || (o.clip !== undefined && this.mat[i] !== o.clip)) continue;
        const dx = x + 0.5 - X, dy = y + 0.5 - Y;
        const nx = (dx * ca + dy * sa) / RX, ny = (dy * ca - dx * sa) / RY;
        const q = Math.sqrt(nx * nx + ny * ny);
        let c: number;
        if (soft > 0) { if (q >= 1) continue; c = 1 - sstep(1 - soft, 1, q); }
        else {
          const gx = nx / RX, gy = ny / RY, gl = Math.sqrt(gx * gx + gy * gy);
          c = clamp01((gl > 1e-6 ? ((1 - q) * q) / gl : Math.min(RX, RY)) + 0.5);
          // slivers thinner than a texel keep their true weight instead of a full-strength line
          if (RX < 0.5) c *= RX * 2;
          if (RY < 0.5) c *= RY * 2;
        }
        if (c <= 0) continue;
        if (o.keep) {
          const T = this.T, K = this.K;
          let part = 0;
          for (let s = 0; s < 4; s++) { const ly = ((y + KSY[s]) / K - T.oy) / T.sy; if (o.keep(((x + KSX[s]) / K - T.ox) / T.sx + T.shear * ly, ly)) part += 0.25; }
          c *= part;
          if (c <= 0) continue;
        }
        this.overlay(i, color, alpha * c);
      }
    }
  }

  /** Anti-aliased tapered overlay stroke (see dab). */
  stroke(x1: number, y1: number, x2: number, y2: number, r1: number, r2: number, color: RGB, alpha: number, o: GlazeOpts = {}) {
    const [ax, ay] = this.tt(x1, y1), [bx, by] = this.tt(x2, y2);
    const s = this.scl(), R1 = r1 * s, R2 = r2 * s, R = Math.max(R1, R2) + 1;
    if (!this.glz) this.glz = new Float32Array(this.W * this.H * 4);
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-6, soft = o.soft ?? 0;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by) - R)); y <= Math.min(this.H - 1, Math.ceil(Math.max(ay, by) + R)); y++) {
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - R)); x <= Math.min(this.W - 1, Math.ceil(Math.max(ax, bx) + R)); x++) {
        const i = y * this.W + x;
        if (!this.mat[i] || (o.clip !== undefined && this.mat[i] !== o.clip)) continue;
        const px = x + 0.5 - ax, py = y + 0.5 - ay;
        let t = (px * dx + py * dy) / l2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const rr = R1 + (R2 - R1) * t;
        const e = Math.hypot(px - dx * t, py - dy * t);
        let c = clamp01(rr - e + 0.5);
        if (soft > 0) c = e >= rr ? 0 : 1 - sstep(1 - soft, 1, e / rr);
        else if (rr < 0.5) c *= rr * 2;
        if (c > 0) this.overlay(i, color, alpha * c);
      }
    }
  }

  /** Material at frame (world-unit) coordinates. */
  get(x: number, y: number): number {
    const X = Math.floor((x + 0.5) * this.K), Y = Math.floor((y + 0.5) * this.K);
    if (X < 0 || Y < 0 || X >= this.W || Y >= this.H) return 0;
    return this.mat[Y * this.W + X];
  }

  // --------------------------------------------------------------- resolve
  /** 0 = soft painterly cel (default), 1 = crisp anime cel (hard band edges, flat fills) — set by resolve() */
  private cel = 0;
  private level(M: Mat, s: number, x: number, y: number): number {
    if (M.emissive) return 2 + sstep(0.46, 0.54, s) + sstep(0.82, 0.9, s);
    if (M.flatten) s = 0.66 + (s - 0.66) * (1 - M.flatten);
    if (M.dither) s += (hash2(x >> 1, y >> 1) - 0.5) * 0.05 * (1 - this.cel);
    const cel = this.cel;
    const w = 0.035 - 0.027 * cel;
    // crisp mode: a smaller, clear shadow shape and a slightly wider lit band (bright anime read)
    const t0 = 0.45 - 0.07 * cel, t1 = 0.82 - 0.03 * cel;
    let lv = 1 + sstep(t0 - w, t0 + w, s) + sstep(t1 - w, t1 + w, s) * (1 - 0.35 * cel) + (M.spec ? sstep(0.935 - 0.01 * cel, 0.965 - 0.025 * cel, s) : 0);
    lv += (s - 0.62) * 0.42 * (1 - 0.85 * cel); // painterly gradient inside the cel bands
    const hi = M.spec ? 4 : 3.2;
    return lv < 0.78 ? 0.78 : lv > hi ? hi : lv;
  }

  /** Paint mode: how a surface answers the key light. Soft-edged cel bands plus a form gradient. */
  private paintLevel(M: Mat, s: number, x: number, y: number): number {
    if (M.flatten) s = 0.66 + (s - 0.66) * (1 - M.flatten * 0.6);
    const T = this.T, K = this.K;
    // body-local texel position: surface texture travels with the body instead of swimming over it
    const ly = ((y + 0.5) / K - T.oy) / T.sy, lx = ((x + 0.5) / K - T.ox) / T.sx + T.shear * ly;
    switch (M.kind) {
      case 'metal': {
        // polished plate mirrors a scene: dark ground, bright sky, a hard horizon line between them
        const q = s + this.paint!.sheen * 0.035;
        return 1.35 - 0.5 * sstep(0.12, 0.3, q) + 1.05 * sstep(0.36, 0.52, q) - 0.75 * sstep(0.575, 0.605, q) + 1.45 * sstep(0.665, 0.72, q) + 1.35 * sstep(0.845, 0.885, q);
      }
      case 'gem': return 1.3 + 1.5 * (1 - sstep(0.35, 0.75, s)) + 0.5 * sstep(0.6, 0.66, s) + 1.6 * sstep(0.9, 0.93, s);
      case 'skin': return 1.1 + 0.95 * sstep(0.3, 0.46, s) + 0.55 * sstep(0.7, 0.92, s) + (s - 0.62) * 0.25;
      case 'hair': return 1 + sstep(0.38, 0.45, s) + 0.55 * sstep(0.72, 0.86, s) + (s - 0.62) * 0.7;
      case 'leather': {
        const grain = Math.sin(lx * 5.1 + Math.sin(ly * 3.7) * 1.3) * Math.sin(ly * 5.9 + Math.sin(lx * 4.3)) * 0.1;
        return 0.95 + sstep(0.36, 0.5, s) + 0.45 * sstep(0.68, 0.8, s) + 0.75 * sstep(0.86, 0.93, s) + (s - 0.62) * 0.3 + grain;
      }
      case 'fur': {
        const n = Math.sin(lx * 4.6 + ly * 1.4 + Math.sin(ly * 2.3) * 1.2) * 0.13;
        return 1 + sstep(0.34, 0.5, s + n * 0.8) + 0.75 * sstep(0.7, 0.86, s + n) + (s - 0.62) * 0.4;
      }
      default: {
        // a faint twill plus slow, uneven wear
        const weave = Math.sin((lx + ly * 0.8) * 5.2) * 0.025 + Math.sin(lx * 1.3 + Math.sin(ly * 0.9) * 1.6) * Math.sin(ly * 1.1 + lx * 0.4) * 0.07;
        return 1 + sstep(0.38, 0.45, s) + 0.62 * sstep(0.74, 0.83, s) + (s - 0.62) * 0.55 + (M.spec ? 0.7 * sstep(0.92, 0.96, s) : 0) + weave;
      }
    }
  }

  private colorAt(M: Mat, s: number, f: number, x: number, y: number, out: number[], occ = 0): number {
    const rp = M.ramp;
    let lv: number;
    if (f >= 0) lv = f;
    else if (this.paint && !M.emissive && !M.flat) lv = Math.max(0.55, this.paintLevel(M, s, x, y));
    else lv = this.level(M, s, x, y);
    if (occ !== 0 && lv > 0.75) lv = Math.max(0.75, lv - occ);
    const n = rp.length - 1;
    if (lv > n) lv = n;
    const a = Math.floor(lv), t = lv - a;
    const c0 = rp[a], c1 = rp[Math.min(n, a + 1)];
    out[0] = c0[0] + (c1[0] - c0[0]) * t;
    out[1] = c0[1] + (c1[1] - c0[1]) * t;
    out[2] = c0[2] + (c1[2] - c0[2]) * t;
    return lv;
  }

  /**
   * Paint to a canvas (W×H texels, tagged with its resolution): soft cel
   * shading, rim light, soft ink outline and emissive bloom.
   */
  resolve(opts: { outline?: boolean; rim?: RGB | null; rimStrength?: number; glow?: RGB | null; glowAlpha?: number; outlineWidth?: number;
    /** 0..1 crisp anime cel shading (characters); default 0 keeps the soft painterly look */
    cel?: number;
    /** 0..1 pulls the outer outline ink toward a deep shared ink (a bolder, darker contour) */
    ink?: number;
  } = {}): HTMLCanvasElement {
    const { W, H, K } = this;
    this.cel = clamp01(opts.cel ?? 0);
    const inkK = clamp01(opts.ink ?? 0);
    const INK = [22, 14, 30];
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const outline = opts.outline !== false;
    const rim = opts.rim ?? null;
    const rimS = opts.rimStrength ?? 0.5;
    const rimW = Math.max(1, Math.round(K * 0.8));
    let hasEmissive = false;
    const ct = [0, 0, 0], cu = [0, 0, 0];
    // outline source (per-material ink, alpha = coverage) and its lit variant
    const ol = outline ? new Uint8ClampedArray(W * H * 4) : null;
    const emi = new Uint8Array(W * H);
    // paint mode: contact + cast shadow taps toward the key light (up-left), in texels
    const PT = this.paint;
    const tapN = PT ? AO_TAPS.length / 3 : 0;
    const tapX = new Int32Array(tapN), tapY = new Int32Array(tapN);
    for (let k = 0; k < tapN; k++) { tapX[k] = Math.round(AO_TAPS[k * 3] * K); tapY[k] = Math.round(AO_TAPS[k * 3 + 1] * K); }

    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const mi = this.mat[i];
      if (mi === 0) continue;
      const M = this.mats[mi]!;
      const f = this.force[i];
      let occ = 0;
      const lit = PT !== null && !M.emissive && !M.flat;
      if (lit) {
        const zi = this.order[i], gi = this.layer[i];
        let open = 0;
        for (let k = 0; k < tapN; k++) {
          const nx = x + tapX[k], ny = y + tapY[k];
          if (nx < 0 || ny < 0 || nx >= W) continue;
          const j = ny * W + nx;
          if (this.mat[j] === 0) { open += AO_TAPS[k * 3 + 2]; continue; }
          if (this.order[j] <= zi || (this.layer[j] === gi && gi !== 0)) continue;
          const Mj = this.mats[this.mat[j]];
          if (Mj && !Mj.emissive && !Mj.flat) occ += AO_TAPS[k * 3 + 2] * this.cov[j];
        }
        if (M.kind === 'hair') occ *= 0.7;
        occ -= open * 0.45; // silhouette edges facing the key light catch it
        // the light falls off toward the ground
        occ += (y / K - 36) * 0.0062;
      }
      const lv = this.colorAt(M, this.shade[i], f, x, y, ct, occ);
      if (lit) {
        if (M.kind === 'skin') {
          // light scattering inside the skin warms the edge of every shadow
          const b = Math.max(0, 1 - Math.abs(lv - 1.55) / 0.5) * 0.3;
          ct[0] += (PT!.flesh[0] - ct[0]) * b; ct[1] += (PT!.flesh[1] - ct[1]) * b; ct[2] += (PT!.flesh[2] - ct[2]) * b;
        }
        // cool bounce on the side turned away from the key light, stronger low on the body
        const away = f < 0 ? 1 - sstep(0.16, 0.42, this.shade[i]) : 0;
        const low = clamp01((y / K - 34) / 30);
        const b = Math.max(0, 2 - lv) * (0.05 + low * 0.12) + away * 0.16;
        if (b > 0) { ct[0] += (PT!.bounce[0] - ct[0]) * b; ct[1] += (PT!.bounce[1] - ct[1]) * b; ct[2] += (PT!.bounce[2] - ct[2]) * b; }
      }
      const la = this.lineA[i];
      if (la > 0) {
        const lc = M.ramp[Math.min(M.ramp.length - 1, Math.max(0, this.lineLv[i]))];
        ct[0] += (lc[0] - ct[0]) * la; ct[1] += (lc[1] - ct[1]) * la; ct[2] += (lc[2] - ct[2]) * la;
      }
      if (M.emissive && M.bloom !== false) { hasEmissive = true; emi[i] = 1; }
      if (rim && M.rim !== false && lv < 2.05 && f !== 0 && la < 0.5) {
        let hit = 0;
        for (let k = 1; k <= rimW && !hit; k++) {
          const xr = x + k;
          // empty to the right = no paint there (a soft edge over other paint is NOT empty: total coverage counts)
          if (xr >= W || this.mat[i + k] === 0 || this.cov[i + k] + this.cov2[i + k] * (1 - this.cov[i + k]) < 0.5) hit = k;
        }
        if (hit) {
          let up = false;
          for (let k = 1; k <= rimW && !up; k++) if (y - k < 0 || this.mat[i - k * W] === 0) up = true;
          const fall = 1 - ((hit - 1) / rimW) * 0.6;
          const t = Math.min(1, (up ? rimS * 1.1 : rimS) * (lit ? 2 : 1) * fall * (lv < 1.5 ? 1 : (2.05 - lv) / 0.55));
          ct[0] += (rim[0] - ct[0]) * t; ct[1] += (rim[1] - ct[1]) * t; ct[2] += (rim[2] - ct[2]) * t;
        }
      }
      const aT = clamp01(M.alpha ?? 1) * this.cov[i];
      let r = ct[0], g = ct[1], b = ct[2], a = aT;
      const m2 = this.mat2[i];
      if (aT < 0.999 && m2 !== 0 && this.cov2[i] > 0) {
        const M2 = this.mats[m2]!;
        this.colorAt(M2, this.shade2[i], this.force2[i], x, y, cu);
        const aU = clamp01(M2.alpha ?? 1) * this.cov2[i] * (1 - aT);
        a = aT + aU;
        if (a > 0) { r = (ct[0] * aT + cu[0] * aU) / a; g = (ct[1] * aT + cu[1] * aU) / a; b = (ct[2] * aT + cu[2] * aU) / a; }
      }
      const o = i * 4;
      if (this.glz) {
        const G = this.glz, ga = G[o + 3];
        if (ga > 0) { r = r * (1 - ga) + G[o]; g = g * (1 - ga) + G[o + 1]; b = b * (1 - ga) + G[o + 2]; }
      }
      d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = Math.round(255 * clamp01(a));
      if (ol) {
        // ink of whichever outlined material owns the edge
        const Mo = M.outline === false ? (m2 ? this.mats[m2]! : null) : M;
        if (Mo && Mo.outline !== false) {
          const c = Mo.ramp[0];
          ol[o] = c[0] + (INK[0] - c[0]) * inkK; ol[o + 1] = c[1] + (INK[1] - c[1]) * inkK; ol[o + 2] = c[2] + (INK[2] - c[2]) * inkK;
          ol[o + 3] = Math.round(255 * clamp01(M.outline === false ? this.cov2[i] * (Mo.alpha ?? 1) : a));
        }
      }
    }
    if (ol) {
      // Ink outline in one CPU pass: an anti-aliased disc dilation of the ink
      // layer (alpha = max of coverage × disc weight), composited under the
      // paint. The lit (top-left) side of the outline is a touch softer.
      const ow = (opts.outlineWidth ?? 0.62) * K;
      const rr = Math.ceil(ow + 0.5);
      const offs: number[] = [];
      for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
        const w = clamp01(ow + 0.5 - Math.hypot(dx, dy));
        if (w > 0) offs.push(dx, dy, w);
      }
      const no = offs.length;
      const inv = 1 / (W + H);
      // separable square dilation of "has ink" -> cheap reject of far texels
      const hRow = new Uint8Array(W * H), near = new Uint8Array(W * H);
      let bx0 = W, by0 = H, bx1 = -1, by1 = -1;
      for (let y = 0; y < H; y++) {
        let last = -1e9;
        const row = y * W;
        for (let x = 0; x < W; x++) if (ol[(row + x) * 4 + 3] > 0) { last = x; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
        if (last < 0) continue;
        let prev = -1e9;
        for (let x = 0; x < W; x++) { if (ol[(row + x) * 4 + 3] > 0) prev = x; if (x - prev <= rr) hRow[row + x] = 1; }
        prev = 1e9;
        for (let x = W - 1; x >= 0; x--) { if (ol[(row + x) * 4 + 3] > 0) prev = x; if (prev - x <= rr) hRow[row + x] = 1; }
      }
      if (bx1 >= 0) for (let x = Math.max(0, bx0 - rr); x <= Math.min(W - 1, bx1 + rr); x++) {
        let prev = -1e9;
        for (let y = 0; y < H; y++) { if (hRow[y * W + x]) prev = y; if (y - prev <= rr) near[y * W + x] = 1; }
        prev = 1e9;
        for (let y = H - 1; y >= 0; y--) { if (hRow[y * W + x]) prev = y; if (prev - y <= rr) near[y * W + x] = 1; }
      }
      const yA = Math.max(0, by0 - rr), yB = bx1 >= 0 ? Math.min(H - 1, by1 + rr) : -1;
      const xA = Math.max(0, bx0 - rr), xB = Math.min(W - 1, bx1 + rr);
      for (let y = yA; y <= yB; y++) for (let x = xA; x <= xB; x++) {
        if (!near[y * W + x]) continue;
        const o = (y * W + x) * 4;
        const ap = d[o + 3] / 255;
        if (ap >= 0.999) continue;
        let best = 0, bj = -1;
        for (let k = 0; k < no; k += 3) {
          const nx = x + offs[k], ny = y + offs[k + 1];
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const j = (ny * W + nx) * 4;
          const v = ol[j + 3] * offs[k + 2];
          if (v > best) { best = v; bj = j; }
        }
        if (bj < 0 || best <= 0) continue;
        const oa = best / 255;
        const lit = 0.1 * (1 - (x + y) * inv) * (1 - inkK);
        const ir = ol[bj] + (255 - ol[bj]) * lit, ig = ol[bj + 1] + (255 - ol[bj + 1]) * lit, ib = ol[bj + 2] + (255 - ol[bj + 2]) * lit;
        const ua = oa * (1 - ap), A = ap + ua;
        d[o] = (d[o] * ap + ir * ua) / A; d[o + 1] = (d[o + 1] * ap + ig * ua) / A; d[o + 2] = (d[o + 2] * ap + ib * ua) / A;
        d[o + 3] = Math.round(255 * A);
      }
    }
    ctx.putImageData(img, 0, 0);
    let result = cv;

    if (hasEmissive && opts.glow !== null) {
      const g = makeCanvas(W, H);
      const gx = g.getContext('2d')!;
      const gi = gx.createImageData(W, H);
      for (let i = 0; i < W * H; i++) {
        if (!emi[i]) continue;
        const c = this.mats[this.mat[i]]!.ramp[3];
        gi.data[i * 4] = c[0]; gi.data[i * 4 + 1] = c[1]; gi.data[i * 4 + 2] = c[2]; gi.data[i * 4 + 3] = Math.round(255 * this.cov[i]);
      }
      gx.putImageData(gi, 0, 0);
      const fin = makeCanvas(W, H);
      const fx = ctx2d(fin);
      fx.filter = `blur(${(1.8 * K).toFixed(1)}px)`;
      fx.globalAlpha = opts.glowAlpha ?? 0.8;
      fx.drawImage(g, 0, 0);
      fx.filter = 'none';
      fx.globalAlpha = 1;
      fx.drawImage(result, 0, 0);
      fx.globalCompositeOperation = 'lighter';
      fx.globalAlpha = 0.3;
      fx.filter = `blur(${(0.9 * K).toFixed(1)}px)`;
      fx.drawImage(g, 0, 0);
      fx.filter = 'none';
      result = fin;
    }
    return tagRes(result, K);
  }
}

function hash2(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  // sheet workers have no DOM; an OffscreenCanvas draws the same
  const c = typeof document === 'undefined' ? new OffscreenCanvas(1, 1) as unknown as HTMLCanvasElement : document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}

export function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const x = c.getContext('2d', { willReadFrequently: false })!;
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = 'high';
  return x;
}
