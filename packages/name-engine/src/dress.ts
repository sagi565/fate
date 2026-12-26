// ============================================================================
// Dresser — from the WORDS of a name to a concrete look (LookDesign).
//
// The Fate Director (AI) designs any name it is asked about. This module is the
// same decision made offline: word families (jobs, things, food, animals,
// materials, weather, colours), then the tags of the concept, then the kind of
// name, and for a word nobody knows, its sound. A two word name is dressed by
// both words: the last noun gives the form, the first one its colours, cloth
// and extras (BlackDragon, DragonChef, IceQueen).
// ============================================================================
import {
  BACK_ITEMS, CUTS, EARS3, EYEWEAR, HAIR_STYLES, HATS3, HELMETS3, PATTERNS, PROP_CLASS, Rng,
  type Appearance, type AppearanceStyle, type Cut, type LookDesign, type Palette, type Prop,
} from '@fate/shared';
import { hairIndex, type LookHint } from './lexicon/dsl';
import { FIRST_NAMES } from './lexicon/names';

export interface NameWord { text: string; pos?: string; kind?: string; tags: string[]; /** hand-tuned look or a god: keep its own costume */ dressed?: boolean }

// ---------------------------------------------------------------------------
// vocabulary
// ---------------------------------------------------------------------------
const OUTFITS = ['jacket', 'robe', 'armor', 'gi', 'cloak', 'vest', 'dress', 'fur', 'apron', 'jersey'] as const;
const WEAPONS = ['none', 'fists', 'sword', 'scythe', 'staff', 'bow', 'ball', 'hammer', 'book', 'shuriken', 'pan', 'claws'] as const;
const HEADWEARS = ['none', 'headband', 'hat', 'hood', 'crown', 'helmet', 'strawhat', 'halo', 'horns', 'ears', 'leaves'] as const;
const VARIANT_SLOT: Record<string, Appearance['headwear']> = {};
for (const [slot, vs] of Object.entries({
  headband: ['cloth-band', 'plate-band', 'sweatband', 'bandana'], hat: ['wizard', 'top', 'cap', 'beret', 'tricorn', 'witch', 'wide', 'beanie', 'chef', 'fedora', ...HATS3],
  crown: ['circlet', 'spiked', 'laurel'], helmet: ['visor', 'winged', 'horned', 'open', ...HELMETS3], horns: ['curled', 'antlers', 'straight', 'small'],
  ears: ['cat', 'fox', 'wolf', 'rabbit', 'bear', 'mouse', ...EARS3],
})) for (const v of vs) VARIANT_SLOT[v] = slot as Appearance['headwear'];
const ACCESSORIES = ['none', 'scarf', 'cape', 'mask', 'necklace', 'wings', 'tail', 'belt'] as const;

/** Allowed values of every closed field, shared with the AI's schema. */
export const DESIGN_VOCAB = {
  gender: ['male', 'female'], build: ['slim', 'average', 'broad', 'small'], hairStyle: [...HAIR_STYLES],
  outfit: [...CUTS, ...OUTFITS], pattern: ['none', ...PATTERNS], hat: [...HEADWEARS.filter((h) => !['hat', 'helmet', 'ears', 'horns', 'crown', 'headband'].includes(h)), ...Object.keys(VARIANT_SLOT)],
  eyewear: ['none', ...EYEWEAR], back: ['none', ...BACK_ITEMS], accessory: [...ACCESSORIES], holds: [...WEAPONS, ...Object.keys(PROP_CLASS)],
  facialHair: ['none', 'stubble', 'goatee', 'full', 'mustache'], mark: ['none', 'scar', 'whiskers', 'freckles', 'tattoo', 'stripes', 'gem', 'blush', 'eyepatch'],
  feet: ['shoes', 'boots', 'sandals', 'barefoot', 'cleats', 'greaves'], sleeves: ['none', 'short', 'long', 'torn'],
  emblem: ['none', 'circle', 'star', 'bolt', 'leaf', 'flame', 'wave', 'number', 'sigil', 'crest'],
  stance: ['martial', 'casual', 'regal', 'sneaky', 'feral', 'arcane', 'athletic', 'heavy', 'swagger'],
} as const satisfies Partial<Record<keyof LookDesign, readonly string[]>>;
export const DESIGN_COLORS = ['skin', 'body', 'hair', 'hairTint', 'eyes', 'primary', 'secondary', 'accent', 'trim', 'pants', 'hatColor', 'holdsColor'] as const satisfies readonly (keyof LookDesign)[];

const lum = (h: string): number => (parseInt(h.slice(1, 3), 16) * 0.3 + parseInt(h.slice(3, 5), 16) * 0.59 + parseInt(h.slice(5, 7), 16) * 0.11) / 255;
/** Believable human skin: red leads, blue trails, neither paper nor ink. */
const humanSkin = (h: string): boolean => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return r >= g && g >= b && r - b >= 12 && r - b < 130 && lum(h) > 0.16 && lum(h) < 0.96; };

/** Keep only known words and real colours; anything else is left undecided. Undefined when nothing is left. */
export function sanitizeDesign(raw: unknown): LookDesign | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const o = raw as Record<string, unknown>, out: Record<string, string> = {};
  for (const [k, list] of Object.entries(DESIGN_VOCAB)) {
    const v = typeof o[k] === 'string' ? (o[k] as string).trim().toLowerCase() : '';
    if (v && (list as readonly string[]).includes(v)) out[k] = v;
  }
  for (const k of DESIGN_COLORS) {
    const v = typeof o[k] === 'string' ? (o[k] as string).trim().toLowerCase() : '';
    if (/^#[0-9a-f]{6}$/.test(v)) out[k] = v;
  }
  if (out.skin && !humanSkin(out.skin)) { if (!out.body) out.body = out.skin; delete out.skin; }
  if (out.gender === 'female') delete out.facialHair;
  return Object.keys(out).length ? (out as LookDesign) : undefined;
}

const CUT_BASE: Partial<Record<Cut, Appearance['outfit']>> = { gown: 'dress', sundress: 'dress', skirt: 'dress', toga: 'dress', kimono: 'gi' };
/** A design in the look designer's own terms. */
export function hintOf(d: LookDesign): LookHint {
  const appearance: Partial<Appearance> = {}, colors: Partial<Palette> = {}, style: Partial<AppearanceStyle> = {};
  const s = style as Record<string, unknown>;
  if (d.build) appearance.bodyType = d.build;
  if (d.hairStyle) appearance.hairStyle = hairIndex(d.hairStyle);
  if (d.outfit) {
    if ((CUTS as readonly string[]).includes(d.outfit)) { style.cut = d.outfit as Cut; appearance.outfit = CUT_BASE[style.cut] ?? 'jacket'; } else appearance.outfit = d.outfit as Appearance['outfit'];
  }
  if (d.hat) { const slot = VARIANT_SLOT[d.hat]; appearance.headwear = slot ?? (d.hat as Appearance['headwear']); if (slot) s.headVariant = d.hat; if (d.hatColor) style.hatTint = d.hatColor; }
  if (d.holds) { const cls = PROP_CLASS[d.holds as Prop]; appearance.weapon = cls ?? (d.holds as Appearance['weapon']); if (cls) { style.prop = d.holds as Prop; if (d.holdsColor) style.propTint = d.holdsColor; } }
  if (d.accessory) appearance.accessory = d.accessory as Appearance['accessory'];
  for (const k of ['primary', 'secondary', 'accent', 'skin', 'hair'] as const) if (d[k]) colors[k] = d[k];
  for (const [k, t] of [['gender', 'gender'], ['trim', 'trim'], ['pants', 'pantsTint'], ['body', 'bodyTint'], ['hairTint', 'hairTint'], ['eyes', 'eyeColor'], ['facialHair', 'facialHair'], ['mark', 'mark'], ['feet', 'feet'], ['sleeves', 'sleeves'], ['emblem', 'emblem'], ['stance', 'stance']] as const) if (d[k]) s[t] = d[k];
  for (const k of ['pattern', 'eyewear', 'back'] as const) if (d[k]) s[k] = d[k];
  return { appearance, colors, style };
}

// ---------------------------------------------------------------------------
// word families.  "words | key:value ..." (colours without #)
// ---------------------------------------------------------------------------
const KEY: Record<string, keyof LookDesign> = {
  g: 'gender', sk: 'skin', bo: 'body', bu: 'build', hs: 'hairStyle', hr: 'hair', ht: 'hairTint', ey: 'eyes', o: 'outfit', p: 'primary', s: 'secondary', a: 'accent', t: 'trim', pt: 'pants',
  pa: 'pattern', h: 'hat', hc: 'hatColor', e: 'eyewear', b: 'back', ac: 'accessory', w: 'holds', wc: 'holdsColor', fh: 'facialHair', mk: 'mark', ft: 'feet', sl: 'sleeves', em: 'emblem', st: 'stance',
};
function table(src: string): Map<string, LookDesign[]> {
  const m = new Map<string, LookDesign[]>();
  for (const raw of src.split('\n')) {
    const i = raw.indexOf('|');
    if (i < 0) continue;
    const d: Record<string, string> = {};
    for (const p of raw.slice(i + 1).trim().split(/\s+/)) { const [k, v] = p.split(':'); const key = KEY[k]; if (!key) throw new Error(`dress: ${p}`); d[key] = (DESIGN_COLORS as readonly string[]).includes(key) ? '#' + v : v; }
    for (const w of raw.slice(0, i).trim().split(/\s+/)) m.set(w, [...(m.get(w) ?? []), d as LookDesign]);
  }
  return m;
}

