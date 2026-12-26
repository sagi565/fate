// Fallback pixel sprites for every VisualBase, used when ArtApi (T7) is not wired in yet,
// or when FX wants a crisp sprite of its own. Drawn in a consistent style via PixelBuf.finish().
import type Phaser from 'phaser';
import type { VisualBase } from '@fate/shared';
import type { ArtApi } from '../contracts';
import { PixelBuf } from './pixel';
import { darken, hexToInt, lighten, luma, mix } from './color';

type Draw = (p: number, s: number) => PixelBuf;

const WHITE = 0xffffff, INK = 0x221a2c;

const DRAW: Record<VisualBase, Draw> = {
  ball: (p) => {
    // A football when the color is light, otherwise a colored ball with seams.
    const b = new PixelBuf(14, 14);
    const base = luma(p) > 0.72 ? 0xf4f4f0 : p;
    const patch = luma(p) > 0.72 ? 0x2a2a34 : darken(p, 0.55);
    b.sphere(7, 7, 6.5, base);
    for (const [x, y] of [[6, 6], [7, 6], [6, 7], [7, 7], [5, 7], [8, 7], [6, 8], [7, 8]]) b.px(x, y, patch);
    for (const [x, y] of [[2, 4], [3, 4], [2, 5], [11, 4], [10, 4], [11, 5], [4, 11], [5, 11], [9, 11], [8, 11], [6, 1], [7, 1]]) b.px(x, y, patch);
    return b.finish({ light: 0, shade: 0.12 });
  },
  orb: (p) => new PixelBuf(12, 12).sphere(6, 6, 5.5, lighten(p, 0.15)).px(4, 3, WHITE).px(3, 4, WHITE).finish({ light: 0.15, outline: darken(p, 0.55) }),
  shuriken: (p, s) => {
    const b = new PixelBuf(15, 15), steel = mix(0xc8d0dc, s, 0.15), edge = mix(0xffffff, p, 0.25);
    b.poly([[7.5, 0], [9, 6], [7.5, 7.5], [6, 6]], steel).poly([[15, 7.5], [9, 9], [7.5, 7.5], [9, 6]], steel);
    b.poly([[7.5, 15], [6, 9], [7.5, 7.5], [9, 9]], steel).poly([[0, 7.5], [6, 6], [7.5, 7.5], [6, 9]], steel);
    b.line(7.5, 1, 8.5, 6, edge).line(14, 7.5, 9, 8.5, edge).line(7.5, 14, 6.5, 9, edge).line(1, 7.5, 6, 6.5, edge);
    b.disc(7.5, 7.5, 1.6, darken(steel, 0.5)).px(7, 7, INK);
    return b.finish({ light: 0.2, shade: 0.25 });
  },
  leaf: (p) => {
    const b = new PixelBuf(12, 8), c = mix(p, 0x5ac83a, 0.3);
    b.ellipse(6, 4, 5.5, 3, c).line(1, 4, 11, 4, darken(c, 0.25));
    return b.finish();
  },
  seed: (p) => new PixelBuf(8, 9).ellipse(4, 5, 3, 3.5, mix(p, 0x9a6a3a, 0.5)).poly([[3, 2], [4, 0], [5, 2]], mix(p, 0x9a6a3a, 0.5)).finish(),
  fireball: (p, s) => {
    const b = new PixelBuf(22, 14), outer = mix(p, 0xff5a1a, 0.3), mid = mix(s, 0xffb030, 0.4);
    b.poly([[0, 7], [8, 1], [15, 2], [20, 7], [15, 12], [8, 13]], outer);
    b.poly([[4, 7], [10, 3], [16, 4], [19, 7], [16, 10], [10, 11]], mid);
    b.ellipse(15, 7, 3.5, 3, lighten(mid, 0.6)).ellipse(16, 7, 1.8, 1.6, WHITE);
    return b.finish({ light: 0.1, shade: 0, outline: darken(outer, 0.5) });
  },
  bolt: (p) => {
    const b = new PixelBuf(22, 11), c = lighten(p, 0.35);
    b.line(0, 5, 5, 2, c, 2).line(5, 2, 9, 7, c, 2).line(9, 7, 14, 2, c, 2).line(14, 2, 18, 6, c, 2).line(18, 6, 21, 4, c, 2);
    b.line(1, 5, 5, 3, WHITE).line(5, 3, 9, 6, WHITE).line(9, 6, 14, 3, WHITE).line(14, 3, 18, 5, WHITE);
    return b.finish({ light: 0, shade: 0, outline: darken(p, 0.4) });
  },
  beam: (p) => new PixelBuf(28, 8).rect(0, 1, 28, 6, p).rect(0, 2, 28, 4, lighten(p, 0.5)).rect(0, 3, 28, 2, WHITE).finish({ light: 0, shade: 0, outline: null }),
  wave: (p) => {
    const b = new PixelBuf(14, 20), c = mix(p, 0x3aa8ff, 0.3);
    b.ellipse(6, 10, 6, 9.5, c);
    b.erase((x, y) => (x - 2) ** 2 / 25 + (y - 10) ** 2 / 64 < 1);
    b.ellipse(10, 10, 2, 7, lighten(c, 0.55));
    return b.finish();
  },
  peel: (p) => {
    const b = new PixelBuf(16, 12), y = mix(p, 0xffd84a, 0.6);
    b.poly([[8, 3], [2, 11], [5, 11], [8, 6]], y).poly([[8, 3], [14, 11], [11, 11], [8, 6]], y).poly([[8, 3], [8, 10], [6, 10]], darken(y, 0.1));
    b.ellipse(8, 3.5, 2.5, 2.5, y).rect(7, 0, 2, 2, 0x6a4a20);
    b.px(3, 10, 0x6a4a20).px(13, 10, 0x6a4a20);
    return b.finish();
  },
  banana: (p) => {
    const b = new PixelBuf(16, 12), y = mix(p, 0xffd84a, 0.6);
    b.ellipse(8, 3, 7.5, 7.5, y);
    b.erase((x, yy) => (x + 0.5 - 8) ** 2 / 36 + (yy + 0.5 + 1) ** 2 / 36 < 1 || yy > 10);
    b.rect(0, 2, 2, 2, 0x6a4a20).rect(14, 3, 2, 2, 0x3a2a10);
    return b.finish({ light: 0.35 });
  },
  pan: (p) => {
    const b = new PixelBuf(22, 13), iron = mix(0x3a3a46, p, 0.15);
    b.ellipse(7, 6.5, 6.5, 6, iron).ellipse(7, 6.5, 4.5, 4, darken(iron, 0.25)).ellipse(6, 5, 1.5, 1.2, lighten(iron, 0.35));
    b.rect(13, 5, 9, 3, 0x6a3a1a).rect(13, 5, 9, 1, 0x9a5a2a);
    return b.finish();
  },
  blade: (p) => {
    const b = new PixelBuf(22, 7), steel = mix(0xdce4ee, p, 0.2);
    b.poly([[4, 2], [19, 2], [22, 3.5], [19, 5], [4, 5]], steel).line(5, 3, 19, 3, WHITE);
    b.rect(2, 0, 2, 7, mix(0xc8a040, p, 0.3)).rect(0, 2.5, 2, 2, 0x5a3a2a);
    return b.finish();
  },
  arrow: (p) => {
    const b = new PixelBuf(22, 7), shaft = 0x9a6a3a;
    b.line(3, 3, 18, 3, shaft).poly([[17, 0], [22, 3.5], [17, 7]], 0xc8d0dc);
    b.poly([[0, 0], [5, 3], [0, 3]], p).poly([[0, 7], [5, 4], [0, 4]], darken(p, 0.2));
    return b.finish({ light: 0.15 });
  },
  rock: (p) => new PixelBuf(13, 12).poly([[2, 3], [6, 0], [11, 2], [13, 7], [9, 12], [3, 11], [0, 7]], mix(0x8a7a6a, p, 0.25)).px(5, 3, 0xbab0a0).px(6, 3, 0xbab0a0).finish({ light: 0.3, shade: 0.35 }),
  bubble: (p) => {
    const b = new PixelBuf(14, 14), c = mix(p, 0x9ae0ff, 0.4);
    b.disc(7, 7, 6.5, c, 0.35);
    b.erase((x, y) => (x + 0.5 - 7) ** 2 + (y + 0.5 - 7) ** 2 < 27);
    b.disc(7, 7, 5.3, lighten(c, 0.3), 0.22).rect(4, 3, 2, 2, WHITE).px(3, 5, WHITE).px(9, 10, lighten(c, 0.6));
    return b.finish({ light: 0, shade: 0, outline: null });
  },
  star: (p) => {
    const b = new PixelBuf(15, 15), c = mix(p, 0xffe060, 0.35), pts: [number, number][] = [];
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 3 : 7.4; pts.push([7.5 + Math.cos(a) * r, 8 + Math.sin(a) * r]); }
    b.poly(pts, c).px(7, 6, WHITE).px(6, 7, lighten(c, 0.6));
    return b.finish({ light: 0.35 });
  },
  feather: (p) => {
    const b = new PixelBuf(18, 7), c = mix(p, 0xf0f0ff, 0.4);
    b.ellipse(9, 3.5, 8, 3, c).line(0, 3.5, 17, 3.5, darken(c, 0.3));
    b.erase((x, y) => (x % 3 === 0 && (y === 0 || y === 6)));
    return b.finish();
  },
  coin: () => new PixelBuf(11, 11).sphere(5.5, 5.5, 5, 0xf0c030).rect(5, 3, 1, 5, 0x9a6a10).finish({ light: 0.2 }),
  skull: (p) => {
    const b = new PixelBuf(12, 12), bone = mix(0xeee8d8, p, 0.15);
    b.ellipse(6, 5, 5.5, 5, bone).rect(3, 8, 6, 3, bone);
    b.rect(3, 5, 2, 2, INK).rect(7, 5, 2, 2, INK).px(6, 8, INK).px(4, 10, darken(bone, 0.4)).px(6, 10, darken(bone, 0.4));
    return b.finish();
  },
  note: (p) => new PixelBuf(10, 12).ellipse(3, 9.5, 3, 2.2, p).rect(5, 1, 1.5, 9, p).rect(5, 1, 4, 2, p).finish({ light: 0.35 }),
  tree: (p, s) => {
    const b = new PixelBuf(44, 60), leaf = mix(p, 0x4aa83a, 0.35), leaf2 = darken(leaf, 0.22), bark = mix(0x6a4428, s, 0.15);
    b.poly([[18, 60], [19, 34], [25, 34], [27, 60]], bark).poly([[14, 60], [19, 55], [20, 60]], bark).poly([[30, 60], [25, 55], [24, 60]], bark);
    b.line(22, 40, 14, 30, bark, 2).line(23, 38, 31, 29, bark, 2);
    b.line(21, 44, 21, 58, darken(bark, 0.25));
    b.ellipse(22, 22, 19, 14, leaf2).ellipse(12, 26, 10, 8, leaf2).ellipse(33, 26, 10, 8, leaf2);
    b.ellipse(21, 18, 15, 11, leaf).ellipse(12, 22, 8, 6, leaf).ellipse(31, 21, 9, 7, leaf);
    b.ellipse(19, 13, 8, 5, lighten(leaf, 0.22)).ellipse(30, 16, 4, 3, lighten(leaf, 0.22)).ellipse(10, 19, 3, 2, lighten(leaf, 0.22));
    for (const [x, y] of [[14, 10], [26, 12], [9, 20], [34, 22], [20, 26], [28, 28]]) b.px(x, y, lighten(leaf, 0.5));
    // eyes: a living treant
    b.rect(19, 44, 2, 2, 0xffe890).rect(24, 44, 2, 2, 0xffe890);
    return b.finish({ light: 0.12, shade: 0.2 });
  },
  plant: (p, s) => {
    const b = new PixelBuf(24, 30), stem = mix(0x3a9a3a, p, 0.3), head = mix(s, 0xd8384a, 0.5);
    b.line(12, 29, 12, 14, stem, 2).ellipse(6, 23, 5, 2.5, stem).ellipse(18, 21, 5, 2.5, stem);
    b.ellipse(12, 9, 8, 7, head).ellipse(12, 11, 6, 2, 0x3a0a14).rect(8, 10, 1, 1, WHITE).rect(11, 10, 1, 1, WHITE).rect(14, 10, 1, 1, WHITE);
    b.px(9, 5, lighten(head, 0.6)).px(14, 4, lighten(head, 0.6)).px(16, 7, lighten(head, 0.6));
    return b.finish();
  },
  clone: (p, s) => {
    const b = new PixelBuf(20, 36), skin = 0xf0c8a0, cloth = mix(p, 0xff8a2a, 0.2), dark = mix(s, 0x2a2a46, 0.4);
    b.ellipse(10, 7, 6, 6, 0xf0b040).rect(4, 4, 2, 3, 0xf0b040).rect(14, 4, 2, 3, 0xf0b040);
    b.ellipse(10, 9, 4.5, 4.2, skin).rect(5, 6, 10, 2, 0x4a5a7a).rect(9, 6, 2, 2, 0xc8d0dc);
    b.rect(8, 9, 1, 2, INK).rect(11, 9, 1, 2, INK);
    b.poly([[5, 14], [15, 14], [16, 25], [4, 25]], cloth).rect(4, 22, 12, 2, dark);
    b.rect(5, 25, 4, 9, dark).rect(11, 25, 4, 9, dark).rect(4, 33, 5, 3, INK).rect(11, 33, 5, 3, INK);
    b.rect(2, 15, 3, 8, cloth).rect(15, 15, 3, 8, cloth).rect(2, 22, 3, 2, skin).rect(15, 22, 3, 2, skin);
    return b.finish({ light: 0.18, shade: 0.18 });
  },
  beast: (p, s) => {
    const b = new PixelBuf(34, 24), fur = mix(p, 0x8a8aa0, 0.3), belly = lighten(fur, 0.35);
    b.ellipse(15, 12, 11, 6.5, fur).ellipse(27, 8, 6, 5, fur).poly([[25, 3], [26, 0], [28, 3]], fur).poly([[29, 3], [31, 0], [31, 4]], fur);
    b.poly([[31, 8], [34, 10], [30, 11]], fur).px(29, 7, mix(s, 0xffe040, 0.5)).px(33, 9, INK);
    b.rect(7, 16, 3, 8, darken(fur, 0.15)).rect(12, 16, 3, 8, fur).rect(19, 16, 3, 8, darken(fur, 0.15)).rect(23, 15, 3, 9, fur);
    b.poly([[4, 10], [0, 4], [2, 3], [6, 8]], fur).ellipse(15, 15, 8, 2.5, belly);
    return b.finish();
  },
  wall: (p) => {
    const b = new PixelBuf(18, 48), stone = mix(0x8a8070, p, 0.2);
    b.rect(0, 0, 18, 48, stone);
    for (let y = 0; y < 48; y += 8) { b.line(0, y, 17, y, darken(stone, 0.3)); const o = (y / 8) % 2 ? 4 : 10; b.line(o, y, o, y + 7, darken(stone, 0.3)); }
    for (let y = 2; y < 48; y += 8) b.px(3, y, lighten(stone, 0.3)).px(13, y + 3, lighten(stone, 0.3));
    return b.finish({ light: 0.15, shade: 0.2 });
  },
  spike: (p) => new PixelBuf(12, 18).poly([[0, 18], [6, 0], [12, 18]], mix(0x9a8a7a, p, 0.3)).line(6, 2, 4, 17, lighten(mix(0x9a8a7a, p, 0.3), 0.35)).finish(),
  ring: (p) => {
    const b = new PixelBuf(16, 16);
    b.disc(8, 8, 7.5, mix(p, 0xffd860, 0.3));
    b.erase((x, y) => (x + 0.5 - 8) ** 2 + (y + 0.5 - 8) ** 2 < 20);
    return b.finish({ light: 0.4 });
  },
  cloud: (p) => new PixelBuf(26, 14).ellipse(8, 9, 7, 5, lighten(p, 0.7)).ellipse(15, 6, 8, 6, lighten(p, 0.75)).ellipse(20, 9, 6, 4.5, lighten(p, 0.65)).finish({ light: 0.3, shade: 0.12 }),
  fist: (p) => {
    const b = new PixelBuf(15, 13), skin = mix(0xf0c090, p, 0.25);
    b.ellipse(8, 6.5, 6.5, 6, skin).rect(0, 4, 4, 6, mix(p, 0xd84030, 0.5));
    for (let i = 0; i < 4; i++) b.line(13, 2 + i * 2.7, 10, 2 + i * 2.7, darken(skin, 0.3));
    b.ellipse(8, 10, 3, 1.5, lighten(skin, 0.2));
    return b.finish();
  },
  card: (p) => new PixelBuf(10, 14).rect(0, 0, 10, 14, 0xf8f4ec).rect(1, 1, 8, 12, 0xf8f4ec).poly([[5, 3], [8, 7], [5, 11], [2, 7]], mix(p, 0xd02040, 0.4)).finish({ light: 0, shade: 0.15 }),
  hammer: (p) => {
    const b = new PixelBuf(18, 18), steel = mix(0xb8c0cc, p, 0.15), wood = 0x7a4a2a;
    b.rect(8, 7, 3, 11, wood).rect(8, 10, 3, 1, darken(wood, 0.3)).rect(8, 13, 3, 1, darken(wood, 0.3)).rect(1, 0, 16, 8, steel);
    b.rect(1, 0, 16, 2, lighten(steel, 0.45)).rect(1, 6, 16, 2, darken(steel, 0.3)).rect(4, 2, 1, 4, darken(steel, 0.25)).rect(13, 2, 1, 4, darken(steel, 0.25));
    return b.finish();
  },
  bird: (p) => {
    const b = new PixelBuf(20, 12), c = darken(p, 0.25);
    b.poly([[10, 5], [4, 0], [0, 5], [4, 5], [6, 8], [10, 9]], c).poly([[10, 5], [16, 0], [20, 5], [16, 5], [14, 8], [10, 9]], c).ellipse(10, 7, 2.2, 4, c);
    b.px(9, 5, 0xffe08a).px(11, 5, 0xffe08a);
    return b.finish({ light: 0.1 });
  },
  web: () => {
    const b = new PixelBuf(15, 15), w = 0xf4f8ff;
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4, x = Math.cos(a) * 7, y = Math.sin(a) * 7; b.line(7.5 - x, 7.5 - y, 7.5 + x, 7.5 + y, w); }
    for (const r of [3, 6]) for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, q = a + Math.PI / 4; b.line(7.5 + Math.cos(a) * r, 7.5 + Math.sin(a) * r, 7.5 + Math.cos(q) * r, 7.5 + Math.sin(q) * r, w); }
    return b.finish({ light: 0, shade: 0, outline: 0x8a98b8 });
  },
  anchor: (p) => {
    const b = new PixelBuf(15, 17), iron = mix(0x6a7080, p, 0.2);
    b.rect(6.5, 3, 2, 12, iron).disc(7.5, 2.5, 2.5, iron).rect(3, 5, 9, 2, iron);
    b.line(1, 10, 6, 15, iron, 2).line(14, 10, 9, 15, iron, 2).poly([[0, 8], [3, 10], [0, 12]], iron).poly([[15, 8], [12, 10], [15, 12]], iron);
    b.erase((x, y) => (x - 7) ** 2 + (y - 2) ** 2 < 1.5);
    return b.finish();
  },
  flame: (p, s) => {
    const b = new PixelBuf(12, 18), o = mix(p, 0xff6a1a, 0.3), m = mix(s, 0xffc040, 0.4);
    b.poly([[6, 0], [11, 9], [10, 15], [6, 18], [2, 15], [1, 9], [4, 5], [5, 8]], o);
    b.poly([[6, 6], [9, 11], [8, 16], [6, 17], [4, 16], [3, 11]], m).ellipse(6, 14, 1.8, 2.5, lighten(m, 0.7));
    return b.finish({ light: 0, shade: 0, outline: darken(o, 0.45) });
  },
  shard: (p) => {
    const b = new PixelBuf(9, 18), c = mix(p, 0xa8ecff, 0.35);
    b.poly([[4.5, 0], [9, 7], [4.5, 18], [0, 7]], c).poly([[4.5, 0], [4.5, 18], [0, 7]], lighten(c, 0.3)).line(4, 2, 2, 7, WHITE);
    return b.finish({ light: 0, shade: 0.15 });
  },
  vine: (p) => {
    const b = new PixelBuf(10, 34), c = mix(p, 0x3a9a3a, 0.4);
    for (let y = 0; y < 34; y++) { const x = 5 + Math.sin(y / 4) * 2.5; b.rect(x - 1, y, 2.5, 1, c); }
    for (let y = 4; y < 32; y += 7) { const x = 5 + Math.sin(y / 4) * 2.5; b.ellipse(x + (y % 14 ? 3 : -3), y, 2.5, 1.5, lighten(c, 0.2)); }
    return b.finish();
  },
  slash: (p) => {
    const b = new PixelBuf(16, 22), c = lighten(p, 0.4);
    b.ellipse(4, 11, 10, 10.5, c);
    b.erase((x, y) => (x + 0.5 - 1) ** 2 / 64 + (y + 0.5 - 11) ** 2 / 90 < 1 || x < 2);
    return b.finish({ light: 0.4, shade: 0, outline: null });
  },
  book: (p) => new PixelBuf(14, 11).rect(0, 1, 14, 10, mix(p, 0x6a2a3a, 0.4)).rect(1, 0, 12, 9, 0xf4ecd8).line(7, 0, 7, 9, 0xb0a080).rect(2, 2, 4, 1, 0x8a8070).rect(8, 2, 4, 1, 0x8a8070).rect(2, 4, 4, 1, 0x8a8070).finish({ light: 0.1 }),
  crown: (p) => new PixelBuf(14, 10).poly([[0, 2], [3.5, 5], [7, 0], [10.5, 5], [14, 2], [13, 10], [1, 10]], mix(0xf0c030, p, 0.2)).px(7, 6, 0xd02040).px(3, 7, 0x3a8aff).px(11, 7, 0x3a8aff).finish({ light: 0.35 }),
  food: (p) => {
    const b = new PixelBuf(14, 12), bun = mix(0xd8903a, p, 0.15);
    b.ellipse(7, 4, 6.5, 4, bun).rect(1, 6, 12, 2, 0x5ab83a).rect(1, 7, 12, 2, 0x7a3a1a).ellipse(7, 10, 6, 2, bun);
    b.px(4, 2, 0xfff0c0).px(8, 1, 0xfff0c0).px(10, 3, 0xfff0c0);
    return b.finish();
  },
  wing: (p) => {
    const b = new PixelBuf(18, 14), c = mix(p, 0xf8f8ff, 0.5);
    b.poly([[0, 4], [8, 0], [18, 2], [14, 8], [16, 10], [10, 14], [4, 10]], c);
    for (let i = 0; i < 4; i++) b.line(6 + i * 3, 4 + i, 8 + i * 3, 12 - i, darken(c, 0.15));
    return b.finish();
  },
};

