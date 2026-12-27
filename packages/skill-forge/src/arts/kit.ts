// The kit() reader: turns a character's block of lines into typed moves.
import type { ArtPathMove, BuffComp, Element, Spell, StatusId, SummonComp, VisualBase } from '@fate/shared';
import { FORMS, type ArtOpts } from './forms';

/** A move of a form of ours, or (from the AI) a spell of its own. */
export interface ArtMove { name: string; form: string; opts: ArtOpts; flavor: string; spell?: Spell; self?: ArtPathMove['self']; sees?: string }
export interface ArtTrait { name: string; stats: BuffComp['stat'][]; flavor: string }
export interface ArtKit {
  /** Names this kit belongs to; the first is its owner. */
  names: string[];
  element: Element; color: string; titles: string[];
  basic: ArtMove;
  /** Two moves per job, jobs 0..5. */
  jobs: ArtMove[][];
  traits: ArtTrait[];
  /** Jobs before this one do not belong to the kit (a path written for a character who was already on the way). */
  from?: number;
}

/** Shorthand used by the kits for things that have no sprite or status of their own. */
const LOOKS: Record<string, VisualBase> = { claw: 'blade', staff: 'spike', gear: 'ring', shield: 'wall' };
const AILMENTS: Record<string, StatusId> = { sleep: 'stun' };
const STATS: Record<string, BuffComp['stat']> = { mana: 'mpregen', hp: 'def' };
const statList = (s: string): BuffComp['stat'][] => [...new Set(s.split(',').map((x) => STATS[x] ?? (x as BuffComp['stat'])))];

function parseOpts(text: string): { form: string; opts: ArtOpts } {
  const [form, ...rest] = text.trim().split(/\s+/);
  const o: ArtOpts = {};
  for (const w of rest) {
    const m = /^(n|x)([\d.]+)$/.exec(w);
    if (m) { o[m[1] as 'n' | 'x'] = Number(m[2]); continue; }
    const i = w.indexOf(':'), k = w.slice(0, i), v = w.slice(i + 1);
    if (k === 'e') o.e = v as Element;
    else if (k === 's') o.s = v.split(',').map((x) => AILMENTS[x] ?? x).join(',');
    else if (k === 'c') o.c = v;
    else if (k === 'v') o.v = LOOKS[v] ?? (v as VisualBase);
    else if (k === 'a') o.a = LOOKS[v] ?? (v as VisualBase);
    else if (k === 'b') o.b = v as SummonComp['behavior'];
    else if (k === 'up') o.up = statList(v).join(',');
    else throw new Error(`kit option "${w}" is unknown`);
  }
  return { form: form!, opts: o };
}

export function kit(names: string, element: Element, color: string, titles: string, block: string): ArtKit {
  const moves: ArtMove[] = [], traits: ArtTrait[] = [];
  for (const line of block.trim().split('\n')) {
    const [name = '', spec = '', flavor = ''] = line.split('|').map((x) => x.trim());
    if (name.startsWith('+')) { traits.push({ name: name.slice(1), stats: statList(spec), flavor }); continue; }
    const { form, opts } = parseOpts(spec);
    if (!FORMS[form]) throw new Error(`${names}: form "${form}" is unknown`);
    moves.push({ name, form, opts, flavor });
  }
  const [basic, ...rest] = moves;
  return { names: names.split(' '), element, color, titles: titles.split(',').map((t) => t.trim()), basic: basic!, jobs: [0, 1, 2, 3, 4, 5].map((j) => rest.slice(j * 2, j * 2 + 2)), traits };
}
