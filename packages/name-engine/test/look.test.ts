import { describe, expect, it } from 'vitest';
import { BACK_ITEMS, CUTS, EARS3, EYEWEAR, HAIR_STYLES, HATS3, HELMETS3, PATTERNS, PROPS, type AppearanceStyle, type NameGenome } from '@fate/shared';
import { LOOK_VERSION, analyzeName, analyzeNameWithAi, applyDesign, restyleGenome, sanitizeDesign } from '../src/index';
import { LEXICON } from '../src/lexicon/index';

const STYLE_VALUES: { [K in keyof AppearanceStyle]?: readonly string[] } = {
  hairFx: ['none', 'glow', 'float', 'flicker'],
  brows: ['soft', 'sharp', 'thick', 'angled', 'thin'],
  mark: ['none', 'scar', 'whiskers', 'freckles', 'tattoo', 'stripes', 'gem', 'blush', 'eyepatch'],
  facialHair: ['none', 'stubble', 'goatee', 'full', 'mustache'],
  headVariant: [
    'cloth-band', 'plate-band', 'sweatband', 'bandana', 'wizard', 'top', 'cap', 'beret', 'tricorn', 'witch', 'wide', 'beanie', 'chef', 'fedora',
    'circlet', 'spiked', 'laurel', 'visor', 'winged', 'horned', 'open', 'curled', 'antlers', 'straight', 'small', 'cat', 'fox', 'wolf', 'rabbit', 'bear', 'mouse',
    ...HATS3, ...HELMETS3, ...EARS3,
  ],
  gender: ['male', 'female'], cut: CUTS, pattern: PATTERNS, eyewear: EYEWEAR, back: BACK_ITEMS, prop: PROPS,
  sleeves: ['none', 'short', 'long', 'torn'],
  collar: ['none', 'high', 'v', 'fur', 'mantle', 'round'],
  emblem: ['none', 'circle', 'star', 'bolt', 'leaf', 'flame', 'wave', 'number', 'sigil', 'crest'],
  wrists: ['none', 'wraps', 'bands', 'bracers', 'gloves'],
  feet: ['shoes', 'boots', 'sandals', 'barefoot', 'cleats', 'greaves'],
  stance: ['martial', 'casual', 'regal', 'sneaky', 'feral', 'arcane', 'athletic', 'heavy', 'swagger'],
};
const HEX = /^#[0-9a-f]{6}$/;
const REQUIRED: (keyof AppearanceStyle)[] = ['brows', 'mark', 'facialHair', 'sleeves', 'collar', 'emblem', 'wrists', 'feet', 'stance', 'hairFx', 'eyeColor', 'trim'];

function checkStyle(s: AppearanceStyle | undefined, who: string): void {
  expect(s, who).toBeDefined();
  for (const k of REQUIRED) expect(s![k], `${who}.${k}`).toBeDefined();
  for (const [k, allowed] of Object.entries(STYLE_VALUES)) {
    const v = (s as unknown as Record<string, unknown>)[k];
    if (v !== undefined) expect(allowed, `${who}.${k}=${String(v)}`).toContain(v);
  }
  for (const k of ['eyeColor', 'trim', 'hairTint', 'bodyTint', 'hatTint', 'propTint', 'pantsTint'] as const) if (s![k] !== undefined) expect(s![k], `${who}.${k}`).toMatch(HEX);
}

const ORDINARY = ['Bob', 'Kevin', 'Sarah', 'Brenda', 'Michael', 'Jessica', 'Tom', 'Emily', 'David', 'Laura', 'Chris', 'Anna', 'Mark', 'Lisa',
  'Paul', 'Karen', 'James', 'Linda', 'Steve', 'Nancy', 'Gary', 'Helen', 'Peter', 'Susan', 'Brian', 'Amy', 'Jason', 'Megan', 'Eric', 'Rachel'];

