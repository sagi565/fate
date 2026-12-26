// Automaton rig: things that tick.
//   cogling          palm-sized wind-up toy with a porthole face and a spring-loaded boxing glove
//   steam_sentinel   walking boiler: headlamp eyes, furnace-grate grin, stovepipes, piston fists
//   grand_regulator  boss, painted in ./regulator.ts
import { moodOf, type MobKit, type MP } from '../mobs';
import { Pen, lerp, sin, cos, stance } from './pen';
import { regulator } from './regulator';

export function automaton(K: MobKit, P: MP) {
  if (K.id === 'grand_regulator') return regulator(K, P);
  return K.id === 'steam_sentinel' ? sentinel(K, P) : cogling(K, P);
}

function cogling(K: MobKit, P: MP) {
  const atk = P.anim === 'attack', walk = P.anim === 'walk', e = Math.min(1, P.dead * 1.3);
  stance(K, P, { squash: 0.7, shear: 0.6 });
  const p = new Pen(K), { r, m } = K, mood = moodOf(K, P);
  const ph = P.t * 360, br = P.anim === 'idle' ? sin(ph) : 0, sw = walk ? sin(ph) : 0;
  const brass = m.prim, dk = m.sec, teal = m.acc;
  const steel = r.m('#a8b4c4', { spec: true, contrast: 1.2 }), steelDk = r.m('#6c7686', { spec: true });
  const glass = r.m('#24304a', { rim: false, contrast: 0.7 }), red = r.m('#e2483e', { spec: true }), cream = r.m('#fff2d4', { rim: false });
  const roll = walk ? sw * 9 : (atk ? [-5, -13, 13, 9, 3][P.frame] : 0) + (P.anim === 'hit' ? -14 : 0) + br * 1.5 + e * 70;
  const by = -17.5 + (walk ? -Math.abs(cos(ph)) * 2 : br * 0.5) + (atk && P.frame === 1 ? 1.4 : 0) + e * 3;

  // feet: rubber-soled boots on telescopic shins
  const foot = (side: number, back: boolean) => {
    const phase = ph + (back ? 180 : 0), lift = walk ? Math.max(0, cos(phase)) * 4 : 0;
    const fx = side * 4.6 + (walk ? sin(phase) * 5 : atk ? side * 1.5 : 0) + e * side * 2;
    p.cap(side * 3.8, by + 8, fx, -3.4 - lift, 1.5, 1.3, back ? steelDk : steel, {});
    p.ell(lerp(side * 3.8, fx, 0.5), lerp(by + 8, -3.4 - lift, 0.5), 2, 1.1, back ? dk : m.gold, {});
    p.blob([fx - 3.6, -0.4 - lift, fx - 3, -3.8 - lift, fx + 0.6, -5 - lift, fx + 4, -3.2 - lift, fx + 5, -0.4 - lift], back ? dk : brass, { vy: 1 });
    p.rect(fx - 3.8, -1.1 - lift, 9, 1.1, dk, { lw: 0.25 });
  };
  foot(-1, true);

  p.at(0, by, roll, () => {
    // wind-up key: turning about its own shaft, seen edge-on
    const turn = Math.abs(cos(walk ? P.frame * 60 : atk ? P.frame * 75 : P.frame * 30)) * 0.75 + 0.25;
    p.cap(-9, -1, -15, -2, 1.2, 1.2, steel, {});
    p.at(-15.6, -2.1, 8, () => {
      const g = r.newGroup();
      for (const d of [-1, 1]) p.ell(-0.6, d * 4.2 * turn, 2, 3.7 * turn, red, { g });
      for (const d of [-1, 1]) p.ell(-0.6, d * 4.5 * turn, 0.8, 1.9 * turn, dk, { line: 0, lw: 0.2 });
      p.ell(-0.4, 0, 1.6, 1.7, red, { bias: 0.1 });
    });
    // far arm, waving its claw
    const fa = atk ? -30 : -18 - sw * 26 + br * 6;
    p.at(-8, 1, fa, () => { p.tube([0, 0, -2, 3.6, -1, 7], 1.3, 1.2, steelDk, {}); p.at(-1, 8, 10, () => { p.tube([-0.4, 0, -2.6, 1.8, -1.4, 4], 0.9, 0.5, dk, {}); p.tube([0.4, 0, 2.6, 1.8, 1.4, 4], 0.9, 0.5, dk, {}); p.ell(0, 0, 1.5, 1.4, dk, {}); }); });
    // antenna lamp + hat gear
    const wob = (walk ? sin(ph * 2) * 1.6 : br * 0.8) - (atk ? P.lunge * 2 : 0);
    p.tube([1, -9, 0.4 - wob * 0.4, -13, 1 - wob, -16.4], 0.55, 0.45, steel, { lw: 0.25 });
    p.ell(1 - wob, -18, 2.1, 2.1, m.glow, { line: 0 }); p.ell(0.5 - wob, -18.6, 0.7, 0.7, m.core, { line: -1 });
    p.gear(-4.4, -8.6, 4.4, 8, (walk ? P.t * 90 : P.frame * 11) + 10, teal, dk);
    // round tin body: head and tummy in one
    p.ell(0, 0, 11.4, 10.8, brass, {});
    p.ell(-1.4, 6.6, 9, 4, brass, { line: -1, clip: brass, bias: -0.16 });
    p.blob([-8.4, -4.4, -5, -8.4, -0.6, -9.6, -3, -7.4, -6.6, -3.2], cream, { line: -1, level: 3, flat: true });
    // belt with a cog buckle
    p.tube([-10.8, 4.4, -4, 7.2, 4, 7.3, 10.8, 4.2], 1.15, 1.15, dk, { clipAny: true, lw: 0.25 });
    for (const [x, y] of [[-8.4, 5.4], [-4.8, 6.7], [7.4, 5.8]]) p.stud(x, y, 0.55, m.gold);
    p.gear(2, 7.4, 2.7, 7, P.frame * 13, m.gold, dk, { lw: 0.25 });
    // porthole face
    p.ell(2.6, -1.2, 8, 7, m.gold, {}); p.ell(2.6, -1.2, 6.8, 5.8, glass, { line: 0 });
    p.ell(2.8, 1.6, 5.6, 2.6, glass, { line: -1, clip: glass, bias: 0.12 });
    for (let i = 0; i < 6; i++) p.stud(2.6 + sin(i * 60 + 30) * 7.4, -1.2 - cos(i * 60 + 30) * 6.4, 0.42, m.gold);
    for (const k of [0, 1]) {
      const x = k ? 5.6 : 0.4, w = k ? 1.55 : 1.8;
      if (mood === 'dead') { p.ink([x - 1.3, -2.8, x + 1.3, -0.4], 0.45, m.glow, 1.6); p.ink([x - 1.3, -0.4, x + 1.3, -2.8], 0.45, m.glow, 1.6); }
      else if (mood === 'hurt') { const d = k ? -1 : 1; p.ink([x - 1.3 * d, -3, x + d, -1.6, x - 1.3 * d, -0.2], 0.45, m.glow, 2); }
      else {
        p.ell(x, -1.7, w, 2.4, m.glow, { line: -1, clip: glass }); p.ell(x + 0.15, -1.5, w * 0.55, 1.4, m.core, { line: -1 });
        if (mood === 'angry') p.poly([x - 2.4, -5, x + 2.4, -5, x + 2.4, k ? -4 : -1.9, x - 2.4, k ? -1.9 : -4], glass, { line: -1, clip: m.glow });
      }
    }
    if (atk && P.atk > 0.4) p.ell(3.2, 2.5, 1.5, 1.2, m.glow, { line: -1, clip: glass });
    else p.inkc(mood === 'hurt' || mood === 'dead' ? [1.4, 2.8, 2.6, 2, 3.8, 2.8, 5, 2.1] : [1.5, 1.7, 3.2, 2.9, 4.9, 1.7], 0.34, m.glow, 2.2);
    p.ink([6.6, -5, 8, -3], 0.4, cream, 4); 
    p.ell(-2.6, 1.4, 1, 0.55, red, { line: -1, clip: glass, level: 2.6 }); p.ell(8.2, 1.2, 0.8, 0.5, red, { line: -1, clip: glass, level: 2.6 });
  });
  foot(1, false);

  // near arm: a boxing glove on a spring
  p.at(0, by, roll * 0.5, () => {
    const ext = atk ? [2, 0.4, 17, 11, 4][P.frame] : 2.6, a = atk ? [36, 62, 0, 4, 20][P.frame] : 34 + sw * 24 - br * 5 - e * 60;
    p.ell(6, 3.4, 2.5, 2.4, dk, {}); p.stud(6, 3.4, 0.8, m.gold);
    p.at(6, 3.4, a, () => {
      const n = 6, q: number[] = [];
      for (let i = 0; i <= n; i++) q.push(2 + (i / n) * (ext + 1), i % 2 ? 1.7 : -1.7);
      p.ink([1, 0, ext + 3.4, 0], 0.4, steelDk, 1);
      p.tube(q, 0.62, 0.62, steel, { lw: 0.2 }, 3);
      p.at(ext + 5.6, 0, 0, () => {
        const g = r.newGroup(), k = atk && P.frame === 2 ? 1.2 : 1;
        p.cap(-2.6, 0, -1.4, 0, 1.9, 2.1, cream, {});
        p.ell(1.6 * k, -0.2, 3.9 * k, 3.6 * k, red, { g }); p.ell(-0.2, -2.6 * k, 2.1 * k, 1.5 * k, red, { bias: 0.08 }, 20);
        p.ell(1.2 * k, -2 * k, 1.5, 0.7, red, { line: -1, level: 3.8 }, -10);
      });
    });
  });
  if (atk && P.frame === 2) { const w = r.m('#fff3c0', { emissive: true, outline: false, rim: false }); p.star(34.5, by - 3.5, 4.4, w); p.star(32, by + 6, 2.2, w); }
}

