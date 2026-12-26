// ============================================================================
// Mock domain data for the UI gallery & development (no server needed).
// ============================================================================
import type {
  CharacterState, ItemDef, MapDef, NameGenome, PartyState, ClanState, QuestState, SkillDef, Rank, Element, Archetype,
  WorldEventSnap, AdvancementReview, JobInstance, DeedLedger, Appearance, Palette,
} from '@fate/shared';
import { xpToNext, FP_PROMOTE } from '@fate/shared';
import type { ChatLine } from '../../contracts';

export interface Persona { name: string; rank: Rank; rankPower: number; elements: Element[]; archetype: Archetype; concept: string; omen: string; palette: Palette; appearance: Appearance; temperament: NameGenome['temperament']; flags?: string[] }

export const PERSONAS: Record<string, Persona> = {
  Messi: {
    name: 'Messi', rank: 'S', rankPower: 88, elements: ['wind', 'light'], archetype: 'striker', concept: 'the left foot that bends fate',
    omen: 'A ball rolls toward you from nowhere, and stops at your feet.', temperament: 'playful',
    palette: { primary: '#4fa3e0', secondary: '#f2f2f2', accent: '#ffd84a', skin: '#e8b98f', hair: '#4a2e1c', glow: '#bfe6ff' },
    appearance: { bodyType: 'small', hairStyle: 4, eyeStyle: 2, outfit: 'jersey', headwear: 'none', accessory: 'none', weapon: 'ball', auraStyle: 'sparks' },
  },
  Banana: {
    name: 'Banana', rank: 'A', rankPower: 61, elements: ['nature'], archetype: 'trickster', concept: 'a peel that topples kings',
    omen: 'Somewhere far away, someone slips.', temperament: 'playful',
    palette: { primary: '#f2d14b', secondary: '#7a5a20', accent: '#6fd466', skin: '#f0c8a0', hair: '#e8c040', glow: '#fff2a0' },
    appearance: { bodyType: 'slim', hairStyle: 7, eyeStyle: 0, outfit: 'vest', headwear: 'leaves', accessory: 'scarf', weapon: 'claws', auraStyle: 'leaves' },
  },
  BlackBear: {
    name: 'BlackBear', rank: 'B', rankPower: 44, elements: ['earth', 'dark'], archetype: 'beast', concept: 'the quiet weight of the forest',
    omen: 'The trees go silent when you pass.', temperament: 'wild',
    palette: { primary: '#3a3036', secondary: '#7a5a40', accent: '#c08a4a', skin: '#c89a78', hair: '#1a1416', glow: '#a07050' },
    appearance: { bodyType: 'broad', hairStyle: 9, eyeStyle: 3, outfit: 'fur', headwear: 'ears', accessory: 'belt', weapon: 'claws', auraStyle: 'shadow' },
  },
  Tree: {
    name: 'Tree', rank: 'C', rankPower: 52, elements: ['nature', 'earth'], archetype: 'summoner', concept: 'roots older than kingdoms',
    omen: 'Moss grows where your shadow rests.', temperament: 'serene',
    palette: { primary: '#4f8a3a', secondary: '#6b4a2a', accent: '#a6e08f', skin: '#d8b090', hair: '#3a6a2a', glow: '#c0ffb0' },
    appearance: { bodyType: 'average', hairStyle: 1, eyeStyle: 1, outfit: 'robe', headwear: 'leaves', accessory: 'none', weapon: 'staff', auraStyle: 'leaves' },
  },
  Kevin: {
    name: 'Kevin', rank: 'D', rankPower: 37, elements: ['none'], archetype: 'ordinary', concept: 'a neighbor everyone trusts',
    omen: 'Somebody, somewhere, remembers your birthday.', temperament: 'serene',
    palette: { primary: '#6a7a8a', secondary: '#3a4450', accent: '#e0c070', skin: '#f0c8a0', hair: '#6a4a2a', glow: '#ffffff' },
    appearance: { bodyType: 'average', hairStyle: 3, eyeStyle: 1, outfit: 'jacket', headwear: 'none', accessory: 'none', weapon: 'sword', auraStyle: 'none' },
  },
  Qzxv: {
    name: 'Qzxv', rank: 'E', rankPower: 12, elements: ['void'], archetype: 'glitch', concept: 'a word the world forgot to finish',
    omen: 'The air around you flickers, as if unsure you exist.', temperament: 'mysterious',
    palette: { primary: '#5a5a6a', secondary: '#2a2a34', accent: '#d04aff', skin: '#c8c0c8', hair: '#3a3a44', glow: '#e0a0ff' },
    appearance: { bodyType: 'slim', hairStyle: 11, eyeStyle: 5, outfit: 'cloak', headwear: 'hood', accessory: 'mask', weapon: 'book', auraStyle: 'motes' },
  },
};

