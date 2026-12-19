// ---------------------------------------------------------------------------
// Pose timeline for the paper-doll. Every animation is authored as key poses
// following classic principles: anticipation -> action (smear) -> follow
// through -> settle, squash & stretch on jumps/landings, overlapping action on
// hair & cloth through the `sway` / `lift` channels.
//
// Design v2: the body language comes from `style.stance` (martial guard,
// regal upright, sneaky crouch, feral hunch, arcane float, athletic bounce,
// heavy wide, swagger lean, casual) and drives idle / walk / attack / cast.
// Every SKILL_POSE also gets its own caster animation, `pose:<id>`.
// ---------------------------------------------------------------------------
import type { Appearance, AppearanceStyle, SkillPose } from '@fate/shared';
import { SKILL_POSES } from '@fate/shared';
import { defaultStance } from './style';

export type EyeState = 'open' | 'closed' | 'half' | 'wince' | 'dead' | 'focus';
export type MouthState = 'n' | 'open' | 'grit' | 'smile' | 'roar';
export type Stance = AppearanceStyle['stance'];

export interface Pose {
  x: number; y: number;          // body offset (px)
  sx: number; sy: number;        // squash & stretch about the feet (sx < 0 mirrors: facing back the other way)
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
  smearAt?: 'hip';               // smear pivot (default: the shoulder of the striking arm)
  punch?: boolean;               // straight punch speed lines
  cast?: number;                 // 0..1 front-hand magic
  castB?: number;                // 0..1 back-hand magic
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
    case 'staff': return 16;
    case 'hammer': return 34;
    case 'pan': return 40;
    case 'bow': return 0;
    case 'book': return 90;
    case 'claws': return 100;
    default: return 90;
  }
}

export type BaseAnim = 'idle' | 'walk' | 'jump' | 'fall' | 'climb' | 'cast' | 'attack' | 'hit' | 'dead' | 'dash';
/** Caster animation of a skill pose: play `${sheetKey}:pose:<SkillPose>`. */
export type PoseAnim = `pose:${SkillPose}`;
export type AnimName = BaseAnim | PoseAnim;
export const BASE_ANIMS: BaseAnim[] = ['idle', 'walk', 'jump', 'fall', 'climb', 'cast', 'attack', 'hit', 'dead', 'dash'];
export const POSE_ANIMS: PoseAnim[] = SKILL_POSES.map((p) => `pose:${p}` as PoseAnim);
export const poseAnim = (p: SkillPose): PoseAnim => `pose:${p}`;

export interface AnimSpec { frames: Pose[]; fps: number; loop: boolean }

// ---------------------------------------------------------------- stances
interface StanceProfile {
  /** guard arms when the hands are free (fists / none / claws / ball / shuriken) */
  armF: [number, number]; armB: [number, number];
  lF: [number, number]; lB: [number, number];
  y: number; lean: number; sx: number; sy: number; head: [number, number];
  bob: number;          // idle bob amplitude
  breath: number;       // arm breathing amplitude (deg)
  idleFps: number;
  walk: { stride: number; knee: number; bounce: number; lean: number; swing: number; fps: number; y: number };
  /** back arm keeps its pose while walking (hand on hip, behind back) */
  holdB?: boolean;
  /** arms keep the guard while walking */
  holdGuard?: boolean;
  float?: number;       // hover height (arcane)
  amp: number;          // attack / skill exaggeration
}

const STANCES: Record<Stance, StanceProfile> = {
  casual:   { armF: [8, -10], armB: [-6, -8], lF: [3, 0], lB: [-2, 0], y: 0, lean: 0, sx: 1, sy: 1, head: [0, 0], bob: 1, breath: 3, idleFps: 7,
    walk: { stride: 4.5, knee: 2.2, bounce: 1.4, lean: 0.07, swing: 26, fps: 12, y: 1 }, amp: 1 },
  martial:  { armF: [30, -58], armB: [38, -62], lF: [5.5, 0], lB: [-5, 0], y: 1.5, lean: 0.08, sx: 1.02, sy: 0.98, head: [0.2, 0.3], bob: 1, breath: 4, idleFps: 8,
    walk: { stride: 4.6, knee: 2.0, bounce: 1.0, lean: 0.12, swing: 8, fps: 12, y: 1.5 }, holdGuard: true, amp: 1.15 },
  regal:    { armF: [10, -14], armB: [-24, -86], lF: [2, 0], lB: [-1.5, 0], y: 0, lean: -0.05, sx: 1, sy: 1.02, head: [-0.3, -0.4], bob: 0.5, breath: 1.5, idleFps: 5,
    walk: { stride: 3.6, knee: 1.6, bounce: 0.6, lean: -0.02, swing: 14, fps: 10, y: 0.5 }, holdB: true, amp: 0.85 },
  sneaky:   { armF: [40, -40], armB: [30, -56], lF: [5, 0], lB: [-5, -0.4], y: 3, lean: 0.16, sx: 1.02, sy: 0.95, head: [0.8, 0.5], bob: 0.5, breath: 2, idleFps: 6,
    walk: { stride: 5.2, knee: 3.2, bounce: 0.8, lean: 0.2, swing: 10, fps: 10, y: 3 }, holdGuard: true, amp: 1 },
  feral:    { armF: [52, -30], armB: [42, -22], lF: [6, 0], lB: [-5.5, 0], y: 3.4, lean: 0.24, sx: 1.04, sy: 0.95, head: [1.2, 0.9], bob: 1.2, breath: 5, idleFps: 8,
    walk: { stride: 5.4, knee: 3.0, bounce: 2.2, lean: 0.3, swing: 34, fps: 13, y: 3 }, amp: 1.25 },
  arcane:   { armF: [48, -40], armB: [56, -30], lF: [1.5, -1.4], lB: [-2, -2.4], y: -2.4, lean: -0.02, sx: 1, sy: 1, head: [0, 0], bob: 1.2, breath: 6, idleFps: 6,
    walk: { stride: 1.4, knee: 0.8, bounce: 0.8, lean: 0.06, swing: 6, fps: 8, y: -2.4 }, holdGuard: true, float: 2.4, amp: 1 },
  athletic: { armF: [22, -44], armB: [-20, -50], lF: [3.5, 0], lB: [-3, 0], y: 0.5, lean: 0.05, sx: 1, sy: 1, head: [0, 0], bob: 1.6, breath: 4, idleFps: 10,
    walk: { stride: 5.8, knee: 3.4, bounce: 2.0, lean: 0.14, swing: 44, fps: 14, y: 0.5 }, amp: 1.2 },
  heavy:    { armF: [20, -22], armB: [-12, -20], lF: [6, 0], lB: [-6, 0], y: 1, lean: 0.02, sx: 1.05, sy: 0.97, head: [0, 0.4], bob: 1, breath: 3, idleFps: 5,
    walk: { stride: 3.8, knee: 1.8, bounce: 0.6, lean: 0.05, swing: 14, fps: 9, y: 1 }, amp: 1.3 },
  swagger:  { armF: [6, -6], armB: [-42, -82], lF: [4.2, 0], lB: [-0.8, 0], y: 0, lean: -0.07, sx: 1, sy: 1, head: [-0.4, 0], bob: 1, breath: 3, idleFps: 6,
    walk: { stride: 4.6, knee: 2.0, bounce: 1.6, lean: -0.04, swing: 34, fps: 11, y: 1 }, holdB: true, amp: 1.1 },
};