const JOBS = table(`
driver chauffeur racer motorist | o:racing h:racing hc:d8302c p:d8302c s:f4f4f6 a:ffd23a t:22242e w:wheel em:none ft:boots st:swagger
driver racer motorist | o:racing h:racing hc:2468d8 p:2468d8 s:f4f4f6 a:ffd23a t:e2483d w:wheel ft:boots st:swagger
trucker cabbie taxi | o:coat h:cap hc:c8372d p:4a6fa8 s:e8dcc0 a:c8372d pt:3a4a6a w:wheel pa:checks fh:stubble
biker cyclist motorcyclist | o:jacket h:racing hc:1f2028 p:23242c s:3a3d4a a:e2483d t:c2ccd8 w:wheel ft:boots e:none
runner sprinter athlete jogger | o:tank h:sweatband p:e8443a s:2a2f45 a:ffd23a w:baton wc:ffd23a ft:shoes st:athletic em:number
pilot aviator flyer airman | o:jacket h:cap hc:7a4f2f e:goggles p:7a4f2f s:e8dcc0 a:c8372d t:e8dcc0 pt:5a5f48 ac:scarf w:none ft:boots st:swagger
pilot captain | o:uniform h:captain p:24365e s:1c2540 a:e8b93a t:e8b93a pt:24365e w:suitcase ft:shoes st:casual
astronaut cosmonaut spaceman | o:spacesuit h:astronaut hc:eef1f6 p:eef1f6 s:5a6f94 a:e2743d t:e2743d b:tank w:flag wc:3f7fd0 ft:boots
doctor physician medic doc | o:coat p:f6f8fa s:6fb7d8 a:d8323c t:9fc4d4 pt:4a6078 h:none e:glasses w:clipboard ac:none ft:shoes st:casual em:none
surgeon | o:scrubs h:surgeon hc:4fa89a p:4fa89a s:3f8a80 a:e8f4f2 t:2f6f66 ac:mask w:syringe ft:shoes em:none
dentist | o:scrubs p:7fc8e8 s:5aa8cc a:ffffff t:3f88ac h:surgeon hc:7fc8e8 w:mirror wc:c2ccd8 ft:shoes em:none
nurse | g:female o:scrubs h:nurse p:f4f8fa s:f4f8fa a:d8323c t:d8323c w:syringe ft:shoes em:none
vet veterinarian | o:scrubs p:6fb85a s:4f8f42 a:ffffff t:3f7a34 h:none w:plush ft:shoes em:none
scientist chemist professor researcher biologist physicist | o:coat p:f6f8fa s:5a6a8a a:4fc87a t:b8c4d0 pt:4a4038 h:none e:goggles w:bottle wc:4fd87a hs:messy ft:shoes em:none
teacher professor tutor principal lecturer | o:sweater p:8a3f3a s:e8dcc0 a:3f6f5a t:e8c05a pt:5a4636 pa:none h:none e:glasses w:pencil ft:shoes st:casual em:none
teacher tutor | g:female o:skirt p:3f7a6a s:7a4a5a a:e8a04f t:f4e8d0 h:none e:round-glasses hs:bun w:pencil ft:shoes st:casual em:none
student pupil schoolboy schoolgirl | o:uniform p:2f4368 s:c8372d a:f4f1ea t:e8b93a pt:3a3f4c h:none b:backpack w:book ft:shoes st:casual
scholar librarian writer author poet novelist | o:sweater p:6a4a6f s:d8c8a8 a:b8863a t:d8c8a8 pt:3f3a44 h:none e:round-glasses w:quill ft:shoes st:casual
police cop officer policeman sheriff constable trooper | o:uniform h:police p:2f4a86 s:1c2438 a:e8b93a t:e8c04a pt:1f2a4a hc:24365e w:baton ft:boots st:heavy em:none
sheriff | o:vest h:cowboy hc:6a4a2f p:7a5a3a s:e8dcc0 a:e8b93a t:e8b93a w:none ft:boots st:swagger fh:mustache em:star
guard bodyguard security bouncer agent | o:suit p:22242e s:22242e a:22242e t:c2ccd8 h:none e:sunglasses w:none ft:shoes st:heavy bu:broad hs:buzz
spy secretagent | o:tuxedo p:1f2028 s:1f2028 a:1f2028 t:3a3d4a h:none e:sunglasses w:none ft:shoes hs:slick st:sneaky
detective inspector sleuth investigator | o:coat h:fedora hc:7a5f42 p:a8855a s:e8e0d0 a:8a2f2a t:6a4f34 pt:4a3f38 w:magnifier ft:shoes st:sneaky em:none
firefighter fireman | o:hivis h:firefighter p:3a3428 s:e8c02a a:d8302c t:e8c02a pt:3a3428 w:axe ft:boots st:heavy em:none bu:broad
soldier trooper private sergeant commando army marine | o:uniform h:open p:5f6b3f s:4a5230 a:3f4628 t:8a9a5a pt:5f6b3f pa:camo b:rolls w:none ft:boots st:heavy em:none
general colonel commander | o:admiral h:captain hc:3f5230 p:4a5a34 s:3a4628 a:c8372d t:e8b93a pt:3a4628 w:cane ft:boots st:regal em:none
admiral captain skipper | o:admiral h:captain p:22345e s:f4f1ea a:c8372d t:e8b93a pt:f4f1ea w:wheel wc:8a5a34 ft:boots st:swagger fh:full em:none
sailor seaman | o:tee h:sailor p:f4f6fa s:2f5fa8 a:c8372d t:2f5fa8 pt:f4f6fa pa:hoops w:anchor ft:shoes st:swagger em:none
fisherman fisher angler | o:raincoat h:wide hc:f2c02a p:f2c02a s:3a5a7a a:e2743d t:c8932a pt:3a5a7a w:rod ft:boots st:casual fh:full em:none
diver scuba snorkeler | o:bodysuit h:diver p:22303f s:f2a02a a:3fc8d8 t:f2a02a b:tank w:trident ft:boots em:wave
swimmer lifeguard surfer | o:tank p:f4603a s:3fa8d8 a:ffd23a t:ffffff pt:3fa8d8 h:none e:sunglasses w:paddle wc:ffd23a ft:barefoot hr:e8c878 hs:messy st:swagger em:wave
builder constructor constructionworker worker foreman architect bricklayer mason laborer | o:hivis h:hardhat p:f27a1f s:4a6fa8 a:f5b81f t:e8edf2 pt:3f557a w:wrench ft:boots st:casual em:none
architect | o:sweater p:3a3d4a s:c2ccd8 a:e2743d h:none e:glasses w:pencil ft:shoes em:none
mechanic repairman plumber handyman technician | o:overalls h:cap hc:c8372d p:3a62a8 s:c8372d a:e8b93a t:e8b93a w:wrench ft:boots st:casual em:none
plumber | o:overalls h:cap hc:3f9a4a p:2f5a9a s:3f9a4a a:f2c230 w:plunger ft:boots fh:mustache em:none
engineer inventor | o:overalls h:cap hc:5a6f94 p:5a6f94 s:e8dcc0 a:e2743d t:c98a3c e:goggles w:wrench ft:boots em:none
electrician | o:hivis h:hardhat hc:f5d81f p:2f4a86 s:f4f1ea a:f5d81f t:f5d81f w:scissors ft:boots em:bolt
janitor cleaner custodian sweeper caretaker | o:overalls h:cap hc:3f7a8a p:4a8a9a s:e8e4d8 a:f2c230 t:2f5a68 w:mop ft:boots st:casual fh:mustache em:none
maid housekeeper | g:female o:skirt p:23242e s:23242e a:f4f1ea t:f4f1ea h:bow hc:f4f1ea w:broom ft:shoes st:casual em:none
butler waiter servant | o:tuxedo p:22242e s:22242e a:22242e t:3a3d4a h:none w:tray ft:shoes hs:slick st:regal em:none
waitress | g:female o:skirt p:e87a9a s:f4f1ea a:3fa8a0 h:bow w:tray ft:shoes em:none
barista | o:apron p:4a3428 s:e8dcc0 a:3f7a4a h:beret hc:3a2a20 w:cup ft:shoes em:none
bartender brewer | o:apron p:7a2f34 s:22242e a:e8b93a h:none w:bottle fh:mustache ft:shoes em:none
chef cook | o:apron h:chef p:f8f6f2 s:3a3d4a a:d8302c t:d8302c pa:none w:pan ft:shoes st:casual fh:mustache em:none
baker pastrychef | o:apron h:chef p:f4e4c8 s:c98a4f a:c98a4f t:c98a4f w:baguette ft:shoes st:casual em:none
butcher | o:apron p:c23a3a s:f4f1ea a:f4f1ea t:f4f1ea pa:stripes h:bowler hc:f4f1ea w:cleaver bu:broad fh:mustache ft:boots st:heavy em:none
farmer farmhand rancher peasant | o:overalls h:strawhat p:3f62a0 s:c8442f a:f2c230 t:e8b93a pa:none w:pitchfork ft:boots st:casual em:none sk:d9a074
gardener florist | o:overalls h:strawhat p:4a8a42 s:f4e8d0 a:f06a9b t:f2c230 w:shovel ft:boots st:casual em:leaf
florist | o:apron p:6fb87a s:4a6a4a a:f06a9b h:flower-crown w:bouquet ft:shoes em:none
cowboy rancher outlaw gunslinger bandit | o:vest h:cowboy p:9a5a34 s:4a6fa8 a:c8372d t:e8b93a pt:3f5a8a ac:scarf w:none ft:boots st:swagger fh:stubble em:none
cowgirl | g:female o:vest h:cowboy p:9a5a34 s:e8dcc0 a:c8372d pt:3f5a8a ac:scarf ft:boots st:swagger
miner prospector digger | o:overalls h:miner p:5a4a3a s:8a7a5f a:f5b81f t:c98a3c w:pickaxe ft:boots st:heavy fh:full bu:broad em:none
lumberjack woodcutter logger | o:overalls h:beanie hc:c8372d p:4a3a2f s:c8372d a:c8372d t:e8b93a w:axe ft:boots st:heavy fh:full bu:broad hr:8a4a24 em:none
smith blacksmith forger welder ironworker | o:apron p:5a3a28 s:3a3438 a:ff7a2a t:8a5a34 h:bandana w:hammer sl:none ft:boots st:heavy fh:full bu:broad em:none
welder | o:overalls h:robot hc:3a3d4a p:4a5568 s:7a5a3a a:ff8a2a w:torch ft:boots em:none
carpenter woodworker | o:overalls p:8a5f38 s:e8dcc0 a:f2c230 h:flatcap w:hammer ft:boots em:none
tailor seamstress dressmaker | o:suit p:6a4a7a s:e8c8d8 a:e8b93a t:e8b93a h:none e:glasses w:scissors ft:shoes em:none
barber hairdresser stylist | o:apron p:f4f1ea s:c8372d a:2f5fa8 t:2f5fa8 pa:stripes w:scissors hs:slick fh:mustache ft:shoes em:none
painter artist illustrator | o:overalls h:beret hc:c8372d p:f4f1ea s:3a4a6a a:f2a02a t:3f9fe0 pa:splatter w:brush ft:shoes st:casual em:none
sculptor potter | o:apron p:b8a088 s:7a6a5a a:c8683a h:bandana w:hammer ft:shoes em:none
photographer journalist reporter paparazzi | o:vest h:flatcap p:6a6f52 s:e8e0d0 a:c8372d w:camera ft:shoes em:none
journalist reporter anchor | o:coat p:b8925f s:f4f1ea a:c8372d w:mic ft:shoes em:none
musician guitarist rocker | o:jacket p:22242e s:8a2f4a a:e8465a t:c2ccd8 pt:22242e h:none w:guitar hs:shaggy ft:boots st:swagger em:bolt
singer popstar idol vocalist diva | o:sundress g:female p:e85a9a s:7a4ad8 a:ffe14d t:ffe14d w:mic hs:long ht:ff9ad0 ft:boots st:swagger em:none
singer popstar vocalist rapper | g:male o:bodysuit p:7a4ad8 s:e8465a a:ffe14d t:ffe14d w:mic ft:boots st:swagger e:sunglasses
rapper | o:hoodie h:cap hc:22242e p:22242e s:e8b93a a:e8b93a t:e8b93a ac:necklace e:sunglasses w:mic ft:shoes st:swagger
drummer percussionist | o:tank p:c8372d s:22242e a:f2c230 h:bandana w:drumsticks ft:shoes st:swagger em:star
trumpeter piper bugler | o:admiral p:c8372d s:22345e a:e8b93a t:e8b93a h:beret w:trumpet ft:boots em:none
dj producer | o:hoodie p:3a2f6a s:22242e a:3ff0d8 t:3ff0d8 h:headphones w:phone e:visor ft:shoes st:swagger em:bolt
conductor composer maestro pianist violinist | o:tuxedo p:22242e s:22242e a:f4f1ea t:3a3d4a w:baton wc:f4f1ea hs:waves ft:shoes st:regal em:none
dancer ballerina | g:female o:sundress p:f7a8c8 s:f7c8dc a:ffffff t:ffffff hs:bun h:none w:fan ft:shoes st:regal em:none
actor actress star celebrity model | o:suit p:8a1f34 s:22242e a:e8b93a t:e8b93a e:sunglasses w:none ft:shoes st:swagger em:none
actress model celebrity | g:female o:gown p:c81f3f s:c81f3f a:ffe6a8 t:ffe6a8 e:none w:none hs:waves ft:shoes st:regal em:none
director | o:sweater h:beret hc:22242e p:3a3d4a s:e8dcc0 a:c8372d e:glasses w:clipboard ft:shoes em:none
lawyer attorney | o:suit p:2f3a5a s:2f3a5a a:8a1f34 t:c2ccd8 w:suitcase hs:slick e:glasses ft:shoes st:regal em:none
judge magistrate | o:robe p:22242e s:22242e a:f4f1ea t:f4f1ea hr:e8e4da hs:curly h:none w:gavel ft:shoes st:regal em:none
banker accountant businessman boss manager president ceo mayor politician minister lobbyist | o:suit p:3a3f55 s:3a3f55 a:c8372d t:e8b93a w:suitcase hs:slick ft:shoes st:regal em:none
businesswoman secretary | g:female o:suit p:5a4a6f s:3a3450 a:f4c8d8 w:clipboard e:glasses hs:bun ft:shoes em:none
merchant trader seller salesman shopkeeper vendor grocer | o:vest h:turban p:7a3f6a s:e8c878 a:e8b93a t:e8b93a b:backpack w:suitcase ft:shoes fh:goatee em:none
gambler dealer | o:vest h:bowler hc:22242e p:7a1f2f s:f4f1ea a:e8b93a t:e8b93a w:fan ft:shoes st:swagger fh:mustache em:none
postman mailman courier messenger delivery | o:uniform h:cap hc:2f5a9a p:4a7ab8 s:f2c230 a:c8372d t:f2c230 pt:2f3f5a b:backpack w:suitcase ft:shoes st:athletic em:none
clown joker jester fool | o:pajamas h:jester p:f2c230 s:d8325a a:3fb0e8 t:3fb0e8 pt:3fb0e8 pa:dots hr:e8443a hs:curly mk:blush w:balloon ft:shoes st:swagger em:none sk:fbeee6
magician illusionist | o:tuxedo h:top hc:22242e p:22242e s:5a1f6a a:c81f3f t:c81f3f ac:cape w:cane fh:mustache ft:shoes st:swagger em:none
juggler acrobat gymnast circus mime | o:bodysuit p:d8325a s:f4f1ea a:3fb0e8 t:f2c230 pa:hoops w:balloon ft:shoes st:athletic
mime | o:tee p:f4f1ea s:22242e a:c81f3f t:22242e pt:22242e pa:hoops h:beret hc:22242e sk:fbeee6 w:none ft:shoes em:none
gamer streamer youtuber noob player newbie | o:hoodie p:5a3fd8 s:22242e a:3ff0a8 t:3ff0a8 h:headphones hc:2f3242 w:gamepad ft:shoes st:casual em:bolt
influencer blogger tiktoker | o:tee p:f4a8c8 s:4a6fa8 a:ffd23a e:sunglasses w:phone ft:shoes st:swagger
hacker coder programmer developer | o:hoodie h:hood p:1f2a28 s:22242e a:3ff07a t:3ff07a pa:circuit e:visor w:phone ft:shoes st:sneaky em:none
nerd geek | o:sweater p:5a8a4a s:8a6a3a a:e8b93a pa:checks h:none e:round-glasses w:book hs:bob ft:shoes em:none
king emperor monarch pharaoh sultan tsar | g:male o:admiral h:spiked p:8a1f3a s:f4f1ea a:e8b93a t:e8b93a ac:cape w:staff fh:full ft:boots st:regal em:none
pharaoh | g:male o:toga h:circlet p:f4ecd8 s:2f6fb8 a:e8b93a t:e8b93a ac:necklace sk:b87a4c hr:1a1a1a hs:bob w:staff ft:sandals st:regal
prince | g:male o:admiral h:circlet p:3a62b8 s:f4f1ea a:e8b93a t:e8b93a ac:cape w:sword ft:boots st:regal em:none
queen empress | g:female o:gown h:spiked p:7a1f4a s:e8b93a a:e8b93a t:e8b93a ac:cape hs:waves w:staff ft:shoes st:regal em:none
princess duchess | g:female o:gown h:circlet p:f58ab8 s:fbd0e2 a:ffffff t:ffe6a8 hs:waves hr:f0d078 ac:necklace w:none ft:shoes st:regal em:none
lady bride | g:female o:gown p:fbf6f2 s:fbf6f2 a:f7c8dc t:f4e0c0 h:flower-crown hc:ffffff hs:bun w:bouquet ft:shoes st:regal em:none
lord duke baron earl nobleman gentleman sir mister groom | g:male o:suit h:top p:3a2f4a s:3a2f4a a:8a1f3a t:e8b93a e:monocle w:cane fh:mustache ft:shoes st:regal em:none
knight paladin crusader templar champion | o:armor h:visor p:8a9ab8 s:2f4a9a a:c81f3f t:e8b93a ac:cape w:sword ft:greaves
gladiator spartan centurion legionnaire | g:male o:tunic h:gladiator p:a82f2a s:7a4a2a a:c79a3e t:c79a3e ac:cape w:spear sl:none ft:sandals bu:broad sk:c98e64 st:martial em:none
samurai shogun ronin | o:kimono h:samurai p:7a1f2b s:23242e a:e8b93a t:e8b93a w:sword hr:1a1a1a ey:3a2a20 sk:eccaa4 ft:sandals st:martial em:none
geisha | g:female o:kimono h:bloom p:d8325a s:f7c8dc a:e8b93a t:f7c8dc pa:petals w:fan hs:bun hr:1a1620 sk:fbeee4 ft:sandals em:none
viking barbarian berserker | o:fur h:horned p:6a4a34 s:a8906a a:8a9ab8 w:axe fh:full hs:braid hr:c8763a sk:f2cdb0 bu:broad ft:boots st:heavy
warrior fighter hero | o:armor p:8a5a34 s:c8372d a:e8b93a t:e8b93a ac:cape w:sword h:cloth-band ft:boots st:martial
superhero hero | o:bodysuit p:2f5fc8 s:d8302c a:ffd23a t:ffd23a ac:cape w:fists h:none e:none bu:broad ft:boots st:heavy em:star
boxer fighter wrestler | o:tank p:c8372d s:f4f1ea a:ffd23a t:ffd23a w:fists bu:broad hs:buzz ft:boots st:martial em:none
archer hunter ranger scout | o:tunic h:hood p:4a7a3a s:6a4a2f a:c98a3c t:c98a3c b:quiver w:bow ft:boots st:sneaky em:leaf
trapper poacher explorer adventurer traveler nomad wanderer hiker camper | o:vest h:wide hc:a8855a p:a8855a s:5f6b3f a:c8372d t:6a4a2f b:rolls w:torch ft:boots st:athletic em:none
archaeologist | o:vest h:fedora hc:7a5a3a p:a8855a s:e8dcc0 a:7a4a2a b:backpack w:brush ft:boots em:none
monk priest friar | g:male o:kimono p:e8842a s:c8602a a:8a3f2a t:f2c230 h:none hs:bald w:staff ac:necklace ft:sandals st:martial em:none
nun priestess | g:female o:robe h:hood p:23242e s:f4f1ea a:e8b93a t:f4f1ea ac:necklace w:book ft:shoes em:none
nanny grandma grandmother granny | g:female o:sweater p:a86f9a s:e8c8d8 a:f4f1ea hr:e4e0e0 hs:bun e:round-glasses w:cup ft:shoes st:casual em:none
grandpa grandfather oldman elder | g:male o:sweater p:7a6a4a s:4a4a5a a:c8372d hr:e4e4e4 h:flatcap e:round-glasses fh:full w:cane ft:shoes st:casual em:none
baby child kid infant toddler | bu:small o:pajamas p:9fd0f4 s:f4f8fc a:ffe14d t:ffffff pa:stars h:beanie hc:9fd0f4 mk:blush w:plush ft:shoes st:casual em:none
santa claus | g:male o:coat h:santa p:d42c34 s:f4f1ea a:f4f1ea t:f4f1ea pt:d42c34 hr:f4f4f4 fh:full b:backpack w:gem bu:broad ft:boots st:casual em:none sk:f4cdb4
coach referee trainer | o:tee h:cap hc:c8372d p:f4f1ea s:22242e a:c8372d t:22242e pa:stripes w:clipboard ft:shoes st:athletic em:none
footballer striker goalkeeper | o:jersey w:ball ft:cleats st:athletic em:number
skater skateboarder | o:hoodie h:beanie p:3fb08a s:4a4a5a a:ffd23a w:none ft:shoes st:swagger
skier snowboarder | o:puffer h:beanie p:3f7fe0 s:22345e a:ff8a2a t:ff8a2a e:goggles w:paddle ft:boots
ninja shinobi assassin | o:gi p:23242e s:3a3d4a a:c81f3f t:c81f3f h:plate-band ft:sandals w:shuriken
robber thief burglar | o:tee h:beanie hc:22242e p:f4f1ea s:22242e a:22242e t:22242e pt:22242e pa:hoops ac:mask b:backpack w:torch ft:shoes st:sneaky em:none
prisoner convict | o:pajamas p:f27a1f s:f27a1f t:c8581f a:f4f1ea w:anchor ft:shoes st:sneaky em:number
beggar hermit hobo | o:cloak h:hood p:6a5a48 s:8a7a60 a:5a4636 pa:patches fh:full w:cane ft:barefoot st:sneaky em:none
genie djinn | bo:5a9ae8 o:vest h:turban p:7a3fb8 s:e8b93a a:e8b93a t:e8b93a w:lantern wc:ffd25a ft:barefoot fh:goatee st:regal
pirate buccaneer corsair | o:admiral h:tricorn hc:2a2430 p:8a2430 s:f4ecdc a:e8b93a t:e8b93a pt:2a2430 w:sword mk:eyepatch ft:boots st:swagger em:none
mermaid siren | g:female o:sundress p:2fb8a8 s:2f8fc8 a:f7a8c8 t:bff0e0 pa:scales h:shell hs:waves hr:e2583a b:fin w:trident sk:f4d4bc ft:barefoot ey:2fb8c8 em:none
merman triton | g:male o:bodysuit p:2f8fa8 s:2fb8a8 a:e8b93a t:e8b93a pa:scales h:spiked b:fin w:trident fh:full ft:barefoot
wizard sorcerer warlock mage magus | o:robe h:wizard p:3f3a9a s:6a3fb0 a:e8b93a t:e8b93a pa:stars w:staff
wizard sorcerer warlock | fh:full hr:e8e8ee hs:long g:male
witch sorceress enchantress | g:female o:gown h:witch p:3a2450 s:5a2f7a a:7ad84a t:7ad84a w:broom hs:long hr:5a2f7a ft:boots em:none
vampire count dracula | o:suit p:23182a s:7a1024 a:c81f3f t:c81f3f ac:cape bo:e8dce4 hr:15121c hs:slick ey:e02a3a w:cane ft:shoes st:regal em:none
zombie undead ghoul | bo:8fae7a o:suit pa:patches p:5f6a5a s:4a4238 a:8a2f2a t:4a4238 hr:3a3a2a hs:messy w:bone sl:torn ft:barefoot ey:e8e04a st:feral em:none
mummy | bo:e8dcc0 o:bodysuit p:e8dcc0 s:c8b890 a:2f9a8a t:b8a478 pa:hoops h:none hs:bald w:none ft:barefoot ey:3ff0c0 em:none
skeleton bones skull | bo:ece4d0 o:hoodie p:26242e s:1a1820 a:ece4d0 t:ece4d0 hs:bald h:none w:bone ft:boots em:sigil
ghost phantom specter spirit wraith poltergeist | bo:e4ecfa o:cloak h:hood p:eef2fc s:c4d0f0 a:9fb8f4 t:c4d0f0 hr:f4f8ff w:lantern wc:bfe0ff ft:barefoot st:sneaky em:none
robot android cyborg droid bot mech machine | bo:b4c0ce o:bodysuit h:robot p:8a9ab0 s:5a6a80 a:ff5a4a t:3ff0e8 pa:circuit w:wrench ft:greaves e:visor ey:3ff0e8 hs:bald st:heavy em:none
alien martian extraterrestrial | bo:8ad86a o:bodysuit p:3a3f6a s:7a5ad8 a:3ff0a8 t:3ff0a8 h:none hs:bald w:gem wc:3ff0a8 ey:7a3ff0 bu:slim ft:boots em:circle
demon devil fiend | bo:c83a34 h:curled o:armor p:3a1a22 s:7a1a24 a:ff7a2a t:ff7a2a ac:tail w:trident wc:ff7a2a hr:1a1014 ey:ffd23a ft:boots st:feral
angel seraph cherub | o:toga h:halo p:fbf8f0 s:f4e0a8 a:e8b93a t:e8b93a ac:wings hr:f4dc8a hs:waves w:staff ft:sandals st:regal em:none
elf | h:elf o:tunic p:4a8a4a s:7a5a34 a:e8c878 t:e8c878 hr:f0dc9a hs:long b:quiver w:bow ft:boots em:leaf
dwarf gnome | bu:small h:horned o:armor p:7a4a2f s:9a7a4a a:e8b93a w:axe fh:full hr:c8602a ft:boots st:heavy
fairy pixie nymph sprite | g:female bu:small o:sundress p:f7a8d8 s:a8e8b8 a:ffe14d t:ffffff b:insectwings h:flower-crown hs:pigtails w:none ft:barefoot em:none
giant titan colossus | bu:broad o:fur p:7a5a3a s:9a8a6a w:hammer st:heavy ft:barefoot
ogre troll orc goblin | bo:7fa84a o:fur p:6a4a2f s:8a7a4a h:small w:bone hs:bald ft:barefoot st:feral
slime blob jelly goo | bo:6ad88a o:costume p:6ad88a s:c4f4cc a:3fa85a h:none hs:bald w:none ft:barefoot mk:blush ey:22342a em:none
golem gargoyle colossus | bo:9a948a o:costume p:857f76 s:aaa498 a:ffb02a t:5f5c54 pa:cracks h:none hs:bald ey:ffb02a w:fists bu:broad ft:barefoot st:heavy em:sigil
cyclops | bo:a88ac8 o:fur w:bone mk:eyepatch hs:bald ft:barefoot
medusa gorgon | g:female o:toga p:3f8a5a s:c8a84a a:e8b93a t:e8b93a pa:scales hs:braid hr:3f9a4a ht:9ad84a bo:a8c88a ey:f0d02a w:mirror ft:sandals
`);

