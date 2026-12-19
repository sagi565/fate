import { describe, expect, it } from 'vitest';
import { validateName } from '../src/index';

describe('validateName', () => {
  it('accepts plain letter names 3–16 long and canonicalises case', () => {
    const v = validateName('  BlackBear ');
    expect(v.ok).toBe(true);
    expect(v.display).toBe('BlackBear');
    expect(v.canonical).toBe('blackbear');
  });

  it('rejects empty, non-letters and bad lengths with a reason', () => {
    expect(validateName('').error).toBe('empty');
    expect(validateName('Hello World').error).toBe('chars');
    expect(validateName('L1ght').error).toBe('chars');
    expect(validateName('Élan').error).toBe('chars');
    expect(validateName('Дракон').error).toBe('chars');
    expect(validateName('Ab').error).toBe('length');
    expect(validateName('GM').error).toBe('length');
    expect(validateName('Abcdefghijklmnopq').error).toBe('length');
    expect(validateName('Abcdefghijklmnop').ok).toBe(true);
  });

  it('blocks pornographic / explicit sexual names, including evasions', () => {
    for (const n of ['Porn', 'Pornnn', 'xXPornStarXx', 'Hentaii', 'DiIdo', 'BigDick', 'SexGod', 'AnalKing', 'Milf',
      'Cumshot', 'PussySlayer', 'Jizzz', 'Tits', 'OnlyFans', 'Blowjob', 'bigdick']) {
      const v = validateName(n);
      expect(v.ok, n).toBe(false);
      expect(v.error, n).toBe('porn');
    }
  });

  it('allows everything else: religion, celebrities, staff words, profanity, copyrighted characters', () => {
    for (const n of ['God', 'Allah', 'Jesus', 'Buddha', 'Shiva', 'Satan', 'Admin', 'Moderator', 'System', 'Fate',
      'Messi', 'Ronaldo', 'Naruto', 'Pikachu', 'Batman', 'Fuck', 'Damn', 'Bastard']) {
      expect(validateName(n).ok, n).toBe(true);
    }
  });

  it('avoids the Scunthorpe problem', () => {
    for (const n of ['Scunthorpe', 'Dickens', 'MobyDick', 'Peacock', 'Cockatoo', 'Cocktail', 'Hitchcock', 'Therapist',
      'Sussex', 'Essex', 'Sextant', 'Sexton', 'Assassin', 'Analyst', 'Analog', 'Cucumber', 'Cumulus', 'Document',
      'Pussycat', 'Torpedo', 'Titan', 'TitMouse', 'Grape', 'Drape', 'Janus', 'Uranus', 'Dido', 'Jizo', 'Milford',
      'Porgy', 'Penistone', 'Scumbag', 'Shitake', 'Kumquat']) {
      expect(validateName(n).ok, n).toBe(true);
    }
  });
});
