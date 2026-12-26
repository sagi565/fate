// ============================================================================
// Fate web client entry.
//   canvas (Phaser, 640×360 world units at full device resolution) ← src/core
//   #ui DOM overlay above it                        ← src/ui (T8)
//   store + websocket                               ← src/state, src/net
// ============================================================================
import './core/fonts';
import './core/fullscreen'; // F11 / Alt+Enter + Settings toggle (desktop bridge or Fullscreen API)

import Phaser from 'phaser';
import { adultsOnly } from './core/adults';
import { createStore } from './state/store';
import { createNet } from './net/client';
import { loadModules } from './core/modules';
import { applyDisplay, computeDisplay, display } from './core/display';
import { setArtRes } from './art/core/res';
import { provideContext, type GameContext } from './core/context';
import { BootScene } from './core/scenes/BootScene';
import { WorldScene } from './core/scenes/WorldScene';
import { trackSession } from './core/session';
import { trackLooks } from './core/looks';

async function start(): Promise<void> {
  await adultsOnly(); // before the socket: nothing leaves this device until then
  const store = createStore();
  trackSession(store);
  trackLooks(store);
  const net = createNet(store);
  // Connect right away: the UI shows the title while the socket handshakes.
  net.connect();

  const mods = await loadModules();

  applyDisplay(computeDisplay());
  const d = display();
  // Paint procedural textures at (about) the screen's texel density: 2× for 720p,
  // 3× for 1080p, 4× for 1440p and up. Kept for the session (textures are cached).
  setArtRes(Math.max(2, Math.min(4, Math.ceil(d.zoom - 0.15))));

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: d.bufferW,
    height: d.bufferH,
    backgroundColor: '#07060c',
    // Hand-painted HD look: smooth texture filtering + antialiased geometry.
    pixelArt: false,
    antialias: true,
    antialiasGL: true,
    roundPixels: false, // positions are snapped to the device-pixel grid by core/display.snap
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

  // ---- full-resolution backbuffer with letterboxing --------------------------
  let lastW = d.bufferW, lastH = d.bufferH;
  const relayout = () => {
    const next = computeDisplay();
    if (next.bufferW !== lastW || next.bufferH !== lastH) {
      lastW = next.bufferW; lastH = next.bufferH;
      game.scale.resize(next.bufferW, next.bufferH);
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
