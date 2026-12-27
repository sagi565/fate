// The vocabulary of found gear. Every list of five runs from tier 1 to tier 5.
import type { Archetype, Element } from '@fate/shared';
import type { ArmorSlot, WeaponKind } from './items';
import type { StatLine } from './budget';

type Five = [string, string, string, string, string];
export type RealElement = Exclude<Element, 'none'>;
type SetSlot = Exclude<ArmorSlot, 'accessory'>;

/** `power` buys attack of both kinds at the price of one, so the piece serves blades and spells alike. */
export type Shares = StatLine & { power?: number };

export const WEAPON_NOUNS: Record<WeaponKind, { names: Five; line: string }> = {
  staff: { names: ['Branch', 'Rod', 'Staff', 'Warstaff', 'Sceptre'], line: 'It leans toward whoever is about to cast.' },
  sword: { names: ['Knife', 'Shortsword', 'Longsword', 'Greatsword', 'Kingsword'], line: 'The edge was finished by someone who meant it.' },
  fists: { names: ['Wraps', 'Knuckles', 'Cestus', 'War Gauntlets', 'Godfists'], line: 'Close your hand and it closes back.' },
  shuriken: { names: ['Darts', 'Throwing Stars', 'Shuriken', 'War Stars', 'Pinwheel'], line: 'You never hear the second one.' },
  bow: { names: ['Twigbow', 'Shortbow', 'Longbow', 'Greatbow', 'Skybow'], line: 'The string hums a little before every shot.' },
  scythe: { names: ['Sickle', 'Scythe', 'War Scythe', 'Great Scythe', 'Last Harvest'], line: 'It never needs a second swing. It just enjoys one.' },
  ball: { names: ['Practice Ball', 'Match Ball', 'Strike Ball', 'Champion Ball', 'Legend Ball'], line: 'It comes back to the foot that kicked it.' },
  pan: { names: ['Saucepan', 'Skillet', 'War Wok', 'Grand Griddle', 'Eternal Cauldron'], line: 'Dinner first, then the argument.' },
  claws: { names: ['Nails', 'Claws', 'Talons', 'Rending Claws', 'Apex Talons'], line: 'It fits over your fingers as if it grew there.' },
  book: { names: ['Pamphlet', 'Spellbook', 'Grimoire', 'Grand Codex', 'Final Volume'], line: 'It falls open at the page you need.' },
  hammer: { names: ['Mallet', 'Hammer', 'Warhammer', 'Great Maul', 'Worldbreaker'], line: 'Some problems really are nails.' },
};