export function stanceOf(app: Appearance): Stance { return defaultStance(app); }

export function buildAnims(app: Appearance, idleVariant: number, stanceOverride?: Stance): Record<AnimName, AnimSpec> {
  const w = app.weapon;
  const rw = restWeapon(w);
  const stance = stanceOverride ?? stanceOf(app);
  const SP = STANCES[stance] ?? STANCES.casual;
  const ballRest: [number, number] | undefined = w === 'ball' ? [9, -3] : undefined;
  const freeHands = w === 'none' || w === 'fists' || w === 'claws' || w === 'ball' || w === 'shuriken';
  const twoHand = w === 'staff' || w === 'scythe' || w === 'hammer';
  // arm carry pose depends on weapon (free hands take the stance guard)
  const carryF: [number, number] =
    // (the staff is held out at the front edge of the body so the tall shaft clears the big head)
    w === 'staff' ? [44, -30] :
    twoHand ? [30, -50] :
    w === 'bow' ? [30, -40] :
    w === 'book' ? [16, -62] :
    freeHands && stance !== 'casual' ? SP.armF :
    w === 'fists' || w === 'claws' ? [16, -42] : [10, -14];
  const carryB: [number, number] = freeHands || stance === 'regal' || stance === 'swagger' ? SP.armB : [-6, -8];
  const st = { lF: SP.lF, lB: SP.lB };
  const amp = SP.amp;
  const lean0 = SP.lean;

  // ---------------- idle (6): breathing + overlapping hair, shaped by the stance
  const idle: Pose[] = [];
  const casualVar = idleVariant % 3; // 0 relaxed, 1 guard, 2 proud (casual only)
  for (let i = 0; i < 6; i++) {
    const t = (i / 6) * Math.PI * 2;
    const breath = (1 - Math.cos(t)) * 0.5; // 0..1
    const lagged = (1 - Math.cos(t - 1.1)) * 0.5;
    let aF: [number, number] = [carryF[0] + Math.sin(t) * SP.breath, carryF[1]];
    let aB: [number, number] = [carryB[0] - Math.sin(t) * SP.breath, carryB[1]];
    let y = SP.y + Math.round(breath * SP.bob * 2) / 2;
    let lF = SP.lF, lB = SP.lB;
    if (stance === 'casual') {
      aF = [carryF[0] + Math.sin(t) * 3 + (casualVar === 1 ? 10 : 0), carryF[1] - (casualVar === 1 ? 30 : 0)];
      aB = [-8 - Math.sin(t) * 3 + (casualVar === 2 ? -10 : 0), -10];
      lF = [casualVar === 1 ? 4 : 3, 0]; lB = [casualVar === 1 ? -3 : -2, 0];
    }
    if (stance === 'arcane') { y = SP.y - Math.sin(t) * 1.2; lF = [SP.lF[0], SP.lF[1] - Math.sin(t) * 1.2]; lB = [SP.lB[0], SP.lB[1] - Math.sin(t) * 1.2]; }
    if (stance === 'athletic') { y = SP.y - Math.abs(Math.sin(t)) * 1.5; }
    if (stance === 'feral') { aF = [aF[0] + Math.sin(t) * 4, aF[1]]; }
    idle.push(P({
      y, lean: lean0 + (stance === 'casual' && casualVar === 1 ? 0.04 : 0), sx: SP.sx, sy: SP.sy, head: SP.head,
      aF, aB, lF, lB,
      wpn: rw + Math.sin(t) * 3, sway: lagged * 0.8, lift: stance === 'arcane' ? 1 + Math.sin(t) : 0,
      eyes: i === 4 ? 'closed' : stance === 'sneaky' || stance === 'feral' ? 'focus' : 'open', ball: ballRest,
      cast: stance === 'arcane' && freeHands ? 0.12 + breath * 0.08 : undefined,
      castB: stance === 'arcane' ? 0.12 + lagged * 0.08 : undefined,
    }));
  }

  // ---------------- walk (8)
  const walk: Pose[] = [];
  const W = SP.walk;
  const keepArms = (SP.holdGuard && freeHands) || twoHand || w === 'bow';
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2;
    const s = Math.sin(t), c = Math.cos(t);
    const up = (1 - Math.abs(s) * 1.4) * W.bounce; // passing pose is highest
    walk.push(P({
      y: W.y - Math.round(up * 2) / 2 + (stance === 'arcane' ? Math.sin(t) * 0.8 : 0),
      lean: W.lean, sx: SP.sx, sy: SP.sy, head: SP.head,
      x: stance === 'heavy' ? Math.sin(t) * 0.4 : 0,
      lF: [W.stride * s + (stance === 'arcane' ? 1.5 : 0), (stance === 'arcane' ? -1.6 : 0) - W.knee * Math.max(0, c)],
      lB: [-W.stride * s - (stance === 'arcane' ? 1.5 : 0), (stance === 'arcane' ? -2.4 : 0) - W.knee * Math.max(0, -c)],
      aF: keepArms ? [carryF[0] - 6 * s, carryF[1]] : stance === 'athletic' ? [14 - W.swing * 0.8 * s, -62] : [carryF[0] - W.swing * s, carryF[1] - 10],
      aB: SP.holdB ? carryB : keepArms && freeHands ? [carryB[0] + 6 * s, carryB[1]] : stance === 'athletic' ? [-10 + W.swing * s, -90] : [-4 + W.swing * s, -18],
      wpn: rw - 6 * s, sway: 1.5 + 0.5 * Math.abs(s), lift: stance === 'arcane' ? 1 : 0,
      ball: w === 'ball' ? [10 + 2 * Math.sin(t * 2), -3] : undefined, ballSpin: i,
      eyes: stance === 'sneaky' ? 'focus' : 'open',
      cast: stance === 'arcane' && freeHands ? 0.15 : undefined, castB: stance === 'arcane' ? 0.15 : undefined,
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

  const cast = buildCast(stance, SP, rw, carryF, carryB);
  const attack = buildAttack(attackStyle(w), stance, rw, carryF, carryB, st, amp);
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

  const out = {
    idle: { frames: idle, fps: SP.idleFps, loop: true },
    walk: { frames: walk, fps: W.fps, loop: true },
    jump: { frames: jump, fps: 10, loop: false },
    fall: { frames: fall, fps: 8, loop: true },
    climb: { frames: climb, fps: 8, loop: true },
    cast: { frames: cast, fps: 12, loop: false },
    attack: { frames: attack, fps: 16, loop: false },
    hit: { frames: hit, fps: 10, loop: false },
    dead: { frames: dead, fps: 8, loop: false },
    dash: { frames: dash, fps: 16, loop: false },
  } as Record<AnimName, AnimSpec>;
  const skill = buildSkillPoses(app, stance, SP, rw, carryF, carryB);
  for (const k of SKILL_POSES) out[poseAnim(k)] = skill[k];
  return out;
}

// ---------------------------------------------------------------- cast by stance
function buildCast(stance: Stance, SP: StanceProfile, rw: number, carryF: [number, number], carryB: [number, number]): Pose[] {
  const st = { lF: [4, 0] as [number, number], lB: [-4, 0] as [number, number] };
  switch (stance) {
    case 'arcane': // both hands rise overhead gathering, the body floats higher, then a two-hand release
      return [
        P({ y: -2.5, lF: [1.5, -1.8], lB: [-2, -2.6], aF: [60, -40], aB: [70, -30], wpn: rw, cast: 0.3, castB: 0.3, eyes: 'focus', lift: 1 }),
        P({ y: -4, lF: [1, -3], lB: [-2, -3.8], aF: [150, -20], aB: [140, -20], wpn: rw - 20, cast: 0.6, castB: 0.6, eyes: 'closed', lift: 2.5, sy: 1.04, sx: 0.97 }),
        P({ y: -4.5, lF: [1, -3.4], lB: [-2, -4.2], aF: [172, -5], aB: [165, -5], wpn: -10, cast: 1, castB: 1, eyes: 'closed', lift: 3, sy: 1.05, sx: 0.96 }),
        P({ y: -3, lean: 0.12, lF: [2, -2], lB: [-2.5, -3], aF: [95, 0], aB: [88, -5], wpn: 70, cast: 1, castB: 0.8, eyes: 'focus', mouth: 'open', sway: 2.5, lift: 2 }),
        P({ y: -2.8, lean: 0.08, lF: [2, -1.8], lB: [-2.5, -2.8], aF: [88, -10], aB: [75, -10], wpn: 75, cast: 0.6, castB: 0.4, eyes: 'focus', sway: 2, lift: 1.5 }),
        P({ y: -2.4, lean: 0.02, lF: [1.5, -1.4], lB: [-2, -2.4], aF: carryF, aB: carryB, wpn: rw, cast: 0.15, castB: 0.15, sway: 1, lift: 1 }),
      ];
    case 'martial': // cup both hands at the back hip, then push both palms forward
      return [
        P({ y: 2, sx: 1.05, sy: 0.95, lean: -0.08, lF: [6, 0], lB: [-6, 0], aF: [-40, -100], aB: [-50, -95], cast: 0.3, castB: 0.3, eyes: 'focus', mouth: 'grit', head: [-0.5, 0.2] }),
        P({ y: 2.5, sx: 1.06, sy: 0.94, lean: -0.12, lF: [6, 0], lB: [-6.5, 0], aF: [-55, -90], aB: [-60, -85], cast: 0.7, castB: 0.7, eyes: 'focus', mouth: 'grit', lift: 1, head: [-0.7, 0.3] }),
        P({ y: 2.5, sx: 1.06, sy: 0.94, lean: -0.14, lF: [6, 0], lB: [-6.5, 0], aF: [-60, -88], aB: [-64, -84], cast: 1, castB: 1, eyes: 'closed', mouth: 'grit', lift: 2, head: [-0.8, 0.3] }),
        P({ y: 1.5, x: 1.5, sx: 1.08, sy: 0.95, lean: 0.24, lF: [7, 0], lB: [-6, 0], aF: [92, -6], aB: [86, -10], cast: 1, castB: 1, eyes: 'focus', mouth: 'roar', sway: 3 }),
        P({ y: 1.5, x: 1.5, lean: 0.2, lF: [7, 0], lB: [-6, 0], aF: [90, -8], aB: [84, -12], cast: 0.7, castB: 0.7, eyes: 'focus', mouth: 'open', sway: 2.5 }),
        P({ y: SP.y, lean: SP.lean, lF: SP.lF, lB: SP.lB, aF: carryF, aB: carryB, cast: 0.1, sway: 1 }),
      ];
    case 'regal': // point to the sky, then a commanding sweep forward
      return [
        P({ ...st, lean: -0.06, head: [-0.3, -0.4], aF: [60, -60], aB: carryB, wpn: rw, cast: 0.2, eyes: 'half' }),
        P({ ...st, lean: -0.1, sy: 1.03, head: [-0.5, -0.6], aF: [168, -8], aB: carryB, wpn: rw - 30, cast: 0.7, eyes: 'closed', lift: 1 }),
        P({ ...st, lean: -0.1, sy: 1.04, head: [-0.5, -0.6], aF: [175, -4], aB: carryB, wpn: -10, cast: 1, eyes: 'focus', lift: 2 }),
        P({ ...st, lean: 0.08, aF: [100, 4], aB: carryB, wpn: 80, cast: 1, eyes: 'focus', mouth: 'open', sway: 2 }),
        P({ ...st, lean: 0.06, aF: [96, 0], aB: carryB, wpn: 80, cast: 0.6, eyes: 'focus', sway: 1.5 }),
        P({ ...st, lean: SP.lean, aF: carryF, aB: carryB, wpn: rw, cast: 0.1, sway: 1 }),
      ];
    case 'sneaky': // a quick hand seal at the chest, then a flick
      return [
        P({ y: 3, lean: 0.12, lF: [5, 0], lB: [-5, 0], aF: [60, -130], aB: [70, -120], cast: 0.3, castB: 0.2, eyes: 'focus' }),
        P({ y: 3.5, lean: 0.1, lF: [5, 0], lB: [-5, 0], aF: [66, -138], aB: [74, -128], cast: 0.7, castB: 0.4, eyes: 'closed', lift: 1 }),
        P({ y: 3.5, lean: 0.1, lF: [5, 0], lB: [-5, 0], aF: [64, -134], aB: [72, -126], cast: 0.9, castB: 0.5, eyes: 'focus', lift: 1 }),
        P({ y: 2.5, x: 1, lean: 0.22, lF: [6, 0], lB: [-5, 0], aF: [105, -5], aB: [-30, -60], cast: 1, eyes: 'focus', sway: 2.5 }),
        P({ y: 2.5, lean: 0.18, lF: [6, 0], lB: [-5, 0], aF: [100, -15], aB: [-20, -60], cast: 0.5, eyes: 'focus', sway: 2 }),
        P({ y: SP.y, lean: SP.lean, lF: SP.lF, lB: SP.lB, aF: carryF, aB: carryB, sway: 1, eyes: 'focus' }),
      ];
    case 'feral': // crouch, then a roaring lunge with clawed hands
      return [
        P({ y: 4, sx: 1.06, sy: 0.92, lean: 0.12, lF: [6, 0], lB: [-6, 0], aF: [20, -40], aB: [10, -40], cast: 0.3, eyes: 'focus', mouth: 'grit', head: [0.5, 1] }),
        P({ y: 4.5, sx: 1.08, sy: 0.9, lean: 0.06, lF: [6, 0], lB: [-6, 0], aF: [-20, -40], aB: [-30, -40], cast: 0.6, eyes: 'focus', mouth: 'grit', head: [-0.5, 1] }),
        P({ y: 2, x: 2, lean: 0.3, sx: 1.08, sy: 0.96, lF: [7, 0], lB: [-6, -1], aF: [110, -20], aB: [-60, -50], cast: 1, eyes: 'focus', mouth: 'roar', sway: 3, head: [1.2, 0.5] }),
        P({ y: 2, x: 2, lean: 0.28, lF: [7, 0], lB: [-6, -1], aF: [105, -15], aB: [-60, -50], cast: 0.8, eyes: 'focus', mouth: 'roar', sway: 3 }),
        P({ y: 3, x: 1, lean: 0.24, lF: [6, 0], lB: [-5.5, 0], aF: [60, -30], aB: [30, -30], cast: 0.4, eyes: 'focus', sway: 2 }),
        P({ y: SP.y, lean: SP.lean, lF: SP.lF, lB: SP.lB, aF: carryF, aB: carryB, head: SP.head, sway: 1, eyes: 'focus' }),
      ];
    case 'athletic': // a pitcher's wind-up and release
      return [
        P({ y: 0, lean: -0.08, lF: [3, -3], lB: [-3, 0], aF: [-40, -80], aB: [60, -40], cast: 0.3, eyes: 'focus' }),
        P({ y: 1, lean: -0.16, lF: [2, -5], lB: [-3, 0], aF: [-120, -60], aB: [90, -20], cast: 0.7, eyes: 'focus', mouth: 'grit' }),
        P({ y: 1, x: 2, lean: 0.28, sx: 1.06, sy: 0.95, lF: [7, 0], lB: [-7, -1.5], aF: [110, 0], aB: [-60, -30], cast: 1, smear: [-120, 110, 12], eyes: 'focus', mouth: 'open', sway: 3 }),
        P({ y: 1.5, x: 2, lean: 0.3, lF: [7, 0], lB: [-6, -3], aF: [60, -10], aB: [-70, -30], cast: 0.5, eyes: 'focus', sway: 3 }),
        P({ y: 1, x: 1, lean: 0.12, lF: [5, 0], lB: [-4, 0], aF: [30, -40], aB: [-30, -60], eyes: 'open', sway: 2 }),
        P({ y: SP.y, lean: SP.lean, lF: SP.lF, lB: SP.lB, aF: carryF, aB: carryB, sway: 1 }),
      ];
    case 'heavy': // raise a fist, then pound the ground
      return [
        P({ y: 1, lF: [6, 0], lB: [-6, 0], aF: [120, -60], aB: [-20, -30], wpn: rw - 30, cast: 0.3, eyes: 'focus', mouth: 'grit', sx: 1.04 }),
        P({ y: 0, sy: 1.05, sx: 0.98, lF: [6, 0], lB: [-6, 0], aF: [170, -30], aB: [-30, -30], wpn: -60, cast: 0.7, eyes: 'focus', mouth: 'grit', lift: 1 }),
        P({ y: 4, sx: 1.12, sy: 0.86, lean: 0.24, lF: [7, 0], lB: [-7, 0], aF: [60, -10], aB: [-20, -20], wpn: 140, cast: 1, smear: [-60, 60, 15], eyes: 'focus', mouth: 'roar', sway: 3 }),
        P({ y: 4, sx: 1.1, sy: 0.88, lean: 0.24, lF: [7, 0], lB: [-7, 0], aF: [55, -10], aB: [-20, -20], wpn: 150, cast: 0.7, eyes: 'focus', mouth: 'grit', sway: 3 }),
        P({ y: 2, sx: 1.05, lean: 0.1, lF: [6, 0], lB: [-6, 0], aF: [40, -20], aB: [-15, -20], wpn: 100, cast: 0.3, sway: 2 }),
        P({ y: SP.y, lean: SP.lean, sx: SP.sx, sy: SP.sy, lF: SP.lF, lB: SP.lB, aF: carryF, aB: carryB, wpn: rw, sway: 1 }),
      ];
    case 'swagger': // lean back, a lazy finger-snap point
      return [
        P({ lean: -0.1, lF: [4, 0], lB: [-1, 0], aF: [40, -110], aB: carryB, cast: 0.2, eyes: 'half', head: [-0.5, 0] }),
        P({ lean: -0.12, lF: [4, 0], lB: [-1, 0], aF: [60, -130], aB: carryB, cast: 0.6, eyes: 'half', mouth: 'smile', head: [-0.6, -0.2] }),
        P({ lean: 0.06, x: 1, lF: [5, 0], lB: [-1, 0], aF: [96, 0], aB: carryB, cast: 1, eyes: 'focus', mouth: 'smile', sway: 2, head: [0.3, 0] }),
        P({ lean: 0.04, x: 1, lF: [5, 0], lB: [-1, 0], aF: [94, -4], aB: carryB, cast: 0.7, eyes: 'half', mouth: 'smile', sway: 1.5 }),
        P({ lean: -0.04, lF: [4.2, 0], lB: [-0.8, 0], aF: [50, -30], aB: carryB, cast: 0.3, eyes: 'open', sway: 1 }),
        P({ lean: SP.lean, lF: SP.lF, lB: SP.lB, aF: carryF, aB: carryB, sway: 1, head: SP.head }),
      ];
    default: // casual: gather -> rise -> thrust -> release -> settle
      return [
        P({ y: 1, sx: 1.04, sy: 0.96, aF: [-30, -60], aB: [-40, -50], wpn: rw - 20, cast: 0.2, eyes: 'focus', ...st }),
        P({ y: 1, sx: 1.03, sy: 0.97, lean: -0.05, aF: [40, -90], aB: [-60, -40], wpn: rw - 30, cast: 0.5, eyes: 'focus', lift: 1, ...st }),
        P({ y: 0, sy: 1.04, sx: 0.97, lean: -0.08, aF: [20, -110], aB: [-90, -20], wpn: -10, cast: 0.85, eyes: 'closed', lift: 2, ...st }),
        P({ y: 0, lean: 0.14, aF: [92, 0], aB: [80, -10], wpn: 70, cast: 1, eyes: 'focus', mouth: 'open', sway: 2.5, lF: [5, 0], lB: [-5, 0] }),
        P({ y: 0, lean: 0.1, aF: [88, -5], aB: [70, -20], wpn: 75, cast: 0.6, eyes: 'focus', sway: 2, lF: [5, 0], lB: [-5, 0] }),
        P({ y: 0, lean: 0.03, aF: [40, -20], aB: [10, -20], wpn: rw, cast: 0.15, sway: 1, lF: [4, 0], lB: [-3, 0] }),
      ];
  }
}

// ---------------------------------------------------------------- basic attack
function buildAttack(style: AttackStyle, stance: Stance, rw: number, carryF: [number, number], carryB: [number, number], base: { lF: [number, number]; lB: [number, number] }, amp: number): Pose[] {
  const st = { lF: [5, 0] as [number, number], lB: [-5, 0] as [number, number] };
  const L = (v: number) => v * amp;
  const end = P({ ...base, lean: 0.02, aF: carryF, aB: carryB, wpn: rw, eyes: 'open', sway: 1 });
  switch (style) {
    case 'swing':
      return [
        P({ ...st, lean: L(-0.06), y: 1, aF: [150, -40], aB: [-30, -30], wpn: -40, eyes: 'focus', sway: -0.5 }),
        P({ ...st, lean: L(-0.1), y: 1, sx: 0.96, sy: 1.03, aF: [175, -30], aB: [-40, -30], wpn: -80, eyes: 'focus', mouth: 'grit' }),
        P({ ...st, lean: L(0.18), sx: 1.06, sy: 0.96, x: L(1), aF: [70, 0], aB: [-60, -20], wpn: 110, smear: [-80, 110, 15], eyes: 'focus', mouth: 'open', sway: 2.5 }),
        P({ ...st, lean: L(0.2), x: L(2), aF: [40, -5], aB: [-60, -20], wpn: 150, eyes: 'focus', sway: 3 }),
        P({ ...st, lean: L(0.1), x: 1, aF: [35, -15], aB: [-30, -20], wpn: 140, eyes: 'open', sway: 2 }),
        end,
      ];
    case 'heavy':
      return [
        P({ ...st, lean: L(-0.08), y: 2, sy: 0.94, sx: 1.05, aF: [140, -50], aB: [120, -50], wpn: -30, eyes: 'focus' }),
        P({ ...st, lean: L(-0.14), y: 0, sy: 1.06, sx: 0.95, aF: [175, -20], aB: [165, -20], wpn: -70, eyes: 'focus', mouth: 'grit', lift: 1 }),
        P({ ...st, lean: L(0.26), y: 2, sx: 1.1, sy: 0.9, x: 2, aF: [90, 0], aB: [80, 0], wpn: 140, smear: [-70, 140, 18], eyes: 'focus', mouth: 'open', sway: 3 }),
        P({ ...st, lean: L(0.28), y: 3, sx: 1.08, sy: 0.9, x: 2, aF: [70, 0], aB: [60, 0], wpn: 165, eyes: 'focus', mouth: 'grit', sway: 3 }),
        P({ ...st, lean: L(0.14), y: 1, x: 1, aF: [50, -10], aB: [30, -10], wpn: 150, eyes: 'open', sway: 2 }),
        end,
      ];
    case 'staff':
      return [
        P({ ...st, lean: -0.05, y: 1, aF: [120, -60], aB: [-20, -40], wpn: -30, eyes: 'focus', cast: 0.3 }),
        P({ ...st, lean: -0.08, aF: [160, -30], aB: [-30, -40], wpn: -60, eyes: 'focus', cast: 0.6, lift: 1 }),
        P({ ...st, lean: L(0.18), x: 1, sx: 1.05, sy: 0.96, aF: [85, 0], aB: [-50, -20], wpn: 80, smear: [-60, 80, 16], eyes: 'focus', mouth: 'open', cast: 1, sway: 2 }),
        P({ ...st, lean: L(0.18), x: 1, aF: [82, 0], aB: [-50, -20], wpn: 88, eyes: 'focus', cast: 0.7, sway: 2.5 }),
        P({ ...st, lean: 0.08, aF: [60, -20], aB: [-30, -20], wpn: 50, eyes: 'open', cast: 0.3, sway: 1.5 }),
        end,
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
        P({ ...st, lean: L(0.2), x: 1, sx: 1.05, sy: 0.96, aF: [95, 0], aB: [-40, -30], smear: [-120, 95, 10], thrown: 0.3, eyes: 'focus', sway: 2.5 }),
        P({ ...st, lean: 0.18, x: 1, aF: [70, -10], aB: [-40, -30], thrown: 0.7, eyes: 'focus', sway: 2.5 }),
        P({ ...st, lean: 0.08, aF: [50, -20], aB: [-20, -20], thrown: 1, eyes: 'open', sway: 1.5 }),
        end,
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
        P({ ...st, x: 2, lean: L(0.22), sx: 1.06, aF: [60, 0], aB: [-50, -40], wpn: 110, smear: [-30, 120, 12], eyes: 'focus', mouth: 'open', sway: 2 }),
        P({ ...st, x: 2, lean: 0.18, aF: [30, -20], aB: [150, -50], wpn: 120, eyes: 'focus', sway: 2.5 }),
        P({ ...st, x: 3, lean: L(0.24), sx: 1.06, aF: [-20, -30], aB: [70, 0], wpn: 100, slashB: true, smear: [-20, 120, 12], eyes: 'focus', mouth: 'grit', sway: 3 }),
        P({ ...st, x: 2, lean: 0.12, aF: [20, -40], aB: [40, -20], wpn: 100, eyes: 'open', sway: 2 }),
        P({ ...base, lean: 0.03, aF: carryF, aB: carryB, wpn: 100, eyes: 'open', sway: 1 }),
      ];
    case 'punch':
    default:
      switch (stance) {
        case 'heavy': // double-fist hammer blow
          return [
            P({ ...st, lean: -0.1, y: 0, sy: 1.05, aF: [165, -40], aB: [160, -40], eyes: 'focus', mouth: 'grit', lift: 1 }),
            P({ ...st, lean: -0.14, sy: 1.06, sx: 0.96, aF: [178, -20], aB: [172, -20], eyes: 'focus', mouth: 'grit', lift: 1.5 }),
            P({ ...st, lean: 0.3, y: 3, sx: 1.12, sy: 0.88, x: 2, aF: [80, -10], aB: [72, -10], smear: [-40, 80, 14], eyes: 'focus', mouth: 'roar', sway: 3 }),
            P({ ...st, lean: 0.3, y: 3, sx: 1.1, sy: 0.9, x: 2, aF: [70, -10], aB: [64, -10], eyes: 'focus', mouth: 'grit', sway: 3 }),
            P({ ...st, lean: 0.12, y: 1, x: 1, aF: [40, -30], aB: [30, -30], eyes: 'open', sway: 2 }),
            end,
          ];
        case 'athletic': // rising uppercut
          return [
            P({ ...st, y: 3, sy: 0.92, sx: 1.05, lean: 0.1, aF: [10, -100], aB: [50, -110], eyes: 'focus' }),
            P({ ...st, y: 3.5, sy: 0.9, sx: 1.06, lean: 0.14, aF: [-10, -110], aB: [55, -115], eyes: 'focus', mouth: 'grit' }),
            P({ ...st, y: -2, sy: 1.08, sx: 0.95, lean: -0.04, x: 2, lF: [4, -1], lB: [-4, -3], aF: [150, -60], aB: [40, -110], smear: [40, 160, 12], eyes: 'focus', mouth: 'open', sway: 1, lift: -2 }),
            P({ ...st, y: -1.5, sy: 1.05, x: 2, lF: [4, -0.5], lB: [-4, -2], aF: [160, -40], aB: [30, -100], eyes: 'focus', mouth: 'smile', lift: -1 }),
            P({ ...st, y: 0.5, x: 1, aF: [60, -80], aB: [10, -80], eyes: 'open', sway: 1 }),
            end,
          ];
        case 'feral': // lunging double swipe
          return [
            P({ ...st, y: 4, sy: 0.9, sx: 1.06, lean: 0.2, aF: [150, -70], aB: [-40, -40], eyes: 'focus', mouth: 'grit' }),
            P({ ...st, x: 3, y: 2, lean: 0.34, sx: 1.08, aF: [55, 0], aB: [-40, -40], smear: [-40, 120, 13], eyes: 'focus', mouth: 'roar', sway: 3 }),
            P({ ...st, x: 3, y: 2, lean: 0.3, aF: [30, -20], aB: [140, -50], eyes: 'focus', mouth: 'roar', sway: 3 }),
            P({ ...st, x: 4, y: 2.5, lean: 0.32, sx: 1.06, aF: [-20, -30], aB: [60, 0], slashB: true, smear: [-20, 110, 12], eyes: 'focus', mouth: 'grit', sway: 3 }),
            P({ ...st, x: 2, y: 3, lean: 0.26, aF: [40, -30], aB: [30, -30], eyes: 'focus', sway: 2 }),
            end,
          ];
        case 'sneaky': case 'swagger': // quick low jab / backhand
          return [
            P({ ...st, y: stance === 'sneaky' ? 3 : 0, lean: 0.1, aF: [30, -130], aB: carryB, eyes: 'focus' }),
            P({ ...st, y: stance === 'sneaky' ? 2.5 : 0, x: 3, lean: 0.24, aF: [96, -4], aB: carryB, punch: true, eyes: 'focus', mouth: stance === 'swagger' ? 'smile' : 'grit', sway: 2.5 }),
            P({ ...st, y: stance === 'sneaky' ? 2.5 : 0, x: 3, lean: 0.22, aF: [94, -6], aB: carryB, eyes: 'focus', sway: 2.5 }),
            P({ ...st, y: stance === 'sneaky' ? 3 : 0, x: 1, lean: 0.1, aF: [50, -80], aB: carryB, eyes: 'open', sway: 1.5 }),
            P({ ...st, y: stance === 'sneaky' ? 3 : 0, lean: 0.06, aF: [30, -110], aB: carryB, eyes: 'focus', sway: 1 }),
            end,
          ];
        default: // martial / casual / regal / arcane: chambered straight punch
          return [
            P({ ...st, lean: L(-0.06), y: 1, aF: [40, -120], aB: [60, -110], eyes: 'focus' }),
            P({ ...st, lean: L(-0.1), y: 1, x: -1, aF: [20, -140], aB: [70, -100], eyes: 'focus', mouth: 'grit' }),
            P({ ...st, lean: L(0.2), x: L(2), sx: 1.06, sy: 0.95, lF: [st.lF[0] + (amp > 1 ? 1.5 : 0), 0], aF: [90, 0], aB: stance === 'martial' ? [-40, -110] : [40, -110], punch: true, eyes: 'focus', mouth: 'open', sway: 2.5 }),
            P({ ...st, lean: L(0.18), x: L(2), aF: [88, 0], aB: stance === 'martial' ? [-40, -110] : [40, -110], eyes: 'focus', sway: 2.5 }),
            P({ ...st, lean: 0.06, x: 1, aF: [50, -70], aB: [50, -100], eyes: 'open', sway: 1.5 }),
            end,
          ];
      }
  }
}

// ---------------------------------------------------------------- skill poses
function buildSkillPoses(app: Appearance, stance: Stance, SP: StanceProfile, rw: number, carryF: [number, number], carryB: [number, number]): Record<SkillPose, AnimSpec> {
  const w = app.weapon;
  const a = SP.amp;
  const ft = { lF: [Math.max(4.5, SP.lF[0]), 0] as [number, number], lB: [Math.min(-4.5, SP.lB[0]), 0] as [number, number] };
  const y0 = Math.max(0, SP.y);
  const end = P({ y: SP.y, lean: SP.lean, sx: SP.sx, sy: SP.sy, lF: SP.lF, lB: SP.lB, aF: carryF, aB: carryB, wpn: rw, sway: 1, head: SP.head });
  const bow = w === 'bow';
  const S = (frames: Pose[], fps: number, loop = false): AnimSpec => ({ frames, fps, loop });
  return {
    punch: S([
      P({ ...ft, y: y0 + 1, lean: -0.08 * a, x: -1, aF: [-30, -100], aB: [60, -110], wpn: rw, eyes: 'focus', mouth: 'grit', head: [-0.4, 0] }),
      P({ ...ft, y: y0, x: 3 * a, lean: 0.26 * a, sx: 1.08, sy: 0.94, lF: [ft.lF[0] + 2, 0], aF: [92, 0], aB: [-50, -100], wpn: rw + 20, punch: true, eyes: 'focus', mouth: 'roar', sway: 3 }),
      P({ ...ft, y: y0, x: 3 * a, lean: 0.22 * a, lF: [ft.lF[0] + 2, 0], aF: [90, -2], aB: [-45, -100], wpn: rw + 20, eyes: 'focus', mouth: 'open', sway: 2.5 }),
      end,
    ], 14),
    kick: S([
      P({ ...ft, y: y0 + 1, lean: -0.06, aF: [40, -90], aB: [60, -100], eyes: 'focus' }),
      P({ y: y0, lean: -0.14, lF: [4, -6], lB: [-3, 0], aF: [-20, -60], aB: [70, -80], eyes: 'focus', mouth: 'grit', head: [-0.5, 0] }),
      P({ y: y0 - 0.5, x: 1, lean: -0.22 * a, lF: [12, -9], lB: [-3, 0], aF: [-50, -40], aB: [80, -60], smear: [110, 175, 9], smearAt: 'hip', eyes: 'focus', mouth: 'roar', sway: 2.5, ball: w === 'ball' ? [18, -10] : undefined }),
      P({ y: y0 - 0.5, x: 1, lean: -0.2 * a, lF: [11.5, -9.5], lB: [-3, 0], aF: [-45, -40], aB: [75, -60], eyes: 'focus', mouth: 'open', sway: 2, ball: w === 'ball' ? [28, -14] : undefined }),
      P({ ...ft, y: y0 + 1, lean: 0.05, aF: [30, -60], aB: [40, -80], eyes: 'open', sway: 1.5 }),
      end,
    ], 14),
    slash: S([
      P({ ...ft, y: y0 + 1, lean: -0.1, aF: [165, -40], aB: [-40, -40], wpn: -60, eyes: 'focus', mouth: 'grit', lift: 1 }),
      P({ ...ft, y: y0, x: 2 * a, lean: 0.22 * a, sx: 1.06, sy: 0.95, aF: [55, 0], aB: [-70, -30], wpn: 140, smear: [-70, 130, 16], eyes: 'focus', mouth: 'open', sway: 3 }),
      P({ ...ft, y: y0 + 0.5, x: 2 * a, lean: 0.24 * a, aF: [25, -10], aB: [-70, -30], wpn: 165, eyes: 'focus', sway: 3 }),
      end,
    ], 16),
    thrust: S([
      P({ ...ft, y: y0 + 1, x: -1.5, lean: -0.1, aF: [70, -100], aB: [-30, -40], wpn: 90, eyes: 'focus', head: [-0.4, 0] }),
      P({ ...ft, y: y0, x: 4 * a, lean: 0.32 * a, sx: 1.1, sy: 0.93, lF: [ft.lF[0] + 2.5, 0], lB: [ft.lB[0] - 1, 0], aF: [92, 4], aB: [-60, -30], wpn: 92, punch: true, eyes: 'focus', mouth: 'grit', sway: 3.5 }),
      P({ ...ft, y: y0, x: 4 * a, lean: 0.3 * a, lF: [ft.lF[0] + 2.5, 0], lB: [ft.lB[0] - 1, 0], aF: [90, 2], aB: [-60, -30], wpn: 92, eyes: 'focus', sway: 3 }),
      end,
    ], 14),
    throw: S([
      P({ ...ft, y: y0 + 1, lean: -0.14, aF: [-120, -50], aB: [80, -40], wpn: rw, eyes: 'focus', lF: [3, -2] }),
      P({ ...ft, y: y0, x: 2, lean: 0.24 * a, sx: 1.05, sy: 0.96, aF: [105, 0], aB: [-50, -30], smear: [-120, 100, 11], thrown: 0.4, wpn: rw + 30, eyes: 'focus', mouth: 'open', sway: 3 }),
      P({ ...ft, y: y0 + 0.5, x: 2, lean: 0.2 * a, lB: [-6, -2], aF: [60, -10], aB: [-50, -30], thrown: 1, wpn: rw + 20, eyes: 'focus', sway: 2.5 }),
      end,
    ], 14),
    cast: S([
      P({ ...ft, y: y0, lean: -0.04, aF: [30, -100], aB: [-20, -40], wpn: rw - 20, cast: 0.4, eyes: 'closed', lift: 1 }),
      P({ ...ft, y: y0, x: 1, lean: 0.12, aF: [90, -4], aB: [-40, -40], wpn: 80, cast: 1, eyes: 'focus', mouth: 'open', sway: 2, lift: 1 }),
      P({ ...ft, y: y0, x: 1, lean: 0.1, aF: [88, -6], aB: [-35, -40], wpn: 80, cast: 0.75, eyes: 'focus', sway: 2 }),
      end,
    ], 12),
    slam: S([
      P({ ...ft, y: y0 + 2.5, sx: 1.08, sy: 0.9, lean: 0.06, aF: [-20, -60], aB: [-30, -60], wpn: rw, eyes: 'focus' }),
      P({ y: -5, sx: 0.94, sy: 1.08, lF: [3, -5], lB: [-2, -4], aF: [170, -30], aB: [165, -30], wpn: -60, eyes: 'focus', mouth: 'grit', lift: -2 }),
      P({ y: 4, x: 2, sx: 1.16, sy: 0.84, lean: 0.3, lF: [7, 0], lB: [-7, 0], aF: [70, -10], aB: [62, -10], wpn: 150, smear: [-70, 90, 16], eyes: 'focus', mouth: 'roar', sway: 3, lift: 2 }),
      P({ y: 4, x: 2, sx: 1.12, sy: 0.87, lean: 0.28, lF: [7, 0], lB: [-7, 0], aF: [62, -10], aB: [55, -10], wpn: 160, eyes: 'focus', mouth: 'grit', sway: 3, lift: 1 }),
      end,
    ], 12),
    shoot: S(bow ? [
      P({ ...ft, aF: [88, 0], aB: [75, -90], wpn: 0, bow: 0.55, eyes: 'focus' }),
      P({ ...ft, lean: -0.06, aF: [90, 0], aB: [80, -140], wpn: 0, bow: 1, eyes: 'focus', mouth: 'grit' }),
      P({ ...ft, lean: -0.12, x: -1.5, aF: [92, 0], aB: [50, -40], wpn: -4, bow: 0, eyes: 'focus', sway: -1 }),
      end,
    ] : [
      P({ ...ft, y: y0, lean: 0.02, aF: [90, -2], aB: [84, -20], wpn: 90, cast: 0.3, eyes: 'focus' }),
      P({ ...ft, y: y0, lean: -0.1, x: -1.5, aF: [100, -10], aB: [90, -26], wpn: 80, cast: 1, eyes: 'focus', mouth: 'grit', sway: -1 }),
      P({ ...ft, y: y0, lean: -0.04, x: -0.5, aF: [94, -4], aB: [86, -22], wpn: 88, cast: 0.5, eyes: 'focus' }),
      end,
    ], 12),
    summon: S([
      P({ ...ft, y: y0 + 1, lean: 0, aF: [40, -60], aB: [50, -60], wpn: rw, cast: 0.3, castB: 0.3, eyes: 'focus' }),
      P({ ...ft, y: y0 - 1.5, sy: 1.05, sx: 0.96, lean: -0.08, aF: [158, -20], aB: [150, -24], wpn: -20, cast: 0.8, castB: 0.8, eyes: 'closed', lift: 2, head: [-0.3, -0.5] }),
      P({ ...ft, y: y0 + 2.5, sx: 1.1, sy: 0.88, lean: 0.18, aF: [55, -10], aB: [45, -10], wpn: 120, cast: 1, castB: 1, eyes: 'focus', mouth: 'open', sway: 2.5, lift: 1 }),
      end,
    ], 10),
    spin: S([
      P({ ...ft, y: y0 + 1, lean: -0.1, aF: [-60, -40], aB: [70, -30], wpn: rw - 40, eyes: 'focus' }),
      P({ view: 'back', y: y0, lF: [2, 0], lB: [-2, -1], aF: [100, 0], aB: [-100, 0], wpn: rw, sway: -2, lift: 1 }),
      P({ sx: -1, y: y0, lean: 0.1, lF: [3, 0], lB: [-3, -1], aF: [100, 0], aB: [80, -10], wpn: 120, smear: [-100, 110, 14], eyes: 'focus', mouth: 'open', sway: 3, lift: 1 }),
      P({ ...ft, y: y0, lean: 0.16, aF: [105, 0], aB: [-90, 0], wpn: 150, smear: [-60, 120, 14], eyes: 'focus', sway: 3 }),
      end,
    ], 16),
    roar: S([
      P({ ...ft, y: y0, lean: -0.14, head: [-0.8, -0.4], aF: [-20, -30], aB: [-30, -30], wpn: rw, eyes: 'closed', sy: 1.03 }),
      P({ ...ft, y: y0 + 1.5, lean: 0.12, head: [1, 0.4], sx: 1.08, sy: 0.94, aF: [-60, -50], aB: [-70, -40], wpn: rw + 20, eyes: 'focus', mouth: 'roar', sway: 3, lift: 2 }),
      P({ ...ft, y: y0 + 1.5, x: 0.6, lean: 0.14, head: [1.2, 0.4], sx: 1.08, sy: 0.94, aF: [-65, -45], aB: [-72, -36], wpn: rw + 20, eyes: 'focus', mouth: 'roar', sway: 3.5, lift: 2.5 }),
      end,
    ], 10),
    channel: S([
      P({ ...ft, y: y0 - 0.5, aF: [38, -104], aB: [48, -100], wpn: rw, cast: 0.4, castB: 0.3, eyes: 'closed', lift: 1 }),
      P({ ...ft, y: y0 - 1.5, lF: [ft.lF[0], -0.6], aF: [40, -106], aB: [50, -102], wpn: rw, cast: 0.7, castB: 0.55, eyes: 'closed', lift: 2 }),
      P({ ...ft, y: y0 - 2, lF: [ft.lF[0], -1], aF: [39, -105], aB: [49, -101], wpn: rw, cast: 1, castB: 0.8, eyes: 'closed', lift: 3 }),
      P({ ...ft, y: y0 - 1.5, lF: [ft.lF[0], -0.6], aF: [40, -106], aB: [50, -102], wpn: rw, cast: 0.75, castB: 0.6, eyes: 'closed', lift: 2 }),
    ], 8, true),
  };
}
