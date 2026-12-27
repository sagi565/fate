# Fate — architecture, ownership & binding design decisions

Fate is a 2D side-scrolling pixel MMORPG (MapleStory-like, "pixel but not too much", HD-2D lighting)
where the player's unique English name decides rank (E..S), power within rank, look, element,
archetype and skills. Web client (Phaser 3 + Vite + DOM UI overlay) + authoritative Node server (ws).

The full spec (Hebrew) is the Claude Doc "Fate: אפיון משחק". Drafts per chapter: docs/spec/s1..s5.md.
**The drafts are OUTDATED where they conflict with the OVERRIDES below. Overrides win.**

## OVERRIDES (decided by the product owner after the drafts were written)
1. STRICT CLASS HIERARCHY. Better name = better start, stats, damage, skills, slots, zones. No mechanic lets
   weak ranks topple strong ones (no Uprising, no Kingslayer/Rebel, no underdog spoils, no M_rank neutralization
   in PvP/arena). Randomness changes the STYLE of skills, never their power. See constants.ts rank tables.
2. Name score = (0.40 C + 0.30 Aura + 0.15 P + 0.15 Q + J) × 0.85^(words-1). Classicness & aura dominate.
   Names are unique, so classicness = how early players would claim the name (owner, 2026-12-26): timeless first
   names (Maya, David, Fatima) = A, well known ones (Kevin, Ofir, Hiroshi) = B, rarer real names = C, in every
   culture. Two words cap at B (BlackDragon = B), three or more at C. Unlisted words that are short or built like
   a real name land in C/D; only mash and long inventions are E. Lists: name-engine/src/lexicon/names-world.ts.
   Fused names are penalized (StrongGodSun -> C). Dictionary compounds (Moonlight, Ironman) count as 1 word.
   Banana = A (single classic word with aura), BlackBear = B. RP = 0.45P + 0.30A + 0.25·positionInBand.
   S requires score ≥ 82 and C ≥ 85. A: 70–82 (gate C≥60 or A≥75). B 56–70, C 42–56, D 28–42, E < 28.
3. NOTHING is blocked except pornographic names. Celebrities, religion (God, Allah, Jesus...), profanity,
   copyrighted characters, Admin/GM/System/NPC names — all allowed, first come first served. Real staff get a
   verified badge (`staff` flag) so nobody can impersonate them.
4. Rank is revealed IMMEDIATELY after the player confirms the name (a short reveal ceremony). No preview before.
   Anti-reroll: 2 new characters/day/account, deleted names quarantined 30 days.
5. SKILL FORGE: no fixed skill list/tree, "no rules, only budget". At each job advancement skills are invented
   from the MEANING of the name + job + deeds (Messi kicks balls, Tree grows plants that fight for him,
   Banana slips enemies on peels, Naruto throws shuriken then gets clones). Ideas are compiled into the open
   effect language (shared/types.ts EffectComponent) and balanced ONLY by the rank/level Power Budget.
6. ADVANCEMENT REVIEW: at each job advancement (10/30/60/100/150) a Performance Score (quests 25, survival
   20, clan 15, bosses 15, pace 10, economy 10, pvp 5) can promote/demote by one rank (thresholds in constants).
7. LIVE AI (Fate Director): parts of the game are decided by AI DURING play — unknown names, skill ideation,
   world events, quests, NPC lines. Claude via Anthropic API when ANTHROPIC_API_KEY is set, procedural fallback
   otherwise. AI output is JSON, validated and clamped by game code.
8. World events by name combos (Luffy + Naruto on one map -> Clash of Legends, Light + Shadow -> Eclipse...).
9. Extra systems: duels, bounty, vendetta, outlaw, Last Name Standing, Throne Challenge (A vs S 1v1),
   clan wars/siege, name quests, destiny quests, hidden quests, legendary hunts, pets from name, houses by class.