const THINGS = table(`
rocket spaceship shuttle spacecraft | o:spacesuit h:cone p:e8ecf2 s:8a94a4 a:d8362f t:d8362f b:jetpack w:none ft:boots em:star
rocket jet | hc:e6e9ef
plane airplane jet helicopter glider | o:jacket h:cap e:goggles p:c8d4e2 s:3f7fd0 a:d8362f w:none ac:scarf ft:boots em:star
car truck bus van taxi jeep motor engine vehicle limousine tractor race | o:racing h:racing p:e2483d s:22242e a:ffd23a w:wheel ft:boots em:none
train subway tram | o:overalls h:flatcap p:3a3d4a s:c8372d a:e8b93a w:lantern ft:boots em:none
bike bicycle scooter motorcycle | o:tee h:racing p:3fb08a s:22242e a:ffd23a w:wheel ft:shoes
ship boat yacht raft canoe kayak ferry submarine galleon | o:admiral h:captain p:2f5fa8 s:f4f1ea a:c8372d w:wheel wc:8a5a34 ft:boots em:none
anchor harbor dock | o:tee h:sailor p:f4f6fa s:2f4a7a pa:hoops t:2f4a7a w:anchor
fork | o:apron h:tines p:cfd8e4 s:8794a5 a:d8362f t:8794a5 w:fork ft:shoes em:none hr:c2ccd8 pa:checks
spoon ladle | o:apron h:pail hc:cfd8e4 p:cfd8e4 s:8794a5 a:3f7fd0 w:spoon ft:shoes em:none
knife blade dagger razor | o:bodysuit h:crest hc:cfd8e4 p:5d6a7a s:cfd8e4 a:c81f3f w:sword ft:boots st:sneaky em:none hr:cfd8e4
plate dish saucer bowl tray | o:apron h:dish p:f4f4f6 s:5f8fd0 a:5f8fd0 t:5f8fd0 pa:hoops w:tray ft:shoes em:none
cup mug teapot kettle coffee tea espresso latte cocoa | o:sweater h:cup p:8a5a3a s:f4ecdc a:c8372d w:cup ft:shoes em:none hr:4a2f20
pan pot skillet oven stove kitchen toaster | o:apron h:chef p:3a3d4a s:c2ccd8 a:ff7a2a w:pan ft:shoes em:none
bottle jar flask vase wine beer soda juice milk water | o:raincoat p:6fb8e0 s:f4f8fc a:c8372d w:bottle ft:shoes em:none h:none
milk | o:costume p:fbfbf8 s:3f7fd0 a:3f7fd0 pa:spots h:cow w:bottle wc:fbfbf8
bucket pail | o:overalls h:pail p:9fb0bf s:3f7fc8 a:e2743d w:pail ft:boots em:none
pillow cushion mattress bed blanket bedroom sleep nap sleepy | o:pajamas h:cushion p:c8c4ec s:e6e2f2 a:8f86c8 t:f4f1fa pt:c8c4ec w:cushion ey:7a72b0 ft:barefoot st:casual em:none
blanket bed sleep sleepy night | h:nightcap hc:5a62b0 p:5a62b0 pa:stars
sofa couch chair table desk bench furniture shelf wardrobe closet cabinet drawer | o:suit h:box hc:a8743f p:8a5a34 s:c98a4f a:3f7a4a t:e8b93a pa:checks w:cushion ft:shoes em:none
box crate package cardboard carton parcel chest | o:costume h:box p:c99a62 s:e8c898 a:8a6236 t:8a6236 w:none ft:shoes em:none
door gate window wall brick house home building tower castle fort | o:coat h:box hc:b8543a p:b8543a s:e8d8c0 a:5a3a28 t:e8d8c0 pa:bricks w:key ft:boots st:heavy em:none
castle tower fort fortress | o:armor h:spiked p:9aa2ac s:6a727c pa:bricks w:flag st:heavy
key lock | o:suit h:cap p:7a5a1f s:4a3a1f a:e8b93a t:e8b93a w:key ft:shoes em:none
lamp light bulb lantern torch lighthouse | o:sundress h:bulb p:ffe27a s:f4a83a a:ffffff w:lantern hr:ffe9a8 ft:shoes em:none
candle | h:candle o:robe p:f3e6c8 s:c98a3c w:lantern
torch match lighter | h:flame w:torch p:c8502a
sock mitten glove | o:sweater h:beanie p:e8465a s:f4f1ea a:3f7fd0 pa:hoops w:none ft:shoes em:none
shoe boot sneaker slipper | o:tee p:e8443a s:f4f1ea a:22242e h:cap w:none ft:boots st:athletic
hat cap | o:suit h:top p:3a2f4a s:22242e a:c8372d w:cane
shirt coat jacket dress pants sweater scarf | o:coat p:3f7fb8 s:e8c878 a:e8465a pa:checks ac:scarf w:scissors
button needle thread yarn wool string knot rope | o:sweater h:beanie p:e87a5a s:f4e0c0 a:5a9ab8 pa:zigzag w:scissors ft:shoes em:none
umbrella rain rainy raincoat | o:raincoat h:cloud hc:c4d0e0 p:3f7fc8 s:f2c230 a:f2c230 t:9fd0f4 w:umbrella ft:boots em:none
book page paper library story novel | o:coat h:graduate p:8a3f3a s:f4ecd8 a:e8b93a w:book e:round-glasses ft:shoes em:none
pen pencil crayon ink marker eraser | o:tunic h:cone hc:f0d8b0 p:f5b81f s:e88fa4 a:22242e w:pencil ft:shoes em:none
paint brush canvas color rainbow colour | o:overalls h:beret p:f4f1ea s:3f9fe0 a:e2483d pa:splatter w:brush ft:shoes em:none
rainbow | pa:hoops p:f4f4fa s:7a5ad8 t:e2483d a:ffd23a hs:long hr:e2583a ht:3f9fe0 w:umbrella
clock watch time timer alarm hourglass | o:suit h:cog hc:c98a3c p:7a4f2a s:3a2f2a a:e8b93a t:e8b93a e:monocle w:cane ft:shoes em:circle
phone computer laptop keyboard screen internet wifi pixel tablet digital | o:hoodie h:headphones p:26283a s:3a3f6a a:3fd8ff t:3fd8ff pa:circuit e:visor w:phone ft:shoes em:none
camera photo picture | o:vest h:flatcap p:3a3d4a s:c8ccd4 a:e2483d w:camera ft:shoes em:none
radio tv television speaker | o:hoodie h:robot hc:8a5a3a p:8a5a3a s:e8dcc0 a:3fd8a8 h:headphones w:mic ft:shoes
battery wire plug electric socket | o:bodysuit h:robot p:22242e s:f2c230 a:f2c230 t:f2c230 pa:zigzag w:torch em:bolt
gear cog screw nail bolt machine piston spring | o:overalls h:cog p:8a7a6a s:b8c2ce a:c98a3c w:wrench e:goggles ft:boots em:none
hammer | o:overalls h:hardhat p:c8502a s:3a4a6a a:f5b81f w:hammer ft:boots bu:broad em:none
axe | w:axe o:overalls p:a8372d s:4a3a2f h:beanie
saw drill tool wrench shovel | o:overalls h:hardhat p:e2743d s:4a5568 a:f5b81f w:wrench ft:boots em:none
broom mop sponge soap vacuum towel brush | o:overalls h:bandana p:5ab8d8 s:f4f8fa a:ffe14d w:mop ft:boots em:none
soap bubble shampoo bath | o:raincoat h:cloud hc:ffffff p:9fdcf4 s:f7c8e4 a:ffffff pa:dots w:mop
ball | o:jersey w:ball st:athletic
balloon party birthday gift present confetti | o:sundress h:party p:5ab0ff s:ff6aa8 a:ffe14d t:ffe14d pa:dots w:balloon ft:shoes em:none
toy doll teddy puppet plush | o:sundress h:bow p:f7a8c8 s:f4e0c0 a:e8465a pa:patches w:plush mk:blush ft:shoes em:none
kite | o:hoodie h:propeller p:3fb0e8 s:e2483d a:ffd23a w:flag
puzzle dice chess domino card cards game | o:suit h:top p:22242e s:f4f1ea a:c81f3f pa:checks w:fan ft:shoes em:none
guitar banjo ukulele | o:jacket h:none p:c8502a s:3a2a24 a:ffd23a w:guitar hs:shaggy ft:boots st:swagger
piano violin harp cello flute music song melody | o:tuxedo p:22242e s:f4f1ea a:c81f3f t:f4f1ea w:baton hs:waves ft:shoes st:regal em:none
drum bell gong | o:admiral h:beret p:c8372d s:22345e a:e8b93a w:drumsticks
mirror | o:gown p:cfe4f4 s:a8c0dc a:e8b93a t:e8b93a w:mirror h:crystal hr:dfe8f4
money coin cash bank treasure dollar gold rich | o:suit h:top hc:2f6a3f p:2f7a4a s:22442f a:f2c230 t:f2c230 e:monocle w:suitcase ac:necklace ft:shoes st:regal em:none
crown throne | o:admiral h:spiked p:7a1f3a a:e8b93a t:e8b93a ac:cape st:regal
sword shield armor lance | o:armor p:9aa8bc s:3a5a9a a:e8b93a w:sword ac:cape
gun cannon bullet bomb rifle missile grenade | o:uniform h:open p:4a4f3f s:2a2c26 a:ff7a2a pa:camo w:torch ft:boots st:heavy em:none
bomb dynamite explosion boom | h:flame p:2a2830 s:c8372d a:ff8a2a
trash garbage junk dumpster waste | o:overalls h:pail hc:7a8a7a p:5f7a5a s:8a7a5a a:c8a84a pa:patches w:broom ft:boots em:none
toilet plunger poop | o:overalls h:cap p:f4f4f6 s:4a7ab8 a:d8443a w:plunger ft:boots
rust rusty scrap | o:armor h:cog hc:a8542a p:a8542a s:7a4a34 a:c98a3c t:6a3a24 pa:cracks w:wrench hr:b8602f sk:d9a07a ft:boots bu:broad em:none
balloon | w:balloon
flag banner | w:flag o:uniform
tent camp | o:puffer h:beanie p:e2743d s:4a6a4a b:rolls w:torch ft:boots
skateboard | o:hoodie h:beanie p:3fb08a
globe world planet earth map atlas | o:coat h:none e:glasses p:3f7fc8 s:4aa85a a:e8dcc0 pa:camo b:backpack w:magnifier ft:boots em:none
ring jewel necklace pearl | o:gown p:f4ecf4 s:c8a8d8 a:e8b93a t:e8b93a ac:necklace w:gem h:circlet
tree oak pine maple palm forest wood jungle woods | bo:9a6f4a h:leaves o:tunic p:4a8a3a s:6a4a2b a:8ac84a t:6a4a2b hr:4a8a34 hs:shaggy w:leaf wc:6a9a3a ft:barefoot bu:broad pa:none em:leaf
flower rose tulip lily daisy lotus orchid blossom petal bouquet garden sunflower lavender | o:sundress h:bloom p:f06a9b s:4f9a3a a:ffd54a t:bff08a pa:petals w:bouquet ft:barefoot em:none
rose | hc:d81f3f p:c81f3a s:2f6a34 a:ff8aa0 hr:a81f34
sunflower daisy | hc:ffc81f p:ffc81f s:6a4a1f hr:e8a81f
lavender violet lilac iris orchid | hc:a07ad8 p:a07ad8 s:5a8a5a hr:7a5ab0
lily lotus jasmine | hc:fbeef4 p:fbf0f6 s:6ab87a a:f7a8c8
ivy vine moss leaf grass herb bush clover fern weed plant sprout seed | h:sprout o:tunic p:4fa04a s:2f6b34 a:c4e87a t:c4e87a hr:3f8a3a pa:petals w:leaf ft:barefoot em:leaf
ivy vine | g:female o:gown hs:long hr:3a7a3a b:leafwings
cactus thorn | h:spines o:costume p:4f9a4a s:8ac86a a:f0609a t:f4f1ea bo:7ab86a w:shovel ft:boots em:none
mushroom fungus toadstool | h:mushroom o:tunic p:f0e4d0 s:c8a884 a:d8362f t:d8362f hr:e8dcc0 w:leaf bu:small ft:shoes mk:blush em:none
mud clay dirt dust sand soil swamp | o:overalls h:bandana p:7a5434 s:5a3f28 a:a87a4a t:4a3424 pa:splatter hr:4a3222 w:shovel ft:barefoot em:none mk:freckles
mud clay | bo:a87a56 pa:spots
desert dune sand | o:tunic h:turban p:e2b86a s:c8864a a:3fa8a0 pa:none w:cane ft:sandals sk:b87a4c
stone rock boulder pebble gravel mountain cliff hill | bo:9a968c o:costume p:8a867c s:b8b4a8 a:6ab84a t:5f5c54 pa:cracks h:none hs:buzz hr:6a665c w:fists bu:broad ft:barefoot st:heavy em:none
volcano lava magma eruption | h:flame o:armor bo:5a3a34 p:3a2a2a s:c83a1a a:ff7a1f t:ff8a2a pa:cracks hr:ff5a1f ht:ffd23a ey:ffb02a w:hammer bu:broad ft:boots st:heavy
crystal gem diamond ruby emerald sapphire amethyst quartz prism glass | h:crystal o:gown p:8fdcff s:5a9ae8 a:ffffff t:e8fbff hr:bff0ff ey:5ad0ff w:gem ft:boots em:none
ruby garnet | hc:e8304a p:d81f3f s:7a1024 wc:e8304a hr:e8506a
emerald jade | hc:2fc87a p:2aa86a s:14603a wc:2fc87a hr:5ad89a
sapphire | hc:3f6ff0 p:2f5ad8 s:1a2f7a wc:3f6ff0 hr:6a8af4
amethyst | hc:a86af0 p:8a4ad8 s:4a2280 wc:a86af0 hr:c08af8
fire flame blaze ember inferno burn spark heat hot pyro ash | h:flame p:d8401f s:7a1f1a a:ffc23a t:ffb02a hr:e8481f ht:ffd23a ey:ffa02a o:coat w:torch ft:boots em:flame hs:flare
ash smoke | h:hood p:5a5860 s:3a383f hr:8a8890 o:cloak
water ocean sea wave river lake tide aqua flood stream marine | h:wavecap p:2f7fd0 s:1f4a8a a:9fe4f4 t:bff0ff hr:3fa0e0 ht:bff0ff ey:2f9fe0 o:raincoat w:trident wc:9fe4f4 ft:barefoot em:wave
ice snow frost winter frozen freeze cold blizzard glacier icicle arctic | h:crystal p:9fdcf4 s:4f8fd0 a:ffffff t:ffffff hr:e4f6ff ht:8fd8ff ey:5ac0f0 sk:fbeae4 o:puffer w:gem ft:boots em:star
snow snowman snowflake | h:beanie hc:5a9ae0 ac:scarf p:f4f8fc
storm thunder lightning bolt electric shock volt | p:3a3f8a s:22244a a:ffe23a t:ffe23a hr:ffe23a ht:ffffff ey:ffe23a o:coat pa:zigzag h:none hs:spiky w:spear wc:ffe23a ft:boots em:bolt
cloud fog mist sky air wind breeze | h:cloud p:bcdcf4 s:f4f8fc a:7ab0e0 t:ffffff hr:f4f8fc hs:waves o:sundress w:balloon ft:barefoot em:none
wind breeze tornado hurricane | h:none hs:sideswept ac:scarf p:8adcc0 w:fan
sun sunny solar sunshine summer day dawn sunrise | h:starcap p:ffb52e s:f27a1f a:fff3b0 t:fff3b0 hr:ffd23a ey:f2a02a o:sundress e:sunglasses w:staff ft:sandals em:star sk:e8b080
moon lunar luna midnight night | h:mooncap p:3a3f7a s:22244a a:f4e8a8 t:f4e8a8 hr:cdd6f4 ey:b8c4ff o:gown pa:stars w:staff ft:boots em:none
star stars stellar cosmic galaxy space nebula cosmos universe comet meteor | h:starcap p:2f2a6a s:7a3fb0 a:ffe14d t:ffe14d hr:7a5ad8 ht:ff9ae0 ey:ffe14d o:coat pa:stars w:staff ft:boots em:star
shadow dark darkness shade void abyss | h:hood p:26222f s:3a2f4a a:8a5ad8 t:8a5ad8 hr:1f1a28 ey:b05aff o:cloak w:scythe ft:boots st:sneaky em:sigil
blood gore | p:8a1020 s:3a0a12 a:e82a3a t:e82a3a hr:5a0a14 ey:ff3a4a pa:splatter o:coat
bone | w:bone p:ece4d0 s:5a4a3a a:c8372d
heart love valentine kiss crush | h:bow hc:e8305a p:f0507a s:fbd0dc a:ffffff t:ffffff pa:hearts hr:c84a5a w:bouquet mk:blush ft:shoes em:none
death reaper grim doom | h:hood p:22202a s:3a3844 a:c81f3f t:8a8894 o:cloak w:scythe bo:d8d4cc ft:boots st:sneaky em:sigil
war battle combat | o:armor p:6a2f2a s:3a3438 a:e8b93a w:axe mk:scar
magic mystic arcane spell | h:wizard o:robe p:6a3fb0 s:3a2a7a a:ffe14d t:ffe14d pa:stars w:staff
dream | h:nightcap o:pajamas p:8a8ae0 s:f4c8e4 pa:stars w:cushion
chaos glitch error bug | o:hoodie pa:circuit e:visor p:22242e a:ff3ad8 t:3ffff0 hr:3ffff0 ht:ff3ad8
speed fast quick turbo rapid swift | o:racing h:racing p:2f6ff0 a:ffe14d t:ffe14d ft:shoes st:athletic
`);

