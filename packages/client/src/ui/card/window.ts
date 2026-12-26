import type { WinDef } from '../windows/manager';

export const cardWindow: WinDef = {
  id: 'card', title: 'Fate Card', glyph: 'card', key: 'C', width: 260,
  pos: (vw, vh) => ({ x: Math.round(vw / 2 - 130), y: Math.round(Math.max(30, vh / 2 - 130)) }),
  build() { return { update() { /* owned by the card feature */ } }; },
};