describe('look designer', () => {
  it('always fills a complete, valid style', () => {
    const names = ['Goku', 'Naruto', 'Luffy', 'Messi', 'Thor', 'Zeus', 'Pikachu', 'Batman', 'Elsa', 'Tree', 'Banana', 'Dragon', 'Shadow',
      'Wolf', 'Fire', 'King', 'Xqzzt', 'Kaelith', 'FireIce', 'Thgil', 'BlackBear', 'StrongGodSun', 'Qwerty', ...ORDINARY];
    for (const n of names) {
      const a = analyzeName(n).appearance;
      expect(a.hairStyle, n).toBeGreaterThanOrEqual(0);
      expect(a.hairStyle, n).toBeLessThan(HAIR_STYLES.length);
      checkStyle(a.style, n);
      if (['headband', 'hat', 'crown', 'helmet', 'horns', 'ears'].includes(a.headwear)) expect(a.style!.headVariant, `${n} variant`).toBeDefined();
    }
  });

  it('every hand-tuned lexicon look uses valid style values', () => {
    for (const e of LEXICON.values()) {
      if (!e.look) continue;
      for (const [k, v] of Object.entries(e.look.style)) {
        const allowed = STYLE_VALUES[k as keyof AppearanceStyle];
        if (allowed) expect(allowed, `${e.word}.${k}=${String(v)}`).toContain(v);
        else expect(v, `${e.word}.${k}`).toMatch(HEX);
      }
      if (e.look.appearance.hairStyle !== undefined) expect(e.look.appearance.hairStyle, e.word).toBeLessThan(HAIR_STYLES.length);
    }
  });

  it('Goku is a bare-headed martial artist, never a ninja', () => {
    const a = analyzeName('Goku').appearance;
    expect(a.headwear).toBe('none');
    expect(a.style?.headVariant).not.toBe('plate-band');
    expect(HAIR_STYLES[a.hairStyle]).toBe('flare');
    expect([a.outfit, a.weapon]).toEqual(['gi', 'fists']);
    expect(a.style?.stance).toBe('martial');
  });

  it('the ninja forehead plate belongs to ninja names only', () => {
    for (const n of ['Naruto', 'Kakashi', 'Ninja', 'Itachi']) {
      const a = analyzeName(n).appearance;
      expect(a.headwear, n).toBe('headband');
      expect(a.style?.headVariant, n).toBe('plate-band');
    }
    for (const n of ['Goku', 'Messi', 'Ronaldo', 'Thor', 'Rambo', 'Usopp', 'Zoro', 'LeBron', ...ORDINARY]) {
      expect(analyzeName(n).appearance.style?.headVariant, n).not.toBe('plate-band');
    }
    // and no random name of a non-ninja archetype rolls one
    for (let i = 0; i < 300; i++) {
      const g = analyzeName(`Zor${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + ((i * 7) % 26))}an`);
      if (!g.tags.includes('ninja') && !g.tags.includes('shinobi')) expect(g.appearance.style?.headVariant, g.display).not.toBe('plate-band');
    }
  });

  it('Messi is an athlete, not a ninja', () => {
    const a = analyzeName('Messi').appearance;
    expect([a.outfit, a.weapon]).toEqual(['jersey', 'ball']);
    expect(a.style).toMatchObject({ feet: 'cleats', emblem: 'number', stance: 'athletic' });
    expect(a.headwear).toBe('none');
  });

  it('Pikachu is a small yellow creature with mouse ears', () => {
    const a = analyzeName('Pikachu').appearance;
    expect(a.headwear).toBe('ears');
    expect(a.style?.headVariant).toBe('mouse');
    expect(a.style?.bodyTint).toMatch(HEX);
    expect(a.style?.mark).toBe('blush');
    expect(a.accessory).toBe('tail');
    expect(a.bodyType).toBe('small');
  });

  it('a thunder warrior god is armored, a sky king is robed', () => {
    const thor = analyzeName('Thor').appearance;
    expect(thor.outfit).toBe('armor');
    expect(thor.headwear).not.toBe('halo');
    expect([thor.weapon, thor.accessory]).toEqual(['hammer', 'cape']);
    const zeus = analyzeName('Zeus').appearance;
    expect([zeus.outfit, zeus.headwear, zeus.style?.headVariant, zeus.style?.facialHair]).toEqual(['robe', 'crown', 'laurel', 'full']);
  });

  it('famous names read as their own archetype', () => {
    expect(analyzeName('Naruto').appearance.style?.mark).toBe('whiskers');
    expect(analyzeName('Luffy').appearance.headwear).toBe('strawhat');
    expect(analyzeName('Luffy').appearance.style?.mark).toBe('scar');
    expect(analyzeName('Batman').appearance.accessory).toBe('cape');
    expect(analyzeName('Elsa').appearance.auraStyle).toBe('frost');
    expect(HAIR_STYLES[analyzeName('Elsa').appearance.hairStyle]).toBe('braid');
    expect(analyzeName('Pirate').appearance.style?.headVariant).toBe('tricorn');
    expect(analyzeName('Chef').appearance.style?.headVariant).toBe('chef');
    expect(analyzeName('Wizard').appearance.style?.headVariant).toBe('wizard');
    expect(analyzeName('Wolf').appearance.style?.headVariant).toBe('wolf');
    expect(analyzeName('Wolf').appearance.style?.bodyTint).toMatch(HEX);
  });

  it('ordinary names are mostly bare-headed and never in top hats', () => {
    let hats = 0;
    for (const n of ORDINARY) {
      const a = analyzeName(n).appearance;
      if (a.headwear !== 'none') hats++;
      expect(a.style?.headVariant, n).not.toBe('top');
      expect(a.style?.headVariant, n).not.toBe('wizard');
      expect(a.style?.bodyTint, n).toBeUndefined();
    }
    expect(hats / ORDINARY.length).toBeLessThan(0.4);
  });

  it('random names feel individually designed', () => {
    const keys = new Set<string>();
    for (const n of ORDINARY) {
      const a = analyzeName(n).appearance;
      const s = a.style!;
      keys.add([a.hairStyle, a.outfit, a.headwear, s.brows, s.eyeColor, s.collar, s.feet].join('|'));
    }
    expect(keys.size).toBe(ORDINARY.length);
    const hair = new Set(ORDINARY.map((n) => analyzeName(n).appearance.hairStyle));
    expect(hair.size).toBeGreaterThanOrEqual(10);
  });
});