const FOOD = table(`
banana | h:peel o:costume p:f7d93a s:fdf0b0 a:7a5a1c t:7a5a1c hr:f4d03f w:none ft:shoes mk:blush st:swagger em:none
apple cherry tomato strawberry raspberry cranberry | h:fruit hc:d8302c p:d8302c s:4f9a3a a:f4f1ea t:7ac84a hr:a8302a
strawberry raspberry | pa:dots t:ffe9a0
orange tangerine mandarin peach apricot mango papaya | h:fruit hc:f58a1f p:f58a1f s:4f9a3a a:fff0c0 t:ffd08a hr:d8701f
peach | hc:f8a88a p:f8b195 hr:e88a6a
lemon | h:fruit hc:f4e04d p:f4e04d s:7ab83a a:ffffff t:ffffff hr:e8cc3a
lime kiwi pear avocado melon guava | h:fruit hc:8ac83a p:8ac83a s:6a4a2b a:f4f8d0 t:d8f08a hr:5a8a2a
grape plum blueberry blackberry berry fig eggplant | h:fruit hc:6a3fa8 p:6a3fa8 s:4f9a3a a:d8b8f4 t:b88ae8 hr:4a2a7a pa:dots
blueberry | hc:3f5fd0 p:3f5fd0
watermelon | h:fruit hc:3f9a4a p:3f9a4a s:e8405a a:22242e t:a8e08a pa:stripes hr:e8405a
pineapple | h:sprout hc:4f9a3a p:f2b82a s:b8741f a:4f9a3a t:b8741f pa:checks hr:4f9a3a
coconut | h:egg hc:6a4a34 p:6a4a34 s:f4f1ea a:4f9a3a hr:6a4a34
pumpkin squash gourd | h:gourd p:ee7a1f s:3f7a34 a:22242e t:ffb35a hr:4f8a34 w:lantern wc:ffd25a
carrot | h:sprout hc:4f9a3a p:f07a1f s:4f9a3a a:ffd08a hr:f07a1f w:carrot
potato bean peanut nut almond walnut chestnut acorn | h:egg hc:b8864a p:b8864a s:8a5f34 a:e8c88a pa:dots hr:8a5f34 w:shovel
corn | h:sprout p:f7cf3a s:4f9a3a a:ffffff pa:dots hr:f7e07a
onion garlic turnip | h:sprout p:efe0ec s:a86a9a a:6cb84a t:c89ac0 hr:e8d8e8
cucumber lettuce cabbage broccoli spinach celery pickle pea salad vegetable zucchini | h:sprout p:5aa83f s:2f6a2f a:e0f4a8 t:c4e87a hr:3f8a2f pa:dots
pepper chili jalapeno spicy wasabi paprika | h:sprout p:d8281f s:3f8a34 a:ffc23a t:ffc23a hr:d8281f w:torch em:flame
bread toast bagel pretzel croissant bun baguette loaf bakery | h:bun-loaf o:apron p:d99a52 s:8a5a30 a:f6e3b8 t:f6e3b8 hr:b87a3a w:baguette
burger hamburger sandwich hotdog | h:bun-loaf hc:d98f3f o:apron p:d98f3f s:5aa83f a:e2402f t:ffd23a hr:7a3f20 pa:hoops w:tray
pizza | h:chef o:apron p:f5c542 s:c23a2a a:d8362f t:d8362f pa:dots w:pizza fh:mustache
taco burrito nacho salsa | h:sombrero o:vest p:f2b83a s:4f9a3a a:d8362f t:d8362f ac:scarf w:tray fh:mustache sk:c98e64 hr:22181a
sushi noodle ramen rice tofu | h:cloth-band o:kimono p:f4f1ea s:22342a a:f0683a t:f0683a w:fish hr:1a1620 sk:f0cda8
pasta spaghetti lasagna macaroni | h:chef o:apron p:f4d88a s:c23a2a a:3f8a3f t:c23a2a hr:f0d070 hs:curly w:fork
soup stew cereal | h:cup hc:e8743a o:apron p:e8743a s:f4ecdc a:4f9a3a w:spoon
cheese | h:box hc:f7c93a p:f7c93a s:e8a01f a:ffffff pa:spots t:e0a01f hr:f7dc7a
egg omelet | h:egg p:fbf3e2 s:f7b52e a:f7b52e t:f7b52e hr:f7c93a w:pan
meat steak bacon ham sausage chicken beef pork | o:apron p:c8443a s:f7dcd0 a:6a2f24 pa:hoops t:f7dcd0 w:cleaver fh:full bu:broad
cake cupcake muffin pudding pie brownie dessert | h:cake o:sundress p:f6c6d8 s:8a4a2a a:d8232f t:ffffff pa:dots hr:8a4a2a w:fork
cookie biscuit chocolate cocoa brownie | h:cake hc:7a4a2a p:8a5a34 s:5a3420 a:f4e0c0 t:f4e0c0 pa:dots hr:4a2a1a w:cup
donut doughnut | h:cake hc:f58ab8 p:f58ab8 s:c98a4f a:7ad8f0 t:ffe14d pa:dots hr:c98a4f w:cup
candy sweet sugar lollipop bubblegum gum marshmallow | h:bow hc:ff6aa8 o:sundress p:ff8ac0 s:7ad8f0 a:ffe14d t:ffffff pa:hoops hr:ffa8d8 ht:7ad8f0 hs:twintails w:lollipop
icecream gelato popsicle | h:cone hc:f7c8d8 o:sundress p:f7c8d8 s:d99a52 a:8a4a2a pa:checks hr:fff0e0 w:icecream
honey syrup caramel maple | h:bee p:f2a81f s:7a4a1f a:fff0b0 pa:none w:pail wc:f2a81f hr:e8a83a
pancake waffle butter | h:bun-loaf hc:e8b05a p:e8b05a s:8a4a1f a:fff0a0 pa:checks w:fork
popcorn | h:cloud hc:fff4d0 p:d8302c s:f4f1ea a:ffe08a pa:stripes w:cup
salt | p:f4f4f8 s:c4ccd8 h:cone hr:f4f4f8
`.replace('h:bee ', 'h:sprout '));