let artRef: ArtApi | null = null;
export function setArtProvider(art: ArtApi | null): void { artRef = art; }

/** Texture key for a visual base. Uses T7's ArtApi when available, else our pixel fallback. */
export function visualTexture(scene: Phaser.Scene, visual: VisualBase, color: string | number, secondary?: string | number): string {
  if (artRef) {
    try {
      const key = artRef.ensureVisual(scene, visual, toHex(color), secondary === undefined ? undefined : toHex(secondary));
      if (key && scene.textures.exists(key)) return key;
    } catch { /* fall back */ }
  }
  const p = hexToInt(color), s = secondary === undefined ? lighten(p, 0.3) : hexToInt(secondary);
  const key = `fxv:${visual}:${p.toString(16)}:${s.toString(16)}`;
  if (!scene.textures.exists(key)) {
    const draw = DRAW[visual] ?? DRAW.orb;
    const buf = draw(p, s);
    scene.textures.addCanvas(key, buf.toCanvas(1));
  }
  return key;
}

const toHex = (c: string | number): string => '#' + hexToInt(c).toString(16).padStart(6, '0');

/** First frame of a visual texture (art sheets are multi-frame strips; ours are single images). */
export function visualFrame(scene: Phaser.Scene, key: string): string {
  const t = scene.textures.get(key);
  return t ? String(t.firstFrame) : '__BASE';
}

