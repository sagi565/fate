import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { analyzeName } from '@fate/name-engine';
import { forgeJob, neutralDeeds } from '@fate/skill-forge';
import { GAME_NAME, type CharacterState, type CharacterSummary, type Rank, type SkillDef } from '@fate/shared';
import { GAME_ADDRESS, RANK_CALL, attackLine, bestAttacks, cardOf, cardOfSummary, fileName, recall, remember, shareText } from '../src/ui/card/data';
import { drawFateCard } from '../src/ui/card/draw';

const RANKS: Rank[] = ['E', 'D', 'C', 'B', 'A', 'S'];
function born(name: string, jobs = 1): CharacterState {
  const genome = analyzeName(name);
  let skills: SkillDef[] = [], job = null as unknown as CharacterState['job'];
  for (let j = 0; j < jobs; j++) {
    const o = forgeJob({ genome, rank: genome.birthRank, rankPower: genome.rankPower, jobIndex: j, level: 1 + j * 20, deeds: neutralDeeds(), previousSkills: skills });
    skills = [...(j ? o.upgradedSkills : []), ...o.newSkills]; job = o.job;
  }
  return { id: 'secret-id', token: 'secret-token', loginCode: 'SECRET-CODE', genome, rank: genome.birthRank, level: 1, skills, job } as unknown as CharacterState;
}

/** A 2D context that only measures (every letter 0.62 em) and notes what was written where. */
interface Written { text: string; x0: number; x1: number; y: number }
function fakeCanvas(log: Written[]) {
  const make = () => {
    let at = { x: 0, y: 0, sx: 1 }; const stack: typeof at[] = [];
    const own: Record<string, unknown> = { font: '10px x', textAlign: 'left' };
    const size = () => Number(/([\d.]+)px/.exec(own.font as string)![1]);
    const width = (t: string) => [...t].length * size() * 0.62;
    const grad = { addColorStop() {} };
    const fns: Record<string, (...a: never[]) => unknown> = {
      save: () => { stack.push({ ...at }); }, restore: () => { at = stack.pop() ?? at; },
      setTransform: () => { at = { x: 0, y: 0, sx: 1 }; }, translate: (x: number, y: number) => { at = { ...at, x: at.x + x * at.sx, y: at.y + y }; }, scale: (x: number) => { at = { ...at, sx: at.sx * x }; },
      measureText: (t: string) => ({ width: width(t), actualBoundingBoxLeft: 0, actualBoundingBoxRight: width(t), actualBoundingBoxAscent: size() * 0.7, actualBoundingBoxDescent: 1 }),
      fillText: (t: string, x: number, y: number) => { const w = width(t) * at.sx, x0 = at.x + x * at.sx - (own.textAlign === 'center' ? w / 2 : 0); log.push({ text: t, x0, x1: x0 + w, y: at.y + y }); },
      createLinearGradient: () => grad, createRadialGradient: () => grad,
    } as never;
    const g = new Proxy(own, { get: (o, k: string) => fns[k] ?? (k in o ? o[k] : () => undefined), set: (o, k: string, v) => { o[k] = v; return true; } });
    return g as unknown as CanvasRenderingContext2D;
  };
  return make;
}

describe('fate card', () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('has a line for every rank, and shares the name, the rank and the question', () => {
    for (const r of RANKS) { expect(RANK_CALL[r].length).toBeGreaterThan(5); expect(shareText({ name: 'Zeus', rank: r })).toMatch(/got [EDCBAS]\. .*\?$/); }
    expect(shareText({ name: 'Zeus', rank: 'S' })).toBe(`I typed "Zeus" into ${GAME_NAME} and got S. What are you?`);
    expect(Object.values(RANK_CALL).join('')).not.toMatch(/—/);
    expect(fileName({ name: 'Ze/us..', rank: 'S' })).toBe(`${GAME_NAME}-Zeus-S.png`);
  });

  it('shows the best attacks first, never passives, with short lines', () => {
    const me = born('Dragon', 4), top = bestAttacks(me.skills);
    expect(top).toHaveLength(3);
    const passive = new Set(me.skills.filter((s) => s.kind === 'passive').map((s) => s.name));
    expect(top.some((a) => passive.has(a.name))).toBe(false);
    if (me.skills.some((s) => s.kind === 'ultimate')) expect(top[0].ultimate).toBe(true);
    for (const a of top) expect(a.line.length).toBeLessThanOrEqual(55);
    // a newborn has the moves of its first job, the plain weapon hit last
    expect(bestAttacks(born('Zeus').skills).map((a) => a.name)).toEqual(['Thrown Bolt', 'Judgment', 'Spark Flick']);
    expect(attackLine({ fantasy: 'x'.repeat(90), description: `${'word '.repeat(30)}end` }).length).toBeLessThanOrEqual(55);
    expect(attackLine({ fantasy: '', description: 'Rains down 6 bolts for 40%; 45% to shock (1.2s).' })).toBe('Rains down 6 bolts for 40%');
  });

  it('remembers attacks for the hall of names, and survives broken storage', () => {
    const me = born('Banana');
    expect(recall('banana')).toEqual([]);
    remember(me);
    const sum = { id: 'secret-id', name: 'Banana', rank: 'A', rankPower: 50, concept: 'c', jobTitle: 'Peel', elements: ['nature'], appearance: me.genome.appearance, palette: me.genome.palette, flags: [] } as unknown as CharacterSummary;
    expect(cardOfSummary(sum).attacks).toEqual(cardOf(me).attacks);
    localStorage.setItem('fate.card.attacks', '{"banana":[{"name":1}],"x":7}');
    expect(recall('Banana')).toEqual([]); expect(recall('x')).toEqual([]);
    localStorage.setItem('fate.card.attacks', 'nonsense'); expect(recall('Banana')).toEqual([]);
  });

  it('carries nothing private', () => {
    expect(JSON.stringify(cardOf(born('Zeus')))).not.toMatch(/secret/i);
  });

  it('keeps every word inside the zone apps leave free, for any name', () => {
    for (const [name, jobs] of [['Zeus', 1], ['Iii', 1], ['Wwwwwwwwwwwwwwww', 1], ['FrozenDragonKing', 4], ['Skibidi', 3]] as const) {
      const log: Written[] = [], make = fakeCanvas(log);
      vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => make() }) });
      const d = cardOf(born(name, jobs));
      drawFateCard(make(), d, { figure: null, glyphs: d.attacks.map(() => null) });
      const words = log.filter((w) => w.text.length > 1);
      expect(words.map((w) => w.text)).toContain(d.name); // whole, never cut
      expect(words.map((w) => w.text)).toContain(GAME_ADDRESS);
      for (const w of words) {
        expect(w.x0, w.text).toBeGreaterThanOrEqual(60); expect(w.x1, w.text).toBeLessThanOrEqual(1000); expect(w.y, w.text).toBeGreaterThan(110);
        if (w.y > 1632) expect([GAME_NAME.toUpperCase(), 'Your name is your destiny.']).toContain(w.text);
      }
    }
  });
});
