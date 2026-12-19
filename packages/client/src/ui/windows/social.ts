// Party & Clan windows.
import type { ClientState } from '../../contracts';
import type { ClanState } from '@fate/shared';
import { PARTY_MAX, CLAN_CREATE_COST, CLAN_BASE_SIZE } from '@fate/shared';
import { h, replace, cx } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { button, nameSpan, emptyState, money, sectionTitle, rankLetter, bar } from '../core/widgets';
import { RANK_COLORS, RANK_CLASS_NAME, fmtNum, cap } from '../core/format';
import { glyphImg } from '../core/icons';
import type { WinDef } from './manager';

/** Small inline "type a name + button" form. */
export function nameForm(ctx: Ctx, placeholder: string, label: string, submit: (name: string) => void, opts: { letters?: boolean; max?: number } = {}): HTMLElement {
  const input = h('input', { class: 'f-input', type: 'text', placeholder, maxLength: opts.max ?? 16, spellcheck: false, autocomplete: 'off' });
  const go = () => { const v = input.value.trim(); if (!v) { ctx.sfx('error'); input.focus(); return; } submit(v); input.value = ''; };
  input.addEventListener('input', () => { if (opts.letters !== false) { const c = input.value.replace(/[^A-Za-z]/g, ''); if (c !== input.value) input.value = c; } });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } if (e.key === 'Escape') input.blur(); e.stopPropagation(); });
  return h('div', { class: 'f-form' }, input, button(ctx, label, go, { small: true }));
}

const ROLE_ORDER: ClanState['members'][number]['role'][] = ['founder', 'elder', 'vanguard', 'member', 'initiate'];

export const partyWindow: WinDef = {
  id: 'party', title: 'Party', glyph: 'heart', key: 'P', width: 208,
  pos: (_vw, vh) => ({ x: 16, y: Math.round(Math.max(90, vh / 2 - 80)) }),
  build(ctx: Ctx, body) {
    const render = (s: ClientState) => {
      const p = s.party;
      const invite = nameForm(ctx, 'Player name', 'Invite', (n) => { ctx.sfx('ui_click'); ctx.store.send({ t: 'partyInvite', targetName: n }); ctx.store.toast('info', `Party invite sent to ${n}.`); });
      if (!p) { replace(body, emptyState('heart', 'You travel alone', 'Invite someone to form a party. Up to 6 souls.'), invite); return; }
      const lead = p.leaderId === s.myId;
      replace(body,
        h('div', { class: 'f-party-head' }, h('span', null, `${p.members.length}/${PARTY_MAX} members`)),
        h('div', { class: 'f-party' }, ...p.members.map((m) => {
          const hb = bar('hp', { label: false }); hb.set(m.hp, m.maxHp);
          return h('div', { class: cx('f-pm', !m.online && 'off', m.id === s.myId && 'me'), style: { '--rc': RANK_COLORS[m.rank] } },
            h('div', { class: 'f-pm-rank' }, rankLetter(m.rank)),
            h('div', { class: 'f-pm-main' },
              h('div', { class: 'f-pm-top' }, m.id === p.leaderId ? glyphImg('crown', '#ffd84a', 'f-glyph-sm') : null, nameSpan(m.name, m.rank, ctx.staff.has(m.name)), h('span', { class: 'f-pm-lv' }, `Lv ${m.level}`)),
              hb.el,
              h('div', { class: 'f-pm-sub' }, m.online ? (m.mapId === s.me?.mapId ? 'Nearby' : m.mapId) : 'Offline')),
            lead && m.id !== s.myId ? h('button', { class: 'f-x f-x-sm', type: 'button', title: 'Kick', onclick: () => { ctx.sfx('ui_click'); ctx.store.send({ t: 'partyKick', targetId: m.id }); } }, 'x') : null);
        })),
        p.members.length < PARTY_MAX ? invite : null,
        h('div', { class: 'f-row-end' }, button(ctx, 'Leave party', () => ctx.store.send({ t: 'partyLeave' }), { kind: 'danger', small: true })));
    };
    return { update(s, prev, force) { if (force || s.party !== prev.party) render(s); } };
  },
};

