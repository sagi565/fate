// ============================================================================
// Fate DOM UI — implements UiApi. Mounts a pixel-perfect overlay above the game:
// title → naming → rank reveal → in-game HUD, windows, chat and ceremonies.
//
// Scaling: 1 UI pixel = 1rem. The root font-size is set to an integer number of
// CSS pixels (auto: floor(min(w/640, h/360)), min 1), so frames and fonts stay crisp.
// ============================================================================
import '../styles/fate-ui.css';
import type { UiApi, Store, ArtApi, AudioApi, ClientState, CharacterLook } from '../contracts';
import type { Rank } from '@fate/shared';
import { installFrames } from '../styles/frames';
import { h, Scope } from './core/dom';
import type { Ctx, Layers, UiSfx } from './core/ctx';
import { safe } from './core/ctx';
import { installTooltip } from './core/tooltip';
import { installDrag } from './core/drag';
import { settings } from './core/settings';
import { glyphUrl } from './core/icons';
import { RANK_COLORS } from './core/format';
import { titleScreen, type ScreenComp } from './screens/title';
import { createScreen } from './screens/create';
import { revealScreen } from './screens/reveal';
import { homeScreen, goHome } from './screens/home';
import { createHud } from './hud/hud';
import { createWindowManager, type WinId } from './windows/manager';
import { inventoryWindow } from './windows/inventory';
import { characterWindow } from './windows/character';
import { skillsWindow } from './windows/skills';
import { questsWindow } from './windows/quests';
import { partyWindow, clanWindow } from './windows/social';
import { settingsWindow, mapWindow } from './windows/misc';
import { createChat } from './social/chat';
import { createToasts, createInvites } from './social/notices';
import { createDialog } from './social/dialog';
import { createTrade } from './social/trade';
import { createPlayerCard } from './social/playercard';
import { createBanners } from './overlays/banners';
import { createAdvancement } from './overlays/advancement';
import { createHerald, holdHeralds } from './overlays/herald';
import { createBonds } from './overlays/bonds';
import { createRivalry } from './overlays/rivalry';
import { rivalsWindow } from './windows/rivals';
import { courtWindow } from './windows/court';
import { cardWindow } from './card/window';
import { createJobCall } from './overlays/jobcall';
import { keysWindow } from './windows/keys';
import { stallWindow, visitWindow } from './windows/stall';
import { marketWindow } from './windows/market';
import { keymap } from '../core/keymap';
import { createClosed } from './overlays/closed';

interface Part { el: HTMLElement; update(s: ClientState, prev: ClientState): void; destroy(): void }

