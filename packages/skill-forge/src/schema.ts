// ============================================================================
// The contract the live AI (Fate Director) writes against. Paste this into the
// prompt. The AI invents WHAT a skill is; the forge decides HOW STRONG it is.
// ============================================================================
import { SKILL_CASTS, SKILL_IMPACTS, SKILL_MOTIONS, SKILL_POSES, SKILL_TRAILS } from '@fate/shared';

/** Optional look of a skill. The forge fills whatever is left out from the mechanics and the name's personality. */
export const SKILL_STYLE_JSON_SCHEMA = {
  type: 'object',
  description: 'Optional visual style. Leave out anything you are unsure of.',
  properties: {
    motion: { enum: [...SKILL_MOTIONS], description: 'Path: boomerang (returns), rain (falls from the sky), chain (jumps between foes), beam, orbit, spiral, wave, zigzag, arc (lobbed), erupt (from the ground), stream (breath/spray), blink (teleport), spin, straight.' },
    trail: { enum: [...SKILL_TRAILS] },
    impact: { enum: [...SKILL_IMPACTS] },
    cast: { enum: [...SKILL_CASTS], description: 'Wind-up: charge (gathering), circle/glyph (magic), whirl, flare, stomp, none.' },
    pose: { enum: [...SKILL_POSES], description: 'Caster body animation: kick for kicks, punch for fists, throw for thrown objects, etc.' },
  },
} as const;
export const SKILL_IDEA_JSON_SCHEMA = {
  type: 'array',
  minItems: 1,
  maxItems: 5,
  items: {
    type: 'object',
    required: ['name', 'kind', 'mechanics'],
    properties: {
      name: { type: 'string', maxLength: 32, description: 'Evocative English skill name, may use {Name} for the character name.' },
      fantasy: { type: 'string', maxLength: 140, description: 'One flavor line, in-world voice.' },
      description: { type: 'string', maxLength: 160, description: 'What it does, in plain words. No numbers.' },
      kind: { enum: ['active', 'passive', 'ultimate', 'utility'] },
      mechanics: {
        type: 'array', minItems: 1, maxItems: 3,
        items: {
          type: 'object',
          properties: {
            creates: { type: 'string', description: 'The THING made or thrown (noun): "football", "banana peel", "sapling turret", "pool of hot oil", "wall of thorns", "three shadow doubles".' },
            motion: { type: 'string', description: 'How it moves / what you do (verbs + modifiers): "kicked, curving, fast", "lobbed, splits into seeds", "rains down from the sky", "dashes forward", "slashes in a wide arc", "summons", "transforms into a giant ...".' },
            behavior: { type: 'string', description: 'What it does once it exists: "fights beside you", "shoots seeds at foes", "heals allies", "blocks and guards you", "orbits you", "explodes on contact", "lingers", "surrounds you", "boosts speed and attack".' },
            onHit: { type: 'string', description: 'Status on hit: slip, stun, burn, freeze, chill, shock, poison, bleed, slow, blind, confuse, roots them, knocks them up, silence, weaken. Words like "may"/"always" change the chance.' },
            target: { type: 'string', description: '"self" or "party" for buffs and heals.' },
            element: { enum: ['none', 'fire', 'water', 'earth', 'wind', 'lightning', 'ice', 'light', 'dark', 'nature', 'void', 'metal', 'spirit'] },
          },
        },
      },
      style: SKILL_STYLE_JSON_SCHEMA,
    },
  },
} as const;

export const SKILL_IDEA_SCHEMA = `Return ONLY a JSON array of 1-5 SkillIdea objects:
[{
  "name": string,            // evocative, <= 32 chars, may contain {Name}
  "fantasy": string,         // one flavor line
  "description": string,     // plain words, NO numbers (the game computes numbers)
  "kind": "active" | "passive" | "ultimate" | "utility",
  "mechanics": [             // 1-3 parts; each becomes one effect component
    { "creates"?: string,    // the thing: "football", "banana peel", "sapling turret", "pool of hot oil", "wall of thorns", "shadow doubles"
      "motion"?: string,     // verbs+modifiers: kicked/thrown/fired/lobbed/rains down/dashes/slashes/summons/raises/transforms into; curving, bouncing, piercing, homing, splits into, in a fan, fast, heavy
      "behavior"?: string,   // fights beside you | shoots X at foes | heals allies | guards you | orbits you | explodes on contact | lingers | surrounds you | boosts speed and attack
      "onHit"?: string,      // slip | stun | burn | freeze | chill | shock | poison | bleed | slow | blind | confuse | roots them | knocks them up | silence | weaken ("may" = rare, "always" = certain)
      "target"?: "self" | "party",
      "element"?: "none"|"fire"|"water"|"earth"|"wind"|"lightning"|"ice"|"light"|"dark"|"nature"|"void"|"metal"|"spirit" }
  ],
  "style"?: {                // OPTIONAL look; omit fields you don't care about, the game fills the rest
    "motion"?: ${SKILL_MOTIONS.map((x) => `"${x}"`).join('|')},
    "trail"?: ${SKILL_TRAILS.map((x) => `"${x}"`).join('|')},
    "impact"?: ${SKILL_IMPACTS.map((x) => `"${x}"`).join('|')},
    "cast"?: ${SKILL_CASTS.map((x) => `"${x}"`).join('|')},
    "pose"?: ${SKILL_POSES.map((x) => `"${x}"`).join('|')}
  }
}]
Rules:
- Invent skills from the MEANING of the name (a football star kicks balls, a tree grows fighting saplings, a banana slips enemies on peels).
- Never write numbers, damage, cooldowns or costs: the Skill Forge balances every idea to the character's rank/level Power Budget.
- "passive" ideas become permanent stat bonuses (describe them with words like speed, attack, defense, crit, regeneration, lifesteal, mana, jump).
- "ultimate" only when the request says the character may receive one.
- Keep it playable in a 2D side-scroller: things are thrown, kicked, summoned, raised, dashed through, or fill an area.
- Make every skill FEEL different: vary the delivery (a hammer that returns = boomerang, bolts from the sky = rain, lightning that jumps = chain, a charged palm wave = beam, sparks circling you = orbit, a kick = pose kick). Two skills of one character should not share the same motion.`;