function sentinel(K: MobKit, P: MP) {
  const atk = P.anim === 'attack', walk = P.anim === 'walk', e = Math.min(1, P.dead * 1.2);
  stance(K, P, { squash: 0.35, shear: 0.5, dx: atk ? [0, -2, -6, -5, -2][P.frame] : 0 });
  const p = new Pen(K), { r, m } = K, mood = moodOf(K, P);
  const ph = P.t * 360, br = P.anim === 'idle' ? sin(ph) : 0, sw = walk ? sin(ph) : 0;
  const iron = m.prim, ironDk = m.dark, brass = m.sec, copper = m.acc;
  const steel = r.m('#b4becc', { spec: true, contrast: 1.25 }), black = r.m('#231c22'), soot = r.m('#3a3038');
  const steam = r.m('#f2f4f8', { outline: false, rim: false, alpha: 0.85, contrast: 0.55 });
  const fire = r.m('#ff9a2e', { emissive: true, outline: false, rim: false }), fireDk = r.m('#f0481c', { emissive: true, outline: false, rim: false });
  const lamp = r.m('#ffe9a0', { emissive: true, outline: false, rim: false });
  // heavy stomp: the body drops onto each planted foot
  const by = -28 + (walk ? -Math.abs(sin(ph)) * 2.4 + 0.8 : br * 0.7) + (atk ? [0, 2, -0.5, 0, 0][P.frame] : 0) + e * 12;
  const lean = (atk ? [-3, -12, 12, 9, 2][P.frame] : 0) + sw * 3 + (P.anim === 'hit' ? -7 : 0) + e * 14;

  const leg = (side: number, back: boolean) => {
    const phase = ph + (back ? 180 : 0), lift = walk ? Math.max(0, cos(phase)) * 5 : 0;
    const fx = side * 7 + (walk ? sin(phase) * 5 : atk ? side * 2 : 0), hx = side * 6, hy = by + 12;
    const sh = back ? ironDk : iron;
    p.cap(hx, hy, fx, -7 - lift, 2, 2, steel, { bias: back ? -0.2 : 0 });              // piston rod
    p.cap(hx, hy - 1, lerp(hx, fx, 0.42), lerp(hy, -7 - lift, 0.42), 4, 3.7, sh, {});   // cylinder
    p.ell(lerp(hx, fx, 0.45), lerp(hy, -7 - lift, 0.45), 4.2, 1.4, brass, { bias: back ? -0.15 : 0 });
    p.blob([fx - 6, -0.6 - lift, fx - 5, -5.6 - lift, fx - 1, -8.6 - lift, fx + 3.6, -7.4 - lift, fx + 7.4, -3.6 - lift, fx + 8, -0.6 - lift], sh, { vy: 1 });
    p.poly([fx - 6.4, -2.2 - lift, fx + 8.4, -2.2 - lift, fx + 8.6, 0 - lift, fx - 6.6, 0 - lift], brass, { bias: back ? -0.15 : 0, lw: 0.3 });
    for (let i = 0; i < 3; i++) p.stud(fx - 2 + i * 3.2, -4.6 - lift + (i === 2 ? 0.8 : 0), 0.6, back ? ironDk : brass);
    if (walk && lift < 0.2 && sin(phase) > 0.5 && !back) p.puff(fx - 9, -2.2, 1.8, steam);
  };

  const arm = (back: boolean) => {
    const fr = P.frame, sh = back ? ironDk : iron, sx = back ? -11.5 : 13.5, sy = by - (back ? 7 : 5);
    const a = atk ? (back ? [0, 40, -34, -26, -8] : [20, -34, 84, 74, 40])[fr] : back ? 6 - sw * 24 : 14 + sw * 24 + br * 3;
    const ext = atk && !back ? [8, 3, 14, 11.5, 9][fr] : 8 + (back ? -br : br) * 0.6;
    p.at(sx, sy, -a, () => { // +y runs down the arm
      p.cap(0, 5, 0, ext + 5, 2, 2, steel, { bias: back ? -0.2 : 0 });
      p.cap(0, 2, 0, 8, 3.6, 3.9, sh, {}); p.ell(0, 10.2, 4.3, 1.5, brass, { bias: back ? -0.15 : 0 });
      if (!back) p.tube([-3, 1, -6.6, 6, -4, ext + 5], 0.8, 0.8, copper, {});
      p.at(0, ext + 9, 0, () => { // steam fist
        const g = r.newGroup();
        p.ell(0, -3.4, 4.4, 1.7, brass, { bias: back ? -0.15 : 0 });
        p.blob([-5.6, -2.4, 0, -3.4, 5.6, -2.4, 6.6, 2, 5, 6, 0, 7, -5, 6, -6.6, 2], sh, { g, vy: 1 });
        for (let i = 0; i < 3; i++) p.ell(-3.6 + i * 3.6, 5.4, 2.1, 2.2, sh, { g: r.newGroup(), lw: 0.35, bias: 0.05 });
        if (!back) { p.ell(0, 0.6, 2.4, 2.4, brass, {}); p.ell(0, 0.6, 1.4, 1.4, atk && fr >= 1 && fr < 4 ? fire : black, { line: 0 }); }
      });
      p.ell(0, 0, 5.8, 5.6, sh, {}); p.ell(0, 0, 3.2, 3.1, brass, {}); p.stud(0, 0, 1.1, brass);
    });
    if (!back && atk && (fr === 2 || fr === 3)) { // exhaust jet behind the elbow
      const q = fr === 2 ? 1 : 1.35; p.puff(sx - 3 * q, sy - 9 * q, 3 * q, steam); p.puff(sx - 7 * q, sy - 13 * q, 2.4 * q, steam);
    }
  };

  arm(true);
  leg(-1, true);
  p.at(0, by + 12, lean, () => p.at(0, -12, 0, () => {
    // stovepipes with drifting steam
    const drift = P.frame * (walk ? 1.1 : 1.6);
    for (const [x, h, q] of [[-9.6, 22.5, 1], [-3, 26, 0.85]] as const) {
      const hot = atk && P.frame >= 1 && P.frame < 4;
      if (!P.dead) for (let i = 0; i < 3; i++) p.puff(x - 2 - i * 3.4 - drift * 0.5, -h - 3.2 - i * 2.4 - (drift % 3) * 0.6, (1.5 + i * 0.75) * q * (hot ? 1.3 : 1), steam);
      p.rect(x - 2.4 * q, -h, 4.8 * q, 16, soot, {}); p.ell(x, -h + 7.4, 3 * q, 1, brass, {});
      p.poly([x - 3.4 * q, -h - 2, x + 3.4 * q, -h - 2, x + 2.8 * q, -h + 1, x - 2.8 * q, -h + 1], soot, { bias: 0.1 }); p.ell(x, -h - 2, 3.4 * q, 1, black, { line: 0, level: hot ? 2 : 1 });
      if (hot) p.ell(x, -h - 2, 2.4 * q, 0.6, fire, { line: -1 });
    }
    // boiler
    p.blob([-14.4, -4, -13, -13, -6, -17.4, 4, -17.8, 11.6, -14, 14.6, -4, 14, 7, 9, 13.4, -8, 13.4, -13.6, 7], iron, { vy: 0.8 });
    p.ell(-3, 11, 11, 4, iron, { line: -1, clip: iron, bias: -0.2 });
    p.blob([-11, -10, -7, -14.6, -1, -16, -4, -13, -8.6, -8], iron, { line: -1, clip: iron, level: 3.6, flat: true });
    // hoops and rivets
    for (const [y, w] of [[-10.6, 13], [8.6, 13.2]] as const) {
      p.tube([-w, y - 1.2, -w * 0.4, y + 0.6, w * 0.4, y + 0.6, w + 0.6, y - 1.2], 1.35, 1.35, brass, { clipAny: true, lw: 0.3 });
      for (let i = 0; i < 6; i++) { const u = -0.86 + i * 0.35; p.stud(u * w, y + 0.6 - Math.abs(u) ** 2 * 1.7, 0.6, brass); }
    }
    // coat of arms of any respectable boiler: a pressure gauge
    p.ell(-9.4, -2.4, 3.7, 3.7, brass, {}); p.ell(-9.4, -2.4, 2.8, 2.8, m.eye, { line: 0, level: 3 });
    p.ink([-9.4, -2.4, -9.4 + sin(mood === 'angry' ? 110 : -40 + br * 14) * 2.2, -2.4 - cos(mood === 'angry' ? 110 : -40 + br * 14) * 2.2], 0.28, fireDk, 2);
    p.tube([-9.4, 1.4, -10.4, 5, -7.4, 8], 0.75, 0.75, copper, { lw: 0.3 });
    // headlamp eyes under a heavy riveted brow
    for (const k of [0, 1]) {
      const x = k ? 6.8 : -0.8, w = k ? 2.9 : 3.5, y = -5.6;
      p.ell(x, y, w + 0.9, 4.3, brass, {}); p.ell(x, y, w, 3.4, black, { line: 0 });
      if (mood === 'dead') { p.ink([x - 1.6, y - 1.6, x + 1.6, y + 1.6], 0.5, fireDk, 1.6); p.ink([x - 1.6, y + 1.6, x + 1.6, y - 1.6], 0.5, fireDk, 1.6); }
      else if (mood === 'hurt') { const d = k ? -1 : 1; p.ink([x - 1.8 * d, y - 1.8, x + 1.4 * d, y, x - 1.8 * d, y + 1.8], 0.55, lamp, 2); }
      else {
        p.ell(x + 0.3, y + 0.3, w * 0.82, 2.7, lamp, { line: -1, clip: black }); p.ell(x + 0.6, y + 0.6, w * 0.34, 1.2, black, { line: -1, level: 1 }); p.ell(x - 0.5, y - 0.4, 0.7, 0.7, m.core, { line: -1 });
        const s = (k ? -1 : 1) * (mood === 'angry' ? 1.7 : 0.8);
        p.poly([x - w - 1.4, y - 5, x + w + 1.4, y - 5, x + w + 1.2, y - 1.6 + s, x - w - 1.2, y - 1.6 - s], iron, { lw: 0.35, bias: 0.12 });
      }
    }
    // furnace grate: a gritted grin with fire behind it
    const roar = atk ? [0.2, 0.5, 1, 0.7, 0.2][P.frame] : 0;
    const jaw = [-3.4, 1, 3.4, 0.2, 9.4, 1, 9.8, 4 + roar * 2, 6.6, 6.6 + roar * 2.6, 0.6, 6.8 + roar * 2.6, -3.6, 4 + roar * 2];
    p.blob(jaw.map((v, i) => i % 2 ? (v - 3.6) * 1.28 + 3.6 : (v - 3.2) * 1.16 + 3.2), brass, {});
    p.blob(jaw, fireDk, { line: -1 });
    const fl = sin(ph * 2) * 0.6;
    for (let i = 0; i < 4; i++) p.poly([-2.8 + i * 3, 7 + roar * 2, -1.2 + i * 3 + fl, 1.6 - (i % 2), 0.4 + i * 3, 7 + roar * 2], fire, { line: -1, clip: fireDk });
    p.ell(3.4, 6.4 + roar * 2, 4.4, 1.8, m.core, { line: -1, clip: fire });
    if (!P.dead) for (let i = 0; i < 4; i++) { const x = -1.2 + i * 3; p.cap(x, 0.2, x, 7 + roar * 3, 0.6, 0.6, soot, { line: -1 }); }
    p.cap(-3.2, 3.6 + roar, 9.6, 3.6 + roar, 0.55, 0.55, soot, { line: -1 });
  }));
  leg(1, false);
  arm(false);
  if (atk && P.frame === 2) {
    const w = r.m('#ffd08a', { emissive: true, outline: false, rim: false, alpha: 0.8 });
    p.star(45, by - 4, 5.5, w); p.star(41, by + 6, 3, w);
  }
}
