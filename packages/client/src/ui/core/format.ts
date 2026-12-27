// ============================================================================
// Presentation metadata: rank / rarity / element colors and human formatting.
// ============================================================================
import { RANK_COLORS, RANK_CLASS_NAME, RANK_INDEX } from '@fate/shared';
import type { Rank, Element, Archetype, ItemRarity, SkillRarity, EffectComponent, StatusId, SkillDef, ItemDef, WardrobeSlot } from '@fate/shared';

export { RANK_COLORS, RANK_CLASS_NAME };

/** Second tone per rank used for gradients and glows. */
export const RANK_GLOW: Record<Rank, string> = {
  E: '#c3c7cf', D: '#a6e08f', C: '#9fd4ff', B: '#d2b2ff', A: '#ffd28a', S: '#fff6c8',
};
export const RANK_EPITHET: Record<Rank, string> = {
  S: 'Crowned by the world itself',
  A: 'Born above the many',
  B: 'Sworn to a banner',
  C: 'Hands that build the realm',
  D: 'Of the common road',
  E: 'A page not yet written',
};
export const rankIdx = (r: Rank) => RANK_INDEX[r];

export const RARITY_COLORS: Record<ItemRarity | SkillRarity, string> = {
  common: '#c9c4d6', uncommon: '#6fd466', rare: '#57a8ff', epic: '#bb74ff', legendary: '#ffae3a', mythic: '#ff5a7a',
};
export const RARITY_ORDER: (ItemRarity | SkillRarity)[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];

export const ELEMENT_COLORS: Record<Element, string> = {
  none: '#b8b2c4', fire: '#ff6a3d', water: '#3fa0ff', earth: '#c08a4a', wind: '#7fe0b0', lightning: '#ffe14a',
  ice: '#9be8ff', light: '#fff2a8', dark: '#9a6be0', nature: '#5fd068', void: '#d04aff', metal: '#c8d0dc', spirit: '#ff9ad8',
};

export const STATUS_META: Record<StatusId, { label: string; color: string; debuff: boolean }> = {
  burn: { label: 'Burn', color: '#ff6a3d', debuff: true }, chill: { label: 'Chill', color: '#9be8ff', debuff: true },
  freeze: { label: 'Frozen', color: '#bff3ff', debuff: true }, shock: { label: 'Shock', color: '#ffe14a', debuff: true },
  poison: { label: 'Poison', color: '#8fe04a', debuff: true }, bleed: { label: 'Bleed', color: '#e0435a', debuff: true },
  stun: { label: 'Stun', color: '#ffd84a', debuff: true }, slow: { label: 'Slow', color: '#8a9cff', debuff: true },
  blind: { label: 'Blind', color: '#6d6680', debuff: true }, confuse: { label: 'Confuse', color: '#ff9ad8', debuff: true },
  root: { label: 'Root', color: '#5fd068', debuff: true }, knockup: { label: 'Airborne', color: '#c3c7cf', debuff: true },
  silence: { label: 'Silence', color: '#b07cff', debuff: true }, weaken: { label: 'Weaken', color: '#a0866b', debuff: true },
  slip: { label: 'Slip', color: '#ffe14a', debuff: true },
};

export const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const archetypeLabel = (a: Archetype | string) => cap(a);
export const elementLabel = (e: Element | string) => cap(e);

export function fmtNum(n: number): string { return Math.round(n).toLocaleString('en-US'); }
export function fmtShort(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e9) return (n / 1e9).toFixed(a >= 1e10 ? 0 : 1) + 'B';
  if (a >= 1e6) return (n / 1e6).toFixed(a >= 1e7 ? 0 : 1) + 'M';
  if (a >= 1e4) return (n / 1e3).toFixed(a >= 1e5 ? 0 : 1) + 'K';
  return fmtNum(n);
}
export function fmtSecs(ms: number): string {
  const s = ms / 1000;
  if (s < 10) return s.toFixed(1).replace(/\.0$/, '') + 's';
  if (s < 60) return Math.ceil(s) + 's';
  const m = Math.floor(s / 60); const r = Math.floor(s % 60);
  return r ? `${m}m ${r}s` : `${m}m`;
}
export function fmtClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
export const pct = (v: number) => `${Math.round(v * 100)}%`;

