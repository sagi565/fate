// Bestiary authoring kit: the stat curve and the attack vocabulary shared by every mobs*.ts file.
import type { EffectComponent, Element, MobDef, Palette, StatusApply, VisualBase } from '@fate/shared';

type Shape = MobDef['look']['shape'];

export interface MobOpts {
  hpMul?: number; atkMul?: number; defMul?: number; xpMul?: number; glyphMul?: number;
  speed?: number; size?: number; boss?: boolean;
  attacks: EffectComponent[];
  drops?: MobDef['drops'];
}

export function mobHp(level: number): number { return Math.round(30 + 14 * level + 0.9 * level * level); }
export function mobAtk(level: number): number { return Math.round(8 + 3.2 * level); }
export function mobDef(level: number): number { return Math.round(2 + 1.0 * level); }
export function mobXp(level: number): number { return Math.round(6 + 10 * Math.pow(level, 1.5)); }

export function mob(id: string, name: string, level: number, shape: Shape, element: Element, palette: Partial<Palette>, o: MobOpts): MobDef {
  const boss = o.boss ?? false;
  return {
    id, name, level,
    hp: Math.round(mobHp(level) * (o.hpMul ?? 1) * (boss ? 14 : 1)),
    atk: Math.round(mobAtk(level) * (o.atkMul ?? 1) * (boss ? 1.35 : 1)),
    def: Math.round(mobDef(level) * (o.defMul ?? 1) * (boss ? 1.4 : 1)),
    xp: Math.round(mobXp(level) * (o.xpMul ?? 1) * (boss ? 25 : 1)),
    glyph: [Math.round((2 + level * 1.5) * (o.glyphMul ?? 1) * (boss ? 12 : 1)), Math.round((5 + level * 3) * (o.glyphMul ?? 1) * (boss ? 12 : 1))],
    speed: o.speed ?? 60,
    element, boss,
    look: { shape, palette, size: o.size ?? 1 },
    attacks: o.attacks,
    drops: o.drops ?? [],
  };
}

// ---- attack vocabulary --------------------------------------------------------------
export const st = (status: StatusApply['status'], durationMs: number, chance: number, power?: number): StatusApply => ({ status, durationMs, chance, ...(power !== undefined ? { power } : {}) });

export function bite(visual: VisualBase, range: number, pct: number, extra: Partial<Extract<EffectComponent, { type: 'melee' }>> = {}): EffectComponent {
  return { type: 'melee', visual, range, width: 40, hits: 1, damagePct: pct, knockback: 20, lunge: 0, ...extra };
}
export function shot(visual: VisualBase, pct: number, extra: Partial<Extract<EffectComponent, { type: 'projectile' }>> = {}): EffectComponent {
  return { type: 'projectile', visual, speed: 260, count: 1, spreadDeg: 0, pierce: 0, bounce: 0, homing: 0, gravity: 0, curve: 0, lifetimeMs: 1600, size: 1, damagePct: pct, ...extra };
}
export function slam(visual: VisualBase, radius: number, pct: number, extra: Partial<Extract<EffectComponent, { type: 'zone' }>> = {}): EffectComponent {
  return { type: 'zone', visual, radius, durationMs: 350, tickMs: 1000, damagePct: pct, healPct: 0, slowPct: 0, placement: 'front', ...extra };
}
export function charge(visual: VisualBase, distance: number, pct: number, onHit?: StatusApply[]): EffectComponent {
  return { type: 'dash', visual, distance, iframesMs: 0, damagePct: pct, passThrough: true, ...(onHit ? { onHit } : {}) };
}
export function call(visual: VisualBase, behavior: Extract<EffectComponent, { type: 'summon' }>['behavior'], count: number, powerPct: number): EffectComponent {
  return { type: 'summon', visual, count, durationMs: 12000, behavior, hpPct: 4, powerPct, actionMs: 1500 };
}

export const d = (itemId: string, chance: number) => ({ itemId, chance });
export const POTS_LOW = [d('potion_hp_s', 0.08), d('potion_mp_s', 0.05)];
export const POTS_MID = [d('potion_hp_m', 0.07), d('potion_mp_m', 0.05)];
export const POTS_HIGH = [d('potion_hp_l', 0.06), d('potion_mp_l', 0.05), d('elixir', 0.01)];
