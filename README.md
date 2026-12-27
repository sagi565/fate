# Godname

**Your name is your destiny.** Godname is a 2D side-scrolling pixel MMORPG in the spirit of
MapleStory — platforms, ropes, portals, mobs, parties, clans, job advancements — with one
twist: the unique English name you choose decides everything.

- **Rank E–S.** The world reads your name once, when you seal it, and reveals your rank in a short
  ceremony. Classic names with aura rank high (Messi, Zeus → S; Banana, Maya → A; BlackDragon → B); gibberish ranks low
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
- **Rank is hard to move, both ways.** Rising through Fate Points takes a long ladder (2,500 FP from E up to
  30,000 FP from A). Falling takes a lasting collapse: a rank survives a Fate debt (300 FP at D up to 1,500 at S)
  before it drops.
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
| `GEMINI_API_KEY` / `GROQ_API_KEY` / `OPENROUTER_API_KEY` | — | Free LLM providers for the live AI director (see [AI (free options)](#ai-free-options)). |
| `FATE_OLLAMA_URL` | — | Local Ollama (`http://127.0.0.1:11434/v1`); setting it enables Ollama. `FATE_OLLAMA_MODEL` / `FATE_OLLAMA_FAST_MODEL` pick models. |
| `ANTHROPIC_API_KEY` | — | Claude (paid). Without any provider everything is procedural. |
| `FATE_AI_PROVIDER` / `FATE_AI_PROVIDERS` | auto | Use one provider, or a comma list in fallback order (default `gemini,groq,openrouter,ollama,anthropic`, only those configured). |
| `FATE_AI_MODEL` / `FATE_AI_FAST_MODEL` / `FATE_AI_BASE_URL` | preset | Override the heavy/fast model and base URL of the **first** provider in the chain. |
| `FATE_AI_<PROVIDER>_RPM` / `_RPD` | preset | Per-model request budgets (e.g. `FATE_AI_GEMINI_RPD=500`), `0` = unlimited. |
| `FATE_AI` | on | `off` makes no AI calls even when a key is set. The world then stays closed (next line). |
| `FATE_NEEDS_AI` | on | There is no game without the AI: with none, or while its quota is out, the world is closed for everybody and opens again by itself (`packages/server/src/ai/health.ts`). `off` is for tests only. |
| `FATE_AI_BUDGET_PER_MIN` / `FATE_AI_CONCURRENCY` | `40` / `4` | AI rate and concurrency limits. |
| `FATE_SERVER` (client) | `http://localhost:2567` | Where the Vite dev server proxies `/ws`. |

## AI (free options)

The AI director (name judging, skill ideas, world events, quests, NPC lines) can run for free.
Every provider is optional; with none the game is fully procedural. Answers are cached (names and
skills persistently), so the same request never spends quota twice.

**Recommended free setup** (no credit card):

1. **Gemini** as primary: create a key at [aistudio.google.com](https://aistudio.google.com/apikey)
   → `GEMINI_API_KEY`. Models: `gemini-4-hydrogen` (heavy) and `gemini-3.5-flash-lite` (fast).
2. **Groq** as backup: free key at [console.groq.com](https://console.groq.com/keys) →
   `GROQ_API_KEY`. Models: `openai/gpt-oss-120b` and `openai/gpt-oss-20b`.

With both keys set the server asks Gemini first; on a rate limit, quota error, outage or bad reply
that model rests (honouring `Retry-After`) and Groq answers instead. If everything fails the
procedural generators take over, so players never wait on the AI.

- **Ollama** (fully local, free, unlimited): good if the host PC has a GPU. Install
  [Ollama](https://ollama.com), `ollama pull gemma4:26b` and `ollama pull gemma4:e4b` (or set
  `FATE_OLLAMA_MODEL` / `FATE_OLLAMA_FAST_MODEL` to models you have, e.g. `qwen3.8:27b` with
  ~20 GB VRAM), then set `FATE_OLLAMA_URL=http://127.0.0.1:11434/v1`.
- **OpenRouter**: `OPENROUTER_API_KEY` uses the `openrouter/free` router (about 50 requests/day free).
- **Anthropic** (optional, paid): `ANTHROPIC_API_KEY` for Claude, used last in the chain by default.
  A Claude Max/Pro chat subscription does not include API usage.

Free-tier caveats: Gemini free-tier prompts and replies may be used by Google to improve its
products (don't send anything private — the director only sends game data). Free limits are small and
change without notice (Groq: 10 requests/minute and 100/day per model as of Dec 2026; Google shows
your current Gemini limits in AI Studio). The built-in per-model budgets keep the server inside
those limits; raise them with `FATE_AI_<PROVIDER>_RPM` / `_RPD` if your account allows more.

Try it: `GEMINI_API_KEY=... npx tsx packages/server/src/ai/try.ts all Messi` prints which provider
answered each call.

## Controls

These are the usual keys. The Key settings window (`\`, the keyboard button, or Settings) moves any action, attack or
usable item to any key; each character's layout is kept on the computer (`packages/client/src/core/keymap.ts`).

| Key | Action |
|---|---|
| ← → | Move |
| ↑ / ↓ | Climb ropes and ladders; **↑ on a portal** enters it; ↓ + Space drops through a platform |
| Space | Jump |
| Z | Basic attack |
| X | Pick up loot (also collected automatically when you walk near it) |
| 1 … 0 | Hotbar (skills and potions) |
| F | Claim a new job, from the level it opens (10, 30, 60, 100, 150); works anywhere |
| I / K / J | Inventory / Skills / Character |
| L / P / G | Quests / Party / Clan |
| M / O | World map / Settings |
| U / V / C | Court of an S / Fated rivals of the week / Fate card to share |
| Y / N | Accept / decline an invitation |
| H | Home, all your names |
| \ | Key settings |
| B | Strike together with a bonded name (both A or S, close to each other) |
| Enter | Chat (`/w Name msg` whisper, `/r` reply, `/p` party, `/c` clan, `/world`, `/help`) |
| Esc | Close the top window or dialog |
| Click | Talk to an NPC, inspect a player |

## Terms of Service

Opened from the title screen (`packages/client/src/ui/screens/terms.ts`). The 18+ rule, the use of AI and what is
sent to Google are stated there and nowhere else in the game. Update it when that changes.

## Names among names

What two names mean to each other is judged by the AI, once per pair that really met, and kept
forever (`packages/server/src/systems/legend/relations.ts`). There is no list of pairs. Without an AI
key the meaning tags of both names decide. `FATE_RELATION_AI_PER_DAY` (default 40) caps those calls.

- **Herald**: the whole server sees the birth of an S name.
- **Bonds**: related names, both A or S, call and answer with B for a joint attack.
- **Fated rivals**: once a week two opposed names are called to a duel in the Fated Ring, on weekend
  evenings (UTC) or as soon as both press Ready. Everybody can watch. It gives honour and Glyph, never Fate Points.
- **Court**: an S calls up to 12 lower ranks. They get a title and protection, the S an army.
- **Fate card**: a picture to share; `packages/client/src/ui/card`.

With `FATE_DEV=1`, `/rivals NameA NameB` starts a fated duel at once.

## Visual QA galleries

With the client dev server running:

- <http://localhost:5173/art-gallery.html> — procedural characters, mobs, NPCs, biomes (T7)
- <http://localhost:5173/ui-gallery.html> — every screen and window against a mock store (T8)
- <http://localhost:5173/fx-gallery.html> — skill VFX, damage numbers, moments (T9)

## Online world

One shared world on an internet server that every copy of the game joins: hosting, deploys, settings
and backups are in [docs/online.md](docs/online.md).

## Desktop app (Windows EXE)

`packages/desktop` wraps the game in an Electron app: one double-click starts a private game
server inside the app and opens the game in a 1280×720 window. The same EXE can also join an
online server.

```bash
npm run desktop      # dev: build the client + desktop bundles, launch Electron (embedded server)
npm run dist:win     # Windows x64: NSIS installer, portable single .exe and a zip → release/
npm run dist:linux   # Linux x64 unpacked build → release/linux-unpacked/
npm -w @fate/desktop run smoke   # headless check of the bundled server (node and Electron-as-node)
```

Outputs in `release/` (gitignored):

| File | What it is |
|---|---|
| `Godname-Setup-<version>-x64.exe` | Installer (per-user, choose folder, desktop + Start-menu shortcuts). |
| `Godname-<version>-portable-x64.exe` | Single self-extracting EXE, no install. |
| `Godname-<version>-win-x64.zip` | The `win-unpacked/` folder zipped (contains `Godname.exe`). |

**How it works.** `packages/desktop/scripts/build.mjs` uses esbuild to compile the whole server
(plus name engine, skill forge, systems and AI director) into one file,
`dist/server/fate-server.mjs`; the packaged app needs neither tsx nor the TypeScript sources. On
launch the Electron main process forks that file with Electron's own Node
(`ELECTRON_RUN_AS_NODE`) on port 2567 of every network interface (see *Playing together at home*
below; `"lan": false` keeps it on a free `127.0.0.1` port), waits for its `ready` message, then loads the
built client from `fate://app/` (a stable origin, so your login token survives restarts) with
`?server=ws://127.0.0.1:<port>/ws` — the websocket override the client already supports in
`src/net/client.ts`. On quit the server saves every character before the app exits.

**Where things live** (Windows: `%APPDATA%\Godname`, Linux: `~/.config/Godname`; the first start copies an older `Fate` folder there and leaves the original alone):

- `data/` — the embedded server's accounts and characters (`FATE_DATA_DIR`).
- `logs/server.log` — server log of the last session.
- `settings.json` — created on first launch:

```json
{
  "serverUrl": "",
  "GEMINI_API_KEY": "",
  "GROQ_API_KEY": "",
  "fullscreen": false
}
```

| Option | Command line | Environment | settings.json |
|---|---|---|---|
| Join another server (`play.example.com`, `ws://10.0.0.5:2567`, `wss://…/ws`). Default: the online world when `packages/desktop/src/online.ts` names one, else the embedded server; `local` = embedded | `--server=<url>` (`--local` forces embedded) | `FATE_SERVER_URL` | `serverUrl` |
| Live AI director in the embedded server ([free options](#ai-free-options)) | — | `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `FATE_OLLAMA_URL`, `FATE_AI_PROVIDER(S)`, `ANTHROPIC_API_KEY` | same names as top-level keys (`anthropicApiKey` still works) |
| Save folder | `--data-dir=<path>` | `FATE_DATA_DIR` | `dataDir` |
| Dev chat commands | `--dev` | `FATE_DEV=1` | `devCommands` |
| Start fullscreen | `--fullscreen` | — | `fullscreen` |
| Keep the embedded server off the home network | `--no-lan` | `FATE_LAN=0` | `"lan": false` |
| Allow F12 developer tools in a packaged build | `--devtools` | `FATE_DEVTOOLS=1` | — |

Precedence: command line > environment > settings.json. Each server gets its own browser storage,
so a local character and an online one never overwrite each other's login. For a key in the
settings file, edit `settings.json` while the game is closed; the environment variable wins if both
are set.

**Playing together at home (LAN).** Every desktop app's own world is open to the home network
on TCP port 2567 (a busy port falls back to a free one) and announces itself with a UDP beacon on
port 2568 (`packages/desktop/src/lan.ts`). The title screen's *Play together at home* card shows
the host PC's name and address; the friend presses *Join a friend's game* and picks the host from
the list of games found on the network, or types its address (`192.168.1.23`, port optional).
Joining saves `serverUrl` and restarts the app; *Back to my own world* clears it. Windows asks
once to allow Godname through the firewall; on a network marked *Public* (or if that prompt was
dismissed) the host presses *Friend can't connect?*, which adds firewall rules after one UAC
prompt.

**Keys.** F11 or Alt+Enter toggles fullscreen (remembered), Ctrl+F5 reloads. The window has no
menu bar, remembers its size and position, and a second launch just focuses the running game.

**Building the installer.** On Windows just run `npm install` then `npm run dist:win`. On Linux
electron-builder needs Wine (32-bit too) for the NSIS installer and portable targets:

```bash
sudo dpkg --add-architecture i386 && sudo apt-get update
sudo apt-get install -y wine64 wine32:i386
mkdir -p "/run/user/$(id -u)"   # Wine 9 aborts with "free(): invalid pointer" without XDG_RUNTIME_DIR
npm run dist:win
```

The app icon (`packages/desktop/build/icon.{svg,png,ico}`) is drawn by
`npm -w @fate/desktop run icon`. Builds are unsigned, so Windows SmartScreen shows "More info →
Run anyway" until a code-signing certificate is configured in `packages/desktop/electron-builder.cjs`.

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
  desktop/      Electron shell: embedded server (one esbuild bundle), window, settings,
                icon and electron-builder packaging (`npm run dist:win`).
scripts/dev.mjs Starts server and client together (`npm run dev`).
docs/spec/      Original design drafts (ARCHITECTURE.md overrides them).
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for binding design decisions, ownership and conventions.