export const clanWindow: WinDef = {
  id: 'clan', title: 'Clan', glyph: 'crown', key: 'G', width: 272,
  pos: (vw, vh) => ({ x: Math.round(vw / 2 - 136 - 60), y: Math.round(Math.max(40, vh / 2 - 140)) }),
  build(ctx: Ctx, body) {
    const render = (s: ClientState) => {
      const c = s.clan; const me = s.me;
      if (!c) {
        const nameIn = h('input', { class: 'f-input', type: 'text', placeholder: 'Clan name', maxLength: 20, spellcheck: false });
        const mottoIn = h('input', { class: 'f-input', type: 'text', placeholder: 'Motto (optional)', maxLength: 48, spellcheck: false });
        for (const i of [nameIn, mottoIn]) i.addEventListener('keydown', (e) => e.stopPropagation());
        const afford = (me?.glyph ?? 0) >= CLAN_CREATE_COST;
        replace(body,
          emptyState('crown', 'No banner yet', 'Found a clan or accept an invitation. A clan rises and falls with its members.'),
          sectionTitle('Found a clan'),
          h('div', { class: 'f-clan-create' }, nameIn, mottoIn,
            h('div', { class: 'f-clan-cost' }, h('span', null, 'Founding cost'), h('span', { class: cx(!afford && 'bad') }, money(CLAN_CREATE_COST))),
            button(ctx, 'Found clan', () => {
              const n = nameIn.value.trim(); if (!n) { ctx.sfx('error'); nameIn.focus(); return; }
              ctx.store.send({ t: 'clanCreate', name: n, motto: mottoIn.value.trim() });
            }, { kind: 'gold', disabled: !afford })));
        return;
      }
      const members = [...c.members].sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) || 'SABCDE'.indexOf(a.rank) - 'SABCDE'.indexOf(b.rank) || b.level - a.level);
      const online = c.members.filter((m) => m.online).length;
      const canInvite = members.find((m) => m.id === s.myId)?.role;
      replace(body,
        h('div', { class: 'f-clan-head', style: { '--c1': c.palette.primary, '--c2': c.palette.accent, '--rc': RANK_COLORS[c.rank] } },
          h('div', { class: 'f-clan-crest' }, glyphImg('shield', c.palette.primary, 'f-clan-crest-img', c.palette.accent)),
          h('div', { class: 'f-clan-info' },
            h('div', { class: 'f-clan-name' }, c.name),
            h('div', { class: 'f-clan-motto' }, c.motto ? `“${c.motto}”` : ''),
            h('div', { class: 'f-clan-meta' }, rankLetter(c.rank), h('span', null, `${RANK_CLASS_NAME[c.rank]} clan · Lv ${c.level}`), h('span', { class: 'f-dim' }, ' · '), money(c.glyph)))),
        sectionTitle('Roster', h('span', { class: 'f-dim' }, `${online} online · ${c.members.length}/${CLAN_BASE_SIZE + c.level * 2}`)),
        h('div', { class: 'f-roster f-scroll' }, ...members.map((m) => h('div', { class: cx('f-ro', !m.online && 'off') },
          h('i', { class: cx('f-online', m.online && 'on') }),
          h('span', { class: cx('f-ro-role', `r-${m.role}`) }, cap(m.role)),
          nameSpan(m.name, m.rank, ctx.staff.has(m.name)),
          rankLetter(m.rank, 'sm'),
          h('span', { class: 'f-ro-lv' }, `Lv ${m.level}`)))),
        canInvite && canInvite !== 'initiate' && canInvite !== 'member' ? nameForm(ctx, 'Player name', 'Invite', (n) => { ctx.store.send({ t: 'clanInvite', targetName: n }); ctx.store.toast('info', `Clan invitation sent to ${n}.`); }) : null,
        h('div', { class: 'f-row-end' }, button(ctx, 'Leave clan', () => ctx.store.send({ t: 'clanLeave' }), { kind: 'danger', small: true })));
    };
    void fmtNum;
    return { update(s, prev, force) { if (force || s.clan !== prev.clan || (!s.clan && s.me?.glyph !== prev.me?.glyph)) render(s); } };
  },
};
