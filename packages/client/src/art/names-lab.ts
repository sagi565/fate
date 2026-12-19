// Names Lab (open /names-lab.html?names=Goku,Naruto): what a name looks like and
// how it fights — portrait, idle/attack/cast frames and the forged skills.
// Visual QA for character design and skill variety.
import { analyzeName } from '@fate/name-engine';
import { forgeJob, neutralDeeds } from '@fate/skill-forge';
import type { NameGenome, SkillDef } from '@fate/shared';
import { renderPortrait } from './portrait';
import { LookInput, renderPose, lookSeed } from './character/sheet';
import { makeKit } from './character/kit';
import { buildAnims } from './character/pose';
import { hashStr } from './core/rng';
import { resOf } from './core/res';

const DEFAULT = ['Goku', 'Naruto', 'Luffy', 'Messi', 'Thor', 'Zeus', 'Pikachu', 'Tree', 'Banana', 'Sarah', 'Bob', 'Kevin', 'Dragon', 'Shadow', 'Batman', 'Elsa'];
const q = new URLSearchParams(location.search);
const names = (q.get('names')?.split(',').map((s) => s.trim()).filter(Boolean)) ?? DEFAULT;
const root = document.getElementById('root')!;

function scaled(src: HTMLCanvasElement, s: number, cls = ''): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const k = resOf(src);
  c.width = Math.round((src.width / k) * s); c.height = Math.round((src.height / k) * s); c.className = cls;
  const x = c.getContext('2d')!; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

export function lookOf(g: NameGenome): LookInput {
  return { appearance: g.appearance, palette: g.palette, elements: g.elements, rank: g.birthRank, rankPower: g.rankPower, flags: g.flags };
}

function skillsOf(g: NameGenome): SkillDef[] {
  const a = forgeJob({ genome: g, jobIndex: 0, rank: g.birthRank, rankPower: g.rankPower, level: 1, deeds: neutralDeeds() } as never);
  const b = forgeJob({ genome: g, jobIndex: 1, rank: g.birthRank, rankPower: g.rankPower, level: 10, deeds: neutralDeeds(), previousSkills: a.newSkills } as never);
  return [...a.newSkills, ...b.newSkills];
}

for (const n of names) {
  const g = analyzeName(n);
  const look = lookOf(g);
  const row = document.createElement('div'); row.className = 'name';
  const meta = document.createElement('div'); meta.className = 'meta';
  const a = g.appearance;
  meta.innerHTML = `<b>${g.display}</b> <span class="k">${g.birthRank} · ${g.archetype}</span><div class="k">${g.elements.join(' / ')}</div><div class="k">${g.concept}</div><div class="k">${a.outfit} · ${a.headwear} · ${a.accessory} · ${a.weapon} · hair ${a.hairStyle}</div>`;
  row.appendChild(meta);
  row.appendChild(renderPortrait(look, 160));
  const seedStr = lookSeed(look); const seed = hashStr(seedStr);
  const kit = makeKit(look.appearance, look.palette, look.elements, seedStr);
  const anims = buildAnims(look.appearance, seed % 3);
  const stage = document.createElement('canvas'); stage.className = 'stage';
  const S = 3, W = 48 * S;
  const frames = [anims.idle.frames[0], anims.walk.frames[1], anims.attack.frames[Math.min(2, anims.attack.frames.length - 1)], anims.cast.frames[Math.min(2, anims.cast.frames.length - 1)]];
  stage.width = W * frames.length; stage.height = 64 * S;
  const sx = stage.getContext('2d')!;
  frames.forEach((p, i) => sx.drawImage(scaled(renderPose(kit, look, p, seed), S), i * W, 0));
  row.appendChild(stage);
  const sk = document.createElement('div'); sk.className = 'skills';
  for (const s of skillsOf(g)) {
    const d = document.createElement('div');
    d.textContent = `${s.name} — ${s.components.map((c) => `${c.type}:${'visual' in c ? c.visual : ''}`).join(',')} — ${s.description}`;
    sk.appendChild(d);
  }
  row.appendChild(sk);
  root.appendChild(row);
}
(window as unknown as { __labReady: boolean }).__labReady = true;