const ANIMALS = table(`
cat kitten kitty feline | bo:e8a45a h:cat ac:tail mk:whiskers o:hoodie p:5a6fc8 s:f4e0c0 a:e8465a hr:d8863a pa:none w:fish ey:5ac84a ft:barefoot st:sneaky em:none
dog puppy hound pup doggy bulldog | bo:c98a4f h:wolf ac:tail o:hoodie p:c8372d s:4a6fa8 a:e8b93a hr:8a5a30 w:bone ft:barefoot st:casual em:none
wolf werewolf husky coyote jackal | bo:8a94a4 h:wolf ac:tail o:fur p:4a5264 s:c2ccd8 a:c8372d hr:5a6474 ey:f2c230 w:claws ft:barefoot st:feral
fox vixen kitsune | bo:ee8434 h:fox ac:tail o:kimono p:d8541f s:fbf0e0 a:22242e t:fbf0e0 hr:e8702a ey:e8b02a mk:whiskers w:fan ft:barefoot st:sneaky em:none
tiger tigress | bo:f2923a h:cat ac:tail o:gi p:22242e s:f2923a a:f4f1ea t:f2923a mk:stripes hr:f2923a ht:22242e pa:none w:claws ey:8ad83a bu:broad ft:barefoot st:martial
lion lioness | bo:e2a84f h:cat ac:tail o:toga p:a8372d s:e8b93a a:e8b93a t:e8b93a hs:mane hr:a8541f w:claws ey:f2b02a bu:broad ft:barefoot st:regal
panther jaguar puma cougar | bo:34323f h:cat ac:tail o:bodysuit p:22202a s:4a3f6a a:8a5ad8 hr:1f1c28 ey:e8e03a w:claws ft:barefoot st:sneaky
leopard cheetah lynx | bo:ecb75a h:cat ac:tail o:tank p:8a5a24 s:3a2a1f a:22242e pa:spots hr:d8963a w:claws ft:barefoot st:athletic
bear grizzly | bo:8a5a38 h:bear o:costume p:8a5a38 s:d8b088 a:c8372d hr:6a4228 w:claws bu:broad ft:barefoot st:heavy
panda | bo:f6f4f0 h:bear o:costume p:26242c s:f6f4f0 a:4fa04a hr:26242c w:leaf wc:4fa04a ey:26242c bu:broad ft:barefoot mk:none em:none
polarbear | bo:f0f4f8 h:bear o:puffer p:3f7fc8
koala | bo:a4a8b0 h:bear o:costume p:9a9ea8 s:e4e4e8 a:4fa04a w:leaf
rabbit bunny hare | bo:f6eee8 h:rabbit ac:none o:overalls p:7ab0e8 s:f7c8dc a:f07a1f hr:f0e4dc w:carrot ey:e85a7a bu:small mk:blush ft:barefoot em:none
mouse rat hamster rodent squirrel chipmunk beaver | bo:b0a498 h:mouse ac:tail o:vest p:c8443a s:f4e8d0 a:f2c230 hr:8a7a6c mk:whiskers w:gem bu:small ft:barefoot
cow bull ox buffalo calf bison | bo:faf6f0 h:cow o:costume p:faf6f0 s:f7c0c8 a:e8b93a t:2a2630 pa:spots hr:2a2630 w:pail ft:boots bu:broad em:none
pig piglet hog boar piggy | bo:f6b0be h:pig ac:tail o:overalls p:4a7ab8 s:f6b0be a:f2c230 hr:e88a9c w:pail bu:broad ft:barefoot mk:blush em:none
sheep lamb goat ram llama alpaca | bo:f4e4d4 h:curled o:costume p:fbf8f2 s:f4e4d4 a:4f9a3a hr:fbf8f2 hs:afro w:leaf ft:barefoot em:none
horse pony stallion mare donkey zebra unicorn | bo:a86f42 h:wolf ac:tail o:vest p:3f6fa8 s:e8dcc0 a:c8372d hs:mane hr:4a2a1a w:none ft:boots st:athletic
zebra | bo:f6f4f2 pa:stripes p:f6f4f2 t:22242e s:22242e hr:22242e
unicorn | bo:fbf0fa h:straight p:f7c8ec s:c8e4fc a:ffe14d hs:mane hr:f58ad0 ht:8ad8fc w:staff
monkey ape gorilla chimp chimpanzee baboon orangutan | bo:9a6a44 h:monkey ac:tail o:vest p:c8372d s:f2c230 a:f2c230 hr:6a4228 hs:messy w:staff ft:barefoot st:swagger em:none
gorilla | bo:4a4650 bu:broad w:fists hr:2a2830
elephant mammoth rhino hippo | bo:9aa4b4 h:elephant o:costume p:9aa4b4 s:c4ccd8 a:e8b93a hr:7a8494 w:pail bu:broad ft:barefoot st:heavy em:none
giraffe | bo:f2c25a h:small p:f2c25a s:a8642a pa:patches ac:tail bu:slim o:tunic
deer moose reindeer stag elk | bo:b8804f h:antlers ac:tail o:tunic p:4a7a4a s:e8d0a8 a:c8372d hr:7a4f2f w:none ft:barefoot
duck duckling goose swan chick chicken hen rooster turkey | bo:fbdc4a h:crest hc:fbdc4a o:costume p:fbdc4a s:fff4c0 a:f28a1f t:f28a1f hr:fbdc4a bu:small w:none ft:boots em:none mk:blush
chicken rooster hen turkey | bo:fbf6ee hc:d8302c p:fbf6ee s:f4e0c0 hr:fbf6ee a:d8302c
swan goose | bo:fbfbfd p:fbfbfd hc:fbfbfd ac:wings o:gown
bird sparrow robin canary parrot crow raven pigeon dove hummingbird peacock flamingo toucan | ac:wings h:crest o:tunic p:3f9fd8 s:ffd23a a:e2483d hr:3f9fd8 hs:spiky w:none ft:barefoot
crow raven | hc:26242e p:26242e s:3a3a4a hr:1a1822 a:8a5ad8 o:cloak
parrot | hc:3fb04a p:d8362f s:3f7fe0 a:ffd23a
flamingo | hc:f58ab0 p:f58ab0 hr:f58ab0
eagle hawk falcon griffin vulture condor | ac:wings h:crest hc:f4f1ea o:armor p:6a4a2f s:c98a3c a:f2c230 hr:f4f1ea w:claws ey:f2b01f ft:boots st:regal
owl | ac:wings h:graduate o:robe p:8a6a48 s:e8d8b8 a:f2b01f e:round-glasses hr:8a6a48 w:book ey:f2b01f
penguin | bo:fbfbfd h:bowler hc:26283a o:costume p:26283a s:fbfbfd a:f28a1f hr:26283a bu:small w:fish ft:boots em:none
shark whale dolphin orca | h:sharkfin o:bodysuit bo:8aa4bc p:5f7f9c s:e8eef4 a:e2483d b:fin w:claws ey:22303f ft:barefoot st:feral em:none
whale dolphin | p:3f7fb8 bo:9ac4e0 hc:3f7fb8 w:trident
fish goldfish salmon tuna carp piranha | b:fin h:wavecap o:bodysuit p:f2843a s:fbe0b0 a:3f9fd8 t:fff0d0 pa:scales hr:f2843a w:fish ft:barefoot em:none
octopus squid jellyfish kraken crab lobster shrimp | o:costume p:c85a8a s:f7b8d0 a:7a3f8a bo:e08ab0 h:wavecap hc:c85a8a pa:dots hr:c85a8a w:trident ft:barefoot
crab lobster shrimp | p:e2483d bo:f07a5a hc:e2483d s:f7c0a8 w:scissors b:shell
frog toad froggy | bo:7ac85a h:frog o:raincoat p:f2c230 s:4a8a3a a:e2483d hr:5aa84a w:leaf bu:small ft:barefoot em:none
snake serpent viper cobra python lizard gecko chameleon | bo:8ac05a h:hood o:cloak p:3f8a3f s:c8d86a a:e8b93a t:c8d86a pa:scales hr:2f6a34 hs:slick ac:tail ey:f2d02a w:staff ft:barefoot st:sneaky
crocodile alligator dinosaur raptor trex | bo:6aa84a h:small o:costume p:4f8a3a s:d8e08a a:f28a1f pa:scales ac:tail hr:3f6a2f w:claws ey:f2d02a bu:broad ft:barefoot st:feral
turtle tortoise snail | bo:8ac06a b:shell o:overalls h:bandana p:7a5a34 s:e8d8a0 a:c8372d hr:4a6a34 w:cane ft:barefoot em:none
bee wasp hornet bumblebee | b:insectwings h:small o:costume p:f7c82a s:fff0b0 a:22242e t:22242e pa:hoops hr:22242e w:spear bu:small ft:boots em:none
butterfly moth dragonfly | b:insectwings h:small o:sundress p:f28a1f s:3a2a5a a:3fc8e8 pa:spots hr:3a2a5a hs:long w:none ft:barefoot
ladybug beetle ant bug insect | b:insectwings h:small o:costume p:d8302c s:22242e a:22242e t:22242e pa:dots hr:22242e bu:small ft:boots
spider tarantula scorpion | o:bodysuit p:26242e s:c81f3f a:c81f3f t:c81f3f h:hood pa:checks hr:1a1822 e:visor ey:e82a3a w:claws ft:boots st:sneaky em:sigil
bat | ac:wings h:mouse o:cloak p:2a2434 s:5a3a6a a:c81f3f bo:8a7a90 hr:1f1a28 ey:e8303a w:claws st:sneaky
dragon wyvern drake wyrm hydra basilisk | bo:c84a34 h:straight ac:wings o:armor pa:scales p:9a2a1f s:e8b04a a:ffb02a t:e8b93a hr:5a1a14 ey:ffd02a w:claws ft:barefoot st:feral
phoenix | ac:wings h:flame o:gown p:e8481f s:ffb02a a:ffe14d t:ffe14d hr:ff7a1f ht:ffe14d hs:flare ey:ffc23a w:staff
beast monster creature | bo:7a6a9a h:curled ac:tail o:fur p:4a3f6a s:9a8ac0 hr:3a2f5a w:claws ft:barefoot st:feral
`);

