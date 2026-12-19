// ============================================================================
// Keyword / synonym tables that turn free-form mechanic text (written by the
// motif library or by the live AI) into the open effect language.
// Everything is matched on lowercase word boundaries; first match wins.
// ============================================================================
import type { BuffComp, Element, StatusId, SummonComp, VisualBase } from '@fate/shared';

type Table<T> = readonly (readonly [RegExp, T])[];
const w = (words: string) => new RegExp(`\\b(?:${words})\\b`);

export function firstMatch<T>(text: string, table: Table<T>): T | undefined {
  for (const [re, v] of table) if (re.test(text)) return v;
  return undefined;
}
/** The table entry whose keyword appears EARLIEST in the text ("fights beside you and heals" → fights). */
export function earliestMatch<T>(text: string, table: Table<T>): T | undefined {
  let best: { i: number; v: T } | undefined;
  for (const [re, v] of table) {
    const m = re.exec(text);
    if (m && (!best || m.index < best.i)) best = { i: m.index, v };
  }
  return best?.v;
}
export function allMatches<T>(text: string, table: Table<T>): T[] {
  const out: T[] = [];
  for (const [re, v] of table) if (re.test(text) && !out.includes(v)) out.push(v);
  return out;
}

/** What the thing that is created LOOKS like. Order matters (specific → generic). */
export const VISUALS: Table<VisualBase> = [
  [w('peels?|banana peels?'), 'peel'],
  [w('bananas?|banana bunch|bunch'), 'banana'],
  [w('shurikens?|throwing stars?|ninja stars?'), 'shuriken'],
  [w('football|footballs|soccer ball|basketball|baseball|volleyball|tennis ball|balls?|cannonballs?|snowballs?|pokeballs?'), 'ball'],
  [w('fireballs?|meteors?|meteorites?|comets?|magma balls?'), 'fireball'],
  [w('lightning|thunder|thunderbolts?|bolts? of|sparks?|volts?|electric'), 'bolt'],
  [w('beams?|lasers?|rays?|lances? of light|kamehameha'), 'beam'],
  [w('anchors?|chains?'), 'anchor'],
  [w('frying pans?|pans?|woks?|skillets?|pots?|ladles?|spatulas?'), 'pan'],
  [w('arrows?|bolts?|darts?|quills?|needles?|harpoons?'), 'arrow'],
  [w('swords?|blades?|katanas?|daggers?|knives|knife|kunai|sabers?|sabres?|rapiers?|spears?|axes?|halberds?|cleavers?'), 'blade'],
  [w('scythes?|claws?|talons?|slashes?|crescents?|fangs?'), 'slash'],
  [w('seeds?|acorns?|pits?|pellets?|beans?|grains?'), 'seed'],
  [w('leaf|leaves|petals?|blossoms?'), 'leaf'],
  [w('trees?|oaks?|treants?|ents?|willows?|pines?|world tree|grove|groves|forest'), 'tree'],
  [w('plants?|saplings?|sprouts?|flowers?|cacti|cactus|mushrooms?|shrooms?|roses?|lilies|lily|bulbs?|weeds?|fungus|spores?'), 'plant'],
  [w('vines?|roots?|tendrils?|whips?|tentacles?|ropes?|lassos?'), 'vine'],
  [w('rocks?|stones?|boulders?|pebbles?|bricks?|rubble|mountains?|golems?'), 'rock'],
  [w('bubbles?|foam'), 'bubble'],
  [w('stars?|starlight|novas?|galax(?:y|ies)|constellations?|stardust'), 'star'],
  [w('feathers?'), 'feather'],
  [w('coins?|gold|money|cash|dollars?|gems?|jewels?|treasure|bills'), 'coin'],
  [w('skulls?|bones?|souls?|skeletons?|undead|zombies?|ghouls?'), 'skull'],
  [w('notes?|songs?|melod(?:y|ies)|music|chords?|sound ?waves?|beats?|drums?|guitar riffs?|riffs?|echo(?:es)?'), 'note'],
  [w('clones?|copies|copy|doubles?|decoys?|illusions?|shadow clones?|mirror images?|afterimages?|twins?|splits?'), 'clone'],
  [w('wolf|wolves|bears?|beasts?|dragons?|lions?|tigers?|dogs?|hounds?|cats?|birds?|eagles?|hawks?|ravens?|crows?|snakes?|serpents?|sharks?|whales?|animals?|foxes|fox|bees?|wasps?|spiders?|bats?|dinosaurs?|raptors?|horses?|unicorns?|krakens?|octopus|phoenix|monkeys?|apes?|owls?|crabs?|insects?|swarm|parrots?|frogs?|toads?|rats?|scarabs?|piranhas?|locusts?|imps?|demons?|whelps?|salamanders?|hydras?|serpents?|hawks?|gorillas?|animals?|treants?|beasts?|hellhounds?|pegasus|griffins?|leviathans?|squirrels?'), 'beast'],
  [w('wings?|angels?|seraph\\w*'), 'wing'],
  [w('players?|teammates?|team|soldiers?|knights?|warriors?|crew|pirates|ninjas|heroes|people|crowd|legion|squad|guards?|bodyguards?|musicians|band|chefs?|sous-chefs|thralls?|all-stars|squad|army|troupe|clowns?|selves|self|monks?|samurai|apprentices?|students?|allies'), 'clone'],
  [w('walls?|barriers?|ramparts?|goal ?posts?|bulwarks?|fortress|fortresses|palisades?'), 'wall'],
  [w('spikes?|thorns?|stakes?|icicles?|stalagmites?|pillars?|obelisks?'), 'spike'],
  [w('rings?|halos?|hoops?|circles?|orbits?|wheels?|discs?|chakrams?|shockwaves?|pulses?|ripples?|auras?|sigils?'), 'ring'],
  [w('clouds?|smoke|fog|mist|gas|steam|vapou?r|ash|dust|sand|sandstorm'), 'cloud'],
  [w('fists?|punch(?:es)?|knuckles?|gloves?|hands?|palms?'), 'fist'],
  [w('cards?|aces?|tarot|dice|die|chips?'), 'card'],
  [w('shards?|crystals?|ice|glass|diamonds?|prisms?|mirrors?|frost'), 'shard'],
  [w('books?|pages?|tomes?|scrolls?|grimoires?|letters?|runes?|words?|equations?'), 'book'],
  [w('crowns?|thrones?|scepters?|sceptres?|tiaras?'), 'crown'],
  [w('food|meals?|feasts?|cakes?|pizzas?|burgers?|sushi|candy|candies|cookies?|bread|soups?|fruits?|apples?|cherr(?:y|ies)|honey|chocolate|donuts?|coffee|tea|espresso|potions?|drinks?|mugs?|cups?|pies?'), 'food'],
  [w('waves?|tides?|tsunamis?|water|splashes?|whirlpools?|geysers?|rain|torrents?|floods?'), 'wave'],
  [w('flames?|fire|fires|embers?|blaze|inferno|lava|magma|sun|suns|flares?|pyres?|bonfires?|campfires?'), 'flame'],
  [w('orbs?|spheres?|globes?|energy|ki|chakra|mana|spirit balls?|wisps?|moons?'), 'orb'],
];