/** Start the art team's loop animation on a sprite, if this visual has one. */
export function playVisualLoop(scene: Phaser.Scene, spr: Phaser.GameObjects.Sprite, key: string): void {
  const anim = `${key}:loop`;
  if (scene.anims.exists(anim)) spr.play({ key: anim, startFrame: Math.floor(Math.random() * 4) % Math.max(1, scene.anims.get(anim).frames.length) });
}

/** How a sprite of this visual should be oriented while flying. */
export function motionStyle(v: VisualBase): 'align' | 'spin' | 'bob' | 'flutter' {
  switch (v) {
    case 'arrow': case 'fireball': case 'bolt': case 'beam': case 'feather': case 'blade': case 'wave': case 'shard': case 'slash': case 'wing': case 'vine': case 'spike': case 'fist':
      return 'align';
    case 'shuriken': case 'ball': case 'peel': case 'banana': case 'pan': case 'card': case 'coin': case 'rock': case 'star': case 'hammer': case 'web': case 'anchor': case 'crown': case 'food': case 'ring':
      return 'spin';
    case 'leaf': case 'note': case 'seed': case 'book':
      return 'flutter';
    default:
      return 'bob';
  }
}

/** Visuals that are "grown" from the ground rather than popped in. */
export function isGrown(v: VisualBase): boolean {
  return v === 'tree' || v === 'plant' || v === 'vine' || v === 'wall' || v === 'spike' || v === 'rock';
}

/** A character sprite's scale at rest: its springs squash and stretch it around this, never by more than a third. */
export function restScale(s: { scaleY: number }): number {
  const k = Math.abs(s.scaleY);
  return k > 0.7 && k < 1.4 ? 1 : k;
}
