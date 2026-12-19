// ============================================================================
// Inventory, equipment, consumables and NPC shops (core fallbacks — a social /
// economy system may claim the shop messages instead).
// ============================================================================
import { randomBytes } from 'node:crypto';
import { RANK_INDEX, type CharacterState, type InventoryEntry, type ItemDef, type ItemSlot } from '@fate/shared';
import type { Game } from './game';
import type { Player } from '../world/player';

export const INVENTORY_SLOTS = 96;
const SLOTS: ItemSlot[] = ['weapon', 'armor', 'helmet', 'gloves', 'boots', 'accessory'];

export function newUid(): string { return `i_${randomBytes(6).toString('hex')}`; }

export function stackLimit(def: ItemDef): number {
  if (def.kind === 'equip') return 1;
  return Math.max(1, def.stack ?? 999);
}

export class Inventory {
  constructor(private readonly game: Game) {}

  give(char: CharacterState, itemId: string, qty: number): boolean {
    const def = this.game.itemDef(itemId);
    if (!def || !(qty > 0)) return false;
    let left = Math.floor(qty);
    const limit = stackLimit(def);
    const plan: { entry?: InventoryEntry; add: number }[] = [];
    for (const e of char.inventory) {
      if (left <= 0) break;
      if (e.itemId !== itemId || e.qty >= limit) continue;
      const add = Math.min(left, limit - e.qty);
      plan.push({ entry: e, add });
      left -= add;
    }
    let free = INVENTORY_SLOTS - char.inventory.length;
    while (left > 0) {
      if (free <= 0) return false;
      const add = Math.min(left, limit);
      plan.push({ add });
      left -= add;
      free--;
    }
    for (const step of plan) {
      if (step.entry) step.entry.qty += step.add;
      else char.inventory.push({ itemId, qty: step.add, uid: newUid() });
    }
    return true;
  }

  take(char: CharacterState, uid: string, qty: number): boolean {
    const idx = char.inventory.findIndex((e) => e.uid === uid);
    if (idx < 0 || !(qty > 0)) return false;
    const e = char.inventory[idx];
    if (e.qty < qty) return false;
    e.qty -= Math.floor(qty);
    if (e.qty <= 0) char.inventory.splice(idx, 1);
    return true;
  }

  countOf(char: CharacterState, itemId: string): number {
    return char.inventory.filter((e) => e.itemId === itemId).reduce((a, e) => a + e.qty, 0);
  }

  patchInventory(p: Player): void {
    p.send({ t: 'selfPatch', patch: { inventory: p.char.inventory, equipment: p.char.equipment, glyph: p.char.glyph } });
  }

  // ---- consumables ----------------------------------------------------------------
  use(p: Player, uidOrItemId: string): void {
    const c = p.char;
    const entry = c.inventory.find((e) => e.uid === uidOrItemId) ?? c.inventory.find((e) => e.itemId === uidOrItemId);
    if (!entry) { p.send({ t: 'error', code: 'no_item', message: 'You do not have that.' }); return; }
    const def = this.game.itemDef(entry.itemId);
    if (!def || def.kind !== 'consumable') { p.send({ t: 'error', code: 'not_usable', message: 'That cannot be used.' }); return; }
    if (!p.alive) return;
    const now = this.game.now();
    const cdKey = `item:${def.id}`;
    if ((p.cooldowns.get(cdKey) ?? 0) > now) return;
    p.cooldowns.set(cdKey, now + 250);
    if (def.id === 'scroll_return') {
      this.take(c, entry.uid, 1);
      this.patchInventory(p);
      this.game.teleportTown(p);
      return;
    }
    const eff = def.effect ?? {};
    if (eff.hp) p.hp = Math.min(c.derived.maxHp, c.hp + eff.hp);
    if (eff.mp) p.addMp(eff.mp);
    if (eff.buff) {
      const key = `item:${def.id}:${eff.buff.stat}`;
      p.buffs = p.buffs.filter((b) => b.key !== key);
      p.buffs.push({ stat: eff.buff.stat, pct: eff.buff.pct, until: now + Math.max(1000, eff.buff.durationMs), key });
      this.game.progression.refresh(c, p);
    }
    this.take(c, entry.uid, 1);
    p.send({ t: 'selfPatch', patch: { hp: c.hp, mp: c.mp, inventory: c.inventory } });
    if (eff.hp) this.game.mapOf(p)?.pushDamage({ targetId: p.id, sourceId: p.id, amount: eff.hp, crit: false, element: 'none', heal: true, x: p.x, y: p.y - p.h });
  }