export const ELEMENT_WORDS: Table<Element> = [
  [w('fire|flames?|blaze|embers?|burn(?:ing)?|lava|magma|inferno|flambe|flambé|pyre|scorch(?:ing)?|heat|solar flare'), 'fire'],
  [w('ice|frost|frozen|snow|blizzard|glacier|cold|icicles?|freezing|winter|hail'), 'ice'],
  [w('lightning|thunder|thunderbolts?|thunderstorm|electric|volts?|shock|spark(?:s|ing)?|plasma|static'), 'lightning'],
  [w('water|waves?|tide|ocean|sea|bubbles?|aqua|tsunami|whirlpool|torrent|geyser|ink|tidal'), 'water'],
  [w('wind|gust|gale|air|breeze|tornado|cyclone|whirlwind|tempest|vacuum'), 'wind'],
  [w('rock|stone|earth|boulder|sand|mud|quake|mountain|crystal|clay|dust'), 'earth'],
  [w('holy|light|halo|radiant|radiance|dawn|divine|sacred|sunlight|sunbeam|heaven(?:ly)?|angelic|smite|judgment|judgement|starlight'), 'light'],
  [w('shadow|shadows|dark|darkness|night|umbra|curse[ds]?|hex|abyssal|gloom|nightmare|eclipse'), 'dark'],
  [w('leaf|leaves|tree|trees|plant|plants|vines?|roots?|seeds?|flowers?|petals?|thorns?|forest|grove|bloom|spores?|sapling|pollen|bark|moss'), 'nature'],
  [w('void|abyss|null|chaos|rift|singularity|black hole|entropy|glitch'), 'void'],
  [w('steel|iron|metal|chrome|gears?|cogs?|bullets?|anchors?|chains?|blades?|swords?|titanium'), 'metal'],
  [w('soul|souls|spirit|spirits|ghost|ghosts|phantom|wisp|wisps|ethereal|astral|spectral'), 'spirit'],
];

