// ---------------------------------------------------------------------------
// Pose timeline for the paper-doll. Every animation is authored as key poses
// following classic principles: anticipation -> action (smear) -> follow
// through -> settle, squash & stretch on jumps/landings, overlapping action on
// hair & cloth through the `sway` / `lift` channels.
// ---------------------------------------------------------------------------
import type { Appearance } from '@fate/shared';

export type EyeState = 'open' | 'closed' | 'half' | 'wince' | 'dead' | 'focus';
export type MouthState = 'n' | 'open' | 'grit' | 'smile';

export interface Pose {
  x: number; y: number;          // body offset (px)
  sx: number; sy: number;        // squash & stretch about the feet
  lean: number;                  // shear: + leans forward
  head: [number, number];        // extra head offset (overlap / drag)
  aF: [number, number];          // front arm: shoulder deg (0 down, + forward/up), elbow bend deg
  aB: [number, number];          // back arm
  lF: [number, number];          // front foot target, relative to hip x / ground (y<0 = up)
  lB: [number, number];
  wpn: number;                   // weapon angle (0 = up, + = forward clockwise)
  sway: number;                  // trailing secondary motion (px, + = streams backward)
  lift: number;                  // hair/cloth lift (px, + = floats up)
  eyes: EyeState;
  mouth: MouthState;
  smear?: [number, number, number]; // weapon smear arc (from deg, to deg, radius)
  punch?: boolean;               // straight punch speed lines
  cast?: number;                 // 0..1 hand magic
  ball?: [number, number];       // ball position (striker), relative to feet anchor
  ballSpin?: number;
  view?: 'side' | 'back';
  rot?: number;                  // -90 = lying on the back
  alpha?: number;
  after?: number;                // afterimage strength (dash)
  bow?: number;                  // bow draw 0..1
  thrown?: number;               // thrown projectile travel 0..1 (shuriken)
  bookOpen?: number;
  slashB?: boolean;              // back-hand slash (claws combo)
}

const BASE: Pose = {
  x: 0, y: 0, sx: 1, sy: 1, lean: 0, head: [0, 0], aF: [8, -10], aB: [-6, -8],
  lF: [2, 0], lB: [-2, 0], wpn: 0, sway: 0, lift: 0, eyes: 'open', mouth: 'n',
};

const P = (o: Partial<Pose>): Pose => ({ ...BASE, ...o });

export type AttackStyle = 'swing' | 'heavy' | 'punch' | 'kick' | 'throw' | 'shoot' | 'tome' | 'claw' | 'staff';

export function attackStyle(w: Appearance['weapon']): AttackStyle {
  switch (w) {
    case 'sword': case 'pan': return 'swing';
    case 'scythe': case 'hammer': return 'heavy';
    case 'staff': return 'staff';
    case 'ball': return 'kick';
    case 'shuriken': return 'throw';
    case 'bow': return 'shoot';
    case 'book': return 'tome';
    case 'claws': return 'claw';
    default: return 'punch';
  }
}

/** Rest angle per weapon so the silhouette reads at a glance. */
export function restWeapon(w: Appearance['weapon']): number {
  switch (w) {
    case 'sword': return 128;
    case 'scythe': return 8;
    case 'staff': return 4;
    case 'hammer': return 22;
    case 'pan': return 40;
    case 'bow': return 0;
    case 'book': return 90;
    case 'claws': return 100;
    default: return 90;
  }
}

export type AnimName = 'idle' | 'walk' | 'jump' | 'fall' | 'climb' | 'cast' | 'attack' | 'hit' | 'dead' | 'dash';

export interface AnimSpec { frames: Pose[]; fps: number; loop: boolean }