export const ITEMS: ItemDef[] = [
  { id: 'potion_hp_s', name: 'Red Tonic', kind: 'consumable', rarity: 'common', levelReq: 1, price: 50, effect: { hp: 150 }, icon: 'potion_hp', description: 'Tastes like cherries and courage.', stack: 100 },
  { id: 'potion_hp_m', name: 'Crimson Draught', kind: 'consumable', rarity: 'uncommon', levelReq: 20, price: 180, effect: { hp: 600 }, icon: 'potion_hp', description: 'A heavy red that warms the bones.', stack: 100 },
  { id: 'potion_mp_s', name: 'Blue Tonic', kind: 'consumable', rarity: 'common', levelReq: 1, price: 60, effect: { mp: 100 }, icon: 'potion_mp', description: 'Clears the mind like rain.', stack: 100 },
  { id: 'elixir', name: 'Elixir of Fate', kind: 'consumable', rarity: 'epic', levelReq: 30, price: 5000, effect: { hp: 99999, mp: 99999 }, icon: 'elixir', description: 'Brewed from the last tear of a falling star.', stack: 20 },
  { id: 'scroll_return', name: 'Return Scroll', kind: 'consumable', rarity: 'uncommon', levelReq: 1, price: 400, icon: 'scroll', description: 'Carries you home to the nearest town.', stack: 50 },
  { id: 'wpn_ball_t3', name: 'Comet Ball', kind: 'equip', slot: 'weapon', rarity: 'epic', levelReq: 30, rankReq: 'B', price: 48000, stats: { atk: 64, agi: 12, fte: 4 }, icon: 'ball', description: 'Curves on its own when nobody is watching.' },
  { id: 'wpn_sword_t2', name: 'Guildsteel Sword', kind: 'equip', slot: 'weapon', rarity: 'rare', levelReq: 20, price: 12000, stats: { atk: 38, pow: 6 }, icon: 'sword', description: 'Standard issue, sharpened with pride.' },
  { id: 'arm_armor_t3', name: 'Starlit Jersey', kind: 'equip', slot: 'armor', rarity: 'rare', levelReq: 30, price: 15000, stats: { def: 42, hp: 300, agi: 4 }, icon: 'armor', description: 'Number ten, stitched in silver thread.' },
  { id: 'arm_helmet_t2', name: 'Lantern Cap', kind: 'equip', slot: 'helmet', rarity: 'uncommon', levelReq: 15, price: 3000, stats: { def: 12, mnd: 3 }, icon: 'helmet', description: 'Glows faintly near hidden doors.' },
  { id: 'arm_boots_t4', name: 'Boots of the Long Run', kind: 'equip', slot: 'boots', rarity: 'legendary', levelReq: 40, rankReq: 'A', price: 220000, stats: { def: 30, agi: 22 }, icon: 'boots', description: 'Never tired. Never caught.' },
  { id: 'arm_gloves_t1', name: 'Rope Wraps', kind: 'equip', slot: 'gloves', rarity: 'common', levelReq: 1, price: 400, stats: { def: 3, pow: 1 }, icon: 'gloves', description: 'Simple, honest, scratchy.' },
  { id: 'arm_accessory_t3', name: 'Captain\'s Band', kind: 'equip', slot: 'accessory', rarity: 'epic', levelReq: 30, price: 64000, stats: { fte: 10, hp: 200 }, icon: 'gem', description: 'Others follow whoever wears it.' },
  { id: 'mat_slime_jelly', name: 'Slime Jelly', kind: 'material', rarity: 'common', levelReq: 1, price: 8, icon: 'gem', description: 'Wobbles. Smells faintly of mint.', stack: 999 },
  { id: 'mat_star_shard', name: 'Star Shard', kind: 'material', rarity: 'rare', levelReq: 1, price: 900, icon: 'gem', description: 'Still warm from the sky.', stack: 999 },
  { id: 'cos_crown_paper', name: 'Paper Crown', kind: 'cosmetic', slot: 'helmet', rarity: 'uncommon', levelReq: 1, price: 2500, icon: 'crown', look: { slot: 'head', headwear: 'crown', headVariant: 'spiked' }, description: 'A king of nothing, and proud of it.' },
];
export const ITEM_DEFS: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