export const ELEMENTS: Record<RealElement, { names: Five; line: string; weapon: StatLine; charm: Shares }> = {
  fire: { names: ['Ember', 'Blazing', 'Infernal', 'Phoenix', 'Sunborn'], line: 'Warm to the touch, and warmer to everyone else.', weapon: { fte: 4, hp: 2 }, charm: { power: 6, fte: 4 } },
  water: { names: ['Dewdrop', 'Rivercall', 'Tidal', 'Leviathan', 'Oceanheart'], line: 'Beads of water run along it and never fall.', weapon: { hp: 5, vit: 3 }, charm: { hp: 6, vit: 3, mp: 1 } },
  earth: { names: ['Clay', 'Granite', 'Bedrock', 'Mountainborn', 'Worldroot'], line: 'Heavier than it looks, and it looks heavy.', weapon: { vit: 5, def: 3 }, charm: { vit: 5, def: 5 } },
  wind: { names: ['Breezy', 'Galeborn', 'Cyclone', 'Skyrending', 'Stratos'], line: 'It weighs nothing until it arrives.', weapon: { agi: 7, hp: 1 }, charm: { agi: 9, hp: 1 } },
  lightning: { names: ['Static', 'Sparkbound', 'Voltaic', 'Thunderlord', 'Heavensplit'], line: 'The hair on your arm stands up to look at it.', weapon: { agi: 4, fte: 4 }, charm: { power: 4, agi: 5, fte: 2 } },
  ice: { names: ['Frosted', 'Icebound', 'Glacial', 'Winterlord', 'Absolute Zero'], line: 'Breath turns to mist around it, even in the desert.', weapon: { def: 5, mnd: 2 }, charm: { def: 6, mnd: 3 } },
  light: { names: ['Glimmering', 'Radiant', 'Hallowed', 'Seraphic', 'First Dawn'], line: 'It casts no shadow of its own.', weapon: { mnd: 3, hp: 4 }, charm: { mnd: 5, hp: 4, mp: 1 } },
  dark: { names: ['Dusky', 'Shadowed', 'Umbral', 'Nightlord', 'Eclipsed'], line: 'Lamps burn lower when it enters a room.', weapon: { fte: 5, def: 2 }, charm: { power: 5, fte: 3, def: 2 } },
  nature: { names: ['Mossy', 'Thornwoven', 'Wildgrown', 'Elderwood', 'Evergreen'], line: 'It puts out a new leaf after every fight.', weapon: { hp: 4, vit: 2, agi: 2 }, charm: { hp: 5, vit: 2, agi: 3 } },
  void: { names: ['Hollow', 'Riftworn', 'Voidtouched', 'Abyssal', 'Event Horizon'], line: 'Look closely and there is slightly less of it than there should be.', weapon: { fte: 7, mp: 1 }, charm: { fte: 7, power: 3 } },
  metal: { names: ['Tin', 'Ironclad', 'Tempered', 'Mithril', 'Adamant'], line: 'It rings one clear note when you set it down.', weapon: { def: 6, vit: 1 }, charm: { def: 7, power: 3 } },
  spirit: { names: ['Whispering', 'Ghostlit', 'Soulbound', 'Ancestral', 'Everliving'], line: 'Someone kind is still holding the other end.', weapon: { mnd: 3, fte: 4, mp: 1 }, charm: { mnd: 4, fte: 4, mp: 2 } },
};
export const ELEMENT_CHARMS: Five = ['Ring', 'Pendant', 'Amulet', 'Talisman', 'Heartstone'];

export const ELEMENT_ARMOR: Record<SetSlot, { names: Five; line: string }> = {
  helmet: { names: ['Cap', 'Hood', 'Helm', 'War Helm', 'Crownhelm'], line: 'It fits your head and nobody else’s.' },
  armor: { names: ['Vest', 'Jacket', 'Cuirass', 'Warcoat', 'Regalia'], line: 'Worn over the heart, by choice.' },
  gloves: { names: ['Mittens', 'Gloves', 'Handguards', 'Fistplates', 'Hands'], line: 'Handshakes become memorable.' },
  boots: { names: ['Clogs', 'Boots', 'Treads', 'Greaves', 'Footfalls'], line: 'The road keeps a little of it at every step.' },
};

