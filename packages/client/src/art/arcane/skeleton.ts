// Skeleton rig: big-skulled chibi bones that rattle when they walk and fall to pieces when they die.
//   rattlebone              graveyard brawler: hooded shroud, thigh-bone club, green soul-fire
//   dread_footman           manor servant: powdered wig, livery tailcoat, candelabra and silver tray
//   constellation_revenant  star-map knight: night-sky plate, crescent helm, starlight blade, astrolabe
import { moodOf, type MobKit, type MP } from '../mobs';
import { Pen, joint, lerp, sin, cos, stance, type Pt } from './pen';

type Kind = 'rattle' | 'footman' | 'star';

export function skeleton(K: MobKit, P: MP) {
  stance(K, P, { squash: 0.45 });
  const p = new Pen(K), { r, m } = K;
  const kind: Kind = K.id === 'dread_footman' ? 'footman' : K.id === 'constellation_revenant' ? 'star' : 'rattle';
  const mood = moodOf(K, P);
  const walk = P.anim === 'walk', atk = P.anim === 'attack';
  const ph = P.t * 360, sw = walk ? sin(ph) : 0;
  const idle = P.anim === 'idle' ? sin(ph) : 0;
  const fall = Math.min(1, P.dead * 1.35), e = fall * fall; // bones drop with gravity
  const up = walk ? -Math.abs(cos(ph)) * 1.6 : idle * 0.5;

  const boneBack = r.m(kind === 'star' ? '#8b9fd0' : '#a99f94', { contrast: 0.9 });
  const bone = m.prim, coat = m.sec, trim = m.acc;
  const coatDk = r.m(kind === 'footman' ? '#3f1424' : kind === 'star' ? '#171b48' : '#3f3458');
  const cloth = r.m(kind === 'footman' ? '#f4efe6' : '#ffffff', { contrast: 0.7 });
  const black = r.m('#2c2636');
  const silver = r.m('#b9c4d6', { spec: true, contrast: 1.2 });
  const flame = r.m(K.id === 'dread_footman' ? '#b98cff' : '#fff0b0', { emissive: true, outline: false, rim: false });
  const nightBlue = r.m('#3a47a0', { spec: true, contrast: 1.15 });
  const blade = r.m('#bfe8ff', { emissive: true, rim: false });
  const trail = r.m(kind === 'star' ? '#aee6ff' : kind === 'footman' ? '#d2b0ff' : '#eafbe0', { emissive: true, outline: false, rim: false, alpha: 0.5 });

  /** A proper cartoon bone: slim shaft with two-lobed knuckles. */
  const longBone = (x1: number, y1: number, x2: number, y2: number, w: number, mat = bone, k = 1.45) => {
    const g = r.newGroup(), l = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / l * w * 0.75, ny = (x2 - x1) / l * w * 0.75;
    p.cap(x1, y1, x2, y2, w, w * 0.9, mat, { g });
    for (const [x, y] of [[x1, y1], [x2, y2]]) for (const d of [-1, 1]) p.ell(x + nx * d, y + ny * d, w * k * 0.82, w * k * 0.82, mat, { g });
  };

  const hipY = -13 + up + e * 7, chestY = -21.5 + up * 1.15 + e * 12;
  const lean = (walk ? 4 : 0) + (atk ? [-4, -12, 16, 13, 5][P.frame] : 0) + (P.anim === 'hit' ? -12 : 0) + e * 24 + idle * 1.2;

  // ------------------------------------------------------------------ legs
  const leg = (side: number, back: boolean) => {
    const phase = ph + (back ? 180 : 0);
    const stride = walk ? sin(phase) * 6 : atk ? (back ? -4 : 4.5) * Math.max(0.25, P.atk) : 0;
    const lift = walk ? Math.max(0, cos(phase)) * 3.4 : 0;
    const hx = side * 2.2, fx = side * 3 + stride + e * side * 5, fy = -1.6 - lift;
    const [kx, ky] = joint(hx, hipY, fx, fy, 6.3, 6.3, -1);
    const mat = back ? boneBack : bone;
    if (kind === 'footman') {
      const g = r.newGroup();
      p.cap(hx, hipY, kx, ky, 2.7, 2.2, black, { g, bias: back ? -0.12 : 0 });
      p.ell(kx, ky, 2.3, 1.5, trim, {});
      longBone(kx, ky + 1, fx, fy, 1.05, mat);
      p.blob([fx - 2, -3 - lift, fx + 0.6, -3.4 - lift, fx + 4, -2 - lift, fx + 4.6, -0.6 - lift, fx + 2, -0.1 - lift, fx - 2, -0.1 - lift], black, {});
      p.ell(fx + 1.1, -2.7 - lift, 1.1, 0.8, trim, { line: 0 });
    } else if (kind === 'star') {
      longBone(hx, hipY, kx, ky, 1.3, mat);
      const g = r.newGroup();
      p.cap(kx, ky + 0.4, fx, fy, 2.3, 1.9, back ? coatDk : nightBlue, { g });
      p.blob([kx - 2.4, ky + 0.8, kx + 0.4, ky - 3, kx + 2.6, ky + 0.6, kx + 0.4, ky + 2.6], trim, { bias: back ? -0.2 : 0 });
      p.blob([fx - 2.4, -2.6 - lift, fx + 0.6, -3.6 - lift, fx + 3.6, -2.2 - lift, fx + 5.4, -0.3 - lift, fx - 2.2, -0.1 - lift], back ? coatDk : nightBlue, {});
      if (!back) p.star((kx + fx) / 2, (ky + fy) / 2, 1.1, m.glow);
    } else {
      longBone(hx, hipY, kx, ky, 1.35, mat);
      longBone(kx, ky, fx - 0.3, fy, 1.2, mat);
      const g = r.newGroup();
      p.ell(fx + 0.8, -1.2 - lift, 2.6, 1.25, mat, { g });
      for (let i = 0; i < 3; i++) p.ell(fx + 2.2 + i * 0.75, -1.35 - lift + i * 0.25, 0.85, 0.75, mat, { g: r.newGroup(), lw: 0.25 });
    }
  };

  // ------------------------------------------------------------------ arms: shoulder angle, elbow bend, weapon angle
  const A = atk ? [[70, 40, 15], [-168, 42, -62], [74, 14, 104], [48, 22, 138], [34, 40, 70]][P.frame]
    : walk ? [24 + sw * 16, 52, 28 + sw * 10] : P.anim === 'hit' ? [80, -60, -10] : [26 + idle * 3, 50, 24 + idle * 3];
  const B = atk ? [[-10, 40], [-40, 50], [-46, 30], [-34, 30], [-10, 40]][P.frame] : walk ? [-8 - sw * 22, 44] : P.anim === 'hit' ? [-70, 20] : [-14 - idle * 3, 46];
  const armTo = (sx: number, sy: number, a: number, b: number): [Pt, Pt] => {
    const ex = sx + sin(a) * 6, ey = sy + cos(a) * 6;
    return [[ex, ey], [ex + sin(a + b) * 6, ey + cos(a + b) * 6]];
  };
  const arm = (sx: number, sy: number, a: number, b: number, back: boolean): Pt => {
    const [[ex, ey], [hx, hy]] = armTo(sx, sy, a, b);
    const mat = back ? boneBack : bone;
    if (kind === 'footman') {
      const g = r.newGroup(), c = back ? coatDk : coat;
      p.cap(ex, ey, hx, hy, 1, 0.9, mat, {});
      p.cap(sx, sy, ex, ey, 2.7, 2.4, c, { g });
      p.cap(ex, ey, lerp(ex, hx, 0.62), lerp(ey, hy, 0.62), 2.4, 2.7, c, { g });
      p.cap(lerp(ex, hx, 0.66), lerp(ey, hy, 0.66), lerp(ex, hx, 0.74), lerp(ey, hy, 0.74), 2.5, 2.5, cloth, {});
    } else {
      longBone(sx, sy, ex, ey, 1.2, mat);
      longBone(ex, ey, hx, hy, 1.1, mat);
      if (kind === 'star') p.cap(lerp(ex, hx, 0.25), lerp(ey, hy, 0.25), lerp(ex, hx, 0.8), lerp(ey, hy, 0.8), 1.9, 2.2, back ? coatDk : nightBlue, {});
    }
    return [hx, hy];
  };
  const fist = (x: number, y: number, back = false) => {
    const g = r.newGroup(), mat = back ? boneBack : bone;
    p.ell(x, y, 1.9, 1.8, mat, { g });
    for (let i = 0; i < 3; i++) p.ell(x + 0.9, y - 1.1 + i * 1.05, 0.95, 0.62, mat, { g: r.newGroup(), lw: 0.22 });
  };

  // body frame: everything above the hips leans together
  const body = (fn: () => void) => p.at(0, hipY, lean, () => p.at(0, chestY - hipY, 0, fn));
  const SH_B: Pt = [-4.4, -3], SH_F: Pt = [3.4, -3];

  // ------------------------------------------------------------------ behind everything
  const sway = walk ? 3 + sw * 1.5 : 0.6 + idle * 0.8;
  if (kind === 'star') body(() => p.at(0, 0, 0, () => {
    // night-sky cape
    const cape = [-5, -4.5, 3, -4.5, 2, 6, -1 - sway, 16.5, -6 - sway * 1.4, 18.5, -11 - sway * 2, 15.5, -9 - sway, 6];
    p.blob(cape, coatDk, { cx: -4, hw: 9 });
    p.blob([-9 - sway * 0.9, 7, -5, 5, -3 - sway, 12, -7 - sway * 1.5, 17, -10.6 - sway * 1.8, 15], coat, { line: -1, clip: coatDk, bias: 0.05 });
    const st: Pt[] = [[-6.5 - sway * 0.6, 4], [-9 - sway * 1.3, 9.5], [-5 - sway, 11], [-7.5 - sway * 1.6, 15]];
    p.ink([st[0][0], st[0][1], st[1][0], st[1][1], st[2][0], st[2][1], st[3][0], st[3][1]], 0.16, m.glow, 2);
    for (const [i, [x, y]] of st.entries()) p.star(x, y, i % 2 ? 1.2 : 0.9, m.glow);
  }, 1, 1 - e * 0.5));
  if (kind === 'footman') body(() => {
    for (const d of [0, 1]) p.blob([-4 + d * 3, 2, 0 + d * 3, 2, -1 + d * 2 - sway * 0.5, 9, -3.5 + d * 2 - sway * 1.6, 17 - d, -7 + d * 2.5 - sway * 1.6, 15.5 - d, -6 + d * 3 - sway * 0.6, 8], d ? coat : coatDk, {});
  });
  if (kind === 'rattle') body(() => {
    // ragged shroud trailing from the shoulders
    p.poly([-6, -5, 2, -5, 1, 3, -2 - sway * 0.6, 9.5, -3.4 - sway, 7.4, -5 - sway * 1.2, 12.6, -7 - sway * 1.2, 8.6, -9.6 - sway * 1.6, 11, -9 - sway, 2], coatDk, { bias: -0.05 });
  });

  // ------------------------------------------------------------------ far arm + off hand
  leg(-1, true);
  body(() => {
    const [bx, by] = arm(...SH_B, B[0] - e * 40, B[1], true);
    if (kind === 'footman') {
      // silver tray with a cloche held at the ready
      p.at(bx, by, -lean * 0.8 + (atk ? -14 : 0) + idle * 2, () => {
        p.ell(-3, -1.4, 7.6, 1.5, silver, {});
        p.ell(-3, -1.9, 6.6, 0.95, silver, { line: -1, level: 1.6 });
        const g = r.newGroup();
        p.blob([-8, -2, -7.4, -5.6, -3, -7.8, 1.4, -5.6, 2, -2, -3, -1.6], silver, { g, vy: 1 });
        p.inkc([-6.2, -3.4, -5.6, -5.4, -4, -6.5], 0.42, silver, 4);
        p.ell(-3, -8.3, 1, 0.9, m.gold, {});
        p.ink([-7.8, -2.5, 1.8, -2.5], 0.28, m.gold, 3);
      });
      fist(bx, by, true);
    } else if (kind === 'star') {
      // astrolabe buckler
      p.at(bx - 0.6, by - 0.6, -10 + sw * 8, () => {
        p.ell(0, 0, 6.6, 6.8, trim, {});
        p.ell(0, 0, 5.2, 5.4, coatDk, { line: 0 });
        p.ell(0, 0, 3.4, 5.3, trim, { line: -1, level: 2.4, clip: coatDk }, 32);
        p.ell(0, 0, 2.7, 4.7, coatDk, { line: -1, clip: trim, level: 2 }, 32);
        p.ink([-4.4, 2, 4.4, -2], 0.3, trim, 3);
        p.star(0, 0, 2.2, m.glow);
        for (let i = 0; i < 8; i++) p.ell(sin(i * 45) * 5.9, cos(i * 45) * 6.1, 0.38, 0.38, m.glow, { line: -1 });
      });
    } else fist(bx, by, true);
  });

  // ------------------------------------------------------------------ pelvis, spine
  const pg = r.newGroup();
  p.at(0, hipY, lean * 0.4, () => {
    p.blob([-4.2, -1.8, 0, -0.8, 4.2, -1.8, 4, 1.2, 1.4, 2.6, -1.4, 2.6, -4, 1.2], kind === 'rattle' ? bone : boneBack, { g: pg });
    p.ell(-1.8, 0.4, 0.8, 0.9, m.ink, { line: -1, level: 1.4 }); p.ell(1.8, 0.4, 0.8, 0.9, m.ink, { line: -1, level: 1.4 });
  });
  leg(1, false);

  // ------------------------------------------------------------------ torso
  body(() => {
    if (kind === 'rattle') {
      p.blob([-5.2, -4.4, 0.4, -5.6, 5.8, -4.2, 6, 0.6, 3.6, 4.4, 0.4, 5, -3, 4.4, -5.4, 0.6], m.ink, { flat: true, level: 1.5 });
      for (let i = 0; i < 3; i++) p.ell(0.6, 5.4 + i * 1.8, 1.5, 1, bone, { g: r.newGroup() });
      for (let i = 0; i < 4; i++) {
        const w = [5.5, 6.1, 5.5, 4][i], y = -3.6 + i * 2.35;
        p.tube([-w + 0.4, y - 0.5, -w * 0.5, y + 0.9, 0.4, y + 1.4], 0.92, 0.8, bone, {});
        p.tube([w + 0.6, y - 0.5, w * 0.55, y + 0.9, 0.4, y + 1.4], 0.92, 0.8, bone, {});
      }
      p.cap(0.5, -3.6, 0.5, 4, 1, 0.75, bone, {});
      // soul-fire caught inside the ribs
      p.ell(-2.4, 0.3, 0.7, 0.5, m.glow, { line: -1, clip: m.ink }); p.ell(3.2, 2.4, 0.7, 0.5, m.glow, { line: -1, clip: m.ink });
      // knotted scarf
      p.blob([-6.4, -5.2, 0, -7.2, 6.6, -5.4, 6.4, -2.9, 0.6, -1.7, -6, -2.6], coat, {});
      p.inkc([-4.4, -3.4, 0, -2.8, 4.6, -3.8], 0.25, coat, 1); p.inkc([-3.4, -5, 0.4, -4.4, 4.2, -5], 0.25, coat, 3);
      p.poly([-5.4, -4.4, -3.2, -3.4, -6 - sway, 2.2, -7.2 - sway, 0.4, -8.4 - sway * 1.2, 1.2], coat, { bias: 0.05 });
      p.ell(-4.6, -3.8, 1.5, 1.3, coat, { bias: 0.12 });
    } else if (kind === 'footman') {
      p.blob([-5.6, -4.8, 0, -5.8, 5.8, -4.8, 5.6, 1, 4.6, 5.4, 0.8, 6.4, -4.4, 5.4, -5.8, 0.6], coat, { vy: 0.5 });
      // waistcoat + frogging
      p.poly([-0.6, -4.6, 4.2, -4.6, 3.8, 1.6, 2.4, 6.8, 0.8, 4.8, -0.6, 6.6], cloth, { clip: coat, line: -1, bias: -0.06 });
      p.poly([-0.4, -4.6, 4, -4.6, 3.5, 1.4, 2.2, 5.6, 0.8, 4.2, -0.2, 5.6], black, { bias: 0.1, lw: 0.25 });
      for (let i = 0; i < 3; i++) p.stud(1.7, -1.4 + i * 2.2, 0.55, m.gold);
      for (let i = 0; i < 3; i++) { p.ink([-4.4 + i * 0.2, -2 + i * 2.3, -1.2, -1.7 + i * 2.3], 0.32, m.gold, 2.6); p.ell(-4.4 + i * 0.2, -2 + i * 2.3, 0.5, 0.5, m.gold, { line: -1, level: 3 }); }
      // lace jabot
      for (let i = 0; i < 3; i++) p.blob([-0.4 - i * 0.3, -5.4 + i * 1.5, 1.8, -6 + i * 1.5, 4 + i * 0.2, -5.4 + i * 1.5, 3.6, -3.6 + i * 1.5, 1.8, -3 + i * 1.6, 0, -3.6 + i * 1.5], cloth, { g: r.newGroup(), lw: 0.25 });
      p.ell(1.8, -5, 0.85, 0.85, m.glow, { line: 0 });
      // gold epaulette on the far shoulder
      p.blob([-7.4, -4.6, -4.6, -6.4, -2.4, -4.6, -4.8, -3.2], m.gold, {});
      for (let i = 0; i < 4; i++) p.cap(-7 + i * 1.2, -3.8, -7.3 + i * 1.2, -1.9, 0.45, 0.4, m.gold, { lw: 0.2 });
    } else {
      p.blob([-5.4, -4.8, 0, -5.8, 6, -4.8, 6.2, -0.4, 4.4, 4.2, 0.4, 5.4, -4, 4.2, -5.8, -0.4], nightBlue, { vy: 0.7 });
      p.blob([-4, 4, 0.6, 5, 4.6, 4, 5, 7.6, 2.4, 8.4, 0.6, 7.2, -1.4, 8.4, -4.4, 7.4], coatDk, {});
      for (let i = 0; i < 3; i++) p.ink([-2.4 + i * 2.8, 5, -2.6 + i * 3, 7.8], 0.22, trim, 2.6);
      p.ell(0.5, 4.4, 5.2, 1, trim, { lw: 0.25 });
      // the constellation written on the breastplate
      const st = [-3.4, -2.4, -0.6, -0.4, 0.8, -3.4, 3.6, -1.8, 2.4, 1.8, -0.6, -0.4, -2.2, 2.4];
      p.ink(st, 0.2, m.glow, 2.4);
      for (let i = 0; i < 7; i++) p.ell(st[i * 2], st[i * 2 + 1], i === 1 ? 0.75 : 0.5, i === 1 ? 0.75 : 0.5, m.core, { line: -1 });
      p.star(-0.6, -0.4, 2, m.glow);
      p.blob([-7.6, -3, -6.4, -6, -3.4, -6, -2.4, -3.4, -4.6, -2.2], trim, {});
    }
  });

  // ------------------------------------------------------------------ skull
  const rattle = walk ? sin(ph * 2) * 5 : idle * 2 + (P.anim === 'hit' ? -10 : 0);
  const jaw = P.dead ? 2 : atk ? [0.6, 0.4, 3, 2.2, 0.8][P.frame] : walk ? 0.4 + Math.abs(sin(ph)) * 1.3 : P.frame === 2 && !P.hit ? 1.2 : 0.3;
  const hx = sin(lean) * 15 * (1 - e) + e * 9 + (kind === 'star' ? 0.5 : 0), hy = lerp(-34.5 + up * 1.2 + (1 - cos(lean)) * 12, -11, e);
  p.at(hx, hy, rattle + lean * 0.35 + e * 60, () => skull(K, P, p, kind, jaw, mood, { bone, back: boneBack, coat, coatDk, cloth, black, silver, nightBlue }));

  // ------------------------------------------------------------------ weapon arm
  body(() => {
    const a = A[0] - e * 30, [, [hx2, hy2]] = armTo(...SH_F, a, A[1]);
    const w = A[2] - lean * 0.6 + e * 70;
    if (atk && P.frame === 2) p.swoosh(SH_F[0] - 1, SH_F[1], kind === 'star' ? 26 : 22.5, -58, 112, 6, trail);
    p.at(hx2, hy2, w, () => {
      if (kind === 'rattle') {
        // thigh-bone club
        const g = r.newGroup();
        p.cap(0, 3.4, 0, -11, 1.5, 1.9, bone, { g });
        p.ell(-1.4, 4, 1.6, 1.6, bone, { g }); p.ell(1.4, 4, 1.6, 1.6, bone, { g });
        p.ell(-2.3, -12.6, 3, 2.9, bone, { g }); p.ell(2.3, -12.6, 3, 2.9, bone, { g });
        p.ell(-3, -13.8, 0.9, 0.7, bone, { line: -1, level: 3.6 });
        p.ink([1, -8.6, 0.2, -7.2, 1.1, -5.8], 0.24, m.ink, 1);
        for (let i = 0; i < 3; i++) p.ink([-1.7, -1.6 + i * 1.3, 1.7, -2.2 + i * 1.3], 0.5, coat, 1.8 + (i % 2) * 0.7);
      } else if (kind === 'footman') {
        // three-armed candelabra
        const g = r.newGroup();
        p.cap(0, 3.6, 0, -8.5, 0.95, 0.85, m.gold, { g });
        p.ell(0, 4, 2.4, 1.1, m.gold, { g }); p.ell(0, -2.8, 1.6, 1, m.gold, {});
        p.tube([-4.6, -8.8, -4.2, -6.4, 0, -5.4, 4.2, -6.4, 4.6, -8.8], 0.7, 0.7, m.gold, {});
        for (const [cx, cy] of [[-4.6, -9], [0, -10.4], [4.6, -9]]) {
          p.cap(cx, cy - 0.4, cx, cy - 3.6, 1, 0.95, cloth, {});
          p.ell(cx + 0.7, cy - 2.7, 0.4, 0.9, cloth, { line: -1, level: 3 });
          p.ell(cx, cy, 1.8, 0.75, m.gold, {});
          const f = sin(ph * 2 + cx * 50) * 0.5;
          p.blob([cx - 1.1, cy - 4.6, cx + f * 0.5, cy - 8.2 - f, cx + 1.1, cy - 4.6, cx, cy - 3.6], flame, { line: -1 });
          p.ell(cx, cy - 4.9, 0.5, 0.9, m.core, { line: -1 });
        }
      } else {
        // starlight blade
        p.poly([-1.35, -2, -1.6, -15, 0, -20.4, 1.6, -15, 1.35, -2], blade, {});
        p.poly([0, -2.4, 0, -19.6, 1.25, -14.8, 1, -2.4], blade, { line: -1, level: 2 });
        p.ink([0, -3, 0, -17], 0.22, m.core, 4);
        for (const y of [-6, -10, -14]) p.star(0, y, 1.1, m.core);
        p.cap(0, 3, 0, -1.6, 0.8, 0.8, coatDk, {});
        p.tube([-4, -3.4, -2.4, -1.9, 0, -1.6, 2.4, -1.9, 4, -3.4], 0.75, 0.75, trim, {});
        p.ell(0, 3.6, 1.15, 1.15, trim, {}); p.ell(0, -1.7, 0.95, 0.95, m.glow, { line: 0 });
      }
    });
    arm(...SH_F, a, A[1], false);
    fist(hx2, hy2);
    if (kind === 'footman') {
      p.blob([1.2, -4.4, 3.4, -6.2, 6.2, -4.8, 6.6, -3, 3.6, -2.6], m.gold, {});
      for (let i = 0; i < 4; i++) p.cap(2.6 + i * 1.2, -3, 2.8 + i * 1.3, -1.2, 0.45, 0.4, m.gold, { lw: 0.2 });
    }
    if (kind === 'star') {
      p.blob([0.6, -3.4, 2.4, -7, 6, -6.4, 8, -3.2, 5, -1.4], nightBlue, {});
      p.inkc([1.4, -3, 4.4, -2.2, 7.4, -3.2], 0.42, trim, 2.8);
      p.star(4.3, -4.3, 1.3, m.glow);
    }
  });
}