/** The best known of the famous names: their colours and silhouette (everyone else is dressed by the lexicon or the AI). */
const FAMOUS = table(`
batman | g:male o:bodysuit h:cat hc:22242e p:4a505e s:22242e a:f2c230 t:f2c230 ac:cape w:fists e:none hr:15131a hs:slick sk:f4cfb2 bu:broad ft:boots st:heavy em:sigil
batgirl catwoman | g:female o:bodysuit h:cat hc:22242e p:22242e s:4a3f6a a:f2c230 t:f2c230 w:claws hs:long ft:boots st:sneaky em:none
superman | g:male o:bodysuit p:2458c8 s:d8242c a:ffd23a t:ffd23a pt:2458c8 ac:cape w:fists hr:15131a hs:slick ey:3f8ae0 sk:f6d4bc bu:broad ft:boots st:heavy em:crest h:none
supergirl | g:female o:bodysuit p:2458c8 s:d8242c a:ffd23a t:ffd23a ac:cape w:fists hr:f0d078 hs:long ey:3f8ae0 sk:f6d4bc ft:boots em:crest h:none
wonderwoman | g:female o:bodysuit p:c8242c s:24489a a:f2c230 t:f2c230 h:circlet w:sword hr:1a1518 hs:waves sk:ecc09c ft:boots st:regal em:star
spiderman | g:male bo:d8282c o:bodysuit p:d8282c s:2450b8 a:22242e t:22242e pt:2450b8 pa:checks h:hood hc:d8282c ac:none e:none ey:f4f6fa w:fists bu:slim ft:boots st:sneaky em:sigil
ironman | g:male bo:c8242c o:bodysuit h:robot hc:c8242c p:c8242c s:f2b82a a:9ff4ff t:f2b82a e:visor w:fists ft:greaves st:heavy em:circle pa:circuit
hulk | g:male bo:6ab84a o:tank p:6a4a9a s:6a4a9a a:4a3270 pt:6a4a9a hr:1a2416 hs:messy ey:3fa83a w:fists bu:broad ft:barefoot st:heavy h:none em:none
captainamerica | g:male o:bodysuit h:open hc:2450a8 p:2450a8 s:c8242c a:f4f6fa t:f4f6fa pa:none w:tray wc:c8242c hr:e0b868 bu:broad ft:boots em:star
deadpool | g:male bo:c8242c o:bodysuit h:hood hc:c8242c p:c8242c s:22242e a:22242e t:22242e w:sword ey:f4f6fa ft:boots st:swagger em:none
joker | g:male o:suit p:6a2f9a s:3f8a3f a:f28a1f t:f28a1f pt:6a2f9a sk:f8f2ee hr:4aa83f hs:slick mk:blush w:fan ft:shoes st:swagger h:none em:none
harleyquinn harley | g:female o:bodysuit p:d8283a s:22242e a:f4f4f6 t:f4f4f6 pa:checks hr:f4e4b0 ht:f05a8a hs:twintails w:bat ft:boots st:swagger h:none em:none
flash | g:male bo:d8241f o:bodysuit p:d8241f s:f2c230 a:f2c230 t:f2c230 h:hood hc:d8241f w:none st:athletic em:bolt
mario | g:male o:overalls h:cap hc:d8242c p:2f5ac8 s:d8242c a:f2d23a t:f2d23a hr:5a3018 hs:short ey:3f8ae0 sk:f8d0ac fh:mustache w:hammer bu:broad ft:boots st:casual em:none
luigi | g:male o:overalls h:cap hc:3fa83f p:2f4a9a s:3fa83f a:f2d23a t:f2d23a hr:4a2818 hs:short ey:3f8ae0 sk:f8d0ac fh:mustache w:lantern bu:slim ft:boots st:casual em:none
bowser | bo:e8b04a h:curled o:armor p:3f8a3f s:e8b04a a:f28a1f b:shell ac:tail hr:e8481f hs:mohawk w:claws bu:broad ft:barefoot st:feral
yoshi | bo:5ac84a h:small o:costume p:5ac84a s:f4f6fa a:d8362f b:shell ac:tail hr:d8362f hs:mohawk w:none ft:boots st:casual em:none
peach | g:female o:gown h:circlet p:f790c0 s:fbc8de a:3f8ae0 t:ffe6a8 hr:f4d870 hs:long ey:3f8ae0 w:umbrella ft:shoes st:regal em:none
link | g:male o:tunic h:elf p:3f9a4a s:e8dcb0 a:e8b93a t:e8b93a hr:e4b85a hs:messy ey:3f8ae0 w:sword ft:boots st:martial em:none
zelda | g:female o:gown h:elf p:f7c8dc s:7a5aa8 a:e8b93a t:e8b93a hr:e8c060 hs:long ey:3f8ae0 w:staff ft:shoes st:regal em:none
sonic | bo:2f5ae0 h:wolf ac:tail o:costume p:2f5ae0 s:f4cfa8 a:d8242c hr:2f5ae0 hs:spiky ey:3fb84a w:none ft:boots st:athletic em:none
kirby | bo:f8a0c0 o:costume p:f8a0c0 s:fbc4d8 a:d8285a hs:bald mk:blush bu:small w:none ft:boots em:none h:none ey:2f5ac8
steve minecraft | g:male o:tee p:2fa8a8 s:3f3fa0 a:7a5a3a pt:3f3fa0 pa:bricks hr:3a2416 hs:short sk:b87a54 fh:goatee w:pickaxe ft:shoes em:none h:none
shrek | g:male bo:9ac83a o:vest h:small p:7a5a34 s:ece0c0 a:5a3a20 hs:bald w:fists bu:broad ft:boots st:heavy em:none
elsa | g:female o:gown h:none p:8fd8f4 s:c8ecfa a:ffffff t:ffffff hr:f4ecc8 hs:braid ey:4a9ae0 sk:fbe4d8 ac:cape w:gem wc:9fe4ff ft:shoes st:regal em:star
barbie | g:female o:sundress p:f74aa0 s:fbb0d4 a:ffffff t:ffffff hr:f7dc7a hs:long ey:3f8ae0 h:bow hc:f74aa0 w:phone wc:f74aa0 ft:shoes em:none
cinderella | g:female o:gown h:circlet p:9fc8f4 s:d8e8fb a:ffffff t:ffffff hr:f2cc6a hs:bun w:gem ft:shoes st:regal em:none
moana | g:female o:tunic h:bloom p:d8482f s:f0dcb0 a:3fb8b0 pa:zigzag hr:1f1614 hs:waves sk:b8784c w:paddle ft:barefoot em:none
mulan | g:female o:kimono p:3f8a6a s:c83a34 a:f2c230 t:f2c230 hr:15131a hs:bun w:sword ft:shoes em:none
einstein | g:male o:sweater p:7a6a58 s:e8dcc0 a:5a4a3a hr:f0f0ee hs:messy fh:mustache sk:f4d0b4 w:pencil h:none ft:shoes st:casual em:none
newton | g:male o:coat p:7a2f34 s:e8dcc0 a:e8b93a hr:c8c0b8 hs:waves w:quill ft:shoes h:fruit hc:d8302c em:none
tesla | g:male o:suit p:2f3448 s:2f3448 a:9fd8ff t:9fd8ff pa:none hr:15131a hs:slick fh:mustache w:torch wc:9fd8ff ft:shoes h:none em:bolt
cleopatra nefertiti | g:female o:toga h:circlet p:f8f0dc s:2f7fb8 a:e8b93a t:e8b93a ac:necklace hr:15121a hs:bob ey:3f9a7a sk:c08a58 w:staff ft:sandals st:regal em:none
napoleon | g:male o:admiral h:tricorn hc:1f2434 p:24365e s:f4f1ea a:c8372d t:e8b93a pt:f4f1ea hr:3a2418 hs:short sk:f4d0b4 bu:small w:sword ft:boots st:regal em:none
caesar augustus | g:male o:toga h:laurel p:f8f4ea s:a8242c a:e8b93a t:e8b93a hr:3a2418 hs:short w:staff ft:sandals st:regal em:none
sherlock holmes | g:male o:coat h:flatcap p:9a7a50 s:6a4a34 a:c8a86a pa:checks hr:2a1c14 hs:short w:magnifier ft:shoes st:sneaky em:none
gandalf dumbledore | g:male o:robe h:wizard hc:7a808a p:8a909a s:5a606a a:c8ccd4 fh:full hr:e8e8ee hs:long w:staff ft:boots st:arcane em:none
merlin | g:male o:robe h:wizard hc:3a3f9a p:3a3f9a s:5a2f8a a:ffe14d t:ffe14d pa:stars fh:full hr:e8e8ee hs:long w:staff em:none
frodo bilbo | g:male bu:small o:vest p:6a4a2f s:e8dcc0 a:4a6a3a h:elf ac:cape hr:3a2416 hs:curly w:sword ft:barefoot em:none
legolas | g:male o:tunic h:elf p:5a7a4a s:7a6a4a a:c8c0a0 hr:f0dc9a hs:long b:quiver w:bow ft:boots em:leaf
harrypotter potter | g:male o:cloak p:26242e s:8a1f2a a:e8b93a t:e8b93a ac:scarf e:round-glasses hr:1a1518 hs:messy ey:3f9a4a w:baton wc:7a4a24 mk:scar ft:shoes st:casual h:none em:crest
hermione | g:female o:uniform p:3a3640 s:8a1f2a a:e8b93a t:e8b93a hr:8a5a34 hs:curly w:book ft:shoes h:none em:crest
vader darthvader | g:male bo:22242e o:armor h:open hc:1a1c24 p:1f2028 s:2a2c36 a:c8242c t:5a606e ac:cape ey:e8302c w:sword bu:broad ft:boots st:heavy em:none
yoda | g:male bo:8ab85a bu:small h:elf o:robe p:b89a6a s:7a5a3a a:e8dcc0 hs:bald w:cane ft:barefoot st:arcane em:none
jacksparrow sparrowjack | g:male o:vest h:bandana hc:c8242c p:4a3f38 s:ece0c0 a:c8242c hr:2a1c18 hs:braid fh:goatee w:sword sk:d8a070 ft:boots st:swagger em:none
beyonce rihanna | g:female o:bodysuit p:e8b93a s:e8b93a a:fff0b0 t:fff0b0 pa:scales hr:c8904a hs:waves sk:9a6440 w:mic h:none ft:boots st:swagger em:none
elvis | g:male o:tuxedo p:f8f6f0 s:f8f6f0 a:c8242c t:e8b93a pa:none hr:15131a hs:slick e:sunglasses w:mic ft:boots st:swagger h:none em:none
michaeljackson | g:male o:tuxedo h:fedora hc:22242e p:22242e s:22242e a:f4f6fa hr:15131a hs:curly w:mic ft:shoes st:swagger em:none
taylorswift | g:female o:bodysuit p:8a7ae0 s:f4a8d0 a:ffffff t:ffffff pa:stars hr:f2dc9a hs:bob ey:3f8ae0 w:mic ft:boots h:none em:none
elonmusk musk stevejobs billgates zuckerberg bezos | g:male o:tee p:26283a s:26283a a:9fd8ff pt:3a4a6a hs:short w:phone e:none ft:shoes st:casual h:none em:none
trump | g:male o:suit p:22305a s:22305a a:c8242c t:c8242c hr:f2c860 hs:sideswept sk:f4b888 w:mic bu:broad ft:shoes st:regal h:none em:none
obama | g:male o:suit p:22305a s:22305a a:3f7fd0 hr:2a2828 hs:buzz sk:9a6644 w:mic ft:shoes st:regal h:none em:none
picasso vangogh davinci michelangelo | g:male o:tunic h:beret p:3f6ab8 s:e8c040 a:e2743d pa:splatter w:brush fh:full ft:shoes em:none
mozart beethoven bach | g:male o:admiral p:a8242c s:f4f1ea a:e8b93a t:e8b93a hr:f0f0ee hs:curly w:baton wc:f4f1ea ft:shoes st:regal h:none em:none
tarzan | g:male o:tank p:9a6a3a s:7a4a24 a:5a8a3a hr:4a2c18 hs:long sk:d89c68 w:fists ft:barefoot st:athletic h:none em:none
godzilla | bo:4a6a5a h:small o:costume p:3f5a4e s:7aa88a a:3fd8ff pa:scales b:fin ac:tail hs:bald ey:ffb02a w:claws bu:broad ft:barefoot st:feral em:none
stitch | bo:4a7ae0 h:rabbit o:costume p:4a7ae0 s:a8c8f8 a:f4a8c8 hs:spiky hr:2f5ab8 bu:small w:none ft:barefoot em:none
sailormoon | g:female o:uniform p:f4f6fa s:2f4ab8 a:d8285a t:f2c230 hr:f4d85a hs:twintails w:staff ft:boots h:bow em:none
nami | g:female o:tank p:3f8ad8 s:f4f6fa a:f28a1f hr:f0801f hs:long w:staff ft:sandals h:none em:none
zoro | g:male o:kimono p:2f6a4a s:22342a a:c8242c hr:5ab85a hs:short sk:dca878 w:sword mk:scar bu:broad ft:boots st:martial h:none em:none
nezuko | g:female o:kimono p:f49ab8 s:7a4a34 a:f4f1ea pa:petals hr:2a1a1a ht:f0803f hs:long ey:f07aa8 w:claws ft:sandals h:none em:none
tanjiro | g:male o:kimono p:2f8a6a s:22242e a:c8242c pa:checks hr:7a2a24 hs:messy mk:scar w:sword b:box ft:sandals st:martial h:none em:none
cristiano ronaldo | g:male o:jersey p:c8242c s:2f7a3f a:f2c230 hr:2a1a14 hs:slick sk:d8a070 w:ball ft:cleats st:athletic h:none em:number
lebron jordan michaeljordan kobe shaq | g:male o:tank p:e8b02a s:5a2f8a a:f4f6fa t:f4f6fa hr:1a1412 hs:buzz sk:7a4a2e w:basketball ft:shoes st:athletic em:number h:sweatband
`.replace(' b:box ft', ' b:backpack ft'));

/** Colour and material words: [cloth, second cloth, trim, hair, metal look] */
const HUES: Record<string, [string, string, string, string?]> = {
  black: ['#24222c', '#3a3844', '#c81f3f', '#16141c'], white: ['#f4f4f6', '#c8d0dc', '#8ab0e0', '#f0f0f4'], red: ['#cc2a2a', '#5a1a1e', '#ffc23a', '#a82a1f'], blue: ['#2f62c8', '#1f2f5a', '#9fd8ff', '#2f4f9a'],
  green: ['#3f9a44', '#235a30', '#d8f08a', '#3a7a34'], yellow: ['#f5cf2f', '#a8741f', '#ffffff', '#f4d860'], orange: ['#f0801f', '#7a3a1a', '#ffe08a', '#d86a1f'], purple: ['#7a3fc0', '#3a2068', '#f0b8ff', '#5a2f90'],
  violet: ['#8a4ad8', '#3f2478', '#e8c8ff', '#6a3ab0'], pink: ['#f27ab0', '#a83a70', '#ffffff', '#f49ac4'], brown: ['#7a5030', '#4a3020', '#e8c88a', '#5a3820'], gray: ['#7f8894', '#4a525e', '#e2e8f0', '#8a909a'], grey: ['#7f8894', '#4a525e', '#e2e8f0', '#8a909a'],
  crimson: ['#a81028', '#4a0a18', '#ffb84a', '#7a1020'], scarlet: ['#d81f1f', '#6a1016', '#ffd23a', '#b81f1f'], golden: ['#e8b02a', '#8a5a14', '#fff3b0', '#f0c84a'], gold: ['#e8b02a', '#8a5a14', '#fff3b0', '#f0c84a'], silver: ['#c2ccd8', '#6a7686', '#ffffff', '#d8e0ea'],
  bronze: ['#b87a3a', '#6a4220', '#f4d8a0', '#7a4a24'], copper: ['#c8703a', '#6a3a20', '#7ad8c0', '#a8542a'], iron: ['#77808e', '#3f4652', '#c2ccd8', '#4a505a'], steel: ['#93a2b6', '#4a5668', '#e8f0fa', '#5a6474'], metal: ['#8a98aa', '#4a5668', '#e8f0fa', '#5a6474'],
  turquoise: ['#2fc0b8', '#14605e', '#fff0b0', '#2f9a94'], cyan: ['#2fc8e8', '#14607a', '#ffffff', '#3fb8d8'], indigo: ['#3f3aa8', '#1f1c5a', '#ffd86a', '#34308a'], magenta: ['#d82f9a', '#6a1450', '#ffe14d', '#b0287e'], ebony: ['#26222a', '#4a3a34', '#e8b93a', '#141218'], ivory: ['#f6f0e0', '#c8b890', '#e8b93a', '#f0e8d4'],
};
/** Moods and other describing words: only what they add. */
const MOODS = table(`
angry mad furious rage wrath savage brutal cruel evil wicked | ey:e8303a mk:scar st:feral hs:spiky t:c81f3f
happy smiling jolly cheerful merry funny silly | mk:blush st:swagger pa:dots a:ffd23a h:party
sad lonely gloomy blue crying | p:4a5a8a s:2f3a5a o:raincoat h:hood ey:5a8ac8 st:casual
tiny small little mini micro baby short | bu:small mk:blush
big giant huge mega large massive fat heavy strong mighty ultra | bu:broad st:heavy
super hyper turbo | ac:cape bu:broad st:heavy em:star
crazy insane mad wild | hs:messy pa:splatter e:goggles st:swagger
holy divine sacred blessed pure | h:halo p:fbf8f0 s:f4e0a8 a:e8b93a t:e8b93a ac:wings st:regal
cursed haunted dead evil fallen | p:2a2434 s:4a1a34 a:8ad83a t:8ad83a ey:8ad83a hr:1f1a24 pa:cracks
royal noble grand imperial | ac:cape t:e8b93a a:e8b93a h:circlet st:regal
ancient old elder | hr:e4e4e4 fh:full w:cane
cool chill epic awesome | e:sunglasses st:swagger
smart clever wise genius | e:round-glasses w:book
rich wealthy | o:suit h:top t:e8b93a e:monocle ac:necklace
poor lost | pa:patches ac:scarf
broken cracked | pa:cracks
silent quiet secret hidden stealth | ac:mask st:sneaky h:hood
cute sweet pretty beautiful lovely | mk:blush h:bow hc:f58ab0 pa:hearts t:ffffff
cyber tech digital neon laser mega techno | pa:circuit e:visor a:3ff0e8 t:3ff0e8
flying winged | ac:wings
stripy striped | pa:stripes
spotted | pa:spots
sleepy lazy tired | h:nightcap hc:5a62b0 o:pajamas w:cushion
hungry | w:fork
space cosmic | pa:stars o:spacesuit h:astronaut
samurai | o:kimono w:sword
toxic poison acid radioactive | p:6ad82a s:2a3a1a a:b8ff3a t:b8ff3a ey:b8ff3a hr:8ad83a pa:splatter e:goggles
wooden | p:9a6a3a s:5a3a20 pa:cracks
magic magical | pa:stars w:staff
naked bare | o:tank
`);

// ---------------------------------------------------------------------------
// tags of a concept, for words the families above do not list
// ---------------------------------------------------------------------------
const TAGS: [string[], string][] = [
  [['fruit', 'berry'], 'apple'], [['vegetable'], 'lettuce'], [['bakery', 'grain', 'breakfast'], 'bread'], [['sweet'], 'candy'], [['drinks', 'beer', 'coffee', 'drink'], 'cup'], [['spicy'], 'chili'], [['food'], 'soup'],
  [['flower'], 'flower'], [['tree'], 'tree'], [['plant'], 'leaf'], [['dragon'], 'dragon'], [['wolf'], 'wolf'], [['cat', 'feline'], 'cat'], [['dog'], 'dog'], [['fish'], 'fish'], [['bird'], 'bird'], [['insect'], 'beetle'], [['snake', 'reptile'], 'snake'], [['rodent'], 'mouse'],
  [['robot', 'machine'], 'robot'], [['ghost'], 'ghost'], [['vehicle', 'car'], 'car'], [['tech', 'digital'], 'computer'], [['medicine', 'healing'], 'doctor'], [['military'], 'soldier'], [['space'], 'star'], [['music'], 'music'],
  [['fire'], 'fire'], [['ice', 'snow'], 'ice'], [['water', 'sea'], 'water'], [['lightning', 'thunder'], 'lightning'], [['gem', 'crystal'], 'crystal'], [['stone'], 'stone'],
];

