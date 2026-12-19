// ============================================================================
// Fullscreen, one API for both hosts:
//   desktop (Electron): window.fateDesktop bridge (packages/desktop/src/preload.ts)
//                       → real borderless window fullscreen, remembered across launches.
//   browser:            the standard Fullscreen API on <html>.
// F11 / Alt+Enter toggle it anywhere (desktop: handled by the main process; browser:
// F11 is the browser's own, Alt+Enter is ours). Settings has a toggle too.
// Scaling to the new size is automatic: core/display.ts relayouts on resize.
// ============================================================================

interface DesktopBridge {
  isFullscreen(): Promise<boolean>;
  setFullscreen(on: boolean): Promise<boolean>;
  onFullscreenChange(cb: (on: boolean) => void): () => void;
}

const bridge = (): DesktopBridge | undefined => (window as unknown as { fateDesktop?: DesktopBridge }).fateDesktop;

let state = false;
const subs = new Set<(on: boolean) => void>();
const emit = (on: boolean) => { if (on === state) return; state = on; subs.forEach((f) => f(on)); };

function init(): void {
  const b = bridge();
  if (b) {
    void b.isFullscreen().then((on) => emit(on)).catch(() => {});
    b.onFullscreenChange(emit);
  } else {
    state = !!document.fullscreenElement;
    document.addEventListener('fullscreenchange', () => emit(!!document.fullscreenElement));
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.altKey && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); void fullscreen.toggle(); }
    }, true);
  }
}

export const fullscreen = {
  /** True when the game fills the whole screen. */
  get(): boolean { return state; },
  /** Whether this host can go fullscreen at all. */
  supported(): boolean { return !!bridge() || !!document.fullscreenEnabled; },
  async set(on: boolean): Promise<void> {
    const b = bridge();
    try {
      if (b) { await b.setFullscreen(on); return; }
      if (on && !document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      else if (!on && document.fullscreenElement) await document.exitFullscreen();
    } catch (err) { console.warn('[fate] fullscreen request refused', err); }
  },
  toggle(): Promise<void> { return this.set(!state); },
  subscribe(f: (on: boolean) => void): () => void { subs.add(f); return () => { subs.delete(f); }; },
};

init();