const vis = (primary: string, secondary: string, glow: string, particle: SkillDef['visual']['particle'], sfx: SkillDef['visual']['sfx']): SkillDef['visual'] => ({ primary, secondary, glow, particle, sfx });

export function skillsFor(name: string): SkillDef[] {
  const base = (i: number, s: Partial<SkillDef> & Pick<SkillDef, 'name' | 'components' | 'visual'>): SkillDef => ({
    id: `${name.toLowerCase()}:j2:s${i}`, description: '', fantasy: '', kind: 'active', tier: 'signature', rarity: 'rare', element: 'wind', jobIndex: 2,
    level: 8, cooldownMs: 6000, mpCost: 24, castMs: 0, budget: 100, cost: 96, ...s,
  });
  if (name === 'Tree') return [
    base(1, { name: 'Sapling Sentinels', element: 'nature', rarity: 'epic', kind: 'active', description: 'Plant two saplings that shoot seeds at nearby foes.', fantasy: 'Every forest began as one stubborn seed.', mpCost: 40, cooldownMs: 14000, components: [{ type: 'summon', visual: 'plant', count: 2, durationMs: 15000, behavior: 'shooter', hpPct: 30, powerPct: 60, actionMs: 900, attackVisual: 'seed' }], visual: vis('#5fd068', '#a6e08f', '#c0ffb0', 'leaves', 'grow') }),
    base(2, { name: 'Bramble Wall', element: 'nature', rarity: 'rare', kind: 'utility', description: 'Raise a thorned wall that wounds whatever touches it.', fantasy: 'The forest says no.', components: [{ type: 'terrain', visual: 'vine', shape: 'wall', width: 32, durationMs: 8000, damagePct: 40 }], visual: vis('#4f8a3a', '#a6e08f', '#c0ffb0', 'leaves', 'grow') }),
    base(3, { name: 'Elder Grove', element: 'nature', rarity: 'legendary', kind: 'ultimate', tier: 'awakened', description: 'An ancient tree erupts, healing allies within its shade.', fantasy: 'Roots older than kingdoms remember.', mpCost: 120, cooldownMs: 90000, components: [{ type: 'summon', visual: 'tree', count: 1, durationMs: 20000, behavior: 'healer', hpPct: 80, powerPct: 6, actionMs: 1000 }, { type: 'zone', visual: 'leaf', radius: 120, durationMs: 20000, tickMs: 1000, damagePct: 0, healPct: 3, slowPct: 0, placement: 'self' }], visual: vis('#3a6a2a', '#c0ffb0', '#e8ffe0', 'leaves', 'grow') }),
  ];
  return [
    base(1, { name: 'Free Kick', element: 'wind', rarity: 'epic', description: 'A curling shot that bends around the first enemy it meets.', fantasy: 'The wall jumps. The ball does not care.', key: '1', components: [{ type: 'projectile', visual: 'ball', speed: 520, count: 1, spreadDeg: 0, pierce: 2, bounce: 0, homing: 0.1, gravity: 0, curve: 90, lifetimeMs: 1600, size: 1.2, damagePct: 240 }], visual: vis('#f2f2f2', '#4fa3e0', '#bfe6ff', 'sparks', 'kick') }),
    base(2, { name: 'Nutmeg Dash', element: 'wind', rarity: 'rare', kind: 'utility', description: 'Slip straight through enemies, untouchable for a breath.', fantasy: 'Between their legs and gone.', cooldownMs: 4000, mpCost: 12, key: '2', components: [{ type: 'dash', visual: 'ball', distance: 140, iframesMs: 300, damagePct: 80, passThrough: true, onHit: [{ status: 'slow', durationMs: 1500, chance: 1 }] }], visual: vis('#bfe6ff', '#4fa3e0', '#ffffff', 'motes', 'whoosh') }),
    base(3, { name: 'Captain\'s Armband', element: 'light', rarity: 'rare', kind: 'active', description: 'Rally the party: attack and speed up.', fantasy: 'They play better when you are on the pitch.', cooldownMs: 30000, mpCost: 40, key: '3', components: [{ type: 'buff', target: 'party', stat: 'atk', pct: 15, durationMs: 20000 }, { type: 'buff', target: 'party', stat: 'speed', pct: 10, durationMs: 20000 }], visual: vis('#ffd84a', '#ffffff', '#fff6c8', 'stars', 'chime') }),
    base(4, { name: 'Golden Hat-trick', element: 'light', rarity: 'legendary', kind: 'ultimate', tier: 'awakened', description: 'Three blazing balls that split into sparks on impact.', fantasy: 'Three times, and the crowd forgets to breathe.', cooldownMs: 75000, mpCost: 160, castMs: 600, key: '4', components: [{ type: 'projectile', visual: 'ball', speed: 600, count: 3, spreadDeg: 14, pierce: 1, bounce: 1, homing: 0.4, gravity: 0, curve: 30, lifetimeMs: 1800, size: 1.5, damagePct: 420, splitOnHit: 3, onHit: [{ status: 'burn', durationMs: 3000, chance: 0.5 }] }], visual: vis('#ffd84a', '#ff8a3d', '#fff6c8', 'embers', 'boom') }),
    base(5, { name: 'Dribble Rhythm', element: 'wind', rarity: 'uncommon', kind: 'passive', description: 'Each hit raises move speed briefly, stacking 5 times.', fantasy: 'Feet faster than thought.', mpCost: 0, cooldownMs: 0, components: [{ type: 'buff', target: 'self', stat: 'speed', pct: 3, durationMs: 3000 }], visual: vis('#7fe0b0', '#ffffff', '#bfffe0', 'motes', 'whoosh') }),
    base(6, { name: 'Header', element: 'wind', rarity: 'common', kind: 'active', description: 'A quick leaping header that knocks enemies up.', fantasy: 'Sometimes the head is the best foot.', cooldownMs: 2500, mpCost: 8, key: '5', components: [{ type: 'melee', visual: 'ball', range: 40, width: 30, hits: 1, damagePct: 140, knockback: 120, lunge: 0, onHit: [{ status: 'knockup', durationMs: 600, chance: 1 }] }], visual: vis('#ffffff', '#4fa3e0', '#bfe6ff', 'sparks', 'thud') }),
  ];
}

