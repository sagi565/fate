// Shared runtime context handed to every scene (via the game registry).
import type Phaser from 'phaser';
import type { NetClient } from '../net/client';
import type { ClientStore } from '../state/store';
import type { Modules } from './modules';

export interface GameContext {
  store: ClientStore;
  net: NetClient;
  mods: Modules;
}

const KEY = 'fate.ctx';

export function provideContext(game: Phaser.Game, ctx: GameContext): void {
  game.registry.set(KEY, ctx);
}

export function useContext(scene: Phaser.Scene): GameContext {
  const ctx = scene.registry.get(KEY) as GameContext | undefined;
  if (!ctx) throw new Error('GameContext missing — scenes must be started by main.ts');
  return ctx;
}