export const STATUS_WORDS: Table<StatusId> = [
  [w('slips?|slip(?:pery|ping)?|trips?|tripping|slide|skid|peel|banana'), 'slip'],
  [w('freezes?|frozen|freeze|encase[sd]?'), 'freeze'],
  [w('chill(?:s|ed)?|cold|frost(?:bite)?|frosty'), 'chill'],
  [w('burns?|burning|ignites?|scorch(?:es)?|sets? (?:them )?on fire|blaze'), 'burn'],
  [w('shocks?|shocked|electrocutes?|paraly[sz]es?|static|zaps?'), 'shock'],
  [w('poison(?:s|ed|ous)?|venom(?:ous)?|toxic|toxins?|plague|disease|acid|sting'), 'poison'],
  [w('bleeds?|bleeding|cuts?|lacerates?|wounds?|rends?'), 'bleed'],
  [w('stuns?|stunned|dazes?|dazed|dizzy|concuss(?:es|ion)?|knocks? out|bonk'), 'stun'],
  [w('slows?|slowed|sticky|heavy|drowsy|sluggish|tar|syrup|honey|mud|soaked'), 'slow'],
  [w('blinds?|blinded|dazzles?|flash(?:es)?|ink|smoke in (?:the|their) eyes'), 'blind'],
  [w('confuses?|confused|charms?|charmed|hypnoti[sz]es?|bewilders?|dizzies'), 'confuse'],
  [w('roots?|rooted|entangles?|binds?|bound|snares?|ensnares?|traps?|webs?|pins?'), 'root'],
  [w('knock ?ups?|knocks? (?:them )?up|launch(?:es)? (?:them )?up|juggles?|uppercuts?|tosses (?:them )?up|airborne|lifts?'), 'knockup'],
  [w('silences?|silenced|mutes?|hush(?:es)?'), 'silence'],
  [w('weakens?|weakened|curses?|cursed|hex(?:es)?|fears?|terrifies|demorali[sz]es?|shame'), 'weaken'],
];

export const STATUS_BASE_MS: Record<StatusId, number> = {
  stun: 800, freeze: 1200, root: 1500, slow: 2000, chill: 2000, burn: 3000, poison: 4000, bleed: 3000,
  shock: 1200, blind: 1500, confuse: 1500, knockup: 600, silence: 1500, weaken: 4000, slip: 1000,
};
export const STATUS_POWER: Partial<Record<StatusId, number>> = { burn: 8, poison: 6, bleed: 7, weaken: 15, slow: 30, chill: 25 };

