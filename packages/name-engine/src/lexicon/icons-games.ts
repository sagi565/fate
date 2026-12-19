// Iconic characters — video games.
import { group } from './dsl';

const ICON = { kind: 'icon' as const, tier: 5 as const, c: [62, 94] as [number, number], a: [58, 92] as [number, number], tags: ['icon', 'game'], concept: 'a hero of legend' };

export const ICONS_GAMES = group(ICON, `
mario 92 84 70 @fire !brawler #plumber,jump,mushroom ~a_jumping_plumber_hero {hw=hat;o=vest;w=fists;pri=d62828;sec=1d4fa0} {hv=cap;fh=mustache;hs=short;hair=3a2418;wr=gloves;ft=boots;st=athletic;em=circle;br=thick}
luigi 82 76 64 @nature !brawler #plumber,ghosts {hw=hat;o=vest;pri=2e9d3a;sec=1d4fa0} {hv=cap;fh=mustache;hs=short;hair=3a2418;wr=gloves;ft=boots;st=athletic;em=circle}
bowser 82 84 80 @fire !warlord #koopa,king {hw=horns;b=broad;au=flames} {hv=spiked;hw=horns;bt=8fae5a;hs=mane;hair=e8642a;st=heavy;wr=bracers;ft=barefoot}
yoshi 80 74 56 @nature !beast #dinosaur,eggs {ac=tail} {hs=bald;bt=6ac04a;st=casual;ft=shoes}
wario 72 70 56 @metal !brawler #greed {hw=hat}
waluigi 66 66 50 @dark !trickster #rival {hw=hat}
zelda 88 86 80 @light !mage #triforce,princess,wisdom ~a_princess_of_wisdom {o=dress;hw=crown}
ganon 76 86 88 @dark !warlord #triforce,power {b=broad}
ganondorf 74 86 88 @dark !warlord #triforce,power {b=broad;ac=cape}
triforce 72 84 88 @light !celestial #triforce,artifact
sonic 90 86 72 @wind !striker #speed,hedgehog,rings ~a_supersonic_blue_hedgehog {hw=ears;w=fists;pri=1d4fa0;au=sparks} {hs=spiky;hair=1d4fa0;bt=1d4fa0;hv=cat;hw=ears;wr=gloves;ft=shoes;st=athletic;fh=none} {em=none}
tails 66 66 56 @wind !artisan #fox,flight {ac=tail}
knuckles 72 74 64 @earth !brawler #echidna,punch {w=claws}
eggman 70 72 62 @metal !artisan #robot,villain
robotnik 62 70 62 @metal !artisan #robot,villain
kirby 86 80 72 @spirit !trickster #copy,inhale,pink {b=small;pri=f2a7c3} {hs=bald;hw=none;bt=f2a7c3;mk=blush;st=casual;ft=shoes;fh=none}
samus 80 84 78 @metal,lightning !ranger #bounty_hunter,space {o=armor;hw=helmet} {hv=visor;st=athletic}
metroid 64 74 72 @void !beast #space,parasite
pacman 82 74 52 @light !trickster #arcade,maze {b=small;pri=f6d33c} {hs=bald;hw=none;bt=f6d33c;st=casual}
megaman 78 78 70 @lightning,metal !ranger #robot,blaster {hw=helmet;pri=2a8fd6} {hv=open;st=athletic;ft=boots}
kratos 88 90 90 @fire !warlord #god_slayer,spartan,chains ~a_god_slaying_spartan {w=sword;hs=0;b=broad;au=flames;pri=b0161c} {hs=bald;fh=full;mk=tattoo;o=fur;sl=none;co=none;ac=none;wr=bracers;ft=sandals;st=heavy;skin=e8e0d8}
atreus 62 70 72 @wind !ranger #archer {w=bow}
sephiroth 84 90 90 @dark !warlord #one_winged_angel,sword {w=sword;ac=wings;hair=e8e8e8;o=cloak} {hs=long;co=high;st=regal;ey=6ad06a;fh=none}
tifa 72 76 70 @earth !brawler #martial {w=fists}
aerith 66 74 72 @nature,light !sage #flower,healer {w=staff}
squall 56 68 72 @ice !knight #gunblade {w=sword}
noctis 66 78 82 @dark !knight #king,warp {w=sword}
geralt 84 86 80 @metal,spirit !ranger #witcher,monster_hunter,silver ~a_white_haired_monster_hunter {w=sword;hair=e8e8e8;o=armor} {hs=ponytail;mk=scar;ey=f0c040;fh=stubble;st=sneaky;co=high}
ciri 66 76 80 @void !striker #witcher,blink {w=sword;hair=e8e8e8}
yennefer 66 78 82 @spirit !mage #sorceress {hair=1a1a1a}
witcher 76 82 76 @metal,spirit !ranger #monster_hunter {w=sword}
vergil 68 82 84 @void !knight #yamato,devil {w=sword;ac=cape;hair=e8e8e8}
ezio 76 80 72 @wind !ninja #assassin,creed {hw=hood;w=sword}
masterchief 80 84 78 @metal !knight #spartan,armor {o=armor;hw=helmet;pri=4a6b2a} {hv=visor;st=heavy}
cortana 66 72 72 @lightning !sage #ai,hologram
creeper 80 80 60 @nature,fire !trickster #explosion,minecraft {pri=4caf50} {hs=bald;bt=4caf50;st=sneaky}
herobrine 74 84 80 @void !trickster #legend,ghost,minecraft
enderman 70 78 70 @void !trickster #teleport,minecraft {b=slim;pri=1a1a1a}
minecraft 74 70 56 @earth !artisan #blocks,craft
spyro 72 74 64 @fire !beast #dragon,purple {ac=wings;pri=8e44ad}
rayman 64 66 58 @light !trickster #limbless
laracroft 62 76 70 @earth !ranger #tomb_raider
croft 54 66 60 @earth !ranger #tomb_raider
raiden 76 84 80 @lightning !ninja #cyborg,thunder,god {w=sword;au=electric} {hv=wide;hw=hat;st=martial;ey=8fd8ff}
chunli 72 78 70 @wind !monk #kick,martial {o=dress;w=fists} {hs=bun;st=martial;ft=boots;wr=bracers}
blanka 56 66 62 @lightning,nature !beast #electric {au=electric}
subzero 80 86 78 @ice !ninja #ninja,ice,mortal_kombat {ac=mask;au=frost;pri=2a5ca8} {hs=short;st=martial}
liukang 60 72 70 @fire !monk #martial {w=fists}
jinx 72 78 66 @lightning,fire !trickster #explosive,chaos {hair=3aa0e0}
yasuo 74 80 72 @wind !knight #wind,sword {w=sword}
ahri 70 78 68 @spirit !trickster #fox,charm {hw=ears;ac=tail}
teemo 70 70 54 @nature !trickster #mushroom,scout {hw=hat;b=small}
garen 62 70 66 @metal !knight #demacia,spin {o=armor;w=sword}
zed 66 78 72 @dark !ninja #shadow {ac=mask}
thresh 60 78 72 @dark,spirit !reaper #chains,lantern
thrall 70 80 80 @lightning,earth !summoner #shaman,orc {w=hammer}
arthas 74 86 88 @ice,dark !knight #lich_king,frostmourne {w=sword;o=armor;au=frost}
illidan 76 88 86 @dark,fire !warlord #demon_hunter,betrayer {ac=wings;ac=mask}
jaina 62 74 78 @ice !mage #frost {au=frost}
sylvanas 70 82 82 @dark !ranger #banshee,archer {w=bow;hw=hood}
tyrael 60 76 84 @light !celestial #archangel,justice {ac=wings;w=sword}
kerrigan 66 80 84 @nature,void !summoner #zerg,queen
tracer 66 72 62 @wind !striker #blink,time
genji 70 78 72 @wind !ninja #cyborg_ninja {w=shuriken;ac=mask}
hanzo 66 76 70 @wind !ranger #archer,dragon {w=bow}
reinhardt 58 70 70 @metal !knight #shield,hammer {o=armor;w=hammer}
doomfist 56 72 72 @earth !brawler #gauntlet {w=fists}
pyramidhead 60 80 76 @dark !reaper #horror
cuphead 70 70 56 @light !striker #cartoon
sans 76 80 74 @void !trickster #skeleton,bad_time
undertale 56 68 60 @spirit !bard #monsters
hollowknight 62 80 76 @void !knight #bug,nail {w=sword}
ori 58 70 64 @light !celestial #spirit,forest
pikmin 56 58 48 @nature !summoner #plants
inkling 52 58 50 @water !trickster #ink
villager 48 50 40 @nature !ordinary #villager
tomnook 52 56 42 @metal !trickster #tanuki,debt
tetris 74 70 54 @void !artisan #blocks
glados 64 78 76 @lightning !trickster #ai,test
doomguy 66 82 84 @fire,metal !warlord #demons,shotgun {o=armor;hw=helmet}
solaire 54 72 66 @light !knight #sun,praise {o=armor;w=sword}
artorias 54 76 76 @dark !knight #abyss_walker {w=sword}
malenia 62 80 86 @nature,fire !knight #rot,blade {w=sword}
dovahkiin 62 82 84 @fire !warlord #dragonborn,shout
dragonborn 66 80 80 @fire !warlord #dragon,shout
aloy 56 66 64 @nature !ranger #hunter {w=bow}
`);
