// ============================================================================
// Job titles & families. Families are gated by rank, and each family names its
// jobs differently so a Sovereign never reads like a Commoner.
// ============================================================================
import { hash32, type DeedVector, type JobInstance, type NameGenome, type Rank } from '@fate/shared';
import { artKitFor } from './arts/arts';
import { dominantDeeds } from './deeds';
import { motifsFor, type DeedAxis } from './motifs';

export type JobFamily = JobInstance['family'];

export const RANK_FAMILY: Record<Rank, JobFamily> = { E: 'common', D: 'common', C: 'guild', B: 'knight', A: 'noble', S: 'sovereign' };

/** Naming patterns per rank. One pattern is chosen per character and kept for life. */
const PATTERNS: Record<Rank, string[]> = {
  E: ['Unwritten {t}', 'Nameless {t}', 'Ragged {t}'],
  D: ['Street {t}', 'Hedge {t}', 'Village {t}'],
  C: ['Guild {t}', 'Journeyman {t}', 'Chartered {t}'],
  B: ['Banner {t}', 'Vanguard {t}', 'Oathsworn {t}'],
  A: ['High {t}', 'Noble {t}', 'Grand {t}'],
  S: ['Sovereign {t}', 'Crowned {t}', 'Exalted {t}'],
};

const DEED_LINE: Record<DeedAxis, string> = {
  brawl: 'Your fists have spoken for you.', precision: 'Every shot you took was remembered.', arcane: 'Magic bends a little toward you.',
  guard: 'You stood where others fled.', bond: 'You never fought alone.', mentor: 'The small ones remember your kindness.',
  greed: 'Gold follows your footsteps.', wander: 'Every road has your footprints.', violence: 'The fallen outnumber your days.',
  survival: 'Death keeps missing you.', boss: 'Giants fell before you.', defiance: 'You challenged the strong — and lived.',
};

const JOB_OPENING = [
  'Fate stirs around the name',
  'The road opens for',
  'The path forks, and chooses',
  'Your name grows roots in the world:',
  'Legends begin to whisper of',
  'The world will remember',
];

/** Deed-driven alternative path applies when its axes dominate. */
function useAltTitles(alt: { deeds: DeedAxis[] } | undefined, deeds: DeedVector | undefined, jobIndex: number): boolean {
  if (!alt || !deeds || jobIndex < 1) return false;
  const top = dominantDeeds(deeds, 2);
  const strength = alt.deeds.reduce((a, d) => a + deeds[d], 0) / alt.deeds.length;
  return alt.deeds.some((d) => top.includes(d)) && strength >= 0.5;
}

export function baseTitle(genome: NameGenome, jobIndex: number, deeds?: DeedVector): string {
  const j = Math.max(0, Math.min(5, jobIndex));
  const kit = artKitFor(genome);
  if (kit && j >= (kit.from ?? 0)) return kit.titles[j] ?? kit.titles[0]!;
  const { primary } = motifsFor(genome);
  const titles = useAltTitles(primary.altTitles, deeds, j) ? primary.altTitles!.titles : primary.titles;
  return titles[Math.min(j, titles.length - 1)] ?? 'Wanderer';
}

export function jobTitleFor(genome: NameGenome, jobIndex: number, rank: Rank, deeds?: DeedVector): string {
  const t = baseTitle(genome, jobIndex, deeds);
  if (jobIndex <= 0) return t;
  const pats = PATTERNS[rank];
  const p = pats[hash32(`${genome.seed}:title`) % pats.length];
  // Don't stack a qualifier on an already-qualified long title ("King of the Pirates").
  if (/^the\b/i.test(t) || (t.split(' ').length >= 3 && rank !== 'S')) return t;
  return p.replace('{t}', t);
}

export function jobFlavor(genome: NameGenome, jobIndex: number, title: string, deeds?: DeedVector): string {
  const j = Math.max(0, Math.min(5, jobIndex));
  const top = deeds ? dominantDeeds(deeds, 1)[0] : undefined;
  const deedLine = deeds && top && j > 0 && deeds[top] >= 0.5 ? ' ' + DEED_LINE[top] : '';
  const open = JOB_OPENING[j];
  const who = j === 0 ? `"${genome.display}" — ${genome.concept}.` : j === 5 ? `${genome.display}, ${title}.` : `${genome.display} the ${title}.`;
  return `${open} ${who}${deedLine}`;
}
