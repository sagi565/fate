// ============================================================================
// Chat: map · world · party · clan · whisper · rank hall, plus slash commands.
//
// Fate filters nothing in chat — the only thing the game ever blocks is
// pornographic *names*. What chat does enforce is flood control, and a verified
// staff badge so nobody can impersonate the real staff (names like "Admin" are
// free to take — the badge is not).
// ============================================================================
import { RANK_CLASS_NAME } from '@fate/shared';
import type { C2S, Rank, S2C } from '@fate/shared';
import type { OnlinePlayer } from '../../core/system';
import type { Hub } from './hub';
import { SECOND, fail, notify, systemChat } from './util';

export const CHAT_MAX_LEN = 240;
export const FLOOD_BURST = 6;              // messages allowed in a burst
export const FLOOD_REFILL_MS = 1_500;      // one token back every 1.5s
export const FLOOD_MUTE_MS = 10 * SECOND;  // first offence; doubles per repeat
export const WORLD_COOLDOWN_MS = 8 * SECOND;

export type ChatOut = Extract<S2C, { t: 'chat' }> & { staff?: boolean; to?: string };
type Channel = Extract<C2S, { t: 'chat' }>['channel'] | 'rank';

interface Bucket { tokens: number; at: number; mutedUntil: number; strikes: number; lastWorld: number; lastWhisperFrom?: string }

export class ChatService {
  private buckets = new Map<string, Bucket>();

  constructor(private hub: Hub) {}
  private get ctx() { return this.hub.ctx; }

  private isStaff(p: OnlinePlayer): boolean { return !!this.ctx.snapOf(p.id)?.staff; }

