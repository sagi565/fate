import type { WinDef } from './manager';

export const courtWindow: WinDef = {
  id: 'court', title: 'Court', glyph: 'helmet', key: 'U', width: 260,
  pos: (vw, vh) => ({ x: Math.round(vw / 2 - 130), y: Math.round(Math.max(30, vh / 2 - 130)) }),
  build() { return { update() { /* owned by the court feature */ } }; },
};
