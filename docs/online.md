# The online world

One server on the internet holds the one shared world. Every copy of the game (EXE or browser)
connects to it, so names are unique across all players and the world runs when no player's PC does.

| Piece | Where |
|---|---|
| Server + web client in one image | `Dockerfile` (checked end to end by `scripts/check-image.mjs`) |
| Hosting | Fly.io, `fly.toml`: one machine, one 1 GB volume at `/data` |
| Address the EXE joins by default | `packages/desktop/src/online.ts` (`ONLINE_SERVER`; empty = each PC runs its own world) |
| Saves | SQLite, `/data/fate.db`; a dated copy every day in `/data/backups` (7 kept) + Fly's daily volume snapshots |
| Tests, image check, deploy | `.github/workflows/online.yml` |

**It sleeps.** After `FATE_SLEEP_AFTER_MIN` minutes with nobody connected, no AI answer on its way and no clan war (`GameSystem.keepsAwake`), the server
saves and exits, and Fly starts it again for the next visitor (some seconds). Anything that depends on time must
compare clock times (`ctx.now()`), never count ticks, and must cope with a gap. The client lets go of the server after
ten untouched minutes outside the world; inside the world it stays.

**One machine only.** The world lives in the server's memory; a second machine would be a second world.
Grow by giving the machine more CPU/memory, not by adding machines.

## First deploy

```bash
fly auth login
fly apps create godname            # another free name? change `app` in fly.toml too
fly volumes create fate_data --region fra --size 1 --yes
fly secrets set GEMINI_API_KEY=...     # optional live AI; stays on the server only
fly deploy --ha=false
```

Then set `ONLINE_SERVER` to `<app>.fly.dev`, build the EXE once, and give it to players. From then on the
EXE takes the newest game client from the server at every start, so most updates need no new EXE (only
changes to `packages/desktop` do).

Automatic deploys on every push to main (this also does the first deploy by itself, given an
organization token): `fly tokens create org` → repository secret `FLY_API_TOKEN`,
and repository variable `FLY_DEPLOY=1`. A deploy disconnects players for a few seconds; the game saves
everyone, reconnects by itself and loads the new client.

## Server settings (environment)

| Variable | Online value | Meaning |
|---|---|---|
| `FATE_STORE` | `sqlite` | `json` is the home-server default |
| `FATE_CLIENT_IP_HEADER` | `fly-client-ip` | header in which the proxy reports the visitor's address; unset = use the socket |
| `FATE_NAMES_PER_DAY` | 60 | new characters in the whole world per day, counted from midnight Pacific, when the free Gemini quota renews; `0` or unset = no limit. Raise it with a paid key |
| `FATE_MAX_CONN_PER_IP` | 100 | open connections per address |
| `FATE_AI_EUROPE` | unset | `on` uses the AI for everybody. Set it only with a paid Gemini key: Google does not allow the free one for players in the EU/EEA, the UK and Switzerland, so they cannot create characters, and the ones they have play by the game's own rules (`packages/server/src/net/europe.ts`, list rebuilt by `scripts/make-europe-ranges.mjs`) |
| `FATE_DEV` | `0` | never `1` online: it enables cheat commands for everyone |

Built-in limits per address: 60 new names an hour, 10 login-code tries in 10 minutes.

## Playing from another computer

Settings → Account → *Get a login code*; on the other computer, title screen → *I have a login code*.
Only a hash of the code is stored, and a new code replaces the old one.

## Load

`npx tsx packages/server/test/load.ts <players> <seconds> <maps>` prints CPU, tick time and bandwidth.