  handle(p: OnlinePlayer, msg: Extract<C2S, { t: 'chat' }>): void {
    const text = String(msg.text ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
    if (!text) return;
    if (text.startsWith('/')) return this.command(p, text);
    this.say(p, msg.channel, text, msg.to);
  }

  /** Flood control: a token bucket per player, escalating mutes. Returns false if blocked. */
  private allow(p: OnlinePlayer, channel: Channel): boolean {
    const now = this.ctx.now();
    let b = this.buckets.get(p.id);
    if (!b) this.buckets.set(p.id, (b = { tokens: FLOOD_BURST, at: now, mutedUntil: 0, strikes: 0, lastWorld: 0 }));
    if (now < b.mutedUntil) {
      fail(this.ctx, p.id, 'chat.muted', `Slow down — you can speak again in ${Math.ceil((b.mutedUntil - now) / 1000)}s.`);
      return false;
    }
    b.tokens = Math.min(FLOOD_BURST, b.tokens + (now - b.at) / FLOOD_REFILL_MS);
    b.at = now;
    if (b.tokens < 1) {
      b.strikes++;
      b.mutedUntil = now + FLOOD_MUTE_MS * 2 ** Math.min(5, b.strikes - 1);
      fail(this.ctx, p.id, 'chat.flood', `You are sending messages too fast. Muted for ${Math.round((b.mutedUntil - now) / 1000)}s.`);
      return false;
    }
    if (channel === 'world' && !this.isStaff(p) && now - b.lastWorld < WORLD_COOLDOWN_MS) {
      fail(this.ctx, p.id, 'chat.world', `World chat cools down for ${Math.ceil((WORLD_COOLDOWN_MS - (now - b.lastWorld)) / 1000)}s.`);
      return false;
    }
    b.tokens -= 1;
    if (channel === 'world') b.lastWorld = now;
    return true;
  }

  private out(p: OnlinePlayer, channel: string, text: string, extra: Partial<ChatOut> = {}): ChatOut {
    const msg: ChatOut = { t: 'chat', channel, from: p.name, fromRank: p.char.rank, text: text.slice(0, CHAT_MAX_LEN), time: this.ctx.now(), ...extra };
    if (this.isStaff(p)) msg.staff = true;
    return msg;
  }

  say(p: OnlinePlayer, channel: Channel, text: string, to?: string): void {
    const { ctx } = this;
    switch (channel) {
      case 'map': {
        if (!this.allow(p, channel)) return;
        ctx.broadcastMap(p.mapId, this.out(p, 'map', text));
        return;
      }
      case 'world': {
        if (!this.allow(p, channel)) return;
        ctx.broadcastAll(this.out(p, 'world', text));
        return;
      }
      case 'party': {
        const party = this.hub.party.partyOf(p.id);
        if (!party) return fail(ctx, p.id, 'chat.party', 'You are not in a party.');
        if (!this.allow(p, channel)) return;
        const msg = this.out(p, 'party', text);
        for (const id of party.members) if (ctx.playerById(id)) ctx.send(id, msg);
        return;
      }
      case 'clan': {
        const clan = this.hub.clan.clanOf(p.id);
        if (!clan) return fail(ctx, p.id, 'chat.clan', 'You are not in a clan.');
        if (!this.allow(p, channel)) return;
        const msg = this.out(p, 'clan', text);
        for (const m of clan.members) if (ctx.playerById(m.id)) ctx.send(m.id, msg);
        return;
      }
      case 'rank': {
        if (!this.allow(p, channel)) return;
        const rank: Rank = p.char.rank;
        const msg = this.out(p, `rank:${rank}`, text);
        for (const o of ctx.players()) if (o.char.rank === rank) ctx.send(o.id, msg);
        return;
      }
      case 'whisper': {
        const target = to ? ctx.playerByName(to) : undefined;
        if (!target) return fail(ctx, p.id, 'chat.whisper', `${to ?? 'That player'} is not online.`);
        if (!this.allow(p, channel)) return;
        ctx.send(target.id, this.out(p, 'whisper', text, { to: target.name }));
        ctx.send(p.id, this.out(p, 'whisper', text, { to: target.name }));
        const tb = this.buckets.get(target.id);
        if (tb) tb.lastWhisperFrom = p.name;
        else this.buckets.set(target.id, { tokens: FLOOD_BURST, at: ctx.now(), mutedUntil: 0, strikes: 0, lastWorld: 0, lastWhisperFrom: p.name });
        return;
      }
    }
  }

  lastWhisperer(p: OnlinePlayer): string | undefined { return this.buckets.get(p.id)?.lastWhisperFrom; }

  onLeave(p: OnlinePlayer): void {
    // keep mute state across quick relogs, drop everything else
    const b = this.buckets.get(p.id);
    if (b && b.mutedUntil <= this.ctx.now()) this.buckets.delete(p.id);
  }

  // ---- slash commands ---------------------------------------------------------------

  command(p: OnlinePlayer, line: string): void {
    const { ctx, hub } = this;
    const [head, ...rest] = line.slice(1).split(/\s+/);
    const cmd = head.toLowerCase();
    const arg = (i: number) => rest[i] ?? '';
    const tail = (from: number) => rest.slice(from).join(' ');
    const need = (n: number, usage: string) => { if (rest.length < n) { fail(ctx, p.id, 'cmd.usage', `Usage: ${usage}`); return false; } return true; };

    switch (cmd) {
      // channels
      case 'w': case 'whisper': case 'tell': case 'msg':
        if (need(2, '/w <name> <message>')) this.say(p, 'whisper', tail(1), arg(0));
        return;
      case 'r': case 'reply': {
        const to = this.lastWhisperer(p);
        if (!to) return fail(ctx, p.id, 'cmd.reply', 'No one has whispered you yet.');
        if (need(1, '/r <message>')) this.say(p, 'whisper', tail(0), to);
        return;
      }
      case 'p': if (need(1, '/p <message>')) this.say(p, 'party', tail(0)); return;
      case 'c': case 'g': if (need(1, '/c <message>')) this.say(p, 'clan', tail(0)); return;
      case 'world': case 'y': case 'shout': if (need(1, '/world <message>')) this.say(p, 'world', tail(0)); return;
      case 'm': case 'map': case 's': case 'say': if (need(1, '/s <message>')) this.say(p, 'map', tail(0)); return;
      case 'rank': case 'hall': if (need(1, '/rank <message>')) this.say(p, 'rank', tail(0)); return;

      // invitations
      case 'accept': case 'yes': {
        const inv = hub.invites.latest(p.id);
        if (!inv) return fail(ctx, p.id, 'cmd.accept', 'Nothing to accept.');
        hub.invites.remove(p.id, inv.key);
        inv.accept();
        return;
      }
      case 'decline': case 'no': {
        const inv = hub.invites.latest(p.id);
        if (!inv) return fail(ctx, p.id, 'cmd.decline', 'Nothing to decline.');
        hub.invites.remove(p.id, inv.key);
        inv.decline?.();
        notify(ctx, p.id, 'Declined.');
        return;
      }

      // party
      case 'invite': if (need(1, '/invite <name>')) hub.party.invite(p, arg(0)); return;
      case 'party': case 'pt': {
        const sub = arg(0).toLowerCase();
        if (sub === 'invite' && need(2, '/party invite <name>')) return hub.party.invite(p, arg(1));
        if (sub === 'leave') return hub.party.leave(p);
        if (sub === 'kick' && need(2, '/party kick <name>')) return hub.party.kickByName(p, arg(1));
        if ((sub === 'leader' || sub === 'lead') && need(2, '/party leader <name>')) return hub.party.setLeader(p, arg(1));
        return systemChat(ctx, p.id, '/party invite|leave|kick|leader <name>');
      }

      // clan
      case 'clan': case 'guild': {
        const sub = arg(0).toLowerCase();
        switch (sub) {
          case 'create': {
            const [name, motto] = tail(1).split('|').map((s) => s.trim());
            if (!name) return fail(ctx, p.id, 'cmd.usage', 'Usage: /clan create <name> | <motto>');
            return hub.clan.create(p, name, motto ?? '');
          }
          case 'invite': if (need(2, '/clan invite <name>')) hub.clan.invite(p, arg(1)); return;
          case 'leave': return hub.clan.leave(p);
          case 'kick': if (need(2, '/clan kick <name>')) hub.clan.kick(p, arg(1)); return;
          case 'promote': case 'role': case 'demote':
            if (need(3, `/clan ${sub} <name> <elder|vanguard|member|initiate>`)) hub.clan.setRole(p, arg(1), arg(2));
            return;
          case 'leader': case 'founder': if (need(2, '/clan leader <name>')) hub.clan.transferFounder(p, arg(1)); return;
          case 'motto': return hub.clan.setMotto(p, tail(1));
          case 'donate': return hub.clan.donate(p, arg(1));
          case 'war': if (need(2, '/clan war <clan name>')) hub.clan.declareWar(p, tail(1)); return;
          case 'disband': return hub.clan.disband(p);
          default: {
            const clan = hub.clan.clanOf(p.id);
            if (clan) {
              systemChat(ctx, p.id, `${clan.name} — clan rank ${hub.clan.rank(clan)}, level ${clan.level}, score ${hub.clan.score(clan).toFixed(1)}, ${clan.members.length}/${hub.clan.capacity(clan)} members.`);
            }
            return systemChat(ctx, p.id, '/clan create|invite|leave|kick|promote|leader|motto|donate|war|disband');
          }
        }
      }

      // economy & pvp
      case 'trade': if (need(1, '/trade <name>')) hub.trade.request(p, arg(0)); return;
      case 'duel': if (need(1, '/duel <name> [wager]')) hub.duel.request(p, arg(0), arg(1) || undefined); return;
      case 'bounty':
        if (rest.length === 0) return this.lines(p, hub.pvp.boardLines());
        if (need(2, '/bounty <name> <glyph>')) hub.pvp.placeBounty(p, arg(0), arg(1));
        return;
      case 'bounties': return this.lines(p, hub.pvp.boardLines());
      case 'throne': if (need(1, '/throne <sovereign name>')) hub.duel.challengeThrone(p, arg(0)); return;
      case 'patron': {
        const sub = arg(0).toLowerCase();
        if (!sub || sub === 'list') return this.lines(p, hub.patronage.list(p));
        if (sub === 'release' || sub === 'end') { if (need(2, '/patron release <name>')) hub.patronage.release(p, arg(1)); return; }
        return hub.patronage.offer(p, arg(0));
      }

      // misc
      case 'who': {
        const here = ctx.playersOnMap(p.mapId);
        return systemChat(ctx, p.id, `${here.length} here: ${here.slice(0, 30).map((o) => `${o.name} [${o.char.rank}]`).join(', ')}`);
      }
      case 'roll': {
        const max = Math.min(1_000_000, Math.max(2, Number(arg(0)) || 100));
        const v = 1 + Math.floor(Math.random() * max);
        ctx.broadcastMap(p.mapId, { t: 'chat', channel: 'map', from: 'Fate', text: `${p.name} rolls ${v} (1–${max}).`, time: ctx.now(), system: true });
        return;
      }
      case 'class': case 'whoami':
        return systemChat(ctx, p.id, `${p.name}: ${RANK_CLASS_NAME[p.char.rank]} (${p.char.rank}), level ${p.char.level}, ${Math.round(p.char.fatePoints)} FP.`);
      case 'help': case '?':
        return this.lines(p, HELP);
      default:
        return fail(ctx, p.id, 'cmd.unknown', `Unknown command /${cmd}. Type /help.`);
    }
  }

  private lines(p: OnlinePlayer, lines: string[]): void {
    for (const l of lines) systemChat(this.ctx, p.id, l);
  }
}

const HELP = [
  'Chat: /s map · /world · /p party · /c clan · /rank rank hall · /w <name> whisper · /r reply',
  'Party: /invite <name> · /party leave|kick|leader <name>',
  'Clan: /clan create <name> | <motto> · invite · leave · kick · promote <name> <role> · leader · donate <n> · war <clan>',
  'Deals: /trade <name> · /duel <name> [wager] · /accept · /decline',
  'Law: /bounty <name> <glyph> · /bounties · /throne <sovereign> · /patron <name>|list|release',
  'Misc: /who · /roll [max] · /class',
];
