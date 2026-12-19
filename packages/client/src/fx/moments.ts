// One-shot "moments": hit impacts, deaths, level-ups, in-world banners.
import type { DamageEvent } from '@fate/shared';
import { FxCtx, pick, rnd } from './kit';
import { darken, elementStyle, hexToInt, lighten, mix } from './color';
import { SMOKE_FRAMES } from './textures';
import type { NumberSpec } from './numbers';

/** Element-flavoured hit spark. `power` 0..1 scales size (crits/bosses ~1). */
export function impact(ctx: FxCtx, x: number, y: number, element: string, power: number, heal = false): void {
  const el = elementStyle(element);
  if (heal) {
    ctx.glow(x, y, 0x7aff9a, 40, 360, { layer: 'front' });
    for (let i = 0; i < 6; i++) {
      ctx.p.emit({ frame: i % 2 ? 'plus' : 'plusBig', atlas: 'px', x: x + rnd(-12, 12), y: y + rnd(-6, 10), vy: rnd(-55, -30), drag: 1.2, life: rnd(600, 900), delay: i * 40,
        tint: [0xd8ffc8, 0x4ae07a], blend: 'add', fadeIn: 0.1 });
    }
    return;
  }
  const s = 0.75 + power * 0.65;
  ctx.flashAt(x, y, el.main, 26 * s);
  ctx.ring(x, y, el.light, 20 * s, 200);
  ctx.sparks(x, y, el.main, Math.round(7 + power * 8), 260 * s);
  switch (element) {
    case 'fire':
      for (let i = 0; i < 6 + power * 6; i++) ctx.p.emit({ frame: 'ember', atlas: 'px', x: x + rnd(-6, 6), y: y + rnd(-6, 6), vx: rnd(-60, 60), vy: rnd(-110, -30), ay: -40, drag: 2, life: rnd(400, 700), tint: [0xffe08a, 0xff4a1a], blend: 'add', flicker: 0.4, wobble: [3, 2] });
      ctx.smoke(x, y - 4, 0x5a3a30, 2, 14, { alpha: [0.45, 0] });
      break;
    case 'ice':
      for (let i = 0; i < 6; i++) ctx.p.emit({ frame: 'shardPx', atlas: 'px', x, y, vx: rnd(-120, 120), vy: rnd(-150, -40), ay: 420, life: rnd(400, 600), vrot: rnd(-12, 12), tint: [0xffffff, el.main] });
      break;
    case 'water':
      for (let i = 0; i < 8; i++) ctx.p.emit({ frame: 'drop', atlas: 'px', x, y, vx: rnd(-110, 110), vy: rnd(-160, -40), ay: 520, life: rnd(350, 600), tint: [0xe0f6ff, el.main], align: true });
      break;
    case 'lightning':
      for (let i = 0; i < 3; i++) {
        const a = rnd(0, Math.PI * 2), len = rnd(14, 24) * s;
        zigzag(ctx, x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, 0xfff8b0, 4, 120);
      }
      break;
    case 'nature':
      for (let i = 0; i < 5; i++) ctx.p.emit({ frame: pick(['leaf0', 'leaf1']), atlas: 'px', x, y, vx: rnd(-90, 90), vy: rnd(-120, -40), ay: 120, drag: 2.5, wobble: [5, 1], vrot: rnd(-8, 8), life: rnd(500, 800), tint: pick([0x6ad84a, 0x9ae860, 0x4ab83a]) });
      break;
    case 'dark': case 'void':
      ctx.smoke(x, y, el.dark, 4, 18, { blend: 'normal', alpha: [0.75, 0] });
      for (let i = 0; i < 5; i++) ctx.p.emit({ frame: 'core', x, y, vx: rnd(-50, 50), vy: rnd(-60, 20), drag: 2, life: rnd(400, 650), scale: [0.3, 0.05], tint: el.light, blend: 'add' });
      break;
    case 'light': case 'spirit':
      for (let i = 0; i < 5; i++) ctx.p.emit({ frame: 'star4', atlas: 'px', x: x + rnd(-10, 10), y: y + rnd(-10, 10), vy: rnd(-40, -10), life: rnd(400, 600), tint: [0xffffff, el.main], blend: 'add', vrot: rnd(-4, 4), scale: [1, 0.3] });
      break;
    case 'earth': case 'metal':
      for (let i = 0; i < 7; i++) ctx.p.emit({ frame: pick(['chip', 'p2', 'dust']), atlas: 'px', x, y, vx: rnd(-120, 120), vy: rnd(-170, -50), ay: 600, life: rnd(400, 650), vrot: rnd(-10, 10), tint: pick([el.main, el.dark, el.light]) });
      break;
    case 'wind':
      for (let i = 0; i < 2; i++) ctx.p.emit({ frame: 'arc', x, y, life: 260, rot: rnd(0, 6), vrot: 14 * (i ? 1 : -1), scale: [0.12, 0.3], alpha: [0.8, 0], tint: el.light, blend: 'add' });
      break;
  }
  if (power > 0.6) {
    ctx.p.emit({ frame: 'flare', x, y, life: 260, scale: [0.6 * s, 1.6 * s], rot: rnd(0, 1), alpha: [1, 0], tint: el.light, blend: 'add' });
    ctx.ring(x, y, el.main, 46 * s, 320);
  }
}