const ledger = (): DeedLedger => {
  const z = { kills: 0, bossKills: 0, bossKillsAboveLevel: 0, deaths: 0, questsDone: 0, hardQuestsDone: 0, damageDealt: 0, healingDone: 0, partiesJoined: 0, partyTimeSec: 0, tradesDone: 0, itemsCrafted: 0, pvpWins: 0, pvpLosses: 0, playTimeSec: 0, nightPlaySec: 0, meleeHits: 0, rangedHits: 0, magicHits: 0, glyphEarned: 0, helpedLowerRank: 0 };
  return { ...z, mapsVisited: ['meadow'], sinceAdvance: { ...z, mapsVisited: 1, levelsGained: 0, clanRankValue: 0 } };
};

export function genomeFor(p: Persona): NameGenome {
  return {
    canonical: p.name.toLowerCase(), display: p.name, algoVersion: 'v2', birthRank: p.rank, rankPower: p.rankPower,
    scores: { C: 90, A: 88, P: 70, Q: 80, J: 2, words: 1, fusion: 1, score: 84 }, conceptTier: 3, elements: p.elements, archetype: p.archetype,
    tags: [], concept: p.concept, temperament: p.temperament, palette: p.palette, appearance: p.appearance, flags: p.flags ?? [], seed: 'a1b2c3d4e5f60718',
  };
}