export function createUi(): UiApi & { unmount(): void } {
  let root: HTMLElement | null = null;
  let scope = new Scope();
  const isTyping = () => {
    const a = document.activeElement as HTMLElement | null;
    return !!a && !!root && root.contains(a) && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable) && (a as HTMLInputElement).type !== 'range';
  };

  function mount(host: HTMLElement, store: Store, art: ArtApi, audio: AudioApi): void {
    installFrames();
    scope.dispose(); scope = new Scope();
    const el = h('div', { class: 'fui' });
    const mk = (name: string) => { const l = h('div', { class: `f-layer f-layer-${name}` }); el.appendChild(l); return l; };
    const layers: Layers = { screen: mk('screen'), hud: mk('hud'), windows: mk('windows'), overlay: mk('overlay'), modal: mk('modal'), toast: mk('toast'), tooltip: mk('tooltip'), drag: mk('drag') };
    host.appendChild(el);
    root = el;
    scope.add(() => { el.remove(); root = null; });

    // ---- scale ----
    let unit = 2;
    const applyScale = () => {
      const pref = settings.get().scale;
      // Auto: biggest scale that fits, in whole *device* px per UI unit (crisp at 100/125/150% Windows scaling).
      const dpr = Math.max(1, window.devicePixelRatio || 1);
      const fit = Math.min(innerWidth / 640, innerHeight / 360);
      unit = pref || Math.max(1, Math.floor(fit), Math.floor(fit * dpr + 1e-6) / dpr);
      document.documentElement.style.fontSize = `${unit}px`;
      el.style.setProperty('--u', String(unit));
    };
    applyScale();
    scope.listen(window, 'resize', applyScale);
    scope.add(settings.subscribe(() => applyScale()));

    // ---- audio ----
    const applyVolume = () => { const st = settings.get(); safe(() => { audio.setVolume('master', st.master); audio.setVolume('music', st.music); audio.setVolume('sfx', st.sfx); }, undefined); };
    applyVolume();
    scope.add(settings.subscribe(applyVolume));
    const unlock = () => { safe(() => audio.unlock(), undefined); window.removeEventListener('pointerdown', unlock, true); window.removeEventListener('keydown', unlock, true); };
    window.addEventListener('pointerdown', unlock, true); window.addEventListener('keydown', unlock, true);
    scope.add(() => { window.removeEventListener('pointerdown', unlock, true); window.removeEventListener('keydown', unlock, true); });

    const portraitCache = new Map<string, string>();
    // The art module paints portraits / badges at `size × min(4, ceil(dpr·2))` texels. Sizes here are UI units,
    // and one unit is `unit × dpr` device pixels, so on big DPR-1 screens (1080p+, 1440p) the stock factor
    // under-samples and the image is upscaled soft. Ask for enough texels to stay 1:1 or better.
    const hiRes = (size: number) => {
      const dpr = window.devicePixelRatio || 1;
      const stock = Math.max(2, Math.min(4, Math.ceil(dpr * 2)));
      return Math.round(size * Math.max(1, Math.min(3, (unit * dpr) / stock)));
    };
    const ctx: Ctx = {
      store, art, audio, root: el, layers,
      s: () => store.get(),
      sfx: (name: UiSfx, volume?: number) => safe(() => audio.sfx(name as Parameters<AudioApi['sfx']>[0], volume !== undefined ? { volume } : undefined), undefined),
      lookOf: (c) => ({ appearance: c.genome.appearance, palette: c.genome.palette, elements: c.genome.elements, rank: c.rank, rankPower: c.genome.rankPower, flags: c.genome.flags }),
      lookFromGenome: (g, rank, rankPower) => ({ appearance: g.appearance, palette: g.palette, elements: g.elements, rank, rankPower, flags: g.flags }),
      portrait: (look: CharacterLook, size?: number) => {
        const px = hiRes(size ?? 64);
        const key = JSON.stringify(look) + '|' + px;
        let u = portraitCache.get(key);
        if (u === undefined) { u = safe(() => art.portrait(look, px), ''); portraitCache.set(key, u); }
        return u;
      },
      item: (id) => store.get().itemDefs[id],
      itemIcon: (id) => {
        const d = store.get().itemDefs[id];
        return d ? safe(() => art.itemIcon(d), glyphUrl('question', { primary: '#6d6680' })) : glyphUrl('question', { primary: '#6d6680' });
      },
      rankBadge: (rank: Rank, size?: number) => safe(() => art.rankBadge(rank, hiRes(size ?? 32)), glyphUrl('shield', { primary: RANK_COLORS[rank] })),
      closers: [],
      closeTop: () => { for (const c of [...ctx.closers].sort((a, b) => b.p - a.p)) if (c.fn()) return true; return false; },
      staff: new Set<string>(),
      unit: () => unit,
    };

    scope.add(installTooltip(el, layers.tooltip));
    installDrag(layers.drag);
    scope.add(holdHeralds(store)); // before any screen: the newborn's own herald waits behind the reveal

    // ---- always-on parts ----
    const toasts = createToasts(ctx);
    layers.toast.appendChild(toasts.el);
    scope.add(() => toasts.destroy());

    const closed = createClosed(ctx);
    el.appendChild(closed.el);
    scope.add(() => closed.destroy());

    // ---- screens ----
    let screen: ScreenComp | null = null;
    let screenName: ClientState['screen'] | null = null;
    let game: Part[] = [];
    let wm: ReturnType<typeof createWindowManager> | null = null;

    const mountGame = () => {
      const id = store.get().me?.id; if (id) keymap.use(id);
      const hud = createHud(ctx);
      layers.hud.appendChild(hud.el);
      const chat = createChat(ctx);
      layers.hud.appendChild(chat.el);
      const banners = createBanners(ctx);
      layers.overlay.appendChild(banners.el);
      const invites = createInvites(ctx);
      layers.toast.appendChild(invites.el);
      const dialog = createDialog(ctx);
      layers.overlay.appendChild(dialog.el);
      const trade = createTrade(ctx);
      layers.overlay.appendChild(trade.el);
      const card = createPlayerCard(ctx);
      layers.overlay.appendChild(card.el);
      const jobCall = createJobCall(ctx);
      layers.hud.appendChild(jobCall.el);
      const adv = createAdvancement(ctx);
      layers.modal.appendChild(adv.el);
      const herald = createHerald(ctx);
      layers.overlay.appendChild(herald.el);
      const bonds = createBonds(ctx);
      layers.hud.appendChild(bonds.el);
      const rivalry = createRivalry(ctx);
      layers.overlay.appendChild(rivalry.el);
      game = [hud, chat, banners, invites, dialog, trade, card, jobCall, adv, herald, bonds, rivalry];
      wm = createWindowManager(ctx, [inventoryWindow, characterWindow, skillsWindow, questsWindow, partyWindow, clanWindow, settingsWindow, mapWindow, courtWindow, rivalsWindow, cardWindow, keysWindow, stallWindow, visitWindow, marketWindow]);
      const s = store.get();
      const blank = { ...s, windows: { ...s.windows, ...Object.fromEntries(Object.keys(s.windows).map((k) => [k, false])) }, dialog: null, trade: null, targetInfo: null, advancement: null, invites: [], chat: [], toasts: [], bonds: [], rivalry: null, court: null, stallView: null, market: null } as ClientState;
      for (const p of game) p.update(s, blank);
      wm.update(s, blank);
    };
    const unmountGame = () => {
      for (const p of game) { p.destroy(); p.el.remove(); }
      game = []; wm?.destroy(); wm = null;
      ctx.closers.length = 0;
    };
    scope.add(unmountGame);

    const setScreen = (s: ClientState) => {
      if (s.screen === screenName) return;
      const old = screen; const wasGame = screenName === 'game';
      screenName = s.screen;
      if (old) { old.el.classList.add('f-screen-out'); const o = old; window.setTimeout(() => { o.destroy(); o.el.remove(); }, 500); }
      screen = null;
      if (wasGame) unmountGame();
      el.dataset.screen = s.screen;
      if (s.screen === 'title') screen = titleScreen(ctx);
      else if (s.screen === 'home') screen = homeScreen(ctx);
      else if (s.screen === 'create') screen = createScreen(ctx);
      else if (s.screen === 'reveal') screen = revealScreen(ctx);
      else mountGame();
      if (screen) layers.screen.appendChild(screen.el);
    };
    scope.add(() => { screen?.destroy(); screen?.el.remove(); });

    setScreen(store.get());
    scope.add(store.subscribe((s, prev) => {
      if (s.me && s.me.id !== prev.me?.id) keymap.use(s.me.id);
      setScreen(s);
      if (s.screen !== 'game') screen?.update(s, prev);
      else { for (const p of game) p.update(s, prev); wm?.update(s, prev); }
      toasts.update(s, prev);
      closed.update(s);
    }));

    // ---- global keys ----
    scope.listen(window, 'keydown', (e) => {
      if (e.defaultPrevented) return;
      const s = store.get();
      if (s.screen !== 'game' || isTyping()) return;
      if (e.key === 'Escape' && !e.ctrlKey && !e.metaKey && !e.altKey) { if (ctx.closeTop()) e.preventDefault(); return; }
      if (e.repeat || s.advancement) return;
      const bind = keymap.hit(e);
      if (bind === 'home') { e.preventDefault(); goHome(ctx); return; }
      if (bind?.startsWith('win:')) {
        const id = bind.slice(4) as WinId;
        e.preventDefault();
        const open = !s.windows[id];
        ctx.sfx(open ? 'ui_open' : 'ui_close');
        store.set({ windows: { ...s.windows, [id]: open } });
      }
    });
  }

  return {
    mount,
    isTyping,
    unmount() { scope.dispose(); },
  };
}

export const ui: UiApi = createUi();
export default ui;
