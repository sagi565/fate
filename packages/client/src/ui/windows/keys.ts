// ============================================================================
// Key settings: the whole keyboard, with what every key does. Anything can be
// dragged to another key (actions, attacks, usable items), out of the inventory
// and skills windows too. Without dragging: click a thing, then press its new key.
// Dropping something outside the keyboard takes it off its key. Saved at once.
// ============================================================================
import './keys.css';
import type { ClientState } from '../../contracts';
import { cx, h, pulse, replace, Scope, text, toggle, type TipHost } from '../core/dom';
import type { Ctx } from '../core/ctx';
import { button, itemTip, skillTip } from '../core/widgets';
import { glyphUrl } from '../core/icons';
import { skillIcon } from '../core/skillArt';
import { beginDrag, type DropEventDetail } from '../core/drag';
import { ACTION_INFO, payloadBind } from '../core/keys';
import { bindable, BOARD, codeOf, FIXED, isAction, keymap, keyName, refOf, SIDE, slotOf, type Bind } from '../../core/keymap';
import type { WinDef } from './manager';

interface Picked { bind: Bind; code: string | null }
interface Look { name: string; short: string; img: string; mark?: string; color?: string; count?: number; tip: () => Node }

const HOW = 'Drag anything to the key you want. Or click it, then press the key.';
const inBrowser = () => !(window as unknown as { fateDesktop?: unknown }).fateDesktop;

/** How a bind looks on a key, or null when its skill or item is gone. */
function lookOf(ctx: Ctx, s: ClientState, b: Bind): Look | null {
  const slot = slotOf(b);
  const ref = slot >= 0 ? s.me?.hotbar[slot] ?? null : refOf(b);
  const skill = ref ? s.me?.skills.find((k) => k.id === ref) : undefined;
  if (skill) return { name: skill.name, short: slot >= 0 ? `Slot ${slot + 1}` : '', img: skillIcon(skill), tip: () => skillTip(skill, ctx.s().me?.mp) };
  const item = ref ? ctx.item(ref) : undefined;
  if (item) {
    const count = (s.me?.inventory ?? []).reduce((n, e) => n + (e.itemId === item.id ? e.qty : 0), 0);
    return { name: item.name, short: slot >= 0 ? `Slot ${slot + 1}` : '', img: ctx.itemIcon(item.id), count, tip: () => itemTip(ctx, item) };
  }
  if (!isAction(b)) return null;
  const a = ACTION_INFO[b];
  return { name: a.label, short: a.short, img: a.glyph ? glyphUrl(a.glyph, { primary: a.color }) : '', mark: a.mark, color: a.color, tip: () => h('div', { class: 'f-tipc f-tip-mini' }, a.label) };
}

