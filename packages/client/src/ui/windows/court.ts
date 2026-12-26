// The court: a Sovereign's seats and army, or a member's lord, title and protection.
import './court.css';
import type { CourtMember, CourtState } from '@fate/shared';
import type { ClientState } from '../../contracts';
import { h, replace, cx, text, Scope, type Child } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { safe } from '../core/ctx';
import { button, nameSpan, rankLetter, sectionTitle } from '../core/widgets';
import { RANK_COLORS, fmtClock, pct } from '../core/format';
import { glyphImg } from '../core/icons';
import { nameForm } from './social';
import type { WinDef } from './manager';

const SURE_MS = 3500;
const ARMY_MAX = 8;

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** A button that asks once more before it does something that cannot be undone. */
function sureButton(ctx: Ctx, label: string, sure: string, fn: () => void): HTMLButtonElement {
  let armed = 0;
  const b = button(ctx, label, () => {
    const l = b.querySelector<HTMLElement>('.f-btn-label')!;
    if (armed) { clearTimeout(armed); armed = 0; text(l, label); fn(); return; }
    text(l, sure);
    armed = window.setTimeout(() => { armed = 0; text(l, label); }, SURE_MS);
  }, { kind: 'danger', small: true });
  return b;
}

export const courtWindow: WinDef = {
  id: 'court', title: 'Court', glyph: 'helmet', key: 'U', width: 262,
  pos: (vw, vh) => ({ x: Math.round(vw / 2 - 131), y: Math.round(Math.max(14, vh / 2 - 160)) }),
  build(ctx, body) {
    const scope = new Scope();
    let offset = 0; // server clock minus ours: the player's clock may be wrong
    scope.add(ctx.store.on('snapshot', (m) => { offset = m.time - Date.now(); }));

    const root = h('div', { class: 'f-court' });
    replace(body, root);
    // these live across renders: people walk between maps while the Sovereign types a name
    const invite = nameForm(ctx, 'Name of a lower rank', 'Call to court', (n) => ctx.store.send({ t: 'courtInvite', targetName: n }), { letters: false, max: 24 });
    const list = h('div', { class: 'f-court-list f-scroll' });
    const muster = button(ctx, 'Muster the court', () => ctx.store.send({ t: 'courtMuster' }), { kind: 'gold', small: true, cls: 'f-court-muster' });
    const musterLabel = muster.querySelector<HTMLElement>('.f-btn-label')!;

    const beat = () => {
      const c = ctx.s().court;
      if (!c || c.you !== 'lord') return;
      const left = c.musterReadyAt - (Date.now() + offset);
      muster.disabled = left > 0 || !c.army;
      text(musterLabel, left > 0 ? `Resting ${fmtClock(left)}` : 'Muster the court');
    };
    scope.interval(beat, 250);

    const portrait = (s: ClientState, c: CourtState | null): string => {
      if (!c || c.you === 'lord') return s.me ? safe(() => ctx.portrait(ctx.lookOf(s.me!), 96), '') : '';
      const { look, rankPower } = c.lord;
      return look ? safe(() => ctx.portrait(ctx.lookFromGenome(look, c.suspended ? 'A' : 'S', rankPower ?? 50), 96), '') : '';
    };
    const throne = (pic: string, over: string, name: string, sub: Child, dim = false) => h('div', { class: cx('f-court-throne', dim && 'dim') },
      h('div', { class: 'f-court-pic' },
        pic ? h('img', { src: pic, alt: '' }) : glyphImg('crown', '#ffd84a', 'f-court-seal'),
        pic && !dim ? glyphImg('crown', '#ffd84a', 'f-court-crown') : null),
      h('div', { class: 'f-court-who' },
        h('div', { class: 'f-court-of' }, over),
        h('div', { class: cx('f-court-lord', name.length > 11 && 'long') }, name),
        h('div', { class: 'f-court-sub' }, sub)));
    const presence = (s: ClientState, m: { online: boolean; mapId?: string; place?: string }) =>
      !m.online ? 'Offline' : m.mapId && m.mapId === s.map?.id ? 'Here with you' : m.place ?? 'Online';

    const seat = (s: ClientState, c: CourtState, m: CourtMember) => h('div', { class: cx('f-court-m', !m.online && 'off', m.id === s.myId && 'me'), style: { '--rc': RANK_COLORS[m.rank] } },
      rankLetter(m.rank),
      h('div', { class: 'f-court-m-main' },
        h('div', { class: 'f-court-m-name' }, nameSpan(m.name, m.rank, ctx.staff.has(m.name)), h('small', null, `Lv ${m.level}`)),
        h('div', { class: 'f-court-m-title', title: m.title }, m.title)),
      h('div', { class: 'f-court-m-end' },
        h('i', { class: cx('f-online', m.online && 'on') }), h('span', { title: presence(s, m) }, m.id === s.myId ? 'You' : presence(s, m)),
        c.you === 'lord' ? h('button', { class: 'f-x f-x-sm', type: 'button', title: `Release ${m.name} from the court`, onclick: () => { ctx.sfx('ui_click'); ctx.store.send({ t: 'courtDismiss', memberId: m.id }); } }, 'x') : null));

    const seats = (s: ClientState, c: CourtState, label: string): Child[] => {
      const top = list.scrollTop;
      replace(list, ...c.members.map((m) => seat(s, c, m)));
      requestAnimationFrame(() => { list.scrollTop = top; });
      return [sectionTitle(label, h('span', { class: 'f-dim' }, `${c.members.length} of ${c.capacity} seats`)), list];
    };

    const asLord = (s: ClientState, c: CourtState): Child[] => {
      const online = c.members.filter((m) => m.online).length;
      return [
        throne(portrait(s, c), 'The court of', c.lord.name, `${online} of ${c.members.length} online`, c.suspended),
        c.suspended ? h('div', { class: 'f-court-note' }, 'You are no longer a Sovereign. Your people keep their seats, but titles, protection and army wait until you are S again.') : null,
        h('div', { class: 'f-court-army' },
          h('div', { class: 'f-court-ranks' }, ...Array.from({ length: ARMY_MAX }, (_, i) => glyphImg('helmet', '#ffd84a', i < c.army ? 'on' : ''))),
          h('div', { class: 'f-court-army-text' }, plural(c.army, 'soldier'), h('small', null, 'More seats, more soldiers. Members online count double.')),
          muster),
        ...seats(s, c, 'Seats'),
        c.members.length < c.capacity && !c.suspended ? invite : null,
        h('div', { class: 'f-row-end' }, sureButton(ctx, 'Dissolve court', 'Send everyone away?', () => ctx.store.send({ t: 'courtLeave' }))),
      ];
    };

    const give = (on: boolean, glyph: string, title: string, line: string) => h('div', { class: cx('f-court-give', !on && 'off') },
      glyphImg(glyph, '#8fe486'), h('div', null, h('b', null, title), line));
    const asMember = (s: ClientState, c: CourtState): Child[] => {
      const you = c.members.find((m) => m.id === s.myId);
      const lord = c.lord;
      const near = lord.online && !!lord.mapId && lord.mapId === s.map?.id;
      const cut = c.shieldPct >= 0.005;
      return [
        throne(portrait(s, c), 'The court of', lord.name, [h('i', { class: cx('f-online', lord.online && 'on') }), presence(s, lord)], c.suspended),
        h('div', { class: 'f-court-seat' }, h('span', null, c.suspended ? 'Your title rests' : 'You serve as'), h('b', null, you?.title ?? '')),
        c.suspended ? h('div', { class: 'f-court-note' }, `${lord.name} fell from the throne. Your seat stays yours, but it gives nothing until they are Sovereign again.`)
          : h('div', { class: 'f-court-gives' },
            give(c.shielded, 'shield', c.shielded ? 'Under protection' : 'No shield now',
              c.shielded ? 'Nobody below S can harm you, duels aside. Strike first and you lose it for a minute.'
                : lord.online ? 'You broke the peace. The shield returns when things calm down.' : `The shield returns with ${lord.name}.`),
            give(cut, 'heart', cut ? `Monsters hit ${pct(c.shieldPct)} softer` : 'Monsters hit as usual',
              cut ? (near ? `${lord.name} stands with you.` : `Even better on the same map as ${lord.name}.`)
                : lord.online ? 'Your name is almost the next rank already.' : `They hit softer while ${lord.name} is online.`)),
        ...seats(s, c, 'Members'),
        h('div', { class: 'f-row-end' },
          h('div', { class: 'f-court-fine' }, c.suspended ? '' : 'You also march in the army, even while you sleep.'),
          sureButton(ctx, 'Leave court', 'Really leave?', () => ctx.store.send({ t: 'courtLeave' }))),
      ];
    };

    const how = (glyph: string, line: string) => h('li', null, glyphImg(glyph, '#f1d79a'), h('span', null, line));
    const asNobody = (s: ClientState): Child[] => {
      const name = s.me?.genome.display ?? '';
      const patron = h('div', { class: 'f-court-fine' }, 'A patron is something else: they help you grow with extra XP. You can have both.');
      if (s.me?.rank === 'S') {
        return [
          throne(portrait(s, null), 'An empty throne room', name, 'Your court begins with the first name you call'),
          h('ul', { class: 'f-court-how' },
            how('sword', 'Each member adds to an army that fights for you. An E counts as much as an A.'),
            how('shield', 'You protect them: nobody below S can harm them, and monsters hit them softer.'),
            how('crown', `They carry your name under theirs, like "Blade of ${name}".`)),
          invite, patron,
        ];
      }
      return [
        throne('', 'Courts of the Sovereigns', 'No court yet', 'Only a Sovereign (S) can call you'),
        h('ul', { class: 'f-court-how' },
          how('crown', 'Every rank gets a title, from Torchbearer to Right Hand.'),
          how('shield', 'While your Sovereign is online, nobody below S can harm you outside duels.'),
          how('sword', 'You strengthen their army, whatever your rank.')),
        h('div', { class: 'f-court-fine' }, 'Meet an S and win their trust. Their call shows up on your screen: Y to accept, N to decline.'),
        patron,
      ];
    };

    const render = (s: ClientState) => {
      const input = invite.querySelector('input')!;
      const typing = document.activeElement === input;
      const caret = input.selectionStart;
      const c = s.court;
      replace(root, ...(!c ? asNobody(s) : c.you === 'lord' ? asLord(s, c) : asMember(s, c)));
      if (typing && input.isConnected) { input.focus(); input.setSelectionRange(caret, caret); }
      beat();
    };
    return {
      update(s, prev, force) {
        if (force || s.court !== prev.court || s.map?.id !== prev.map?.id || s.me?.rank !== prev.me?.rank || s.me?.id !== prev.me?.id) render(s);
      },
      destroy: () => scope.dispose(),
    };
  },
};
