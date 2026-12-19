// A miniature authoritative "server" for the FX gallery: simulates projectiles, summons and zones
// at 30 Hz and publishes 20 Hz snapshots, so the gallery exercises the real interpolation path.
import type { DamageEvent, EffectComponent, ProjectileSnap, SummonSnap, VisualBase, ZoneSnap, Facing, StatusId } from '@fate/shared';

export interface SimActor { id: string; x: number; y: number; facing: Facing; hp: number; maxHp: number; boss?: boolean; hurtUntil?: number }

interface Proj { id: string; owner: string; visual: VisualBase; x: number; y: number; vx: number; vy: number; size: number; color: string; life: number; pierce: number; hit: Set<string>; curve: number; gravity: number; homing: number; speed: number; element: string; status?: StatusId }
interface Sum { id: string; owner: string; visual: VisualBase; x: number; y: number; facing: Facing; hp: number; maxHp: number; color: string; anim: SummonSnap['anim']; until: number; nextAct: number; comp: Extract<EffectComponent, { type: 'summon' }>; element: string; idx: number; animUntil: number }
interface Zone { id: string; owner: string; visual: VisualBase; x: number; y: number; radius: number; color: string; endsAt: number; nextTick: number; tickMs: number; element: string; status?: StatusId }

let seq = 0;
const BODY = 22;

export class GallerySim {
  projectiles: Proj[] = [];
  summons: Sum[] = [];
  zones: Zone[] = [];
  snap = { projectiles: [] as ProjectileSnap[], summons: [] as SummonSnap[], zones: [] as ZoneSnap[], at: 0 };
  prevAt = 0;
  private acc = 0;
  private snapAcc = 0;
  private now = 0;

  constructor(public me: SimActor, public foes: SimActor[], private onDamage: (e: DamageEvent[]) => void) {}

  private dmg(target: SimActor, source: string, element: string, base: number, status?: StatusId): DamageEvent {
    const crit = Math.random() < 0.22;
    const amount = Math.round(base * (0.85 + Math.random() * 0.3) * (crit ? 1.8 : 1));
    target.hp = Math.max(0, target.hp - amount);
    if (target.hp <= 0) target.hp = target.maxHp;
    target.hurtUntil = this.now + 160;
    return { targetId: target.id, sourceId: source, amount, crit, element, x: target.x, y: target.y - BODY, status };
  }

  castProjectile(owner: string, c: Extract<EffectComponent, { type: 'projectile' }>, x: number, y: number, dirX: number, dirY: number, color: string, element: string): void {
    const base = Math.atan2(dirY, dirX);
    for (let i = 0; i < c.count; i++) {
      const off = c.count > 1 ? ((i / (c.count - 1)) - 0.5) * c.spreadDeg * Math.PI / 180 : 0;
      const a = base + off;
      this.projectiles.push({
        id: `p${++seq}`, owner, visual: c.visual, x: x + Math.cos(a) * 12, y: y + Math.sin(a) * 12, vx: Math.cos(a) * c.speed, vy: Math.sin(a) * c.speed,
        size: c.size, color, life: c.lifetimeMs, pierce: c.pierce, hit: new Set(), curve: c.curve, gravity: c.gravity, homing: c.homing, speed: c.speed, element,
        status: c.onHit?.[0]?.status,
      });
    }
  }

  castSummon(owner: string, c: Extract<EffectComponent, { type: 'summon' }>, x: number, y: number, facing: Facing, color: string, element: string): void {
    for (let i = 0; i < c.count; i++) {
      this.summons.push({
        id: `s${++seq}`, owner, visual: c.visual, x: x + facing * (30 + i * 28), y, facing, hp: 100, maxHp: 100, color, anim: 'idle', until: this.now + c.durationMs,
        nextAct: this.now + 900 + i * 300, comp: c, element, idx: i, animUntil: 0,
      });
    }
  }

  castZone(owner: string, c: Extract<EffectComponent, { type: 'zone' }>, x: number, y: number, color: string, element: string): void {
    this.zones.push({ id: `z${++seq}`, owner, visual: c.visual, x, y, radius: c.radius, color, endsAt: Date.now() + c.durationMs, nextTick: this.now + 150, tickMs: c.tickMs, element, status: c.onHit?.[0]?.status });
  }

  meleeHits(owner: string, x: number, facing: Facing, range: number, hits: number, element: string, gapMs: number, cb: (events: DamageEvent[]) => void): void {
    for (let h = 0; h < hits; h++) {
      setTimeout(() => {
        const ev = this.foes.filter((f) => (f.x - x) * facing > -10 && Math.abs(f.x - x) < range + 14).map((f) => this.dmg(f, owner, element, 900));
        if (ev.length) cb(ev);
      }, h * gapMs + 40);
    }
  }

  update(dtMs: number): void {
    this.acc += dtMs;
    const step = 1000 / 30;
    while (this.acc >= step) { this.acc -= step; this.tick(step); }
    this.snapAcc += dtMs;
    if (this.snapAcc >= 50) { this.snapAcc %= 50; this.publish(); }
  }