## Packages & ownership (one team per folder — do not edit other teams' folders)
| Folder | Team |
|---|---|
| packages/shared | lead (contracts; additive changes only, tell the lead) |
| packages/name-engine | T1 name engine |
| packages/skill-forge | T2 skill forge + advancement review |
| packages/server/src/{index.ts,core/**,world/**,content/maps*,content/mobs*,persist/**} | T3 server core |
| packages/server/src/systems/social/**, content/items*, content/shops* | T4 social & economy |
| packages/server/src/systems/events/**, systems/quests/**, ai/** | T5 events, quests, AI director |
| packages/client/src/{main.ts,core/**,net/**,state/**}, index.html, vite.config.ts | T6 client core |
| packages/client/src/art/** | T7 procedural pixel art |
| packages/client/src/ui/**, src/styles/** | T8 UI/UX |
| packages/client/src/fx/**, src/audio/** | T9 VFX & audio |
| packages/desktop (Electron shell, server bundle, Windows packaging) | desktop/release |
| everything (wave 2) | T10 integration & QA |

Contracts: packages/shared/src/*.ts, packages/server/src/core/system.ts, packages/client/src/contracts.ts.

## Rules for every team
- TypeScript strict. No `any` leaks across contracts.
- Do NOT run `npm install` (shared lockfile). Need a dep? Append it to NEEDED_DEPS.md with the reason.
  Already installed: phaser, vite, ws, @anthropic-ai/sdk, vitest, tsx, playwright (use executablePath
  /usr/bin/google-chrome), @fontsource/pixelify-sans, @fontsource/silkscreen, @fontsource/vt323.
- Do NOT git commit. Do not delete files you don't own.
- Tests: packages/<pkg>/test/*.test.ts, run with `npx vitest run packages/<pkg>`.
- Typecheck: `npx tsc -p tsconfig.json --noEmit 2>&1 | grep <your folder>` (others' WIP errors are not yours).
- Quality bar: perfectionist. Beautiful, readable code; game feel and visuals matter more than feature count.

## Cross-team conventions
- **Shared physics**: T3 writes `packages/shared/src/physics.ts` (`stepPlayer(state, input, map, dtMs)` + collision helpers)
  and exports it from shared/index.ts. Server sim and client prediction (T6) MUST use the same function.
- **Item ids** (T4 defines them in server/src/content/items.ts; T3 map NPC shops reference them):
  potions `potion_hp_s|m|l`, `potion_mp_s|m|l`, `elixir`, `scroll_return`;
  weapons `wpn_<weapon>_t1..t5` for weapon ∈ Appearance.weapon (except 'none');
  armor `arm_<slot>_t1..t5` for slot ∈ ItemSlot except weapon; materials `mat_*`; cosmetics `cos_*`.
- **System factories** (T3 loads them; must exist as default-safe):
  `systems/social/index.ts` → `createSocialSystem`, `systems/events/index.ts` → `createEventsSystem`,
  `systems/quests/index.ts` → `createQuestsSystem`, `ai/index.ts` → `createAiDirector(): AiDirector`.
- **Skill forge with AI**: T2 exports `forgeJob(input, ideas?: SkillIdea[])`; T3 asks `ctx.ai.ideateSkills(input)`
  first (with timeout) and passes the ideas; null → procedural.
- **Server port** 2567, websocket path `/ws`. Vite dev server 5173 proxies `/ws`.
- **Client keys** (defaults; players can move them, so read `core/keymap.ts` and never compare `e.key` for a game action): arrows move/climb, Space jump, Z basic attack, X pickup, Up on portal = enter,
  1..0 hotbar, I inventory, K skills, J stats, L quests, P party, G clan, M map, Enter chat, Esc close.
- UI language: English (names are English). Fonts: Pixelify Sans (UI), Silkscreen (numbers/labels), VT323 (chat).
- Galleries for visual QA (screenshot with Playwright + /usr/bin/google-chrome, view PNGs with the Read tool):
  `packages/client/art-gallery.html` (T7), `ui-gallery.html` (T8, mock store), `fx-gallery.html` (T9).