export const keysWindow: WinDef = {
  id: 'keys', title: 'Key settings', glyph: 'keyboard', width: 408,
  pos: (vw, vh) => ({ x: Math.round(vw / 2 - 204), y: Math.round(Math.max(6, vh / 2 - 150)) }),
  build(ctx: Ctx, body, win) {
    const scope = new Scope();
    let picked: Picked | null = null;
    let resetArmed = 0;

    const how = h('div', { class: 'f-kb-how' });
    const warn = h('div', { class: 'f-kb-warn' }, 'In a browser, Ctrl+W and Ctrl+T still belong to the browser.');
    const tray = h('div', { class: 'f-kb-tray' });
    const own = h('div', { class: 'f-kb-tray f-scroll' });
    const trayBox = h('div', { class: 'f-kb-part' }, h('div', { class: 'f-kb-title' }, 'Without a key'), tray);

    const say = (msg?: string) => text(how, msg ?? (picked ? `Press the new key for ${lookOf(ctx, ctx.s(), picked.bind)?.name ?? 'it'}, or click it here. Esc to cancel.` : HOW));
    const pick = (p: Picked | null) => { picked = p; ctx.sfx('ui_click'); render(ctx.s()); };

    /** Put something on a key. Attacks and items dropped on a hotbar key go into that slot. */
    const place = (code: string, p: Picked) => {
      picked = null;
      if (!bindable(code)) { ctx.sfx('error'); render(ctx.s()); say(`${keyName(code)} always stays the same.`); return; }
      const slot = slotOf(keymap.at(code)); const ref = refOf(p.bind);
      if (slot >= 0 && ref) {
        ctx.store.send({ t: 'setHotbar', slot, ref });
        if (p.code) keymap.clear(p.code); // it moved here from its own key
      } else keymap.put(code, p.bind, p.code !== null || slotOf(p.bind) >= 0);
      ctx.sfx('ui_open', 0.7);
      render(ctx.s());
      for (const k of keys) if (k.code === code) pulse(k.el, 'landed');
    };
    const dropOn = (code: string) => (ev: Event) => {
      const { payload } = (ev as CustomEvent<DropEventDetail>).detail;
      const bind = payloadBind(payload);
      place(code, { bind, code: payload.kind === 'bind' ? payload.code : null });
    };

    /** Make an element carry a bind: drag it, or click to pick it up. */
    const grab = (el: HTMLElement, get: () => Picked | null) => {
      el.addEventListener('mousedown', (e) => e.preventDefault()); // no focus: Space must stay the jump key
      el.addEventListener('pointerdown', (e) => {
        const p = get(); const look = p && lookOf(ctx, ctx.s(), p.bind);
        if (!p || !look) return;
        const url = look.img || glyphUrl('keyboard', { primary: look.color ?? '#d8d0ea' });
        beginDrag(e, { kind: 'bind', ...p }, url, () => { if (p.code) { ctx.sfx('ui_close'); keymap.clear(p.code); } });
      });
    };

    // ---------------- the keyboard ----------------
    interface Key { code: string; el: HTMLElement; face: HTMLElement; sig: string }
    const keys: Key[] = [];
    const key = (code: string, width: number): HTMLElement => {
      if (!code) return h('i', { class: 'f-kb-gap' });
      const fixed = !bindable(code);
      const face = h('span', { class: 'f-kb-face' }, fixed && FIXED[code] ? h('span', { class: 'f-kb-label' }, FIXED[code]) : null);
      const el = h('button', { class: cx('f-kb-key', fixed && 'fixed'), type: 'button', style: { '--w': width }, dataset: { key: code, drop: 'key' }, 'aria-label': keyName(code) },
        h('span', { class: 'f-kb-name' }, keyName(code)), face);
      el.addEventListener('f-drop', dropOn(code));
      el.addEventListener('click', () => {
        if (picked) { if (picked.code === code) pick(null); else place(code, picked); return; }
        const bind = keymap.at(code);
        if (bind && lookOf(ctx, ctx.s(), bind)) pick({ bind, code });
      });
      grab(el, () => { const bind = keymap.at(code); return bind ? { bind, code } : null; });
      if (!fixed) keys.push({ code, el, face, sig: '' });
      return el;
    };
    const board = h('div', { class: 'f-kb' },
      h('div', { class: 'f-kb-main' }, BOARD.map((row) => h('div', { class: 'f-kb-row' }, row.map(([c, w]) => key(c, w))))),
      h('div', { class: 'f-kb-side' }, SIDE.map((row) => h('div', { class: 'f-kb-row' }, row.map((c) => key(c, 1))))));

    const resetBtn = button(ctx, 'Back to the usual keys', () => {
      if (!resetArmed) { resetArmed = scope.timeout(disarm, 4000); text(label, 'Sure? Press again to reset'); return; }
      disarm(); picked = null; keymap.reset();
    }, { small: true, kind: 'ghost' });
    const label = resetBtn.querySelector('.f-btn-label') as HTMLElement;
    const disarm = () => { clearTimeout(resetArmed); resetArmed = 0; text(label, 'Back to the usual keys'); };

    body.append(board, h('div', { class: 'f-kb-foot' }, how, resetBtn), warn, trayBox,
      h('div', { class: 'f-kb-part' }, h('div', { class: 'f-kb-title' }, 'Your attacks and items'), own));

    // ---------------- drawing ----------------
    const paintFace = (look: Look | null) => (look ? [
      look.img ? h('img', { class: 'f-kb-img', src: look.img, alt: '', draggable: false }) : h('b', { class: 'f-kb-mark', style: { color: look.color ?? '' } }, look.mark ?? ''),
      look.short ? h('span', { class: 'f-kb-label' }, look.short) : null,
      look.count !== undefined ? h('span', { class: 'f-kb-count' }, look.count) : null] : []);
    const tile = (s: ClientState, bind: Bind): HTMLElement | null => {
      const look = lookOf(ctx, s, bind); if (!look) return null;
      const on = keymap.label(bind) || (refOf(bind) ? slotKey(s, refOf(bind)!) : '');
      const el = h('button', { class: cx('f-kb-tile', picked?.bind === bind && 'picked'), type: 'button', tip: look.tip, 'aria-label': look.name },
        paintFace(look), on ? h('span', { class: 'f-kb-name' }, on) : null);
      const mine = { bind, code: refOf(bind) ? keymap.keyOf(bind) : null };
      el.addEventListener('click', () => pick(picked?.bind === bind ? null : mine));
      grab(el, () => mine);
      return el;
    };
    /** The key of the hotbar slot that already holds this skill or item. */
    const slotKey = (s: ClientState, ref: string) => { const i = s.me?.hotbar.indexOf(ref) ?? -1; return i >= 0 ? keymap.label(`slot:${i}`) : ''; };

    const render = (s: ClientState) => {
      for (const k of keys) {
        const bind = keymap.at(k.code); const look = bind && lookOf(ctx, s, bind);
        const sig = look ? `${bind}|${look.name}|${look.short}|${look.count}|${look.img.length}` : '';
        if (sig !== k.sig) { k.sig = sig; replace(k.face, paintFace(look)); (k.el as TipHost).__tip = look ? look.tip : undefined; }
        toggle(k.el, 'full', !!look);
        toggle(k.el, 'picked', !!picked && picked.code === k.code);
      }
      const loose = keymap.loose();
      replace(tray, loose.map((a) => tile(s, a)));
      toggle(trayBox, 'none', !loose.length);
      const skills = (s.me?.skills ?? []).filter((k) => k.kind !== 'passive' && !k.id.endsWith(':basic')).map((k): Bind => `skill:${k.id}`);
      const items = [...new Set((s.me?.inventory ?? []).map((e) => e.itemId))].filter((id) => ctx.item(id)?.kind === 'consumable').map((id): Bind => `item:${id}`);
      replace(own, [...skills, ...items].map((b) => tile(s, b)));
      toggle(warn, 'on', inBrowser() && !!keymap.at('Control'));
      toggle(win.el, 'f-kb-picking', !!picked);
      say();
    };

    const open = () => ctx.s().windows.keys;
    // while something is picked up, the next key press is its new key and nothing else
    scope.listen(window, 'keydown', (e) => {
      if (!picked || !open()) return;
      const code = codeOf(e);
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.repeat) return;
      if (code === 'Escape') { pick(null); return; }
      place(code, picked);
    }, { capture: true });
    scope.add(keymap.subscribe(() => { if (open()) render(ctx.s()); }));

    return {
      update(s, prev, force) {
        if (force) picked = null;
        if (force || s.itemDefs !== prev.itemDefs || s.me?.hotbar !== prev.me?.hotbar || s.me?.skills !== prev.me?.skills || s.me?.inventory !== prev.me?.inventory) render(s);
      },
      destroy: () => scope.dispose(),
    };
  },
};