export function buildAnims(app: Appearance, idleVariant: number): Record<AnimName, AnimSpec> {
  const w = app.weapon;
  const rw = restWeapon(w);
  const ballRest: [number, number] | undefined = w === 'ball' ? [9, -3] : undefined;
  // arm carry pose depends on weapon
  const carryF: [number, number] =
    w === 'staff' || w === 'scythe' || w === 'hammer' ? [38, -70] :
    w === 'bow' ? [30, -40] :
    w === 'book' ? [14, -80] :
    w === 'fists' || w === 'claws' ? [18, -60] : [10, -14];

  // ---------------- idle (6) : breathing, 1px chest rise, overlapping hair
  const idle: Pose[] = [];
  const stance = idleVariant % 3; // 0 relaxed, 1 guard, 2 proud
  for (let i = 0; i < 6; i++) {
    const t = (i / 6) * Math.PI * 2;
    const breath = Math.round((1 - Math.cos(t)) * 0.5); // 0..1
    const lagged = Math.round((1 - Math.cos(t - 1.1)) * 0.5);
    idle.push(P({
      y: breath * 1, head: [0, lagged * 0.0],
      aF: [carryF[0] + Math.sin(t) * 3 + (stance === 1 ? 10 : 0), carryF[1] - (stance === 1 ? 30 : 0)],
      aB: [-8 - Math.sin(t) * 3 + (stance === 2 ? -10 : 0), -10],
      lF: [stance === 1 ? 4 : 3, 0], lB: [stance === 1 ? -3 : -2, 0],
      wpn: rw + Math.sin(t) * 3, sway: lagged * 0.8, lift: 0,
      eyes: i === 4 ? 'closed' : 'open', ball: ballRest, lean: stance === 1 ? 0.04 : 0,
    }));
  }

  // ---------------- walk (8)
  const walk: Pose[] = [];
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2;
    const s = Math.sin(t), c = Math.cos(t);
    const up = Math.round(1 - Math.abs(s) * 1.4); // passing pose is highest
    walk.push(P({
      y: -up + 1, lean: 0.07,
      lF: [4.5 * s, -2.2 * Math.max(0, c)], lB: [-4.5 * s, -2.2 * Math.max(0, -c)],
      aF: [carryF[0] - 26 * s * (w === 'staff' || w === 'scythe' || w === 'bow' ? 0.3 : 1), carryF[1] - 10],
      aB: [-4 + 28 * s, -18],
      wpn: rw - 6 * s, sway: 1.5 + 0.5 * Math.abs(s), head: [0, up > 0 ? 0 : 0],
      ball: w === 'ball' ? [10 + 2 * Math.sin(t * 2), -3] : undefined, ballSpin: i,
    }));
  }

  // ---------------- jump (2): stretch + tuck,  fall (2): flail + hair lift
  const jump: Pose[] = [
    P({ sx: 0.92, sy: 1.1, y: -1, lF: [3, -4], lB: [-2, -2], aF: [95, -25], aB: [-120, 10], wpn: rw - 20, sway: 0, lift: -2, eyes: 'focus', mouth: 'open' }),
    P({ sx: 0.98, sy: 1.02, y: -2, lF: [4, -6], lB: [-1, -4], aF: [80, -40], aB: [-100, 0], wpn: rw - 10, sway: 0.5, lift: -1, eyes: 'open' }),
  ];
  const fall: Pose[] = [
    P({ y: -2, lF: [3, -2], lB: [-3, -1], aF: [100, 10], aB: [-140, 20], wpn: rw + 10, sway: 0.5, lift: 2, eyes: 'open', mouth: 'open' }),
    P({ y: -2, lF: [3, -1], lB: [-3, -2], aF: [108, 15], aB: [-150, 25], wpn: rw + 14, sway: 0.5, lift: 3, eyes: 'open', mouth: 'open' }),
  ];

  // ---------------- climb (4) back view
  const climb: Pose[] = [0, 1, 2, 3].map((i) => {
    const a = i % 2 === 0;
    return P({
      view: 'back', y: i === 1 || i === 3 ? -1 : 0,
      aF: [a ? 172 : 150, a ? 0 : -20], aB: [a ? -150 : -172, a ? 20 : 0],
      lF: [1, a ? -4 : 0], lB: [-1, a ? 0 : -4], sway: 0, lift: 0,
    });
  });

  // ---------------- cast (6): gather -> rise -> thrust -> release -> settle
  const cast: Pose[] = [
    P({ y: 1, sx: 1.04, sy: 0.96, aF: [-30, -60], aB: [-40, -50], wpn: rw - 20, cast: 0.2, eyes: 'focus', lF: [4, 0], lB: [-4, 0] }),
    P({ y: 1, sx: 1.03, sy: 0.97, lean: -0.05, aF: [40, -90], aB: [-60, -40], wpn: rw - 30, cast: 0.5, eyes: 'focus', lift: 1, lF: [4, 0], lB: [-4, 0] }),
    P({ y: 0, sy: 1.04, sx: 0.97, lean: -0.08, aF: [20, -110], aB: [-90, -20], wpn: -10, cast: 0.85, eyes: 'closed', lift: 2, lF: [4, 0], lB: [-4, 0] }),
    P({ y: 0, lean: 0.14, aF: [92, 0], aB: [80, -10], wpn: 70, cast: 1, eyes: 'focus', mouth: 'open', sway: 2.5, lF: [5, 0], lB: [-5, 0] }),
    P({ y: 0, lean: 0.1, aF: [88, -5], aB: [70, -20], wpn: 75, cast: 0.6, eyes: 'focus', sway: 2, lF: [5, 0], lB: [-5, 0] }),
    P({ y: 0, lean: 0.03, aF: [40, -20], aB: [10, -20], wpn: rw, cast: 0.15, sway: 1, lF: [4, 0], lB: [-3, 0] }),
  ];

  const attack = buildAttack(attackStyle(w), rw, carryF);
  const hit: Pose[] = [
    P({ x: -2, lean: -0.16, head: [-1, 0], aF: [60, -40], aB: [-50, -20], wpn: rw + 25, eyes: 'wince', mouth: 'grit', sway: -1.5, lF: [4, 0], lB: [-3, 0], sx: 1.06, sy: 0.95 }),
    P({ x: -1, lean: -0.07, aF: [30, -30], aB: [-30, -20], wpn: rw + 10, eyes: 'wince', mouth: 'grit', sway: -0.5, lF: [4, 0], lB: [-3, 0] }),
  ];
  const dead: Pose[] = [
    P({ x: -2, lean: -0.18, aF: [70, -40], aB: [-60, -30], wpn: rw + 30, eyes: 'wince', mouth: 'open', sway: -2, lF: [4, 0], lB: [-4, 0] }),
    P({ y: 3, sy: 0.92, lean: 0.12, head: [1, 1], aF: [20, -20], aB: [-10, -10], wpn: rw + 40, eyes: 'half', mouth: 'open', lF: [5, 0], lB: [-4, -1], sway: 1 }),
    P({ y: 5, sy: 0.86, sx: 1.05, lean: 0.25, head: [2, 2], aF: [10, -10], aB: [0, -10], wpn: 150, eyes: 'closed', lF: [5, 0], lB: [-5, 0], sway: 2 }),
    P({ rot: -90, eyes: 'dead', aF: [20, -10], aB: [-10, -10], wpn: 170, lF: [3, 0], lB: [-1, 0], sway: 0 }),
    P({ rot: -90, eyes: 'dead', aF: [20, -10], aB: [-10, -10], wpn: 170, lF: [3, 0], lB: [-1, 0], sway: 0, alpha: 0.75 }),
  ];
  const dash: Pose[] = [
    P({ y: 2, sx: 1.06, sy: 0.92, lean: 0.22, aF: [-40, -40], aB: [-60, -30], wpn: rw + 20, lF: [5, 0], lB: [-5, 0], eyes: 'focus', sway: 1 }),
    P({ y: 0, sx: 1.16, sy: 0.9, lean: 0.38, aF: [-70, -20], aB: [-80, -10], wpn: 150, lF: [6, -2], lB: [-8, -3], eyes: 'focus', sway: 4, after: 1 }),
    P({ y: 0, sx: 1.08, sy: 0.95, lean: 0.3, aF: [-50, -30], aB: [-70, -20], wpn: 140, lF: [5, -1], lB: [-7, -1], eyes: 'focus', sway: 3.5, after: 0.6 }),
  ];

  return {
    idle: { frames: idle, fps: 7, loop: true },
    walk: { frames: walk, fps: 12, loop: true },
    jump: { frames: jump, fps: 10, loop: false },
    fall: { frames: fall, fps: 8, loop: true },
    climb: { frames: climb, fps: 8, loop: true },
    cast: { frames: cast, fps: 12, loop: false },
    attack: { frames: attack, fps: 16, loop: false },
    hit: { frames: hit, fps: 10, loop: false },
    dead: { frames: dead, fps: 8, loop: false },
    dash: { frames: dash, fps: 16, loop: false },
  };
}