/** Jagged electric line drawn with stretched pixel segments. */
export function zigzag(ctx: FxCtx, x0: number, y0: number, x1: number, y1: number, color: number, segs: number, life: number, width = 1, layer: 'front' | 'weather' | 'screen' = 'front'): void {
  let px = x0, py = y0;
  const nx = -(y1 - y0), ny = x1 - x0, nl = Math.hypot(nx, ny) || 1;
  for (let i = 1; i <= segs; i++) {
    const t = i / segs, off = i === segs ? 0 : rnd(-0.28, 0.28) * Math.hypot(x1 - x0, y1 - y0) / segs * 2.2;
    const qx = x0 + (x1 - x0) * t + (nx / nl) * off, qy = y0 + (y1 - y0) * t + (ny / nl) * off;
    const len = Math.hypot(qx - px, qy - py), ang = Math.atan2(qy - py, qx - px);
    const mx = (px + qx) / 2, my = (py + qy) / 2;
    ctx.p.emit({ frame: 'white', x: mx, y: my, rot: ang, life, scale: [len / 8, len / 8], scaleY: (width * 1.1) / len, alpha: [1, 0], fadeOut: 0.6, tint: 0xffffff, blend: 'add', layer });
    ctx.p.emit({ frame: 'streak', x: mx, y: my, rot: ang, life: life * 1.3, scale: [len / 64 * 1.3, len / 64 * 1.3], scaleY: (width * 6) / (len / 64 * 1.3 * 8), alpha: [0.9, 0], tint: color, blend: 'add', layer });
    px = qx; py = qy;
  }
}

export function damageEvent(ctx: FxCtx, e: DamageEvent, boss: boolean): void {
  const y = e.y;
  impact(ctx, e.x + rnd(-4, 4), y + rnd(-4, 4), e.element, e.crit ? 1 : boss ? 0.7 : 0.25, !!e.heal);
}

