// The audio part of fx-gallery.html: biome ambience and creature voices. (Songs and sound effects
// already have buttons there, listed straight from THEMES and RECIPES.)
import { AMBIENCES } from './ambience';
import { audio } from './index';
import { SHAPES, type CreatureAct } from './voices';
import type { Biome } from '@fate/shared';

const panel = document.getElementById('panel');
const section = (title: string): HTMLElement => {
  const s = document.createElement('section'), h = document.createElement('h3'), row = document.createElement('div');
  h.textContent = title; row.className = 'btns'; s.append(h, row); panel?.append(s);
  return row;
};
const button = (row: HTMLElement, label: string, run: () => void) => {
  const b = document.createElement('button');
  b.textContent = label; b.onclick = () => { audio.unlock(); run(); };
  row.append(b);
};

const amb = section('Ambience (also sets the ground for step / land)');
for (const k of Object.keys(AMBIENCES)) button(amb, k, () => (k === 'port' ? audio.ambience('coast', { town: true }) : audio.ambience(k as Biome)));
button(amb, 'Stop', () => audio.ambience(null));
button(amb, 'step', () => audio.sfx('step'));
button(amb, 'land', () => audio.sfx('land'));

let boss = false;
const voices = section('Creature voices');
const toggle = document.createElement('button');
toggle.textContent = 'size: normal';
toggle.onclick = () => { boss = !boss; toggle.textContent = boss ? 'size: boss' : 'size: normal'; };
voices.append(toggle);
for (const shape of SHAPES) for (const act of ['hurt', 'attack', 'death', 'roar'] as CreatureAct[]) {
  button(voices, `${shape} ${act}`, () => audio.creature(shape, act, act === 'roar' || boss ? { size: 2.8, boss: true } : {}));
}
