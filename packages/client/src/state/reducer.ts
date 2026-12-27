// ============================================================================
// S2C -> ClientState. Pure: returns the next state plus toasts to raise.
// Every S2C type is listed so the compiler flags new protocol messages.
// High-frequency / visual-only messages (snapshot, damage, skillFx, death,
// transform) leave the state untouched: scenes subscribe to them raw.
// ============================================================================
import { learnSpell } from '@fate/shared';
import type { CharacterState, S2C, StallGood } from '@fate/shared';
import { RANK_CLASS_NAME, RANK_INDEX } from '@fate/shared';
import type { ChatLine, ClientState, Toast } from '../contracts';

export const CHAT_MAX = 200;

interface Reduced { next: ClientState; toasts: Pick<Toast, 'kind' | 'text'>[] }

type Invite = ClientState['invites'][number];

function withInvite(s: ClientState, inv: Invite): ClientState {
  const invites = s.invites.filter((i) => !(i.kind === inv.kind && i.id === inv.id));
  invites.push(inv);
  return { ...s, invites: invites.slice(-8) };
}

function patchMe(s: ClientState, patch: Partial<CharacterState>): ClientState {
  if (!s.me) return s;
  return { ...s, me: { ...s.me, ...patch } };
}

export function reduce(s: ClientState, msg: S2C): Reduced {
  const toasts: Reduced['toasts'] = [];
  const out = (next: ClientState): Reduced => ({ next, toasts });

  switch (msg.t) {
    case 'welcome':
      return out({ ...s, connected: true, closed: null, namesToday: null }); // a closed world, or a daily limit, says so right after

    case 'namesToday':
      return out({ ...s, namesToday: { limit: msg.limit, left: msg.left, until: msg.until } });

    case 'gate':
      return out({ ...s, closed: msg.open ? null : { ...(msg.until ? { until: msg.until } : {}) } });

    case 'nameCheck':
      return out({ ...s, nameCheck: msg });

    case 'characterCreated':
      return out({
        ...s,
        me: msg.character,
        myId: msg.character.id,
        reveal: msg.reveal,
        nameCheck: null,
        screen: 'reveal',
      });

    case 'loggedIn':
      return out({
        ...s,
        me: msg.character,
        myId: msg.character.id,
        // A reconnect mid-ceremony must not skip the reveal.
        screen: s.screen === 'reveal' ? 'reveal' : 'game',
      });

    case 'roster':
      return out({ ...s, roster: msg });

    case 'error':
      toasts.push({ kind: 'warning', text: msg.message || msg.code });
      return out(s);

    case 'mapEnter': {
      const itemDefs = { ...s.itemDefs };
      for (const def of msg.itemDefs) itemDefs[def.id] = def;
      const me = s.me ? { ...s.me, mapId: msg.map.id } : s.me;
      return out({ ...s, map: msg.map, itemDefs, myId: msg.youId, me, dialog: null, targetInfo: null, bonds: [], plot: null, stallView: null, stalls: s.stalls?.mapId === msg.map.id ? s.stalls : null, windows: { ...s.windows, visit: false } });
    }

    case 'herald':      // ui/overlays/herald.ts
    case 'bondStrike':  // ui/overlays/bonds.ts
    case 'loginCode':
    case 'account':
    case 'snapshot':
    case 'damage':
    case 'skillFx':
    case 'death':
    case 'transform':
    case 'playerLooks': // kept by core/looks.ts
    case 'pong':
      return out(s);

    case 'self':
      return out({ ...s, me: msg.character, myId: msg.character.id });

    case 'selfPatch':
      return out(patchMe(s, msg.patch));

    case 'levelUp':
      // no toast: the centre-stage banner celebrates it, and the server's own notice says where to advance
      return out(patchMe(s, { level: msg.level }));

    case 'advancement': {
      const me = s.me
        ? {
            ...s.me,
            job: msg.job,
            // server semantics: jobHistory holds the PREVIOUS jobs; the new one becomes `job`
            jobHistory: s.me.job.index === msg.job.index ? s.me.jobHistory : [...s.me.jobHistory.filter((j) => j.index !== s.me!.job.index), s.me.job],
            skills: [...s.me.skills.filter((k) => !msg.newSkills.some((n) => n.id === k.id)), ...msg.newSkills],
            rank: msg.review.rankAfter,
            lastReview: msg.review,
          }
        : null;
      return out({ ...s, me, advancement: { job: msg.job, newSkills: msg.newSkills, review: msg.review } });
    }

    case 'rankChange': {
      const up = RANK_INDEX[msg.to] > RANK_INDEX[msg.from];
      toasts.push({
        kind: 'rank',
        text: `${up ? 'Ascended' : 'Fell'} to ${msg.to} — ${RANK_CLASS_NAME[msg.to]}. ${msg.reason}`,
      });
      return out(patchMe(s, { rank: msg.to }));
    }

    case 'chat': {
      const line: ChatLine = { channel: msg.channel, from: msg.from, fromRank: msg.fromRank, text: msg.text, time: msg.time, system: msg.system, staff: msg.staff, to: msg.to };
      const chat = s.chat.length >= CHAT_MAX ? [...s.chat.slice(-(CHAT_MAX - 1)), line] : [...s.chat, line];
      return out({ ...s, chat });
    }

    case 'notify':
      toasts.push({ kind: msg.kind, text: msg.text });
      return out(s);

    case 'worldEvent':
      if (msg.phase === 'end') {
        if (msg.result) toasts.push({ kind: 'event', text: msg.result });
        return out({ ...s, worldEvent: s.worldEvent?.id === msg.event.id || !s.worldEvent ? null : s.worldEvent });
      }
      if (msg.phase === 'start') toasts.push({ kind: 'event', text: msg.event.title });
      return out({ ...s, worldEvent: msg.event });

    case 'npcDialog':
      return out({ ...s, dialog: msg });

    case 'party':
      return out({ ...s, party: msg.party, invites: msg.party ? s.invites.filter((i) => i.kind !== 'party') : s.invites });

    case 'partyInvite':
      return out(withInvite(s, { kind: 'party', id: msg.partyId, from: msg.from }));

    case 'clan':
      return out({ ...s, clan: msg.clan, invites: msg.clan ? s.invites.filter((i) => i.kind !== 'clan') : s.invites });

    case 'clanInvite':
      return out(withInvite(s, { kind: 'clan', id: msg.clanId, from: msg.from, name: msg.clanName }));

    case 'tradeInvite':
      return out(withInvite(s, { kind: 'trade', id: msg.tradeId, from: msg.from }));

    case 'trade': {
      const invites = s.invites.filter((i) => !(i.kind === 'trade' && i.id === msg.tradeId));
      if (msg.status === 'done') {
        toasts.push({ kind: 'success', text: `Trade with ${msg.them.name} complete.` });
        return out({ ...s, trade: null, invites });
      }
      if (msg.status === 'cancelled') {
        toasts.push({ kind: 'info', text: `Trade with ${msg.them.name} was cancelled.` });
        return out({ ...s, trade: null, invites });
      }
      return out({ ...s, trade: msg, invites });
    }

    case 'duelInvite':
      return out(withInvite(s, { kind: 'duel', id: msg.duelId, from: msg.from }));

    case 'duel': {
      const invites = s.invites.filter((i) => !(i.kind === 'duel' && i.id === msg.duelId));
      if (msg.status === 'countdown') toasts.push({ kind: 'event', text: `Duel: ${msg.a} vs ${msg.b}` });
      if (msg.status === 'fight') toasts.push({ kind: 'event', text: 'Fight!' });
      if (msg.status === 'done') toasts.push({ kind: 'event', text: msg.winner ? `${msg.winner} wins the duel.` : 'The duel ends in a draw.' });
      return out({ ...s, invites });
    }

    case 'bonds':
      return out({ ...s, bonds: msg.bonds });

    case 'rivalry':
      return out({ ...s, rivalry: msg.state });

    case 'court':
      return out({ ...s, court: msg.court, invites: msg.court ? s.invites.filter((i) => i.kind !== 'court') : s.invites });

    case 'courtInvite':
      return out(withInvite(s, { kind: 'court', id: msg.courtId, from: msg.from }));

    case 'stalls':
      return out({ ...s, stalls: { mapId: msg.mapId, signs: msg.signs } });

    case 'stallMine':
      return out({ ...s, myStall: msg.stall });

    case 'stall':
      return out({ ...s, stallView: msg.stall, windows: { ...s.windows, visit: !!msg.stall } });

    case 'stallGood': {
      const swap = (g: StallGood) => (g.id === msg.goodId ? msg.good : g);
      const v = s.stallView, m = s.market;
      const known = v?.goods.some((g) => g.id === msg.goodId);
      const stallView = !v || v.ownerId !== msg.ownerId ? v : { ...v, goods: known || !msg.good ? v.goods.map(swap).filter((g) => g !== null) : [...v.goods, msg.good] };
      const market = !m?.rows.some((r) => r.good.id === msg.goodId) ? m : { ...m, total: m.total - (msg.good ? 0 : 1), rows: m.rows.flatMap((r) => { const good = swap(r.good); return good ? [{ ...r, good }] : []; }) };
      return out({ ...s, stallView, market });
    }

    case 'stallHint':
      return out({ ...s, stallHint: msg });

    case 'market':
      return out({ ...s, market: msg });

    case 'quests':
      return out({ ...s, quests: msg.quests });

    case 'playerInfo':
      return out({ ...s, targetInfo: msg });

    case 'spells':
      for (const sp of msg.list) learnSpell(sp);
      return out(s);

    default: {
      const never: never = msg;
      console.warn('[store] unhandled server message', never);
      return out(s);
    }
  }
}