export function jobFor(p: Persona, index = 2): JobInstance {
  const titles: Record<string, string[]> = {
    Messi: ['Novice', 'Street Striker', 'Pitch Virtuoso', 'Maestro of the Curve', 'Living Legend', 'The Left Foot of God'],
    Tree: ['Novice', 'Sproutcaller', 'Grovewarden', 'Elder of Roots', 'Worldtree Avatar', 'The First Forest'],
  };
  const t = titles[p.name] ?? ['Novice', `${p.archetype === 'ordinary' ? 'Wanderer' : 'Adept'}`, 'Journeyman', 'Veteran', 'Master', 'Paragon'];
  return { index, title: t[index], family: p.rank === 'S' ? 'sovereign' : p.rank === 'A' ? 'noble' : p.rank === 'B' ? 'knight' : p.rank === 'C' ? 'guild' : 'common', rankAtAdvancement: p.rank, level: [1, 10, 30, 60, 100, 150][index], skillIds: [], flavor: 'The crowd is the wind beneath every shot.', seed: 'feed' };
}

export function characterFor(name: keyof typeof PERSONAS | string, level = 37): CharacterState {
  const p = PERSONAS[name] ?? PERSONAS.Messi;
  const skills = skillsFor(p.name);
  const job = jobFor(p, 2);
  job.skillIds = skills.map((s) => s.id);
  return {
    id: 'me', genome: genomeFor(p), level, xp: Math.round(xpToNext(level) * 0.62), xpToNext: xpToNext(level),
    rank: p.rank, fatePoints: p.rank === 'S' ? 4200 : Math.round(FP_PROMOTE[p.rank] * 0.64), fpToPromote: p.rank === 'S' ? 0 : FP_PROMOTE[p.rank],
    stats: { pow: 48, agi: 96, mnd: 30, vit: 41, fte: 22 }, freeStatPoints: 5,
    derived: { maxHp: 4820, maxMp: 1260, atk: 612, matk: 214, def: 188, critChance: 0.23, critMult: 1.85, moveSpeed: 168, jumpPower: 505 },
    hp: 3120, mp: 410, glyph: 1_284_550, job, jobHistory: [jobFor(p, 0), jobFor(p, 1)], skills,
    hotbar: [skills[0]?.id ?? null, skills[1]?.id ?? null, skills[2]?.id ?? null, skills[3]?.id ?? null, skills[5]?.id ?? null, null, 'potion_hp_m', 'potion_mp_s', null, 'scroll_return'],
    inventory: [
      { itemId: 'potion_hp_m', qty: 64, uid: 'u1' }, { itemId: 'potion_mp_s', qty: 120, uid: 'u2' }, { itemId: 'elixir', qty: 3, uid: 'u3' },
      { itemId: 'scroll_return', qty: 7, uid: 'u4' }, { itemId: 'wpn_sword_t2', qty: 1, uid: 'u5', enhance: 3 }, { itemId: 'arm_helmet_t2', qty: 1, uid: 'u6' },
      { itemId: 'arm_boots_t4', qty: 1, uid: 'u7' }, { itemId: 'mat_slime_jelly', qty: 212, uid: 'u8' }, { itemId: 'mat_star_shard', qty: 4, uid: 'u9' },
      { itemId: 'cos_crown_paper', qty: 1, uid: 'u10' }, { itemId: 'arm_gloves_t1', qty: 1, uid: 'u11' },
    ],
    wardrobe: { head: { itemId: 'cos_crown_paper', qty: 1, uid: 'w1' } },
    equipment: { weapon: { itemId: 'wpn_ball_t3', qty: 1, uid: 'e1', enhance: 7 }, armor: { itemId: 'arm_armor_t3', qty: 1, uid: 'e2' }, accessory: { itemId: 'arm_accessory_t3', qty: 1, uid: 'e3' } },
    ledger: ledger(), mapId: 'lumen_fields', titles: ['First Blood'], createdAt: Date.now() - 86400e3 * 3,
  };
}