function buildAttack(style: AttackStyle, rw: number, carryF: [number, number]): Pose[] {
  const st = { lF: [5, 0] as [number, number], lB: [-5, 0] as [number, number] };
  switch (style) {
    case 'swing':
      return [
        P({ ...st, lean: -0.06, y: 1, aF: [150, -40], aB: [-30, -30], wpn: -40, eyes: 'focus', sway: -0.5 }),
        P({ ...st, lean: -0.1, y: 1, sx: 0.96, sy: 1.03, aF: [175, -30], aB: [-40, -30], wpn: -80, eyes: 'focus', mouth: 'grit' }),
        P({ ...st, lean: 0.18, sx: 1.06, sy: 0.96, x: 1, aF: [70, 0], aB: [-60, -20], wpn: 110, smear: [-80, 110, 15], eyes: 'focus', mouth: 'open', sway: 2.5 }),
        P({ ...st, lean: 0.2, x: 2, aF: [40, -5], aB: [-60, -20], wpn: 150, eyes: 'focus', sway: 3 }),
        P({ ...st, lean: 0.1, x: 1, aF: [35, -15], aB: [-30, -20], wpn: 140, eyes: 'open', sway: 2 }),
        P({ ...st, lean: 0.03, aF: [20, -15], aB: [-15, -15], wpn: rw, eyes: 'open', sway: 1 }),
      ];
    case 'heavy':
      return [
        P({ ...st, lean: -0.08, y: 2, sy: 0.94, sx: 1.05, aF: [140, -50], aB: [120, -50], wpn: -30, eyes: 'focus' }),
        P({ ...st, lean: -0.14, y: 0, sy: 1.06, sx: 0.95, aF: [175, -20], aB: [165, -20], wpn: -70, eyes: 'focus', mouth: 'grit', lift: 1 }),
        P({ ...st, lean: 0.26, y: 2, sx: 1.1, sy: 0.9, x: 2, aF: [90, 0], aB: [80, 0], wpn: 140, smear: [-70, 140, 18], eyes: 'focus', mouth: 'open', sway: 3 }),
        P({ ...st, lean: 0.28, y: 3, sx: 1.08, sy: 0.9, x: 2, aF: [70, 0], aB: [60, 0], wpn: 165, eyes: 'focus', mouth: 'grit', sway: 3 }),
        P({ ...st, lean: 0.14, y: 1, x: 1, aF: [50, -10], aB: [30, -10], wpn: 150, eyes: 'open', sway: 2 }),
        P({ ...st, lean: 0.04, aF: [carryF[0], carryF[1]], aB: [-10, -10], wpn: rw, eyes: 'open', sway: 1 }),
      ];
    case 'staff':
      return [
        P({ ...st, lean: -0.05, y: 1, aF: [120, -60], aB: [-20, -40], wpn: -30, eyes: 'focus', cast: 0.3 }),
        P({ ...st, lean: -0.08, aF: [160, -30], aB: [-30, -40], wpn: -60, eyes: 'focus', cast: 0.6, lift: 1 }),
        P({ ...st, lean: 0.18, x: 1, sx: 1.05, sy: 0.96, aF: [85, 0], aB: [-50, -20], wpn: 80, smear: [-60, 80, 16], eyes: 'focus', mouth: 'open', cast: 1, sway: 2 }),
        P({ ...st, lean: 0.18, x: 1, aF: [82, 0], aB: [-50, -20], wpn: 88, eyes: 'focus', cast: 0.7, sway: 2.5 }),
        P({ ...st, lean: 0.08, aF: [60, -20], aB: [-30, -20], wpn: 50, eyes: 'open', cast: 0.3, sway: 1.5 }),
        P({ ...st, lean: 0.02, aF: carryF, aB: [-10, -10], wpn: rw, eyes: 'open', sway: 1 }),
      ];
    case 'kick':
      return [
        P({ lF: [5, 0], lB: [-3, 0], lean: -0.05, aF: [30, -20], aB: [-20, -20], ball: [9, -3], eyes: 'focus' }),
        P({ lF: [1, 0], lB: [-9, -5], lean: -0.14, y: 1, aF: [60, -30], aB: [-50, -20], ball: [9, -3], eyes: 'focus', mouth: 'grit' }),
        P({ lF: [1, 0], lB: [10, -7], lean: 0.08, x: 1, aF: [-40, -20], aB: [70, -30], ball: [16, -9], ballSpin: 1, eyes: 'focus', mouth: 'open', sway: 2, smear: [200, 270, 9] }),
        P({ lF: [1, 0], lB: [8, -10], lean: 0.12, x: 1, aF: [-50, -20], aB: [80, -20], ball: [24, -14], ballSpin: 2, eyes: 'focus', mouth: 'smile', sway: 2.5 }),
        P({ lF: [2, 0], lB: [3, -3], lean: 0.05, aF: [-10, -20], aB: [30, -20], eyes: 'open', mouth: 'smile', sway: 1.5 }),
        P({ lF: [3, 0], lB: [-3, 0], lean: 0, aF: [8, -10], aB: [-6, -8], ball: [9, -3], eyes: 'open', sway: 1 }),
      ];
    case 'throw':
      return [
        P({ ...st, lean: -0.08, y: 1, aF: [-90, -60], aB: [60, -40], eyes: 'focus' }),
        P({ ...st, lean: -0.12, y: 1, aF: [-130, -40], aB: [80, -30], eyes: 'focus', mouth: 'grit' }),
        P({ ...st, lean: 0.2, x: 1, sx: 1.05, sy: 0.96, aF: [95, 0], aB: [-40, -30], smear: [-120, 95, 10], thrown: 0.3, eyes: 'focus', sway: 2.5 }),
        P({ ...st, lean: 0.18, x: 1, aF: [70, -10], aB: [-40, -30], thrown: 0.7, eyes: 'focus', sway: 2.5 }),
        P({ ...st, lean: 0.08, aF: [50, -20], aB: [-20, -20], thrown: 1, eyes: 'open', sway: 1.5 }),
        P({ ...st, lean: 0.02, aF: carryF, aB: [-8, -10], eyes: 'open', sway: 1 }),
      ];
    case 'shoot':
      return [
        P({ ...st, aF: [80, 0], aB: [70, -40], wpn: 0, bow: 0.1, eyes: 'focus' }),
        P({ ...st, lean: -0.03, aF: [88, 0], aB: [75, -90], wpn: 0, bow: 0.55, eyes: 'focus' }),
        P({ ...st, lean: -0.06, aF: [90, 0], aB: [80, -140], wpn: 0, bow: 1, eyes: 'focus', mouth: 'grit' }),
        P({ ...st, lean: -0.1, x: -1, aF: [92, 0], aB: [50, -40], wpn: -4, bow: 0, eyes: 'focus', sway: -1 }),
        P({ ...st, lean: -0.04, aF: [80, -10], aB: [20, -30], wpn: 0, bow: 0, eyes: 'open' }),
        P({ ...st, aF: carryF, aB: [-8, -10], wpn: 0, eyes: 'open' }),
      ];
    case 'tome':
      return [
        P({ ...st, aF: [60, -70], aB: [-20, -30], wpn: 90, bookOpen: 0.5, cast: 0.2, eyes: 'focus' }),
        P({ ...st, lean: -0.05, aF: [80, -50], aB: [90, -60], wpn: 90, bookOpen: 1, cast: 0.6, eyes: 'focus', lift: 1 }),
        P({ ...st, lean: 0.14, x: 1, aF: [95, -10], aB: [100, 0], wpn: 90, bookOpen: 1, cast: 1, eyes: 'focus', mouth: 'open', sway: 2 }),
        P({ ...st, lean: 0.12, x: 1, aF: [92, -10], aB: [95, -5], wpn: 90, bookOpen: 1, cast: 0.8, eyes: 'focus', sway: 2.5 }),
        P({ ...st, lean: 0.05, aF: [70, -40], aB: [20, -20], wpn: 90, bookOpen: 0.5, cast: 0.3, eyes: 'open', sway: 1 }),
        P({ ...st, aF: carryF, aB: [-8, -10], wpn: 90, eyes: 'open' }),
      ];
    case 'claw':
      return [
        P({ ...st, y: 2, sy: 0.94, lean: 0.06, aF: [150, -60], aB: [-60, -60], wpn: 100, eyes: 'focus', mouth: 'grit' }),
        P({ ...st, x: 2, lean: 0.22, sx: 1.06, aF: [60, 0], aB: [-50, -40], wpn: 110, smear: [-30, 120, 12], eyes: 'focus', mouth: 'open', sway: 2 }),
        P({ ...st, x: 2, lean: 0.18, aF: [30, -20], aB: [150, -50], wpn: 120, eyes: 'focus', sway: 2.5 }),
        P({ ...st, x: 3, lean: 0.24, sx: 1.06, aF: [-20, -30], aB: [70, 0], wpn: 100, slashB: true, smear: [-20, 120, 12], eyes: 'focus', mouth: 'grit', sway: 3 }),
        P({ ...st, x: 2, lean: 0.12, aF: [20, -40], aB: [40, -20], wpn: 100, eyes: 'open', sway: 2 }),
        P({ ...st, lean: 0.03, aF: carryF, aB: [-8, -10], wpn: 100, eyes: 'open', sway: 1 }),
      ];
    case 'punch':
    default:
      return [
        P({ ...st, lean: -0.06, y: 1, aF: [40, -120], aB: [60, -110], eyes: 'focus' }),
        P({ ...st, lean: -0.1, y: 1, x: -1, aF: [20, -140], aB: [70, -100], eyes: 'focus', mouth: 'grit' }),
        P({ ...st, lean: 0.2, x: 2, sx: 1.06, sy: 0.95, aF: [90, 0], aB: [40, -110], punch: true, eyes: 'focus', mouth: 'open', sway: 2.5 }),
        P({ ...st, lean: 0.18, x: 2, aF: [88, 0], aB: [40, -110], eyes: 'focus', sway: 2.5 }),
        P({ ...st, lean: 0.06, x: 1, aF: [50, -70], aB: [50, -100], eyes: 'open', sway: 1.5 }),
        P({ ...st, lean: 0, aF: carryF, aB: [-6, -10], eyes: 'open', sway: 1 }),
      ];
  }
}
