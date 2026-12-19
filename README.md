# Fate

**Your name is your destiny.** Fate is a 2D side-scrolling pixel MMORPG in the spirit of
MapleStory — platforms, ropes, portals, mobs, parties, clans, job advancements — with one
twist: the unique English name you choose decides everything.

- **Rank E–S.** The world reads your name once, when you seal it, and reveals your rank in a short
  ceremony. Classic names with aura rank high (Messi, Zeus → S; Banana → A); gibberish ranks low
  (Xqzzt → E). The hierarchy is strict: a better name means better stats, damage, skills, slots and
  zones, and nothing lets a weak rank topple a strong one.
- **Skills come from what your name means.** There is no fixed skill tree. At each job advancement
  (levels 10/30/60/100/150) the Skill Forge invents skills from your name, job and deeds — Messi kicks
  curving footballs, Tree grows saplings that fight for him, Banana slips enemies on peels — and
  balances them only by your rank's Power Budget.
- **Advancement review.** Each advancement scores your play (quests, survival, clan, bosses, pace,
  economy, PvP) and can move you one rank up or down. Paths you have not tried yet (no clan, no boss,
  no trades, no duels) are left out of the score: they can shield you but never lift you. The first
  advancement never demotes.
- **A live AI director.** With an Anthropic API key, Claude judges unknown names, ideates skills,
  directs world events (Luffy + Naruto on one map → *Clash of Legends*), writes name quests and NPC
  lines. Everything it says is JSON, validated and clamped by game code. Without a key, procedural
  generators do the same jobs and the game is fully playable offline.
- **Nothing is blocked except pornographic names.** First come, first served. Real staff carry a
  verified ✓ badge so nobody can impersonate them.

## Requirements

- Node.js **20+** (22 recommended) and npm 10+
- A modern browser (Chrome, Edge, Firefox, Safari)

## Install

```bash
npm install
```

## Run

```bash
npm run dev            # server (:2567) + client (:5173) together, dev commands on
```

Then open <http://localhost:5173>. Or run the two halves in separate terminals:

```bash
FATE_DEV=1 PORT=2567 npm run dev:server   # authoritative game server, websocket at /ws
npm run dev:client                        # Vite dev server on :5173 (proxies /ws to :2567)
```

Production build of the client (outputs `packages/client/dist`):

```bash
npm run build
```

### Environment variables

| Variable | Default | Effect |
|---|---|---|
| `PORT` | `2567` | Game server port (websocket path `/ws`). |
| `FATE_DATA_DIR` | `./data` | Where accounts, characters and the AI cache are saved. |
| `FATE_DEV` | off | `1` enables dev chat commands (`/level 10`, `/tp map`, `/spawn mob n`, `/advance`, `/item id n`, `/glyph n`, `/rank X`, `/heal`, `/where`, `/help`) and relaxed creation limits. `npm run dev` sets it. |
| `FATE_STAFF_TOKENS` | — | Comma-separated account tokens that get the verified staff badge. A player's token is in the browser's `localStorage` under `fate.token`. |
| `ANTHROPIC_API_KEY` | — | Enables the live AI director (Claude). Without it everything is procedural. |
| `FATE_AI_MODEL` | `claude-opus-5-5` | Model for heavier decisions (skill ideation, quests). |
| `FATE_AI_FAST_MODEL` | `claude-haiku-5-5` | Model for quick decisions (name judging, events, NPC lines). |
| `FATE_AI` | on | `off` forces procedural mode even when a key is set. |
| `FATE_AI_BUDGET_PER_MIN` / `FATE_AI_CONCURRENCY` | `40` / `4` | AI rate and concurrency limits. |
| `FATE_SERVER` (client) | `http://localhost:2567` | Where the Vite dev server proxies `/ws`. |

## Controls

| Key | Action |
|---|---|
| ← → | Move |
| ↑ / ↓ | Climb ropes and ladders; **↑ on a portal** enters it; ↓ + Space drops through a platform |
| Space | Jump |
| Z | Basic attack |
| X | Pick up loot |
| 1 … 0 | Hotbar (skills and potions) |
| I / K / J | Inventory / Skills / Character |
| L / P / G | Quests / Party / Clan |
| M / O | World map / Settings |
| Enter | Chat (`/w Name msg` whisper, `/r` reply, `/p` party, `/c` clan, `/world`, `/help`) |
| Esc | Close the top window or dialog |
| Click | Talk to an NPC, inspect a player |

## Visual QA galleries

With the client dev server running:

- <http://localhost:5173/art-gallery.html> — procedural characters, mobs, NPCs, biomes (T7)
- <http://localhost:5173/ui-gallery.html> — every screen and window against a mock store (T8)
- <http://localhost:5173/fx-gallery.html> — skill VFX, damage numbers, moments (T9)

## Tests

```bash
npx vitest run                              # all unit and integration tests
npx tsc --noEmit -p .                       # typecheck (server + shared packages)
(cd packages/client && npx tsc --noEmit -p .)   # typecheck the client
npx tsx packages/server/test/bots.ts        # headless bots: creation, combat, advancement, 50-bot load test
```

## Repository layout

```
packages/
  shared/       Contracts shared by everyone: types, wire protocol, constants (rank tables,
                review thresholds), deterministic physics used by both server and client.
  name-engine/  Name → genome: validation (porn-only block), scoring, rank & power,
                elements, archetype, concept, palette, appearance, omen.
  skill-forge/  Skill invention and balancing: idea compiler (open effect language),
                Power Budget, job titles, advancement review, AI idea schema.
  server/       Authoritative Node server (ws): world sim, maps & mobs, progression,
                inventory, social (chat, party, clan, trade, duel, PvP, bounty), events,
                quests, AI director, persistence. `test/` holds vitest suites and bots.
  client/       Phaser 3 + Vite web client: world scene, prediction, camera (core/),
                procedural pixel art (art/), DOM UI overlay (ui/, styles/),
                VFX & audio (fx/, audio/), plus the three galleries.
scripts/dev.mjs Starts server and client together (`npm run dev`).
docs/spec/      Original design drafts (ARCHITECTURE.md overrides them).
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for binding design decisions, ownership and conventions.