/** One short line per effect component, e.g. "Projectile x3 · pierce 2 · curve". */
export function componentLine(c: EffectComponent): string {
  const parts: string[] = [];
  const status = (s?: { status: StatusId }[]) => s?.length ? s.map((x) => STATUS_META[x.status]?.label ?? x.status).join(', ') : '';
  switch (c.type) {
    case 'projectile':
      parts.push(`${cap(c.visual)} shot${c.count > 1 ? ` x${c.count}` : ''}`, `${c.damagePct}%`);
      if (c.pierce) parts.push(`pierce ${c.pierce}`);
      if (c.bounce) parts.push(`bounce ${c.bounce}`);
      if (c.homing > 0.2) parts.push('homing');
      if (Math.abs(c.curve) > 0) parts.push('curving');
      if (c.splitOnHit) parts.push(`splits x${c.splitOnHit}`);
      if (status(c.onHit)) parts.push(status(c.onHit));
      break;
    case 'melee':
      parts.push(`${cap(c.visual)} strike${c.hits > 1 ? ` x${c.hits}` : ''}`, `${c.damagePct}%`);
      if (c.lunge) parts.push('lunge');
      if (c.knockback > 0) parts.push('knockback');
      if (status(c.onHit)) parts.push(status(c.onHit));
      break;
    case 'zone':
      parts.push(`${cap(c.visual)} field`, fmtSecs(c.durationMs));
      if (c.damagePct) parts.push(`${c.damagePct}%/tick`);
      if (c.healPct) parts.push(`heals ${c.healPct}%`);
      if (c.slowPct) parts.push(`slow ${c.slowPct}%`);
      if (status(c.onHit)) parts.push(status(c.onHit));
      break;
    case 'summon':
      parts.push(`Summon ${cap(c.visual)}${c.count > 1 ? ` x${c.count}` : ''}`, c.behavior, fmtSecs(c.durationMs));
      break;
    case 'dash':
      parts.push(`${cap(c.visual)} dash`, `${c.distance}px`);
      if (c.damagePct) parts.push(`${c.damagePct}%`);
      if (c.iframesMs) parts.push('evasive');
      break;
    case 'spell':
      parts.push(`${c.blows > 1 ? `${c.blows}×` : ''}${c.damagePct}%`);
      if (c.crowd > 3) parts.push('hits a crowd');
      if (c.reach >= 270) parts.push('long reach');
      if (Math.abs(c.travel) > 30) parts.push('moves you');
      break;
    case 'buff':
      parts.push(`+${c.pct}% ${c.stat}`, c.target === 'party' ? 'party' : 'self', fmtSecs(c.durationMs));
      break;
    case 'heal':
      parts.push(`Heal ${c.pct}%`, c.target === 'party' ? 'party' : 'self');
      break;
    case 'transform':
      parts.push(`Become ${cap(c.visual)}`, fmtSecs(c.durationMs));
      if (c.atkPct) parts.push(`+${c.atkPct}% ATK`);
      if (c.defPct) parts.push(`+${c.defPct}% DEF`);
      break;
    case 'terrain':
      parts.push(`Raise ${c.shape}`, fmtSecs(c.durationMs));
      if (c.damagePct) parts.push(`${c.damagePct}%`);
      break;
  }
  return parts.join(' · ');
}

export const COMPONENT_LABEL: Record<EffectComponent['type'], string> = {
  spell: 'Attack', projectile: 'Projectile', melee: 'Melee', zone: 'Zone', summon: 'Summon', dash: 'Dash', buff: 'Buff', heal: 'Heal', transform: 'Transform', terrain: 'Terrain',
};

export function skillPrimaryVisual(s: Pick<SkillDef, 'components'>): string {
  for (const c of s.components) if ('visual' in c && c.visual) return c.visual;
  return s.components[0]?.type === 'buff' ? 'star' : 'orb';
}

export const SLOT_LABEL: Record<string, string> = { weapon: 'Weapon', armor: 'Armor', helmet: 'Helmet', gloves: 'Gloves', boots: 'Boots', accessory: 'Accessory' };
export const WARDROBE_LABEL: Record<WardrobeSlot, string> = { head: 'Head', adorn: 'Adornment', aura: 'Aura', dye: 'Dye' };

export function itemCategory(d: ItemDef): 'equip' | 'use' | 'etc' {
  return d.kind === 'equip' || d.kind === 'cosmetic' ? 'equip' : d.kind === 'consumable' ? 'use' : 'etc';
}