// ---------------------------------------------------------------------------
// gender and origin
// ---------------------------------------------------------------------------
const words = (s: string): string[] => s.trim().split(/\s+/);
const cutAt = FIRST_NAMES.indexOf('mary patricia');
const MALE = new Set([...words(FIRST_NAMES.slice(0, cutAt)), ...words(`yossi yosef yosi moshe moishe avi avraham itay itai omer eitan eytan ariel uri ori yoav gal guy tal roi roei nadav ido idan lior amit assaf asaf gil gilad ron ronen shai shay sagi ofir elad erez tomer yair yaron yuval barak dov haim shlomo shimon reuven yehuda yaakov itzik dudu eyal nir matan harel aviv alon amir oded
  greg alex zack zach josh jake luca dante marcus otis ned ted ralph hank walt ross chad brad kurt dirk gus rex duke omar ahmad mohamed muhammad mehmet hamza bilal khalid jamal kwame kofi malik tyrone darius andre pierre jacques louis francois antoine giovanni giuseppe paolo luca matteo leonardo lorenzo klaus jurgen gunter bjorn leif ragnar igor boris oleg kim sanjay arjun krishna rahul
  jonah uriel clay earl fang troy ryu harold martin ran ofer ohad niv aharon eliyahu naveh eitan bohdan aitor khaled sami rashid faisal idris saleh said jamil ziad kwesi chidi emeka tunde themba tendai baraka aditya aryan ishaan rohit vijay anil sunil aarav haruki kazuki yuta shin yan jie minjun jihoon minh anh budi rizal joao thiago felipe andres enrique joaquin raul francesco alessandro giulio marcel claude remi mathieu heinrich wolfgang helmut johannes lukas gustav harald jonas mikhail andrei maxim kirill misha sasha piotr pawel milos milan luka nikola dimitri yannis emre reza mehdi dariush rhys gareth ezekiel dominic xavier tobias elias tobi toby nate andy jeff phil ricky mikey joey trevor
  yahel yaniv yanai yiftach yigal yogev shaked shaul shmuel tzvi zeev amos arik aviad emanuel hagai hen nahum nuriel shmulik tuvia yishai abdullah fares habib hadi jabir qasim riad talal taha yahya yasser zaki babajide chinua obi sekou akshay ashok gaurav hari lalit manoj mukesh pankaj ramesh rishi sandeep siddharth vinay yash chiyo eiji hikaru ichiro masao shigeru shinji taichi takashi tatsuya jianguo yifan gang guang jaehyun jinwoo sangwoo bayu bima cahya dimas eka fajar yudi duc quang tuyet armando braulio consuelo jaime mariano maximo rodrigo rogelio santino tomas vicente alessio enrico federico giacomo gino pasquale raffaele tullio valerio alain armand baptiste benoit bernard cedric clement emile gilles guillaume jules leon marc patrice raoul regis rene thierry yves detlef emil ernst franz gerhard heinz henrik herbert jorg konrad markus rainer rolf rudolf uwe wilhelm aksel einar filip kjell kristian mogens per sondre stig tormod trygve ulf anatoly arkady evgeny fedor nikita pasha stas tolya vasily vitaly andrzej janusz kamil krzysztof rafal dusan hrvoje miroslav sasa tihana achilleas apostolos aris petros spiros vasilis ahmet fatih gokhan kemal koray mert onur tolga ugur volkan yigit abbas alireza behnam pegah ramin sina andras csaba gabor gyorgy jozsef sandor szabolcs tamas zsolt catalin cristian dragos gheorghe horia ionut mircea nicolae eino ilmari jari juha lauri markku paavo petri cian cormac dermot graham hamish rory tadhg albie alistair ansel arlo barney barry bennett bert blake bradley brady brett brody bryce cecil chase chester clint clyde cody colby colin cooper cory curtis dale darian dawson derek dwayne dwight elliot ellis emery emmett ernest ernie finley flynn ford garrett geoffrey gilbert glenn grady grant hal harris harvey humphrey jamie jay jayce jeremiah jody jon josiah justine kerry kingsley layton leigh leroy lewis lyle maddox marshall maxwell mitch mitchell montgomery myles nash neville nigel noel oswald pierce quincy rafe remy rocky roderick rodney romeo ronnie rowan rudy rufus rupert rusty sanford sawyer scottie shane shannon sherwin sidney stacy stanley sterling sylvester theodore tommie tony waylon wesley weston woody zane lance troy tora
  johnny jimmy tommy timmy kenny lenny freddy teddy eddie archie charlie ollie alfie benny danny goku naruto sasuke luffy zoro messi ronaldo thor odin loki zeus ares hades apollo poseidon hercules achilles superman batman spiderman mario luigi link kratos pikachu einstein newton tesla napoleon caesar shrek joker vader luke gandalf frodo legolas harry sherlock dracula sonic adam david goliath`)]);
const FEMALE = new Set([...words(FIRST_NAMES.slice(cutAt, FIRST_NAMES.indexOf('bobbie bobby'))), 'frankie', 'bobbie', ...words(`noa shira yael tamar michal maya maayan hila hadas inbal liat sivan keren orly orit ronit galit einat efrat rotem adi noga yarden shaked talia tali rivka rachel leah miriam chava dina dana dafna daphne ella eden neta moran sapir lihi shir gili romi ziva zohar shoshana hadar liora
  medusa athena aphrodite hera artemis persephone demeter hestia nike gaia selene hecate nyx pandora helen freya frigg hel sif skadi isis bastet hathor nefertiti cleopatra kali lakshmi durga saraswati parvati amaterasu izanami venus minerva juno diana elsa anna moana mulan ariel belle cinderella rapunzel tiana jasmine pocahontas merida barbie zelda samus lara peach rosalina tifa aerith chunli sakura hinata tsunade mikasa nami nico robin bulma videl asuka rei usagi hermione katniss leia rey wanda gamora harley catwoman wonderwoman batgirl supergirl beyonce rihanna adele madonna shakira gaga billie
  dawn hope patience summer autumn piper melody ivory esther mercedes dalia meital ayelet talya karin hallel leilani maryam nandi kavya diya anjali mira asha sunita kiran anaya saanvi yoko emi miki nanami kaori tomoko huong lan putri dewi siti ayu dolores pilar beatriz martina manon lotte frieda galina zofia ania goran vesna eleni elif fatma selin leyla nasrin roya andreea ioana aino aoife skye delilah genevieve vivian eliza elise becca mayan hailey kendall kim kimmy liz yula anat ariella hagar dorit elinor geva limor nehama nili rivki shachar shalev shani shelly tehila tzipi meirav
  eman reem muna ebele lindiwe nkechi wangari yetunde zanele aarti amrita reena shreya sneha tanvi uma junko kaede kumiko mariko mayumi michiko momo nao natsuki sayuri shizuka umeko yoshiko daiyu huiling meiling lihua xiaoming xiulan xiu yulan xia xue haeun hyejin jihye seoyeon somin sunhee yeji yoon intan kadek sari khanh phuong thao thu trang candela eugenia graciela itzel lourdes rocio soledad violeta yolanda giada nicoletta sandra simona clemence delphine laurence gudrun birgit birgitte britta hannelore katrin kerstin anke renate silke asta astri bente dag elin gerda gro hedvig inger kari kirsten maren marit mette ragnhild solveig alla elizaveta larisa marina polina ulyana veronika yelena yulia bogusia mirjana snezana kalliope xenia zoi betul ceren gul hande hatice irem nazli ozge pinar sibel farzaneh forough golnaz ladan mandana sahar saman sepideh taraneh eszter ildiko kata katalin sorina stefania eeva ailsa aisling caitlin deirdre eimear gwyneth mairead mhairi morag muriel oonagh roisin sinead sorcha adelaide april arielle caitlyn carrie coral darcy darlene deanna debbie delia doreen edna eileen elaine enid erin ethel eunice florence georgia gina gretchen harper harriet hilary ibby imogen isadora jillian joanne jolene jordyn juniper kiara kyra lana larissa latoya laurel leann lillian loretta louisa lucille mabel mallory marian marion marissa marla marlene maureen may melinda meredith merle mildred millicent mindy miranda mona nell ophelia pam penny phyllis prudence reagan rhoda rhonda rosalind rowena shauna sheila sierra susanna sydney taylor teagan trisha trudy vicki vicky winifred zena zora
  aurora eos rhea iris eris hebe victoria valkyrie sekhmet inari kannon guanyin nuwa morrigan morana eve mary lilith rukia ponyo nausicaa kiki anya yor makima laracroft croft jinx jaina aloy blackwidow scarletwitch
  minnie dory curie blackpink nemesis tyche psyche ceres vesta fortuna idun maat nephthys pachamama epona danu ishtar tiamat inanna brigid benzaiten nezuko chihiro asuna sailormoon ryuko malenia ciri yennefer sylvanas kerrigan tracer ahri harleyquinn morgana joanofarc taylorswift
  tammy wendy cindy mandy candy trixie pixie roxy lexi luna stella ivy olive pearl opal gwen meg peg kate kat jess steph sue tess bea dot maddie abby aisha amina khadija layla mariam zainab fatou nia zuri imani mei ling yuna sora hana eun soo chiara giulia francesca bianca lola carmen ines camille amelie celine margot odette brigitte helga ursula hilda svetlana anastasia ekaterina`)]);
const FEMALE_WORD = new Set(words('queen princess empress duchess lady girl woman mother mom mommy grandma granny aunt sister daughter wife bride goddess priestess nun witch sorceress mermaid siren nymph fairy pixie valkyrie banshee maid nurse ballerina geisha actress waitress heroine huntress tigress lioness vixen diva madam miss mistress ivy rose lily daisy violet iris jasmine ruby pearl amber crystal hen cow swan butterfly ladybug flower tulip blossom'));
const MALE_WORD = new Set(words('king prince emperor lord duke baron man boy father dad daddy grandpa uncle brother son husband groom god monk priest wizard warlock sir mister pharaoh sultan santa gladiator viking lumberjack butler fireman policeman fisherman mailman postman superman cowboy bull rooster stallion bro dude guy'));

/** Regions by given name → [skin tones], [hair colours]. */
const ORIGIN: [string, string[], string[]][] = [
  ['hiroshi takeshi kenji haruto yuto sota riku ren hiro akira kenta wei ming jun hao chen jin minho jisoo seojun hyun sakura yuki hana aiko mei yui rin akiko keiko mai lin xiao ying jia hui ling yuna sora eun soo tanaka suzuki sato watanabe yamamoto kim park choi wang zhang liu yang huang zhao mulan samurai ninja shogun goku naruto sasuke hinata tsunade nami zoro luffy sushi ramen karate katana japan china korea tokyo', ['#f4d3b0', '#ecc49a', '#f7dcc0'], ['#15131a', '#1f1a1c', '#2a1f1c']],
  ['raj arjun rohan vikram ravi sanjay priya ananya divya krishna rahul singh kumar patel kali lakshmi durga india curry yoga guru', ['#b87a4c', '#a86a40', '#c48a5a'], ['#15110f', '#1f1613']],
  ['ahmed ahmad omar ali hassan yusuf ibrahim mustafa tariq karim amir mohamed muhammad hamza bilal khalid fatima aisha leila yasmin zara noor amina khadija layla mariam zainab sultan pharaoh cleopatra nefertiti isis egypt desert genie arabia', ['#c8905f', '#b87e4e', '#d8a474'], ['#17120f', '#2a1c14']],
  ['kwame kofi malik tyrone jamal darius fatou nia zuri imani africa beyonce rihanna mandela obama lebron jordan savannah congo zulu safari', ['#7a4a2e', '#8a5636', '#643a24'], ['#120e0d', '#1c1412']],
  ['yossi yosef yosi moshe avi avraham itay itai omer eitan eytan uri ori yoav gal guy tal roi roei nadav ido idan lior amit assaf asaf gil gilad ron ronen shai shay sagi ofir elad erez tomer yair yaron yuval barak dov haim shlomo shimon noa shira yael tamar michal maya maayan hila hadas inbal liat sivan keren orly orit ronit galit einat efrat rotem adi noga yarden shaked talia tali rivka rachel leah miriam dana dafna neta moran sapir cohen levi mizrahi peretz messiah moses', ['#e2b48c', '#d8a478', '#ecc4a0', '#c98f64'], ['#2a1a12', '#3f281a', '#5a3a22', '#1c1412']],
  ['enzo marco mario luigi carlos diego pablo miguel antonio alejandro javier rafael fernando ricardo sergio pedro manuel jorge luis sofia valentina camila lucia paula carmen rosa isabel ana gabriela daniela mariana garcia rodriguez martinez hernandez lopez gonzalez torres flores rivera messi shakira giovanni giuseppe paolo matteo leonardo chiara giulia francesca bianca lola taco mexico spain brazil italy', ['#dda878', '#cf9566', '#e8bc92'], ['#241711', '#3a2418', '#1a1210']],
  ['hans klaus fritz otto karl stefan lars sven erik olaf bjorn magnus anders nils ingrid astrid sigrid greta heidi freya elsa anya thor odin loki viking ragnar leif norse ivan dmitri sergei boris igor vladimir viktor nikolai alexei yuri tatiana svetlana irina katya olga natasha helga', ['#fbe2d0', '#f8dac4', '#fce8da'], ['#f0d89a', '#e4c078', '#c8965a', '#a86a3a', '#f4e4b8']],
];
const GENERAL = { skin: ['#f8dcc8', '#f4cfb2', '#eec09c', '#e4b088', '#f6d4bc', '#d89c70', '#a86c46', '#7a4a30'], hair: ['#2a1c14', '#4a2f1e', '#6b4426', '#8a5a30', '#b87f42', '#d8a95c', '#ecd08a', '#a8492a', '#1a1518', '#5a3018'] };

export function genderOf(ws: readonly NameWord[], canonical: string, rng: Rng): 'male' | 'female' {
  const head = [...ws].reverse();
  for (const w of head) { if (FEMALE_WORD.has(w.text)) return 'female'; if (MALE_WORD.has(w.text)) return 'male'; if (w.text.length > 4 && /woman$|girl$/.test(w.text)) return 'female'; if (w.text.length > 4 && /man$|boy$/.test(w.text)) return 'male'; }
  for (const w of [...head, { text: canonical }]) { const f = FEMALE.has(w.text), m = MALE.has(w.text); if (f !== m) return f ? 'female' : 'male'; if (f && m) return rng.chance(0.5) ? 'female' : 'male'; }
  if (ws.some((w) => w.kind === 'icon' || w.dressed)) return 'male';
  const known = ws.some((w) => w.kind && w.kind !== 'name' && !w.tags.includes('given_name'));
  if (known) return rng.chance(0.42) ? 'female' : 'male';
  // a name nobody knows: how it ends is how it sounds
  if (/(a|ah|ia|ya|elle|ette|ine|lyn|lynn|issa|ique|ora|ina|ella|ie|ee|y)$/.test(canonical)) return rng.chance(0.8) ? 'female' : 'male';
  if (/(o|os|us|or|er|on|an|ek|ak|ok|rd|rg|rk|x|d|k|g|r|n|m|z)$/.test(canonical)) return rng.chance(0.8) ? 'male' : 'female';
  return rng.chance(0.5) ? 'female' : 'male';
}

/** Skin and natural hair that suit where the name comes from; one shared, believable range otherwise. */
export function complexionOf(ws: readonly NameWord[], canonical: string, rng: Rng): { skin: string; hair: string } {
  const has = (list: string): boolean => { const l = new Set(list.split(' ')); return ws.some((w) => l.has(w.text)) || l.has(canonical); };
  const o = ORIGIN.find(([l]) => has(l));
  return { skin: rng.pick(o ? o[1] : GENERAL.skin.slice(0, rng.chance(0.75) ? 6 : 8)), hair: rng.pick(o ? o[2] : GENERAL.hair) };
}

// ---------------------------------------------------------------------------
// one word → design
// ---------------------------------------------------------------------------
type Part = { d: LookDesign; role: 'form' | 'hue' | 'mood'; creature?: boolean; hue?: [string, string, string, string?] };
const FAMILIES: [Map<string, LookDesign[]>, boolean][] = [[JOBS, false], [ANIMALS, true], [FOOD, false], [THINGS, false]];

function lookUp(word: string, rng: Rng): Part | undefined {
  for (const [m, creature] of FAMILIES) {
    const all = m.get(word);
    if (!all) continue;
    // several full designs for one word are alternatives; a partial one refines the family it follows
    const full = all.filter((d) => d.outfit), extra = all.filter((d) => !d.outfit);
    const d = Object.assign({}, full.length ? rng.pick(full) : {}, ...extra) as LookDesign;
    if (m === FOOD) { d.outfit ??= 'costume'; d.holds ??= rng.pick(['fork', 'spoon']); }
    return { d, role: 'form', creature: creature || !!d.body };
  }
  return undefined;
}