export interface SetWords { names: Five; pieces: Record<SetSlot, string>; lines: Record<SetSlot, string> }
export const SETS: Record<Archetype, SetWords> = {
  celestial: {
    names: ['Pilgrim', 'Templelight', 'Halcyon', 'Empyrean', 'Firstborn'],
    pieces: { helmet: 'Halo', armor: 'Vestment', gloves: 'Blessing Cuffs', boots: 'Cloudsteps' },
    lines: { helmet: 'It floats a finger above the head and corrects your posture.', armor: 'No stain has ever dared.', gloves: 'What they touch remembers being whole.', boots: 'They leave no prints, only a short silence.' },
  },
  mage: {
    names: ['Apprentice', 'Runewoven', 'Spellbound', 'Archmage', 'Arcanum'],
    pieces: { helmet: 'Wizard Hat', armor: 'Robe', gloves: 'Casting Gloves', boots: 'Slippers' },
    lines: { helmet: 'Larger inside. Please do not climb in.', armor: 'Every pocket opens somewhere slightly different.', gloves: 'The fingertips are singed in a professional way.', boots: 'Soft enough to sneak past your own experiments.' },
  },
  reaper: {
    names: ['Gravedigger', 'Ashen', 'Soulbinder', 'Deathmarch', 'Final Hour'],
    pieces: { helmet: 'Reaper Hood', armor: 'Shroud', gloves: 'Bone Grips', boots: 'Gravewalkers' },
    lines: { helmet: 'Nobody has seen the face in it and complained.', armor: 'It moves when the wind does not.', gloves: 'Cold hands, perfect timing.', boots: 'They always arrive exactly once.' },
  },
  brawler: {
    names: ['Backstreet', 'Prizefighter', 'Ironjaw', 'Undefeated', 'Meteor Fist'],
    pieces: { helmet: 'Headguard', armor: 'Fighting Vest', gloves: 'Boxing Wraps', boots: 'Ring Boots' },
    lines: { helmet: 'Dented on the outside only.', armor: 'Sleeves were removed for legal reasons.', gloves: 'Taped by someone who believed in you.', boots: 'They have never taken a step back.' },
  },
  knight: {
    names: ['Squire', 'Banneret', 'Oathkeeper', 'Paladin', 'Round Table'],
    pieces: { helmet: 'Great Helm', armor: 'Plate', gloves: 'Gauntlets', boots: 'Sabatons' },
    lines: { helmet: 'The visor squeaks at dramatic moments.', armor: 'Polished every morning, dented every evening.', gloves: 'Made for holding a line, and a promise.', boots: 'You are heard coming, which is the point.' },
  },
  pirate: {
    names: ['Deckhand', 'Buccaneer', 'Black Flag', 'Dread Captain', 'Seven Seas'],
    pieces: { helmet: 'Tricorn', armor: 'Longcoat', gloves: 'Rigging Gloves', boots: 'Sea Boots' },
    lines: { helmet: 'One corner for each lie about the treasure.', armor: 'It smells of salt, powder and good decisions.', gloves: 'They have let go of a rope only once.', boots: 'They sway when the ground refuses to.' },
  },
  ninja: {
    names: ['Genin', 'Moonless', 'Shadowstep', 'Phantom', 'Hidden Village'],
    pieces: { helmet: 'Shinobi Mask', armor: 'Shinobi Garb', gloves: 'Kunai Wraps', boots: 'Tabi' },
    lines: { helmet: 'You were wearing it the whole time.', armor: 'Woven on a night with no moon.', gloves: 'There are eleven blades in here. You will find nine.', boots: 'Snow does not notice them.' },
  },
  trickster: {
    names: ['Prankster', 'Sleight-of-Hand', 'Harlequin', 'Grand Illusion', 'Last Laugh'],
    pieces: { helmet: 'Fool’s Cap', armor: 'Motley Coat', gloves: 'Quickfinger Gloves', boots: 'Curled Shoes' },
    lines: { helmet: 'The bells only ring behind other people.', armor: 'A different colour from every seat in the house.', gloves: 'They already have your coin.', boots: 'The footprints lead the other way.' },
  },
  beast: {
    names: ['Cub', 'Packrunner', 'Feral', 'Alpha', 'Primeval'],
    pieces: { helmet: 'Fanged Hood', armor: 'War Pelt', gloves: 'Paw Wraps', boots: 'Padded Striders' },
    lines: { helmet: 'The ears are decorative. Probably.', armor: 'Shed willingly by something enormous.', gloves: 'Good for climbing, digging and disagreeing.', boots: 'Quiet on leaves, loud on purpose.' },
  },
  summoner: {
    names: ['Chalk Circle', 'Pactbound', 'Many-Voiced', 'Gatekeeper', 'Thousandfold'],
    pieces: { helmet: 'Summoner Circlet', armor: 'Pact Robe', gloves: 'Beckoning Gloves', boots: 'Circle Walkers' },
    lines: { helmet: 'You will never think alone again.', armor: 'Signed on the inside by everyone you have called.', gloves: 'One gesture means come. Learn which.', boots: 'They draw a perfect ring when you turn.' },
  },
  monk: {
    names: ['Novice', 'Still Water', 'Iron Lotus', 'Enlightened', 'Ninth Heaven'],
    pieces: { helmet: 'Prayer Band', armor: 'Temple Gi', gloves: 'Palm Wraps', boots: 'Straw Sandals' },
    lines: { helmet: 'Tied once, thought about for a year.', armor: 'Patched so often that only patience is left.', gloves: 'An open hand is the longer lesson.', boots: 'Ten thousand steps, one mountain.' },
  },
  striker: {
    names: ['Rookie', 'Academy', 'First Eleven', 'Golden Boot', 'Hall of Legends'],
    pieces: { helmet: 'Sweatband', armor: 'Jersey', gloves: 'Grip Gloves', boots: 'Cleats' },
    lines: { helmet: 'Holds back the hair and the nerves.', armor: 'The number on the back is yours now.', gloves: 'For throw-ins, saves and signatures.', boots: 'The grass remembers every goal.' },
  },
  sage: {
    names: ['Student', 'Lamplit', 'Elder', 'Oracle', 'All-Knowing'],
    pieces: { helmet: 'Scholar Cap', armor: 'Mantle', gloves: 'Inkstained Gloves', boots: 'Library Shoes' },
    lines: { helmet: 'It keeps ideas from leaving early.', armor: 'Someone has written the answers on the lining.', gloves: 'The stains spell something when they dry.', boots: 'Approved by the strictest librarian alive.' },
  },
  chef: {
    names: ['Kitchen Hand', 'Line Cook', 'Head Chef', 'Five-Star', 'Feast Eternal'],
    pieces: { helmet: 'Toque', armor: 'Apron', gloves: 'Oven Mitts', boots: 'Kitchen Clogs' },
    lines: { helmet: 'Taller with every compliment.', armor: 'Each stain is a recipe.', gloves: 'Tested on dragons and lasagna.', boots: 'Non-slip, even on butter.' },
  },
  ranger: {
    names: ['Woodland', 'Pathfinder', 'Longstrider', 'Hawkeye', 'Horizon'],
    pieces: { helmet: 'Feathered Hood', armor: 'Leafcloak', gloves: 'Archer Bracers', boots: 'Trail Boots' },
    lines: { helmet: 'The feather points at the wind, not the target.', armor: 'Stand still and birds will sit on it.', gloves: 'Worn smooth where the string passes.', boots: 'They know a shorter way.' },
  },
  warlord: {
    names: ['Raider', 'Warband', 'Conqueror', 'Overlord', 'World-Ender'],
    pieces: { helmet: 'Horned Helm', armor: 'Warplate', gloves: 'Crushing Gauntlets', boots: 'Marching Greaves' },
    lines: { helmet: 'Doorways are a matter for other people.', armor: 'Painted once. The rest was added in battle.', gloves: 'They sign treaties by folding the table.', boots: 'An army starts walking when these do.' },
  },
  ordinary: {
    names: ['Everyday', 'Hand-Me-Down', 'Hometown', 'Unlikely Hero', 'Nobody Special'],
    pieces: { helmet: 'Wool Cap', armor: 'Good Coat', gloves: 'Work Gloves', boots: 'Honest Boots' },
    lines: { helmet: 'Somebody knitted this and worried the whole time.', armor: 'Kept for occasions. This is one.', gloves: 'They have fixed a roof, a cart and a bad day.', boots: 'Resoled four times. Still going.' },
  },
  glitch: {
    names: ['Beta', 'Corrupted', 'Undefined', 'Null Pointer', 'Final Build'],
    pieces: { helmet: 'Static Visor', armor: 'Missing Texture', gloves: 'Offset Gloves', boots: 'Noclip Boots' },
    lines: { helmet: 'You see the world one frame early.', armor: 'It should be purple and black. Give it a moment.', gloves: 'Your hands are three pixels to the left.', boots: 'Floors are only a suggestion.' },
  },
  artisan: {
    names: ['Workshop', 'Journeyman', 'Guild', 'Grandmaster', 'Masterwork'],
    pieces: { helmet: 'Maker Goggles', armor: 'Tool Harness', gloves: 'Crafting Gloves', boots: 'Steelcaps' },
    lines: { helmet: 'Everything looks unfinished through them.', armor: 'A loop for every tool and one for regret.', gloves: 'All ten fingers still present. A good sign.', boots: 'An anvil fell on them. The anvil was replaced.' },
  },
  bard: {
    names: ['Busker', 'Tavern', 'Virtuoso', 'Showstopper', 'Encore'],
    pieces: { helmet: 'Plumed Beret', armor: 'Stage Coat', gloves: 'Velvet Gloves', boots: 'Dancing Shoes' },
    lines: { helmet: 'The plume keeps time.', armor: 'The lining applauds quietly.', gloves: 'Softer than the last note of a slow song.', boots: 'They know the steps before you do.' },
  },
};

