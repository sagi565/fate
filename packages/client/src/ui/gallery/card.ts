// Fate Card scenes with real names from the engine: six very different cards, and names that are hard to fit.
import { analyzeName } from '@fate/name-engine';
import { forgeJob, neutralDeeds } from '@fate/skill-forge';
import type { CharacterState, SkillDef } from '@fate/shared';
import type { GameState, Scene } from '../gallery';
import { cardOf, type CardData } from '../card/data';
import { renderCard } from '../card/render';

/** A newborn (2 attacks) or, with jobs, a grown character (3). */
function born(name: string, jobs = 1): CardData {
  const g = analyzeName(name);
  let skills: SkillDef[] = [], job = null as unknown as CharacterState['job'];
  for (let j = 0; j < jobs; j++) {
    const o = forgeJob({ genome: g, rank: g.birthRank, rankPower: g.rankPower, jobIndex: j, level: [1, 10, 30, 60][j], deeds: neutralDeeds(), previousSkills: skills });
    skills = [...(j ? o.upgradedSkills : []), ...o.newSkills]; job = o.job;
  }
  return cardOf({ genome: g, rank: g.birthRank, skills, job } as CharacterState);
}
const bare = (d: CardData): CardData => ({ ...d, attacks: [] });

const SETS: Record<string, () => CardData[]> = {
  'cards': () => [born('Zeus'), born('Banana', 3), born('Kevin'), born('Sock', 3), born('Blorp'), born('Skibidi')],
  'cards-2': () => [born('Dragon', 3), born('Elsa'), born('ShadowWolf', 3), born('Pillow'), born('Poopy', 3), born('Qzxv')],
  'cards-hard': () => [born('Wwwwwwwwwwwwwwww'), born('FrozenDragonKing', 4), bare(born('Messi')), born('Iii'),
    { ...born('River', 3), name: 'MMMMMMMMMMMMMMMM', concept: 'a very long meaning that somebody at the AI desk forgot to shorten before it was sent to the player', attacks: born('River', 3).attacks.map((a) => ({ ...a, name: 'Unbelievably Long Technique Of The Seven Winds', line: 'Wwwwwwwwwwww wwwwwwwwwwww wwwwwwwwwwwwwww mmm' })) }, bare(born('Ghost'))],
};

export function cardScenes(game: GameState): Record<string, Scene> {
  const out: Record<string, Scene> = {
    'card-window': { title: 'Fate Card window', group: 'Fate Card', initial: game('Messi'), run(st) { st.set({ windows: { ...st.get().windows, card: true } }); } },
    'card-button': { title: 'Share in the character window', group: 'Fate Card', initial: game('BlackBear'), run(st) { st.set({ windows: { ...st.get().windows, stats: true } }); } },
  };
  for (const [k, make] of Object.entries(SETS)) out[k] = {
    title: `Fate Cards (${k})`, group: 'Fate Card', initial: { screen: 'title' }, run() {
      const box = document.createElement('div');
      box.style.cssText = 'position:fixed;inset:0;z-index:999;background:#222;display:flex;gap:8px;overflow:auto;align-items:flex-start';
      document.body.appendChild(box);
      const all = make(), cards: HTMLCanvasElement[] = [];
      void (async () => {
        for (const d of all) { const c = await renderCard(d); c.style.cssText = `width:calc((100vw - ${all.length * 8}px)/${all.length});height:auto;display:block`; box.append(c); cards.push(c); }
        (window as unknown as { __cards: unknown }).__cards = cards;
      })();
    },
  };
  return out;
}