  private nearest(x: number, y: number): SimActor | undefined {
    let best: SimActor | undefined, bd = Infinity;
    for (const f of this.foes) { const d = Math.hypot(f.x - x, f.y - BODY - y); if (d < bd) { bd = d; best = f; } }
    return best;
  }

  private tick(ms: number): void {
    this.now += ms;
    const dt = ms / 1000, events: DamageEvent[] = [];
    for (const p of this.projectiles) {
      p.life -= ms;
      if (p.curve) { const a = (p.curve * Math.PI / 180) * dt, c = Math.cos(a), s = Math.sin(a); const vx = p.vx * c - p.vy * s; p.vy = p.vx * s + p.vy * c; p.vx = vx; }
      p.vy += p.gravity * dt;
      if (p.homing > 0) { const t = this.nearest(p.x, p.y); if (t) { const a = Math.atan2(t.y - BODY - p.y, t.x - p.x), cur = Math.atan2(p.vy, p.vx); let d = a - cur; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; const n = cur + d * Math.min(1, p.homing * 6 * dt); const sp = Math.hypot(p.vx, p.vy); p.vx = Math.cos(n) * sp; p.vy = Math.sin(n) * sp; } }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.gravity > 0 && p.y >= this.me.y - 4) { p.life = 0; }
      for (const f of this.foes) {
        if (p.hit.has(f.id)) continue;
        if (Math.abs(f.x - p.x) < (f.boss ? 22 : 13) && Math.abs(f.y - BODY - p.y) < (f.boss ? 36 : 24)) {
          p.hit.add(f.id);
          events.push(this.dmg(f, p.owner, p.element, 1200, p.status));
          if (p.pierce-- <= 0) { p.life = 0; break; }
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0);

    for (const s of this.summons) {
      if (this.now >= s.animUntil) s.anim = 'idle';
      const target = this.nearest(s.x, s.y - BODY);
      if (s.comp.behavior === 'melee' && target) {
        const dx = target.x - 18 * Math.sign(target.x - s.x || 1) - s.x;
        if (Math.abs(dx) > 4) { s.x += Math.sign(dx) * Math.min(Math.abs(dx), 140 * dt); s.anim = this.now < s.animUntil ? s.anim : 'walk'; }
        s.facing = target.x >= s.x ? 1 : -1;
      }
      if (this.now >= s.nextAct && target) {
        s.nextAct = this.now + s.comp.actionMs;
        s.anim = 'attack'; s.animUntil = this.now + 220;
        if (s.comp.behavior === 'shooter') {
          const a = Math.atan2(target.y - BODY - (s.y - 36), target.x - s.x);
          this.projectiles.push({ id: `p${++seq}`, owner: s.owner, visual: s.comp.attackVisual ?? 'seed', x: s.x + Math.cos(a) * 10, y: s.y - 36, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, size: 1, color: s.color, life: 1400, pierce: 0, hit: new Set(), curve: 0, gravity: 0, homing: 0.2, speed: 330, element: s.element });
        } else if (s.comp.behavior === 'melee' && Math.abs(target.x - s.x) < 30) {
          events.push(this.dmg(target, s.owner, s.element, 500));
        }
      }
    }
    this.summons = this.summons.filter((s) => this.now < s.until);

    for (const z of this.zones) {
      if (this.now >= z.nextTick) {
        z.nextTick = this.now + z.tickMs;
        for (const f of this.foes) if (Math.abs(f.x - z.x) < z.radius + 8) events.push(this.dmg(f, z.owner, z.element, 300, z.status));
      }
    }
    this.zones = this.zones.filter((z) => Date.now() < z.endsAt);
    if (events.length) this.onDamage(events);
  }

  private publish(): void {
    this.prevAt = this.snap.at;
    this.snap = {
      at: performance.now(),
      projectiles: this.projectiles.map((p) => ({ id: p.id, ownerId: p.owner, visual: p.visual, x: p.x, y: p.y, vx: p.vx, vy: p.vy, size: p.size, color: p.color, rot: Math.atan2(p.vy, p.vx) })),
      summons: this.summons.map((s) => ({ id: s.id, ownerId: s.owner, visual: s.visual, x: s.x, y: s.y, facing: s.facing, hp: Math.round(s.hp), maxHp: s.maxHp, color: s.color, anim: s.anim })),
      zones: this.zones.map((z) => ({ id: z.id, ownerId: z.owner, visual: z.visual, x: z.x, y: z.y, radius: z.radius, color: z.color, endsAt: z.endsAt })),
    };
  }

  /** Interpolation alpha for the current render frame. */
  alpha(): number { return Math.max(0, Math.min(1, (performance.now() - this.snap.at) / 50)); }

  clear(): void { this.projectiles = []; this.summons = []; this.zones = []; this.publish(); }
}