export function death(ctx: FxCtx, x: number, y: number, colorHex: string): void {
  const c = hexToInt(colorHex, 0xc8c0d8);
  const by = ctx.bodyY(y);
  ctx.flashAt(x, by, lighten(c, 0.4), 40);
  ctx.ring(x, ctx.feetY(y), c, 36, 380, { scaleY: 0.35, layer: 'ground' });
  // body dissolves into a puff
  for (let i = 0; i < 10; i++) {
    const a = rnd(0, Math.PI * 2), d = rnd(6, 16);
    ctx.p.emit({ frame: pick(SMOKE_FRAMES), x: x + Math.cos(a) * d * 0.5, y: by + Math.sin(a) * d, vx: Math.cos(a) * rnd(20, 55), vy: Math.sin(a) * rnd(10, 30) - 18, drag: 2.6,
      life: rnd(600, 900), scale: [0.25, rnd(0.55, 0.8)], scaleEase: 'out', alpha: [0.85, 0], rot: rnd(0, 6), vrot: rnd(-1.5, 1.5), tint: [mix(0xf0eaf8, c, 0.35), darken(c, 0.45)] });
  }
  // pixel fragments scatter
  for (let i = 0; i < 14; i++) ctx.p.emit({ frame: pick(['p2', 'bit', 'p1']), atlas: 'px', x: x + rnd(-8, 8), y: by + rnd(-14, 14), vx: rnd(-90, 90), vy: rnd(-160, -40), ay: 380, life: rnd(500, 800), tint: pick([c, lighten(c, 0.4), 0xffffff]) });
  // soul wisp rises
  for (let i = 0; i < 16; i++) {
    ctx.p.emit({ frame: 'core', x: x + Math.sin(i) * 3, y: by - i * 2, vy: -46, wobble: [5, 0.9], life: 900 + i * 20, delay: 180 + i * 28, scale: [0.42 - i * 0.015, 0.04],
      alpha: [0.95, 0], fadeIn: 0.1, tint: [0xffffff, lighten(c, 0.3)], blend: 'add' });
  }
}

/** Pillar of light + rising stars + "LEVEL UP" lettering. */
export function levelUp(ctx: FxCtx, x: number, y: number, numbers: { spawn: (s: NumberSpec) => void }, label = true): void {
  const fy = ctx.feetY(y), gold = 0xffd86a;
  ctx.screenFlash(0xfff4c0, 0.22, 380);
  // twin pillars: wide warm glow + narrow white core, anchored at the feet
  ctx.p.emit({ frame: 'shaft', x, y: fy + 4, originY: 1, life: 1500, scale: [1.5, 1.9], scaleY: 1.45, alpha: [0.95, 0], fadeIn: 0.06, fadeOut: 0.55, tint: gold, blend: 'add', layer: 'behind' });
  // the white core stays BEHIND the body: in front it would bleach the character into a silhouette
  ctx.p.emit({ frame: 'shaft', x, y: fy + 4, originY: 1, life: 1100, scale: [0.55, 0.25], scaleY: 4.5, alpha: [1, 0], fadeIn: 0.05, tint: 0xfffbe8, blend: 'add', layer: 'behind' });
  // a soft warm rim light in front, kept low and gentle so the face still reads
  ctx.p.emit({ frame: 'glow', x, y: fy - 6, life: 900, scale: [0.5, 1.1], scaleY: 0.4, scaleEase: 'out', alpha: [0.4, 0], fadeIn: 0.08, tint: gold, blend: 'add', layer: 'front' });
  ctx.p.emit({ frame: 'decal', x, y: fy, life: 1300, scale: [0.2, 0.85], scaleEase: 'out', scaleY: 1, alpha: [1, 0], tint: gold, blend: 'add', layer: 'ground' });
  ctx.ring(x, fy, 0xfff0b0, 70, 700, { scaleY: 0.3, layer: 'ground' });
  ctx.ring(x, fy, gold, 46, 520, { scaleY: 0.3, layer: 'ground', delay: 140 });
  for (let i = 0; i < 34; i++) {
    ctx.p.emit({ frame: pick(['star4', 'star7', 'p2', 'ember']), atlas: 'px', x: x + rnd(-18, 18), y: fy - rnd(0, 20), vy: rnd(-180, -60), vx: rnd(-14, 14), drag: 1.1,
      life: rnd(800, 1400), delay: rnd(0, 500), tint: [0xffffff, pick([gold, 0xfff4c0, 0xffb040])], blend: 'add', vrot: rnd(-4, 4), flicker: 0.25, scale: [1, 0.5] });
  }
  for (let i = 0; i < 8; i++) ctx.p.emit({ frame: 'core', x: x + rnd(-14, 14), y: fy - rnd(10, 60), vy: rnd(-50, -20), wobble: [4, 1], life: rnd(900, 1300), delay: rnd(100, 700), scale: [0.35, 0.05], tint: gold, blend: 'add' });
  if (label) numbers.spawn({ x, y: ctx.bodyY(y) - 34, targetId: `lvl:${x}`, text: 'LEVEL UP', kind: 'banner', color: gold });
}
