// Where new skills land on the hotbar.
import type { SkillDef } from '@fate/shared';

/** Slots skills are placed in by themselves; the last two are for potions. */
const AUTO_SLOTS = 8;

/**
 * Put freshly learned skills on the bar. When it is full, the oldest plain skill makes room:
 * a job's new attack has to be under a finger the moment it is learned. Signatures and ultimates stay.
 */
export function placeOnHotbar(hotbar: (string | null)[], fresh: readonly SkillDef[], owned: readonly SkillDef[]): void {
  const byId = new Map(owned.map((s) => [s.id, s]));
  const news = new Set(fresh.map((s) => s.id));
  for (const s of fresh) {
    if (s.kind === 'passive' || s.id.endsWith(':basic') || hotbar.includes(s.id)) continue;
    let slot = hotbar.findIndex((h, i) => h === null && i < AUTO_SLOTS);
    if (slot < 0) {
      let oldest = Infinity;
      hotbar.forEach((id, i) => {
        const o = id ? byId.get(id) : undefined;
        if (!o || i >= AUTO_SLOTS || news.has(o.id) || o.tier === 'signature' || o.kind === 'ultimate') return;
        const age = o.id.endsWith(':basic') ? -1 : o.jobIndex;
        if (age < oldest) { oldest = age; slot = i; }
      });
    }
    if (slot >= 0) hotbar[slot] = s.id;
  }
}