/** Charms for what a name means. A character finds the ones whose subject they share. */
export interface CharmFamily { id: string; tags: string[]; names: Five; shares: Shares; line: string; color: string }
export const CHARM_FAMILIES: CharmFamily[] = [
  { id: 'sport', color: '#3fae5a', tags: ['football', 'soccer', 'ball', 'sport', 'basketball', 'tennis', 'baseball', 'golf', 'hockey', 'goalkeeper', 'rugby', 'swimming', 'skate', 'surf'], names: ['Referee Coin', 'Captain Armband', 'Cup Medal', 'Golden Whistle', 'Trophy of Trophies'], shares: { power: 5, agi: 5 }, line: 'Somewhere a crowd is still singing.' },
  { id: 'sea', color: '#2f8ad0', tags: ['sea', 'water', 'ocean', 'ship', 'fish', 'pirate', 'river', 'beach', 'island', 'shark', 'whale', 'captain', 'navy', 'harbor', 'lake'], names: ['Shell Bracelet', 'Anchor Pendant', 'Mermaid Tear', 'Kraken Eye', 'Trident of Pearl'], shares: { hp: 6, power: 3, vit: 1 }, line: 'Hold it to your ear and it argues with the tide.' },
  { id: 'music', color: '#e070b0', tags: ['music', 'song', 'dance', 'composer', 'rap', 'guitar', 'opera', 'pop', 'jazz', 'voice', 'stage', 'piano', 'flute', 'kpop', 'grunge', 'idol'], names: ['Tuning Fork', 'Silver Plectrum', 'Conductor Pin', 'Platinum Record', 'Lost Chord'], shares: { mnd: 5, agi: 3, mp: 2 }, line: 'It hums the part of the song you forgot.' },
  { id: 'royal', color: '#e8b838', tags: ['king', 'queen', 'royal', 'emperor', 'ruler', 'prince', 'princess', 'noble', 'leader', 'crown', 'throne', 'pharaoh', 'president', 'tyrant', 'sultan', 'castle'], names: ['Page’s Seal', 'Courtier Chain', 'Royal Seal', 'Crown Jewel', 'Orb of State'], shares: { fte: 4, def: 3, vit: 3 }, line: 'People straighten up when they notice it.' },
  { id: 'sky', color: '#8a8cff', tags: ['sky', 'star', 'stars', 'moon', 'sun', 'space', 'planet', 'night', 'cosmic', 'celestial', 'rocket', 'zodiac', 'dawn', 'dusk', 'dream', 'day'], names: ['Star Chart', 'Moonstone Drop', 'Falling Star', 'Solar Locket', 'Pocket Galaxy'], shares: { fte: 5, mnd: 3, mp: 2 }, line: 'It shows the sky as it was the night you were named.' },
  { id: 'beast', color: '#c08040', tags: ['animal', 'cat', 'dog', 'wolf', 'lion', 'tiger', 'fox', 'bear', 'predator', 'horse', 'monkey', 'ape', 'rabbit', 'deer', 'elephant', 'bull', 'mouse', 'beast', 'goat', 'pokemon'], names: ['Bell Collar', 'Fang Necklace', 'Pack Token', 'Alpha Mark', 'Beast King Mane'], shares: { power: 4, hp: 3, agi: 3 }, line: 'Every animal you meet reads it before it reads you.' },
  { id: 'bird', color: '#70c8e8', tags: ['bird', 'wings', 'wing', 'flight', 'eagle', 'raven', 'owl', 'crow', 'insect', 'bee', 'bat', 'hawk'], names: ['Downy Tuft', 'Songbird Brooch', 'Raven Quill', 'Eagle Talon', 'Feather of the Roc'], shares: { agi: 7, fte: 3 }, line: 'The ground feels optional.' },
  { id: 'japan', color: '#d04858', tags: ['ninja', 'shinobi', 'samurai', 'japan', 'anime', 'saiyan', 'katana', 'swordsman', 'martial', 'karate', 'soul_reaper', 'demon_slayer'], names: ['Dojo Tag', 'Paper Crane', 'Headband Plate', 'Oni Charm', 'Dragon Scroll Case'], shares: { power: 6, agi: 3, hp: 1 }, line: 'You feel a training montage coming on.' },
  { id: 'dragon', color: '#e05030', tags: ['dragon', 'serpent', 'snake', 'dinosaur', 'reptile', 'scales', 'wyrm', 'lizard', 'monster', 'kaiju', 'crocodile'], names: ['Shed Scale', 'Hatchling Tooth', 'Wyrm Eye', 'Dragonheart', 'Eldest Scale'], shares: { power: 5, def: 5 }, line: 'It is still a little angry about being jewellery.' },
  { id: 'food', color: '#f09848', tags: ['food', 'chef', 'cooking', 'fruit', 'sweet', 'drink', 'fastfood', 'kitchen', 'bakery', 'vegetable', 'spicy', 'meat', 'berry', 'apple', 'chocolate', 'coffee'], names: ['Lucky Bean', 'Sugar Ring', 'Spice Locket', 'Golden Whisk', 'Secret Recipe'], shares: { hp: 7, vit: 3 }, line: 'It smells of the best meal you ever had.' },
  { id: 'wisdom', color: '#5878c8', tags: ['wisdom', 'genius', 'science', 'book', 'philosopher', 'writer', 'poetry', 'writing', 'teaching', 'study', 'knowledge', 'history', 'scientist', 'inventor', 'chess', 'strategy', 'school', 'medicine', 'healing', 'profession'], names: ['Reading Glasses', 'Inkwell Charm', 'Compass Rose', 'Laureate Medal', 'Philosopher Stone'], shares: { mnd: 6, power: 2, mp: 2 }, line: 'It clears its throat when you are about to be wrong.' },
  { id: 'holy', color: '#f4e8a8', tags: ['holy', 'angel', 'divine', 'religion', 'prophet', 'god', 'greek', 'norse', 'myth', 'egypt', 'saint', 'church', 'temple', 'heaven', 'messiah', 'creator'], names: ['Prayer Bead', 'Votive Medal', 'Relic Shard', 'Halo Fragment', 'Spark of Creation'], shares: { mnd: 4, vit: 3, def: 3 }, line: 'It was old when the first temple was new.' },
  { id: 'undead', color: '#8a58b8', tags: ['undead', 'ghost', 'death', 'vampire', 'skeleton', 'underworld', 'evil', 'demon', 'devil', 'fear', 'horror', 'skull', 'curse', 'dark', 'villain', 'infernal', 'hell'], names: ['Coffin Nail', 'Bat Signet', 'Cursed Locket', 'Blood Ruby', 'Death Warrant'], shares: { power: 5, fte: 5 }, line: 'It was buried with three owners and left with each of them.' },
  { id: 'heart', color: '#f06890', tags: ['love', 'heart', 'cute', 'flower', 'beauty', 'doll', 'joy', 'pink', 'peace', 'charm', 'fashion', 'smile', 'soft', 'hope'], names: ['Pressed Flower', 'Friendship Bracelet', 'Rose Locket', 'Heartstring', 'True Name of Love'], shares: { hp: 4, fte: 4, mnd: 2 }, line: 'Given, never bought. Until now, perhaps.' },
  { id: 'machine', color: '#78a0a8', tags: ['robot', 'machine', 'tech', 'digital', 'computer', 'ai', 'system', 'car', 'cyborg', 'internet', 'electric', 'game', 'video', 'number', 'object', 'furniture', 'build', 'blocks'], names: ['Loose Screw', 'Circuit Ring', 'Power Cell', 'Quantum Chip', 'Singularity Core'], shares: { def: 5, power: 5 }, line: 'A small green light says that all is well.' },
  { id: 'hero', color: '#e04040', tags: ['hero', 'screen', 'film', 'vigilante', 'courage', 'justice', 'legend', 'guardian', 'jedi', 'sith', 'detective', 'spy', 'rescue', 'force', 'celebrity', 'stage', 'story'], names: ['Fan Badge', 'Secret Signal', 'Cape Clasp', 'Medal of Valour', 'Origin Story'], shares: { power: 4, vit: 3, hp: 3 }, line: 'The music swells whenever you hold it up.' },
  { id: 'wild', color: '#58a848', tags: ['nature', 'tree', 'plant', 'forest', 'garden', 'farm', 'jungle', 'herb', 'mushroom', 'desert', 'mountain', 'wild', 'river', 'wood', 'leaf', 'winter', 'snow', 'season', 'weather'], names: ['Pinecone Charm', 'Ivy Bracelet', 'Seed of Spring', 'Elder Bark', 'World Tree Leaf'], shares: { vit: 5, hp: 3, agi: 2 }, line: 'Water it on Tuesdays.' },
  { id: 'treasure', color: '#f0c848', tags: ['gem', 'gold', 'diamond', 'metal', 'treasure', 'money', 'wealth', 'silver', 'crystal', 'pearl', 'jade', 'market', 'trade', 'brand', 'luxury', 'coin', 'iron', 'stone', 'glass'], names: ['Lucky Coin', 'Merchant Ring', 'Jeweller Loupe', 'Vault Key', 'Priceless Gem'], shares: { fte: 6, def: 4 }, line: 'Appraisers go quiet and write a longer number.' },
  { id: 'swift', color: '#48c8b8', tags: ['speed', 'run', 'racing', 'race', 'thunder', 'lightning', 'wind', 'storm', 'horse', 'journey', 'travel', 'explorer', 'adventure', 'wanderer', 'west'], names: ['Runner Anklet', 'Winged Pin', 'Checkered Band', 'Sonic Bangle', 'Finish Line'], shares: { agi: 6, power: 4 }, line: 'It arrived before you did.' },
  { id: 'magic', color: '#a060e0', tags: ['magic', 'wizard', 'witch', 'sorcerer', 'spell', 'arcane', 'potion', 'illusion', 'fantasy', 'fae', 'spirit', 'soul', 'elf', 'alchemy', 'mystery', 'prophecy', 'wish'], names: ['Rabbit Foot', 'Rune Pebble', 'Familiar Bell', 'Scrying Orb', 'Third Wish'], shares: { power: 6, mnd: 2, mp: 2 }, line: 'It grants something. The small print is very small.' },
  { id: 'luck', color: '#40b070', tags: ['luck', 'cards', 'joke', 'party', 'circus', 'clown', 'casino', 'chaos', 'madness', 'trickery', 'thief', 'playful', 'laugh', 'jester', 'sin'], names: ['Bent Card', 'Loaded Dice', 'Joker Pin', 'House Edge', 'Royal Flush'], shares: { fte: 8, agi: 2 }, line: 'Heads you win. Tails, look again.' },
  { id: 'war', color: '#a84838', tags: ['war', 'warrior', 'soldier', 'army', 'viking', 'knight', 'sword', 'weapon', 'conquest', 'hunter', 'hunt', 'assassin', 'strength', 'fight', 'boxing', 'wrestling', 'hammer', 'gun', 'explosion', 'rage', 'fire'], names: ['Dog Tags', 'War Paint Tin', 'Battle Standard Pin', 'General Star', 'Scar of Victory'], shares: { power: 7, def: 3 }, line: 'It has been on the winning side, eventually.' },
  { id: 'namesake', color: '#d8a878', tags: ['person', 'given_name', 'unwritten', 'word', 'common', 'home', 'family', 'mother', 'father', 'hebrew', 'arabic', 'latin'], names: ['Name Tag', 'Family Ring', 'Birth Certificate Locket', 'Signature Seal', 'Name Written in Gold'], shares: { hp: 3, power: 3, fte: 3, def: 1 }, line: 'It says your name, and says it properly.' },
];