export const BUFF_STATS: Table<BuffComp['stat']> = [
  [w('lifesteal|drain(?:s|ing)?|vampir\\w*|siphon(?:s)?|leech(?:es)?|blood ?thirst'), 'lifesteal'],
  [w('crit(?:ical|s)?|precision|focus|luck|lucky|aim|eagle eye|keen|fortune'), 'crit'],
  [w('speed|haste|swift(?:ness)?|fast|faster|quick(?:ness)?|agility|sprint|momentum|tailwind|zoom'), 'speed'],
  [w('defen[cs]e|armou?r|shield(?:s|ed)?|fortif(?:y|ies)|harden(?:s)?|bark|skin|guard|tough(?:ness)?|iron|stone ?skin|resolve|endure'), 'def'],
  [w('regen(?:eration|erates?)?|recover(?:y|s)?|vitality|photosynthesis|renew(?:al|s)?|potassium|second wind|nourish(?:es)?'), 'regen'],
  [w('mana|mp|meditat\\w*|wisdom|insight|calm|clarity|serenity'), 'mpregen'],
  [w('jump(?:s)?|leap(?:s)?|spring(?:y)?|float(?:s|y)?|bounce|hops?|feather ?fall'), 'jump'],
  [w('power|strength|might|rage|fury|attack|damage|empower(?:s)?|sharpen(?:s)?|berserk|war ?cry|valou?r|zeal|wrath|pride|bravado|confidence'), 'atk'],
];

export const SUMMON_BEHAVIOR: Table<SummonComp['behavior']> = [
  [w('heal(?:s|er|ing)?|mends?|nurses?|medic|cures?|restores?|soothes?'), 'healer'],
  [w('explod(?:e|es|ing)|bomb(?:s|er)?|kamikaze|detonat\\w*|self-?destructs?|bursts? on contact'), 'bomber'],
  [w('taunts?|distracts?|decoy|lures?|draws? (?:enemy )?(?:fire|aggro|attention)|mocks?'), 'taunt'],
  [w('blocks?|walls?|barriers?|shields? you|protects? you|stands? guard|holds? the line|goalkeeps?|guards? you'), 'wall'],
  [w('orbits?|circles?|circling|spins? around|revolves?|floats? around|swirls? around'), 'orbit'],
  [w('shoots?|shooting|snipes?|fires?|spits?|throws?|turrets?|ranged|launches|pelts?|lobs?|sings?|plays?|casts?|rains?'), 'shooter'],
  [w('fights?|bites?|claws?|attacks?|melee|charges?|tackles?|swarms?|mauls?|strikes?|punches?|kicks?|slashes?'), 'melee'],
];

