// NPCs: fill a partial look with role-appropriate defaults (stable per id).
import type { Appearance, NpcDef, Palette } from '@fate/shared';
import { rng, hashStr } from './core/rng';
import { LookInput } from './character/sheet';

const ROLE: Record<NpcDef['role'], Partial<Appearance>> = {
  shop: { outfit: 'apron', weapon: 'none', headwear: 'none' },
  job: { outfit: 'robe', weapon: 'staff', headwear: 'hat' },
  quest: { outfit: 'cloak', weapon: 'book', accessory: 'scarf' },
  storage: { outfit: 'vest', weapon: 'none', accessory: 'belt' },
  clan: { outfit: 'armor', weapon: 'sword', accessory: 'cape' },
  bounty: { outfit: 'cloak', weapon: 'claws', headwear: 'hood', accessory: 'mask' },
  market: { outfit: 'robe', weapon: 'book', headwear: 'hat', accessory: 'necklace' },
  flavor: { outfit: 'jacket', weapon: 'none' },
};

const SKINS = ['#f6d6b8', '#eec39a', '#d8a47a', '#b07a52', '#8a5a3a', '#f2c8a8'];
const HAIRS = ['#2a1e1a', '#5a3a26', '#a86a3a', '#e8c070', '#d0d0d8', '#8a2a2a', '#3a3a5a', '#f0e0c0'];
const CLOTH = ['#4a6aa8', '#a84a4a', '#4a8a5a', '#8a6aa8', '#c89a4a', '#5a5a6a', '#3a7a8a', '#9a5a3a'];

export function npcLook(npc: NpcDef): LookInput {
  const R = rng(hashStr(npc.id + npc.name));
  const role = ROLE[npc.role] ?? ROLE.flavor;
  const look = npc.look ?? {};
  const appearance: Appearance = {
    bodyType: R.pick(['average', 'slim', 'broad', 'small'] as const),
    hairStyle: R.int(0, 11), eyeStyle: R.int(0, 4),
    outfit: 'jacket', headwear: 'none', accessory: 'none', weapon: 'none', auraStyle: 'none',
    ...role,
    ...Object.fromEntries(Object.entries(look).filter(([k, v]) => k !== 'palette' && v !== undefined)),
  } as Appearance;
  const palette: Palette = {
    primary: R.pick(CLOTH), secondary: R.pick(['#e8e0d0', '#3a3240', '#6a5a4a', '#d8c8a8']), accent: R.pick(['#e0b040', '#c04040', '#40a0c0', '#80c060']),
    skin: R.pick(SKINS), hair: R.pick(HAIRS), glow: '#a0d0ff',
    ...(look.palette ?? {}),
  };
  return { appearance, palette, elements: ['none'], rank: 'C', rankPower: 0, flags: ['npc'] };
}
