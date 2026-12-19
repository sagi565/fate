// Omens: one evocative line shown before / during the naming rite.
// They speak of element, temperament and shape — NEVER of rank or strength.
import { Rng, type Element, type NameGenome } from '@fate/shared';

const SENSE: Record<Element, string[]> = {
  none: ['This name smells of rain on an empty road', 'This name is a blank page waiting for ink', 'This name tastes of dust and beginnings'],
  fire: ['This name smells of smoke and cinders', 'This name crackles like a hearth at midnight', 'This name leaves ash on the tongue'],
  water: ['This name sounds like a tide pulling back', 'This name tastes of salt and deep water', 'This name ripples like a stone dropped in a well'],
  earth: ['This name smells of wet stone and roots', 'This name is heavy as a mountain path', 'This name rumbles somewhere underfoot'],
  wind: ['This name whistles through the reeds', 'This name will not sit still', 'This name rides the high air'],
  lightning: ['This name hums like a storm that has not broken', 'This name tastes of copper and ozone', 'This name makes the hair on your arms rise'],
  ice: ['This name frosts the glass as you say it', 'This name is quiet as falling snow', 'This name leaves a breath of cold behind'],
  light: ['This name is warm as morning on closed eyes', 'This name glints like sun on a blade', 'This name casts no shadow'],
  dark: ['This name is spoken best at night', 'This name swallows the lamplight', 'This name walks a step behind you'],
  nature: ['This name smells of moss and green rain', 'This name has roots', 'This name rustles like leaves before a storm'],
  void: ['This name echoes in a room with no walls', 'This name is the silence between stars', 'This name forgets itself as it is spoken'],
  metal: ['This name rings like struck steel', 'This name tastes of iron', 'This name has a cold, bright edge'],
  spirit: ['This name flickers like a candle in a shrine', 'This name is followed by soft lights', 'This name remembers something you do not'],
};

const MOOD: Record<NameGenome['temperament'], string[]> = {
  serene: ['and it is in no hurry.', 'and it breathes slowly.', 'and it waits without worry.'],
  wrathful: ['and it is already angry.', 'and it remembers every slight.', 'and it does not forgive.'],
  playful: ['and it is trying not to laugh.', 'and it winks when no one is looking.', 'and it has a joke ready.'],
  cold: ['and it does not look back.', 'and it keeps its own counsel.', 'and it measures everyone it meets.'],
  noble: ['and it stands up straight.', 'and it keeps its promises.', 'and it bows to no one lightly.'],
  wild: ['and it will not be tamed.', 'and it runs where it pleases.', 'and it bites.'],
  mysterious: ['and it is hiding something.', 'and it knows a secret.', 'and it answers questions with questions.'],
};

const FLAG_LINES: Record<string, string> = {
  echo: 'It sounds like someone else’s name, said from far away.',
  mirror: 'It reads differently in a mirror.',
  glitch: 'The letters flicker, as if the world cannot quite render them.',
  swarm: 'It is never alone.',
  duality: 'Two things in it are pulling in opposite directions.',
  palindrome: 'It reads the same from either end.',
};

export function omenFor(genome: NameGenome): string {
  const rng = new Rng(`omen|${genome.seed}`);
  const special = ['glitch', 'echo', 'mirror', 'duality', 'swarm', 'palindrome'].find((f) => genome.flags.includes(f));
  if (special && rng.chance(0.5)) return FLAG_LINES[special];
  const sense = rng.pick(SENSE[genome.elements[0] ?? 'none'] ?? SENSE.none);
  const mood = rng.pick(MOOD[genome.temperament]);
  return `${sense}, ${mood}`;
}
