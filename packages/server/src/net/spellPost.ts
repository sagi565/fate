// Skills carry only the id of a spell. Before a message that shows skills to a client,
// the spells it has not met on this connection go ahead of it, once.
import { spellById, type CharacterState, type S2C, type SkillDef, type Spell } from '@fate/shared';

type WithComps = Pick<SkillDef, 'components'>;

function skillsIn(msg: S2C): readonly WithComps[] {
  switch (msg.t) {
    case 'skillFx': return [msg.skill];
    case 'self': case 'loggedIn': case 'characterCreated': return msg.character.skills;
    case 'selfPatch': return msg.patch.skills ?? [];
    case 'advancement': return msg.newSkills;
    default: return [];
  }
}

export function unmetSpells(msg: S2C, met: Set<string>): Spell[] {
  const out: Spell[] = [];
  for (const s of skillsIn(msg)) for (const c of s.components) {
    if (c.type !== 'spell' || met.has(c.spell)) continue;
    const spell = spellById(c.spell);
    if (spell) { met.add(c.spell); out.push(spell); }
  }
  return out;
}

/** The written path is the server's own business, and large: clients get the skills made from it. */
export function withoutPath(msg: S2C): S2C {
  const strip = (c: CharacterState): CharacterState => (c.genome.arts ? { ...c, genome: { ...c.genome, arts: undefined } } : c);
  if ((msg.t === 'self' || msg.t === 'loggedIn' || msg.t === 'characterCreated') && msg.character.genome.arts) return { ...msg, character: strip(msg.character) };
  if (msg.t === 'selfPatch' && msg.patch.genome?.arts) return { ...msg, patch: { ...msg.patch, genome: { ...msg.patch.genome, arts: undefined } } };
  return msg;
}
