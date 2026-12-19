// ============================================================================
// Canon guard. Famous names are welcome in Fate, but their moves must be our
// own: inspired by the character's theme, never the source's trademark attack
// names, transformations, titles or catchphrases. A small, case-insensitive
// denylist renames any canonical term that slips into generated text.
// ============================================================================

/** [pattern (regex source, matched as whole words, case-insensitive), original replacement] */
const CANON: ReadonlyArray<readonly [string, string]> = [
  // ninja epic
  ['sage of (?:the )?six paths', 'Sage of Many Roads'],
  ['six[- ]paths', 'Many Roads'],
  ['rasen[- ]?shuriken|spiral shuriken', 'Gale Disc'],
  ['rasengan', 'Spiral Orb'],
  ['chidori', 'Crackling Palm'],
  ['shadow[- ]clones?(?: jutsu| technique)?', 'Echo Twins'],
  ['believe it!?', 'Count on it'],
  ['dattebayo', 'Count on it'],
  ['hokage|kazekage', 'Shadow Chief'],
  ['genin', 'Initiate'],
  ['ch[uū]nin', 'Adept'],
  ['j[oō]nin', 'Elite'],
  ['sharingan|mangeky[oō]|rinnegan|byakugan', 'Mirror Eye'],
  ['sage mode', 'Hermit Stance'],
  ['jutsu', 'art'],
  // martial-arts epic
  ['kamehameha', 'Radiant Wave'],
  ['spirit bomb', 'Star Gather Orb'],
  ['super saiyan', 'Ascended Form'],
  ['ultra instinct', 'Still Mind'],
  ['kaio[- ]?ken', 'Crimson Surge'],
  ['instant transmission', 'Blink Step'],
  ['final flash|galick gun|big bang attack|destructo disc', 'Star Lance'],
  ['serious punch|consecutive normal punches', 'No-Holding-Back Fist'],
  ['hadouken', 'Palm Wave'],
  ['shoryuken', 'Rising Fist'],
  ['falcon punch', 'Raptor Fist'],
  // pirate epic
  ['gum[- ]gum|gomu[- ]gomu', 'Stretch'],
  ['gear (?:second|third|fourth|fifth|2|3|4|5|two|three|four|five)', 'Overdrive'],
  ['king of the pirates|pirate king', 'Sovereign of the Seas'],
  ['(?:conqueror[\'’]s )?haki', 'Iron Will'],
  ['santoryu|three[- ]sword style', 'Triple Blade Dance'],
  ['hiken', 'Ember Knuckle'],
  // electric mouse
  ['thunderbolt', 'Forked Bolt'],
  ['volt tackle', 'Storm Rush'],
  // capes and comics
  ['batarangs?', 'Wing Blade'],
  ['(?:the )?dark knight', 'Night Sentinel'],
  ['i[\'’]?m batman|i am vengeance', 'The night answers'],
  ['heat vision', 'Searing Gaze'],
  ['man of steel', 'Unbreakable'],
  ['up,? up,? and away', 'Skyward'],
  ['hulk smash', 'Rage Titan'],
  ['spider[- ]sense', 'Tremor Sense'],
  ['web[- ]slinger', 'Silk Runner'],
  ['thwip', 'Silk'],
  ['stormbreaker', 'Storm Cleaver'],
  ['avengers assemble|justice league', 'Hero Alliance'],
  ['wakanda forever', 'Homeland Forever'],
  ['speed force', 'Velocity Surge'],
  // spells and sabers
  ['you shall not pass', 'The bridge ends here'],
  ['expelliarmus|avada kedavra|expecto patronum|wingardium leviosa|protego', 'Arcane Word'],
  ['lightsabers?', 'Light Blade'],
  // misc catchphrases
  ['za warudo|ora[- ]ora(?:[- ]ora)*|muda[- ]muda(?:[- ]muda)*', 'Time Halt'],
  ['si+u+', 'Yes!'],
];

const RULES = CANON.map(([src, to]) => ({ re: new RegExp(`(?<![\\p{L}\\p{N}])(?:${src})(?![\\p{L}\\p{N}])`, 'giu'), to }));

/** Canonical source-IP terms (for prompts and tests). */
export const CANON_DENYLIST: readonly string[] = CANON.map(([src]) => src);

/** True when the text contains a denylisted canonical move, title or catchphrase. */
export function hasCanonTerm(text: string): boolean {
  return RULES.some(({ re }) => { re.lastIndex = 0; return re.test(text); });
}

function matchCase(found: string, to: string): string {
  if (found === found.toUpperCase() && /\p{Lu}/u.test(found) && found.length > 1) return to.toUpperCase();
  return /^\p{Lu}/u.test(found) ? to.replace(/^\p{Ll}/u, (c) => c.toUpperCase()) : to.toLowerCase();
}

/**
 * Renames canonical terms to original ones. `protect` lists words that must be
 * kept verbatim (e.g. a player literally named "Thunderbolt").
 */
export function originalize(text: string, protect: readonly string[] = []): string {
  if (!text) return text;
  const keep = new Set(protect.map((p) => p.toLowerCase()));
  let out = text;
  for (const { re, to } of RULES) {
    re.lastIndex = 0;
    out = out.replace(re, (m) => (keep.has(m.toLowerCase()) ? m : matchCase(m, to)));
  }
  return out;
}