// ---- verb classes ------------------------------------------------------------
export const RE_TRANSFORM = w('transforms?|transformation|becomes?|turns? into|shape-?shifts?|takes? the form|giant form|avatar|ascends? into|morphs?|mode|grows? huge|grows? giant|awakens? as|true form');
export const RE_SUMMON_MOTION = w('summons?|summoned|conjures?|raises?|spawns?|grows?|sprouts?|plants?|calls?(?: forth| down)?|hatches?|releases? (?:a|an|the)? ?(?:pack|swarm|army)|deploys?|builds?|recruits?|splits? into|creates? clones?|multipl(?:y|ies)');
export const RE_SUMMON_BEHAVIOR = w('explodes? on contact|rush(?:es)? in|fights?|fighting|beside|ally|allies|minions?|companions?|turrets?|guards?|familiars?|pets?|army|follows?|serves?|orbits?|circles?|swarms?|bites?|shoots?|snipes?|protects?|taunts?|distracts?|decoy|kamikaze|heals? you|heals? allies|plays?|sings?|mimics?|copies your');
export const RE_DASH = w('swings? (?:forward|across|on)|dash(?:es)?|rush(?:es)?|charges?|charging|blinks?|teleports?|dives?|slides?|lunges?|sprints?|dribbles?|dribbling|zips?|steps?|flash ?steps?|warps?|rolls?|tackles?|pounces?|leaps? forward|surges?|bursts? forward|darts? forward|glides?|swoops?');
export const RE_PROJECTILE = w('throws?|thrown|throwing|kicks?|kicked|kicking|shoots?|shot|fires?|fired|launch(?:es|ed)?|hurls?|hurled|toss(?:es|ed)?|flings?|flung|lob(?:s|bed)?|spits?|spat|beams?|volley|barrage|fl(?:y|ies)|flying|sends?|sent|rains?(?: down)?|falls?|falling|bowls?|pitch(?:es|ed)?|flick(?:s|ed)?|blasts?|releases?|skims?|showers?|spray(?:s|ed)?|zooms?|streaks?|rolls? forward|blown|poked|splashed|sprayed');
/** Ranged verbs strong enough to make a projectile even when nothing is named as created. */
export const RE_STRONG_RANGED = w('shoots?|fires?|fired|beams?|blasts?|launch(?:es|ed)?|volley|barrage|rains? down|spits?|spat');
export const RE_MELEE = w('slash(?:es)?|strikes?|punch(?:es)?|swings?|smash(?:es)?|slams?|bites?|claws?|stabs?|cleaves?|chops?|uppercuts?|jabs?|hits?|bash(?:es)?|headbutts?|sweeps?|whips?|lash(?:es)?|mauls?|stomps?|crush(?:es)?|pummels?|chomps?|gores?|rams?|thrusts?|cuts?|rends?|spin(?:s|ning)? attack|whirls?|flurry|combo|elbows?|knees?|grabs?|suplex(?:es)?|wallops?|bonks?|kicks? (?:at )?close');
export const RE_ZONE_NOUN = w('fields?|zones?|areas?|pools?|puddles?|auras?|circles?|mists?|fogs?|smoke|clouds?|storms?|blizzards?|swamps?|eruptions?|quakes?|earthquakes?|novas?|explosions?|shockwaves?|traps?|mines?|carpets?|gardens?|domains?|sanctuar(?:y|ies)|vortex|vortices|whirlpools?|tornado(?:es)?|pillars? of|springs?|fountains?|feasts?|bonfires?|campfires?|stages?|arenas?|rings? of|ground|floor|spot|patch|sigils?|runes? circle|rain|meteor shower|downpour|choir|concert|kitchen|banquet|market|eclipse|realm|world');
export const RE_ZONE_BEHAVIOR = w('lies? on the ground|lingers?|lingering|stays?|remains?|covers? the ground|spreads? across|blankets?|engulfs?|surrounds?|radiates?|pulses?|pulsing|erupts?|explodes? around|rains? on an area|persists?');
export const RE_TERRAIN = w('walls?|barriers?|platforms?|bridges?|ramparts?|bulwarks?|spikes?|thorn ?fields?|thorns?|palisades?|goal ?posts?|fences?|towers?|pillars?|stairs?|ledges?');
export const RE_HEAL = w('heal(?:s|ing)?|mends?|restores?|cures?|revives?|nourish(?:es|ing)?|replenish(?:es)?|soothes?|patch(?:es)? up|regenerates? health|feeds?');
export const RE_BUFF = w('buffs?|empowers?|boosts?|hastes?|fortif(?:y|ies)|shields?|hardens?|inspires?|rall(?:y|ies)|focus(?:es)?|sharpens?|bless(?:es)?|grants?|raises? (?:your|allies)|increases?|enhances?|strengthens?|steels?|pumps? up|hypes?|cheers?|motivates?|energi[sz]es?|toughens?|charges? up|powers? up|amps?');
export const RE_PARTY = w('party|allies|ally|team|teammates?|friends|everyone|nearby allies|crew|squad|clan|village|guild');
export const RE_SELF = w('self|you|yourself|caster|around you|your body');