export const MAP: MapDef = {
  id: 'lumen_fields', name: 'Lumen Fields', biome: 'meadow', width: 2400, height: 720, groundY: 640,
  platforms: [
    { x: 0, y: 640, w: 2400, oneWay: false }, { x: 220, y: 520, w: 260, oneWay: true }, { x: 600, y: 440, w: 200, oneWay: true },
    { x: 900, y: 520, w: 320, oneWay: true }, { x: 1300, y: 400, w: 240, oneWay: true }, { x: 1650, y: 500, w: 300, oneWay: true },
    { x: 1950, y: 360, w: 220, oneWay: true }, { x: 420, y: 300, w: 180, oneWay: true }, { x: 1100, y: 260, w: 160, oneWay: true },
  ],
  ropes: [{ x: 700, y1: 440, y2: 640 }, { x: 1400, y1: 400, y2: 640 }],
  portals: [
    { id: 'p1', x: 60, y: 640, toMap: 'hearthvale', toPortal: 'p2', label: 'Hearthvale' },
    { id: 'p2', x: 2340, y: 640, toMap: 'whisperwood', toPortal: 'p1', label: 'Whisperwood' },
    { id: 'p3', x: 2060, y: 360, toMap: 'upper_spire', toPortal: 'p1', label: 'Upper Spire', rankReq: 'A' },
  ],
  npcs: [
    { id: 'npc_mira', name: 'Mira the Grocer', x: 320, y: 640, role: 'shop', shopItems: ['potion_hp_s', 'potion_hp_m', 'potion_mp_s', 'scroll_return', 'elixir', 'wpn_sword_t2', 'arm_helmet_t2'], lines: [], look: { outfit: 'apron', headwear: 'hat' } },
    { id: 'npc_oracle', name: 'The Oracle', x: 1200, y: 640, role: 'job', lines: [], look: { outfit: 'robe', headwear: 'hood' } },
  ],
  spawns: [], pvp: 'none', town: false, music: 'meadow', levelRange: [30, 45],
};

export const PARTY: PartyState = {
  id: 'party1', leaderId: 'me', members: [
    { id: 'me', name: 'Messi', level: 37, rank: 'S', hp: 3120, maxHp: 4820, mapId: 'lumen_fields', online: true },
    { id: 'p2', name: 'Banana', level: 35, rank: 'A', hp: 2600, maxHp: 3100, mapId: 'lumen_fields', online: true },
    { id: 'p3', name: 'Tree', level: 33, rank: 'C', hp: 640, maxHp: 2400, mapId: 'lumen_fields', online: true },
    { id: 'p4', name: 'Kevin', level: 29, rank: 'D', hp: 1800, maxHp: 1800, mapId: 'hearthvale', online: false },
  ],
};

export const CLAN: ClanState = {
  id: 'clan1', name: 'Golden Boots', rank: 'A', level: 7, leaderId: 'me', glyph: 4_820_000, motto: 'We never walk alone.',
  palette: PERSONAS.Messi.palette, members: [
    { id: 'me', name: 'Messi', role: 'founder', rank: 'S', level: 37, online: true },
    { id: 'p2', name: 'Banana', role: 'elder', rank: 'A', level: 35, online: true },
    { id: 'c3', name: 'Thunder', role: 'vanguard', rank: 'A', level: 41, online: false },
    { id: 'p3', name: 'Tree', role: 'member', rank: 'C', level: 33, online: true },
    { id: 'c5', name: 'Lantern', role: 'member', rank: 'B', level: 30, online: true },
    { id: 'p4', name: 'Kevin', role: 'initiate', rank: 'D', level: 29, online: false },
  ],
};