describe('restyleGenome', () => {
  const legacy = (n: string): NameGenome => {
    const g = analyzeName(n);
    const { style: _s, ...old } = g.appearance;
    const out: NameGenome = { ...g, appearance: { ...old, headwear: 'headband', hairStyle: 5 } };
    delete out.lookVersion;
    return out;
  };

  it('re-dresses an old stored genome deterministically, never touching rank or meaning', () => {
    for (const n of ['Goku', 'Messi', 'Thor', 'Pikachu', 'Kevin', 'Kaelith', 'FireIce', 'Thgil', 'xXDarkXx']) {
      const old = legacy(n);
      const a = restyleGenome(old);
      const b = restyleGenome(legacy(n));
      expect(a).toEqual(b);
      expect(a.lookVersion).toBe(LOOK_VERSION);
      for (const k of ['canonical', 'display', 'algoVersion', 'birthRank', 'rankPower', 'scores', 'conceptTier', 'elements', 'archetype', 'tags', 'concept', 'temperament', 'palette', 'flags', 'seed'] as const) {
        expect(a[k], `${n}.${k}`).toEqual(old[k]);
      }
      checkStyle(a.appearance.style, n);
      // identical to what a fresh analysis would dress today
      expect(a.appearance).toEqual(analyzeName(n).appearance);
    }
    const goku = restyleGenome(legacy('Goku')).appearance;
    expect(goku.headwear).toBe('none');
    expect(goku.style?.headVariant).toBeUndefined();
  });

  it('repaints old colours and keeps the look the AI chose', () => {
    const old = legacy('Goku');
    expect(restyleGenome({ ...old, palette: { ...old.palette, primary: '#123456' } }).palette).toEqual(analyzeName('Goku').palette);
    const ai = applyDesign(analyzeName('Zorblax'), { gender: 'female', outfit: 'raincoat', primary: '#12AB56', hat: 'propeller', holds: 'umbrella' });
    const again = restyleGenome({ ...ai, lookVersion: 1 });
    expect(again).toEqual(ai);
    expect(again.palette.primary).toBe('#12ab56');
    expect(again.appearance.style).toMatchObject({ gender: 'female', cut: 'raincoat', headVariant: 'propeller', prop: 'umbrella' });
  });

  it('dresses a name the AI judged the same way after a reload', async () => {
    const g = await analyzeNameWithAi('Quorvashill', async () => ({ C: 60, A: 60, P: 50, tier: 5, elements: ['fire'], archetype: 'mage', tags: ['magic', 'fire'], concept: 'a fire mage', words: 1, real: true }));
    expect(g.flags).toContain('ai');
    expect(restyleGenome(g, { force: true })).toEqual(g);
  });

  it('is a no-op for current genomes', () => {
    const g = analyzeName('Naruto');
    expect(restyleGenome(g)).toBe(g);
    expect(restyleGenome(g, { force: true })).toEqual(g);
  });
});