interface SkullMats { bone: number; back: number; coat: number; coatDk: number; cloth: number; black: number; silver: number; nightBlue: number }

function skull(K: MobKit, P: MP, p: Pen, kind: Kind, jaw: number, mood: ReturnType<typeof moodOf>, M: SkullMats) {
  const { r, m } = K, g = r.newGroup();
  const wv = P.anim === 'walk' ? sin(P.t * 360) : 0;
  if (kind === 'footman') {
    // queue of the powdered wig and its ribbon
    p.tube([-7, 1, -10, 4, -10.4 - wv, 8.5], 2.4, 1.2, M.cloth, {});
    p.poly([-9, 3.4, -13.6, 1.2, -13, 5.6], M.black, {}); p.poly([-9, 3.6, -12.4, 8.4, -8, 7.4], M.black, {});
    p.ell(-9.2, 3.8, 1.3, 1.2, M.black, { bias: 0.15 });
  }
  if (kind === 'star') {
    // crescent moon rising behind the helm
    const c: number[] = [];
    for (let i = 0; i <= 16; i++) { const a = lerp(52, 308, i / 16); c.push(-0.8 + sin(a) * 12.6, -3.6 - cos(a) * 12); }
    for (let i = 16; i >= 0; i--) { const a = lerp(52, 308, i / 16); c.push(-0.8 + sin(a) * 9.6, -7.2 - cos(a) * 9.4); }
    p.poly(c, m.acc, { vy: 1 });
  }
  if (kind === 'rattle') p.blob([-9.8, -3, -8.6, -8.6, -2, -11.4, 5.6, -10.2, 8.4, -5, 4, 0, -4, 7.4, -9.4, 6.4, -11.4 - wv, 9.6, -11 - wv * 0.6, 3], M.coatDk, { bias: -0.05 });

  // jaw (drops), throat dark, teeth
  p.at(1.6, 4.8 + jaw * 0.55, jaw * 3.4, () => {
    p.blob([-4.2, -1.4, -3.6, 1.8, -1, 3.8, 3, 3.8, 5.6, 1.8, 5.8, -1.4], M.back, { bias: 0.14 });
    p.poly([-2.8, -1.7, 5.1, -1.7, 4.7, 0.4, -2.3, 0.6], m.ink, { flat: true, line: -1, level: 1.2 });
    for (let i = 0; i < 4; i++) p.ell(-1.5 + i * 1.75, 0.35, 0.82, 1.05, m.tooth, { line: -1, level: 2.7 });
  });
  // cranium + upper jaw
  p.ell(-0.6, -1.8, 8.8, 7.9, M.bone, { g });
  p.blob([-3.4, 1, 2, 2, 7.6, 0.4, 7.4, 3.6, 5.8, 5.4, 1.4, 5.8, -2.4, 5.2], M.bone, { g });
  p.ell(-5.4, 2.6, 2.2, 1.5, M.bone, { line: -1, bias: -0.24, clip: M.bone }, 40);
  if (kind === 'rattle') { p.ell(-3.6, -6.2, 2.6, 1.3, M.bone, { line: -1, level: 3.3 }, -24); p.ell(-0.4, -7.4, 0.8, 0.55, M.bone, { line: -1, level: 3.3 }); }
  // upper teeth (one is missing on the graveyard brawler)
  for (let i = 0; i < 5; i++) if (!(kind === 'rattle' && i === 3)) p.ell(-1.1 + i * 1.75, 5.3, 0.86, 1.05, m.tooth, { g: r.newGroup(), lw: 0.22 });
  // sockets
  const dark = r.m('#1d1426', { rim: false, contrast: 0.6 });
  const E: [number, number, number, number][] = [[-0.3, -0.4, 2.75, 3.05], [5.5, -0.5, 2.05, 2.75]];
  for (const [i, [x, y, rx, ry]] of E.entries()) {
    p.ell(x, y, rx, ry, dark, { line: -1, level: 1.6 }, i ? 8 : -6);
    if (mood === 'hurt' || mood === 'dead') {
      const w = 0.42;
      if (mood === 'dead') { p.ink([x - 1.2, y - 1.2, x + 1.2, y + 1.2], w, m.glow, 1.6); p.ink([x - 1.2, y + 1.2, x + 1.2, y - 1.2], w, m.glow, 1.6); }
      else { const d = i ? -1 : 1; p.ink([x - 1.3 * d, y - 1.4, x + 1 * d, y, x - 1.3 * d, y + 1.4], w, m.glow, 2); }
      continue;
    }
    const big = mood === 'angry' ? 1.25 : 1;
    p.ell(x + 0.45, y + 0.35, rx * 0.56 * big, ry * 0.56 * big, m.glow, { line: -1, clip: dark });
    p.ell(x + 0.5, y + 0.45, rx * 0.2 * big, ry * 0.2 * big, m.core, { line: -1, clip: m.glow });
    // brow bone gives the expression
    const s = (i ? -1 : 1) * (mood === 'angry' ? 1.5 : kind === 'rattle' ? 0.3 : 0.9);
    p.cap(x - rx * 0.95, y - ry * 0.86 - s * 0.6, x + rx * 0.95, y - ry * 0.86 + s * 0.6, 0.85, 0.85, M.bone, { line: -1, bias: 0.1 });
  }
  p.poly([3, 2, 3.9, 2, 4.2, 3.6, 3.3, 3.2, 2.4, 3.6], dark, { line: -1, level: 1.5 });
  if (kind === 'rattle') {
    p.ink([-5, -7.4, -3.6, -5.6, -4.4, -4.2, -3, -2.8], 0.3, dark, 1.4); p.ink([-3.6, -5.6, -2.2, -5.4], 0.24, dark, 1.4);
    // hood: a rolled rim over the brow
    p.tube([-7.6, 6.4, -9.6, 1.6, -8.4, -5.4, -3, -9.8, 3.4, -9.8, 7.6, -6.4], 1.9, 1.3, M.coat, {});
    p.inkc([-9.4, 1.8, -8.2, -5.2, -3, -9.4, 3, -9.5], 0.28, M.coat, 3.2);
    p.poly([-6.6, -8, -10.2, -13.4 + wv, -2.6, -10.6], M.coat, {});
  } else if (kind === 'footman') {
    // powdered wig: swept crown, two rolled curls by the cheek
    const wg = r.newGroup();
    p.blob([-9.4, 0, -9.6, -6, -5, -11, 1.6, -11.8, 7, -9.4, 8.6, -5, 6.4, -5.4, 2.4, -6.8, -2.6, -5, -5, -1, -6.2, 2.6], M.cloth, { g: wg, vy: 1 });
    for (const q of [[-7.8, -3.4, -4, -8.4, 2, -9.6], [-6.6, -1.6, -3, -6.6, 3, -8.2], [-4.6, -10.4, 1, -11, 6, -8.6]]) p.inkc(q, 0.24, M.cloth, 1.2);
    for (const [cx, cy] of [[-7.2, -0.6], [-6.8, 3.4]]) {
      p.ell(cx, cy, 2.7, 2.1, M.cloth, {}); p.ell(cx + 0.3, cy, 1.5, 1, M.cloth, { line: 0, lw: 0.25 }); p.ell(cx + 0.4, cy, 0.5, 0.4, M.back, { line: -1, level: 1 });
    }
  } else {
    // plated helm band, cheek guard and a guiding star
    p.blob([-9.4, 1.4, -9.8, -5.4, -5, -10.4, 1.6, -11, 7, -8.4, 8.4, -4, 5.2, -4.4, 2.6, -2.6, 0.2, -4.4, -3.6, -3.8, -4.6, 0.4, -4.6, 4.8, -7.4, 5.4], M.nightBlue, { vy: 1 });
    p.inkc([-4.4, 4.4, -4.4, 0.2, -3.4, -3.7, 0.2, -4.3, 2.6, -2.6, 5.2, -4.3, 8.2, -4], 0.45, m.acc, 2.8);
    p.ink([-7.6, -4.4, -4.6, -8, -0.4, -7.2], 0.18, m.glow, 2); for (const [x, y] of [[-7.6, -4.4], [-4.6, -8], [-0.4, -7.2]]) p.ell(x, y, 0.5, 0.5, m.core, { line: -1 });
    p.star(3, -8.2, 3.4, m.acc, { line: 0, level: undefined }); p.star(3, -8.2, 2, m.glow);
  }
}