/** Word forms: plural, -er, -y, -ing back to the word they come from. */
function stems(w: string): string[] {
  const out = [w];
  if (w.length > 3 && w.endsWith('s')) out.push(w.slice(0, -1));
  if (w.length > 4 && w.endsWith('es')) out.push(w.slice(0, -2));
  if (w.length > 4 && w.endsWith('ies')) out.push(w.slice(0, -3) + 'y');
  if (w.length > 4 && w.endsWith('y')) out.push(w.slice(0, -1), w.slice(0, -2));
  if (w.length > 5 && w.endsWith('ing')) out.push(w.slice(0, -3), w.slice(0, -3) + 'e');
  if (w.length > 5 && w.endsWith('man')) out.push(w.slice(0, -3));
  if (w.length > 4 && w.endsWith('en')) out.push(w.slice(0, -2));
  return out;
}

export function partOf(w: NameWord, rng: Rng): Part | undefined {
  const star = FAMOUS.get(w.text);
  if (star) return { d: { ...star[0] }, role: 'form', creature: !!star[0].body };
  if (PERSON.has(w.text) || w.dressed) return undefined;
  const given = w.tags.includes('given_name') || w.tags.includes('surname');
  for (const s of given ? [w.text] : stems(w.text)) {
    const hue = HUES[s];
    if (hue && !(w.text === 'orange' && w.pos !== 'adj')) return { d: { primary: hue[0], secondary: hue[1], trim: hue[2], accent: hue[2], hair: hue[3] }, role: 'hue', hue };
    const f = lookUp(s, rng);
    if (f) return f;
    const mo = MOODS.get(s);
    if (mo) return { d: Object.assign({}, ...mo) as LookDesign, role: 'mood' };
  }
  if (w.kind === 'name' || given) return undefined;
  for (const [tags, as] of TAGS) if (w.tags.some((t) => tags.includes(t))) {
    const f = lookUp(as, rng);
    if (f) { const d = { ...f.d }; for (const k of ['primary', 'hatColor'] as const) if (w.tags.includes('food') || w.tags.includes('gem')) delete d[k]; return { ...f, d }; }
  }
  // a thing we have no picture of: dress it in its own colour with something in the hand
  if (w.kind === 'common' && w.pos === 'noun') {
    const p = rng.pick([['#3f7fb8', '#e8dcc0', '#e2743d'], ['#c8502a', '#3a4a6a', '#f2c230'], ['#4a8a5a', '#e8dcc0', '#c8372d'], ['#7a4a8a', '#e8c878', '#3fb8a8'], ['#e8a83a', '#5a3a28', '#3f7fb8'], ['#3fa8a0', '#22344a', '#f28a5a']]);
    return { d: { outfit: rng.pick(['tunic', 'coat', 'sweater', 'overalls', 'hoodie', 'raincoat']), primary: p[0], secondary: p[1], accent: p[2], pattern: rng.pick(['checks', 'stripes', 'dots', 'zigzag', 'hoops', 'none']), holds: rng.pick(['gem', 'lantern', 'flag', 'suitcase', 'key', 'magnifier']), hat: rng.pick(['flatcap', 'bowler', 'none', 'beanie', 'propeller']) }, role: 'form' };
  }
  return undefined;
}

const mixHex = (a: string, b: string, t: number): string => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

/** Repaint a design in a colour word: the whole body of a creature, the clothes of a person. */
function recolor(d: LookDesign, hue: [string, string, string, string?], creature: boolean): LookDesign {
  const [p, s, t, h] = hue, o: LookDesign = { ...d, primary: p, secondary: s, trim: t, accent: t };
  if (creature) { o.body = lum(p) < 0.25 ? mixHex(p, '#8a88a0', 0.22) : p; o.primary = lum(p) < 0.25 ? p : mixHex(p, '#201828', 0.28); o.hair = h ?? p; if (lum(p) < 0.25) o.eyes = '#ff3a3a'; }
  else if (h) o.hair = h;
  if (d.hat && d.hat !== 'none') o.hatColor = p;
  if (d.pants) o.pants = s;
  return o;
}

/** Says who, not what: SwordGirl is dressed by the sword. */
const PERSON = new Set(words('girl boy man woman guy dude bro lad person human people mister miss mrs dad mom father mother brother sister son daughter friend'));
const known = (w: string): boolean => HUES[w] !== undefined || MOODS.has(w) || FAMOUS.has(w) || FAMILIES.some(([m]) => m.has(w));
/** "Dragonfire" is one word to the dictionary and two to the eye. */
function splitCompound(w: NameWord): NameWord[] {
  if (w.dressed || w.kind === 'name' || w.tags.includes('given_name') || w.text.length < 6 || stems(w.text).some(known)) return [w];
  for (let i = w.text.length - 3; i >= 3; i--) {
    const a = w.text.slice(0, i), b = w.text.slice(i);
    if (known(a) && stems(b).some(known)) return [{ ...w, text: a }, { ...w, text: b }];
  }
  return [w];
}

/** The same idea in clothes he would wear. */
const HIS_CUT: Record<string, string> = { gown: 'coat', sundress: 'tunic', skirt: 'uniform' };
export const forHim = (d: LookDesign): LookDesign => (d.outfit && HIS_CUT[d.outfit] ? { ...d, outfit: HIS_CUT[d.outfit] } : d);

export const hasCostume = (word: string): boolean => JOBS.has(word);
export const isFamous = (ws: readonly NameWord[]): boolean => ws.some((w) => FAMOUS.has(w.text));

/** The whole name: the last form word is what it is, everything before it is how it is. */
export function dressWords(names: readonly NameWord[], rng: Rng, canonical = ''): { design: LookDesign; creature: boolean } | undefined {
  // "Janitor" may reach us as jan + itor; the eye reads the whole word first
  if (known(canonical) && !names.some((w) => w.text === canonical || w.dressed && names.length > 1)) names = [{ text: canonical, kind: 'concept', tags: [] }];
  const parts = names.flatMap((w) => splitCompound(w)).map((w) => partOf(w, rng)).filter((p): p is Part => !!p);
  if (!parts.length) return undefined;
  const at = parts.map((p) => p.role).lastIndexOf('form');
  if (at < 0) return { design: Object.assign({}, ...parts.map((p) => p.d)) as LookDesign, creature: false };
  const head = parts[at];
  let d: LookDesign = { ...head.d }, creature = !!head.creature;
  for (const q of parts) {
    if (q === head) continue;
    if (q.role === 'hue') { d = recolor(d, q.hue!, creature); continue; }
    if (q.role === 'mood') { d = { ...d, ...q.d, ...(d.hat && d.hat !== 'none' && q.d.hat ? { hat: d.hat, hatColor: d.hatColor } : {}), ...(d.holds && d.holds !== 'none' ? { holds: d.holds, holdsColor: d.holdsColor } : {}), ...(d.outfit ? { outfit: d.outfit } : {}) }; continue; }
    // two things at once: the head keeps its clothes and its tool, the other one gives colours, cloth, body, wings and eyes
    const m = q.d, o: LookDesign = { ...m, ...d };
    for (const k of ['primary', 'secondary', 'trim', 'accent', 'hair', 'hairTint', 'eyes'] as const) if (m[k]) o[k] = m[k];
    if (m.pattern && m.pattern !== 'none') o.pattern = m.pattern;
    if (m.body && !creature) { o.body = m.body; creature = true; delete o.skin; }
    if (m.accessory && m.accessory !== 'none') o.accessory = m.accessory;
    if (m.back) o.back = m.back;
    if (m.mark && m.mark !== 'none') o.mark = m.mark;
    if (m.hat && m.hat !== 'none' && (!d.hat || d.hat === 'none' || d.hat === 'bandana' || d.hat === 'cap')) { o.hat = m.hat; o.hatColor = m.hatColor; }
    else if (d.hat && d.hat !== 'none' && !['chef', 'nurse', 'spiked', 'circlet'].includes(d.hat) && m.primary) o.hatColor = m.primary;
    if (m.holds && m.holds !== 'none' && (!d.holds || d.holds === 'none')) { o.holds = m.holds; o.holdsColor = m.holdsColor; }
    d = o;
  }
  return { design: d, creature };
}

// ---------------------------------------------------------------------------
// people without a costume in their name: a wardrobe of real clothes
// ---------------------------------------------------------------------------
type W = [string, number][];
const pick = (rng: Rng, w: W): string => rng.weighted(w.map(([item, x]) => ({ item, w: x })));
const COMBOS = ['3f6fa8 e8dcc0 e2743d', 'c8443a 2f3a5a f2c230', '4a8a6a f4ecdc c8643a', '7a5aa8 e8d0f0 f2b83a', 'e8a03a 3a4a6a f4f1ea', '2f8a9a f4e8d0 e8586a', 'e88aa8 6a4a7a fff0d0', '5a6a4a d8b878 a83a2a', '2a3350 c8d4e8 f0683a', 'f4f1ea 3f5a8a d8443a',
  'a84a6a f0d8c8 4a6a8a', '6ab0c8 f4f4f0 f2a02a', '8a4a34 e8c898 3f8a7a', 'f2cf4a 4a5a7a e2583a', '3a7a4a e8e0c8 d8a03a', '9aa8d8 f4f0fa 5a3a7a', 'd86a3a f7e4c8 2f5a6a', '26283a 8a94b0 3fd8c8', '6a2f44 e0c0a8 e8b93a', 'b8d8c0 5a7a6a f07a5a', 'e8586a fbe4d8 3a4a7a', '4a4a5a d8d0c4 7ac87a'];

export function everyday(rng: Rng, gender: 'male' | 'female', strong: boolean, weak: boolean): LookDesign {
  const c = rng.pick(COMBOS).split(' ').map((x) => '#' + x), f = gender === 'female';
  const outfit = strong
    ? pick(rng, f ? [['gown', 4], ['admiral', 1], ['coat', 2], ['kimono', 1], ['bodysuit', 1]] : [['admiral', 3], ['suit', 2], ['coat', 3], ['bodysuit', 1], ['tuxedo', 1]])
    : pick(rng, f ? [['sundress', 3], ['skirt', 3], ['hoodie', 2], ['sweater', 2], ['coat', 2], ['tee', 2], ['overalls', 1], ['puffer', 1], ['raincoat', 0.6], ['jacket', 1], ['tank', 0.6]]
      : [['hoodie', 3], ['tee', 3], ['sweater', 2], ['coat', 2], ['suit', 1.4], ['puffer', 1.2], ['jacket', 2], ['overalls', 1], ['tank', 0.8], ['vest', 1], ['raincoat', 0.5]]);
  const d: LookDesign = { outfit, primary: c[0], secondary: c[1], accent: c[2], trim: rng.chance(0.5) ? c[2] : c[1], pants: rng.pick(['#3a4a6a', '#4a3f38', '#2f3440', '#5a6474', '#6a5a44', '#26283a']) };
  d.pattern = pick(rng, [['none', 6], ['stripes', 1], ['hoops', 1], ['checks', 1.2], ['dots', f ? 1 : 0.3], ['zigzag', 0.4], ['petals', f ? 0.9 : 0], ['stars', 0.4], ['hearts', f ? 0.4 : 0]]);
  d.hat = pick(rng, [['none', 9], ['cap', f ? 0.4 : 1], ['beanie', 0.7], ['flatcap', f ? 0.1 : 0.6], ['beret', f ? 0.6 : 0.2], ['headphones', 0.5], ['bow', f ? 0.9 : 0], ['flower-crown', f ? 0.6 : 0]]);
  if (d.hat !== 'none' && d.hat !== 'flower-crown') d.hatColor = rng.pick([c[2], c[1], c[0]]);
  d.eyewear = pick(rng, [['none', 8], ['glasses', 1.1], ['round-glasses', 0.8], ['sunglasses', 0.3]]);
  d.back = pick(rng, [['none', 8], ['backpack', 1.4], ['guitar', 0.4]]);
  d.holds = strong ? pick(rng, [['sword', 3], ['staff', 2], ['spear', 1], ['book', 1], ['bow', 1], ['fan', f ? 1 : 0.2]])
    : pick(rng, [['none', weak ? 4 : 3], ['fists', 1], ['phone', 0.8], ['cup', 0.8], ['book', 0.8], ['umbrella', 0.6], ['camera', 0.5], ['guitar', d.back === 'guitar' ? 0 : 0.5], ['bat', f ? 0.2 : 0.5], ['bouquet', f ? 0.6 : 0.05], ['racket', 0.4], ['basketball', 0.4], ['icecream', 0.4], ['gamepad', 0.4]]);
  d.accessory = pick(rng, strong ? [['cape', 4], ['none', 2], ['necklace', 1]] : [['none', 6], ['scarf', 1], ['necklace', f ? 1 : 0.4]]);
  d.feet = strong ? 'boots' : pick(rng, [['shoes', 6], ['boots', 2], ['sandals', f ? 1.4 : 0.6]]);
  return d;
}

/** Real cuts an archetype may wear instead of its plain outfit (names without a costume of their own). */
export const ARCH_CUT: Record<string, { m: W; f: W }> = {
  celestial: { m: [['toga', 3], ['', 3]], f: [['gown', 3], ['toga', 2], ['', 1]] }, mage: { m: [['', 5], ['coat', 1]], f: [['', 3], ['gown', 2], ['skirt', 1]] },
  reaper: { m: [['', 3], ['coat', 2], ['bodysuit', 1]], f: [['', 2], ['gown', 2], ['coat', 1]] }, brawler: { m: [['', 3], ['tank', 3], ['kimono', 1]], f: [['', 2], ['tank', 2], ['kimono', 1], ['bodysuit', 1]] },
  knight: { m: [['', 1]], f: [['', 1]] }, pirate: { m: [['admiral', 3], ['', 2], ['tee', 1]], f: [['admiral', 3], ['', 1], ['skirt', 1]] }, ninja: { m: [['', 3], ['bodysuit', 2], ['kimono', 1]], f: [['', 2], ['bodysuit', 2], ['kimono', 2]] },
  trickster: { m: [['hoodie', 2], ['suit', 2], ['tuxedo', 1], ['', 2]], f: [['hoodie', 1], ['skirt', 2], ['bodysuit', 1], ['', 1]] }, beast: { m: [['', 3], ['tank', 1]], f: [['', 3], ['tunic', 1]] },
  summoner: { m: [['', 2], ['kimono', 2], ['toga', 1]], f: [['gown', 2], ['kimono', 2], ['', 1]] }, monk: { m: [['', 2], ['kimono', 2], ['toga', 2]], f: [['kimono', 3], ['toga', 1], ['', 1]] },
  striker: { m: [['', 3], ['tank', 1], ['tee', 1], ['racing', 1]], f: [['', 3], ['tank', 2], ['racing', 1]] }, sage: { m: [['', 3], ['coat', 2], ['toga', 1]], f: [['', 1], ['gown', 2], ['coat', 1], ['toga', 1]] },
  chef: { m: [['', 1]], f: [['', 1]] }, ranger: { m: [['tunic', 3], ['', 2]], f: [['tunic', 3], ['', 1], ['skirt', 1]] }, warlord: { m: [['', 3], ['admiral', 2]], f: [['', 3], ['admiral', 2]] },
  glitch: { m: [['hoodie', 2], ['bodysuit', 2]], f: [['hoodie', 2], ['bodysuit', 2]] }, artisan: { m: [['overalls', 3], ['', 2]], f: [['overalls', 3], ['', 1]] }, bard: { m: [['tunic', 2], ['admiral', 1], ['', 2]], f: [['skirt', 2], ['sundress', 2], ['tunic', 1]] },
};