describe('names look like what they say', () => {
  const st = (n: string) => analyzeName(n).appearance.style!;

  it('jobs wear the uniform and hold the tool', () => {
    expect(st('Driver')).toMatchObject({ cut: 'racing', headVariant: 'racing', prop: 'wheel' });
    expect(st('Doctor')).toMatchObject({ cut: 'coat', eyewear: 'glasses', prop: 'clipboard' });
    expect(st('Janitor')).toMatchObject({ cut: 'overalls', prop: 'mop' });
    expect(st('Police').headVariant).toBe('police');
  });

  it('names decide between him and her', () => {
    for (const n of ['Sarah', 'Maya', 'Noa', 'Princess', 'Elsa', 'Medusa', 'IceQueen', 'SwordGirl']) expect(st(n).gender, n).toBe('female');
    for (const n of ['Kevin', 'Ofir', 'Greg', 'King', 'Thor', 'Goku', 'CoffeeMan', 'PizzaKing']) expect(st(n).gender, n).toBe('male');
    for (const n of ['Princess', 'Maya', 'Witch', 'Nurse']) expect(st(n).facialHair, n).toBe('none');
  });

  it('two words show both words', () => {
    const black = analyzeName('BlackDragon'), plain = analyzeName('Dragon');
    expect(black.appearance).toMatchObject({ headwear: 'horns', accessory: 'wings' });
    expect(black.appearance.style!.pattern).toBe('scales');
    expect(black.palette.primary).not.toBe(plain.palette.primary);
    expect(black.appearance.style!.bodyTint).not.toBe(plain.appearance.style!.bodyTint);
    expect(st('RoboChef')).toMatchObject({ headVariant: 'chef', eyewear: 'visor' });
    expect(st('PizzaKing')).toMatchObject({ headVariant: 'spiked', pattern: 'dots' });
  });

  it('skin follows where a name comes from and is always human', () => {
    const lum = (h: string): number => [1, 3, 5].reduce((s, i) => s + parseInt(h.slice(i, i + 2), 16), 0);
    expect(lum(analyzeName('Ingrid').palette.skin)).toBeGreaterThan(lum(analyzeName('Kwame').palette.skin) + 150);
  });

  it('drops anything the AI invents', () => {
    expect(sanitizeDesign({ gender: 'robot', outfit: 'jetski', primary: 'red' })).toBeUndefined();
    expect(sanitizeDesign('x')).toBeUndefined();
    // a green "skin" is a creature's body; she wears no beard
    expect(sanitizeDesign({ gender: 'female', skin: '#30C040', facialHair: 'full', hat: 'cowboy' })).toEqual({ gender: 'female', body: '#30c040', hat: 'cowboy' });
  });
});