  // ---- equipment ------------------------------------------------------------------
  equip(p: Player, uid: string): void {
    const c = p.char;
    const entry = c.inventory.find((e) => e.uid === uid);
    const def = entry && this.game.itemDef(entry.itemId);
    if (!entry || !def || def.kind !== 'equip' || !def.slot) { p.send({ t: 'error', code: 'not_equip', message: 'That cannot be equipped.' }); return; }
    if (c.level < def.levelReq) { p.send({ t: 'error', code: 'level', message: `Requires level ${def.levelReq}.` }); return; }
    if (def.rankReq && RANK_INDEX[c.rank] < RANK_INDEX[def.rankReq]) { p.send({ t: 'error', code: 'rank', message: `Only rank ${def.rankReq} and above may wear this.` }); return; }
    const slot = def.slot;
    c.inventory = c.inventory.filter((e) => e.uid !== uid);
    const prev = c.equipment[slot];
    if (prev) c.inventory.push(prev);
    c.equipment[slot] = { ...entry, qty: 1 };
    this.game.progression.refresh(c, p);
    this.patchInventory(p);
  }

  unequip(p: Player, slot: string): void {
    const c = p.char;
    if (!SLOTS.includes(slot as ItemSlot)) return;
    const cur = c.equipment[slot as ItemSlot];
    if (!cur) return;
    if (c.inventory.length >= INVENTORY_SLOTS) { p.send({ t: 'error', code: 'full', message: 'Your bag is full.' }); return; }
    delete c.equipment[slot as ItemSlot];
    c.inventory.push(cur);
    this.game.progression.refresh(c, p);
    this.patchInventory(p);
  }

  // ---- shops ---------------------------------------------------------------------
  shopFor(p: Player, npcId: string) {
    const mapDef = this.game.mapOf(p)?.map;
    const npc = mapDef?.npcs.find((n) => n.id === npcId);
    if (!mapDef || !npc || npc.role !== 'shop') return null;
    if (Math.abs(npc.x - p.x) > 220 || Math.abs(npc.y - p.y) > 160) return null;
    return { npc, shop: this.game.adapters.shops.resolve(npc, mapDef, (id) => this.game.itemDef(id)) };
  }

  buy(p: Player, npcId: string, itemId: string, qtyRaw: number): void {
    const c = p.char;
    const found = this.shopFor(p, npcId);
    if (!found) { p.send({ t: 'error', code: 'shop', message: 'There is no shop here.' }); return; }
    const { shop } = found;
    if (shop.rankReq && RANK_INDEX[c.rank] < RANK_INDEX[shop.rankReq]) { p.send({ t: 'error', code: 'rank', message: `This shop serves rank ${shop.rankReq} and above.` }); return; }
    const def = shop.items.find((i) => i.id === itemId);
    if (!def) { p.send({ t: 'error', code: 'shop_item', message: 'Not sold here.' }); return; }
    if (def.rankReq && RANK_INDEX[c.rank] < RANK_INDEX[def.rankReq]) { p.send({ t: 'error', code: 'rank', message: `Only rank ${def.rankReq} and above may buy this.` }); return; }
    const qty = Math.max(1, Math.min(def.kind === 'equip' ? 1 : 999, Math.floor(qtyRaw) || 1));
    const price = this.game.adapters.shops.buyPrice(def, c.rank) * qty;
    if (c.glyph < price) { p.send({ t: 'error', code: 'glyph', message: 'Not enough Glyph.' }); return; }
    if (!this.give(c, def.id, qty)) { p.send({ t: 'error', code: 'full', message: 'Your bag is full.' }); return; }
    c.glyph -= price;
    this.patchInventory(p);
    p.send({ t: 'notify', kind: 'loot', text: `Bought ${qty}× ${def.name} for ${price} Glyph.` });
  }

  sell(p: Player, uid: string, qtyRaw: number): void {
    const c = p.char;
    const entry = c.inventory.find((e) => e.uid === uid);
    const def = entry && this.game.itemDef(entry.itemId);
    if (!entry || !def) { p.send({ t: 'error', code: 'no_item', message: 'You do not have that.' }); return; }
    if (def.bound) { p.send({ t: 'error', code: 'bound', message: 'Bound items cannot be sold.' }); return; }
    const qty = Math.max(1, Math.min(entry.qty, Math.floor(qtyRaw) || 1));
    const gain = this.game.adapters.shops.sellPrice(def) * qty;
    this.take(c, uid, qty);
    c.glyph += gain;
    this.patchInventory(p);
  }
}

export const EQUIP_SLOTS = SLOTS;