export const QUESTS: QuestState[] = [
  { id: 'q1', title: 'The Ball That Came Home', description: 'A stray ball keeps rolling back to Hearthvale. Follow it and see who keeps kicking it.', kind: 'name', objectives: [{ label: 'Follow the ball', have: 3, need: 5 }, { label: 'Defeat Goal Keepers', have: 12, need: 20 }], rewards: { xp: 42000, glyph: 15000, fp: 120, itemIds: ['arm_accessory_t3'] }, status: 'active' },
  { id: 'q2', title: 'Destiny: Left Foot', description: 'The Oracle says your left foot remembers something your head forgot.', kind: 'destiny', objectives: [{ label: 'Score 100 curving hits', have: 100, need: 100 }], rewards: { xp: 90000, glyph: 40000, fp: 400 }, status: 'complete' },
  { id: 'q3', title: 'Slime Season', description: 'Clear the slime bloom before it reaches the orchard.', kind: 'daily', objectives: [{ label: 'Slime Jelly', have: 18, need: 40 }], rewards: { xp: 8000, glyph: 2500, fp: 30 }, status: 'active' },
  { id: 'q4', title: '???', description: 'Something about the old well feels unfinished.', kind: 'hidden', objectives: [{ label: 'Investigate the well', have: 0, need: 1 }], rewards: { xp: 0, glyph: 0, fp: 0 }, status: 'available' },
];

export const CHAT: ChatLine[] = [
  { channel: 'system', from: 'Fate', text: 'Welcome to Lumen Fields. The wind smells of rain.', time: Date.now() - 90000, system: true },
  { channel: 'world', from: 'Thunder', fromRank: 'A', text: 'LF2M for Ember Hollow boss, need healer', time: Date.now() - 80000 },
  { channel: 'map', from: 'Kevin', fromRank: 'D', text: 'anyone know where the oracle is?', time: Date.now() - 60000 },
  { channel: 'party', from: 'Banana', fromRank: 'A', text: 'omw, slipping through the wolves', time: Date.now() - 40000 },
  { channel: 'clan', from: 'Tree', fromRank: 'C', text: 'planted a grove at the bridge, come heal up', time: Date.now() - 30000 },
  { channel: 'whisper', from: 'Admin', fromRank: 'B', text: 'nice name. first come, first served :)', time: Date.now() - 20000 },
  { channel: 'world', from: 'Qzxv', fromRank: 'E', text: 'is it true E ranks can rise at the next advancement?', time: Date.now() - 10000 },
  { channel: 'system', from: 'Fate', text: 'An omen stirs in Lumen Fields…', time: Date.now() - 5000, system: true },
];

export const EVENT: WorldEventSnap = {
  id: 'ev1', templateId: 'clash_of_legends', title: 'Clash of Legends', description: 'Two icons walk the same field. The sky splits to watch.', tier: 'regional',
  mapId: 'lumen_fields', startsAt: Date.now(), endsAt: Date.now() + 4 * 60000 + 12000, participants: ['me', 'p2'], skyTint: '#ff8a3d', weather: 'storm',
};

export function reviewFor(change: 'up' | 'down' | 'none', before: Rank, after: Rank): AdvancementReview {
  const scores = change === 'up' ? [92, 81, 74, 66, 88, 70, 55] : change === 'down' ? [22, 8, 0, 10, 30, 40, 12] : [64, 58, 40, 35, 60, 52, 20];
  const keys = ['quests', 'survival', 'clan', 'bosses', 'pace', 'economy', 'pvp'] as const;
  const w = [0.25, 0.2, 0.15, 0.15, 0.1, 0.1, 0.05];
  const cats = keys.map((key, i) => ({ key, weight: w[i], score: scores[i], ...(change === 'none' && key === 'pvp' ? { neutral: true } : {}) }));
  const active = cats.filter((c) => !('neutral' in c));
  const perf = Math.round(active.reduce((a, c) => a + c.score * c.weight, 0) / active.reduce((a, c) => a + c.weight, 0));
  return {
    performance: perf, categories: cats, rankBefore: before, rankAfter: after, change,
    reason: change === 'up' ? 'Your deeds outgrew your name. The world takes notice.' : change === 'down' ? 'You fell too often and walked alone. Fate loosens its grip.' : 'Steady hands. Your rank holds.',
  };
}
