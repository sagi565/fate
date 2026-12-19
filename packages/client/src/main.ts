// ============================================================================
// Fate web client entry.
//   canvas (Phaser, integer-scaled 640×360 world)  ← src/core
//   #ui DOM overlay above it                        ← src/ui (T8)
//   store + websocket                               ← src/state, src/net
// ============================================================================
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/700.css';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';
import '@fontsource/vt323/400.css';

import Phaser from 'phaser';
import { VIEW_H, VIEW_W } from '@fate/shared';
import { createStore } from './state/store';
import { createNet } from './net/client';
import { loadModules } from './core/modules';
import { applyDisplay, computeDisplay, display } from './core/display';
import { provideContext, type GameContext } from './core/context';
import { BootScene } from './core/scenes/BootScene';
import { WorldScene } from './core/scenes/WorldScene';
import { trackSession } from './core/session';

async function start(): Promise<void> {
  const store = createStore();
  trackSession(store);
  const net = createNet(store);
  // Connect right away: the UI shows the title while the socket handshakes.
  net.connect();

  const mods = await loadModules();

  applyDisplay(computeDisplay());
  const d = display();

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: VIEW_W * d.zoom,
    height: VIEW_H * d.zoom,
    backgroundColor: '#07060c',
    pixelArt: true,
    antialias: false,
    antialiasGL: false,
    roundPixels: false, // positions are snapped to the zoomed grid by core/display.snap
    disableContextMenu: true,
    banner: false,
    // No delta smoothing: Phaser's smoothing clamps delta to 1/60 s, which would slow the
    // predicted player below server speed on low-fps machines. The world uses real time.
    fps: { target: 60, smoothStep: false },
    scale: { mode: Phaser.Scale.NONE, autoRound: true },
    render: { powerPreference: 'high-performance', clearBeforeRender: true, mipmapFilter: '' },
    input: { activePointers: 2 },
    audio: { noAudio: true }, // all sound is WebAudio in src/audio (T9)
    scene: [BootScene, WorldScene],
  });

  const ctx: GameContext = { store, net, mods };
  provideContext(game, ctx);

  // ---- integer scaling with letterboxing -----------------------------------
  let lastZoom = d.zoom;
  const relayout = () => {
    const next = computeDisplay();
    if (next.zoom !== lastZoom) {
      lastZoom = next.zoom;
      game.scale.resize(VIEW_W * next.zoom, VIEW_H * next.zoom);
    }
    applyDisplay(next);
    game.scale.refresh(); // pointer mapping follows the new CSS size
  };
  window.addEventListener('resize', relayout);
  window.matchMedia?.(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener?.('change', relayout);

  // ---- DOM UI ----------------------------------------------------------------
  const uiRoot = document.getElementById('ui')!;
  try {
    mods.ui.mount(uiRoot, store, mods.art, mods.audio);
  } catch (err) {
    console.error('[fate] UI failed to mount', err);
  }

  // ---- audio unlock on first gesture -------------------------------------------
  const unlock = () => {
    try { mods.audio.unlock(); } catch (err) { console.warn('[fate] audio unlock failed', err); }
    window.removeEventListener('pointerdown', unlock, true);
    window.removeEventListener('keydown', unlock, true);
    window.removeEventListener('touchend', unlock, true);
  };
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
  window.addEventListener('touchend', unlock, true);

  // Dev / QA handle (Playwright drives the client through this).
  (window as unknown as { __fate: unknown }).__fate = { store, net, game, mods };
}

void start();
