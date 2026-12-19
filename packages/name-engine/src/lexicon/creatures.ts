// Legendary creatures, monsters, spirits and folklore beings (tier 5).
import { group } from './dsl';

export const CREATURES = group({ tier: 5, c: [52, 93], a: [58, 93], arch: 'beast', tags: ['creature', 'legendary'], concept: 'a {w} of legend' }, `
dragon 92 92 68 @fire !beast #dragon,wings,scales ~an_ancient_dragon {hw=horns;ac=wings;w=claws;au=flames} {hs=mane;bt=b8452a;hv=straight;ey=f0c040;st=feral;fh=none}
phoenix 92 92 70 @fire,light !celestial #bird,rebirth,fire ~the_undying_phoenix {ac=wings;au=flames;pri=f25c05} {hs=flare;hf=flicker;ht=ffd166}
griffin 8 8 @wind !beast #bird,lion,wings {ac=wings;w=claws}
gryphon 6 8 @wind !beast #bird,lion,wings {ac=wings;w=claws}
unicorn 9 8 @light !celestial #horse,horn,pure {hw=horns;au=sparks}
pegasus 8 8 @wind,light !beast #horse,wings {ac=wings}
hydra 8 9 @water,nature !beast #serpent,heads,poison ~the_many_headed_hydra
kraken 9 9 @water,dark !beast #sea,tentacles ~the_kraken_from_the_deep
basilisk 7 9 @nature,dark !beast #serpent,poison,gaze
chimera 7 8 @fire !beast #hybrid
cerberus 8 9 @dark,fire !beast #dog,underworld,guardian {hw=ears;w=claws}
minotaur 8 8 @earth !brawler #bull,labyrinth {hw=horns;b=broad;w=hammer}
medusa 8 9 @nature,dark !trickster #gorgon,snakes,stone ~the_stone_gaze
gorgon 6 8 @nature,dark !trickster #gorgon,snakes
cyclops 7 7 @earth !brawler #giant,one_eye {b=broad;w=hammer}
titan 9 9 @earth !brawler #giant,primordial ~a_world_shaking_titan =2 {b=broad;w=fists}
giant 8 7 @earth !brawler #giant {b=broad;w=hammer}
colossus 6 8 @earth,metal !brawler #giant,construct {b=broad}
vampire 9 9 @dark !reaper #undead,blood,night ~an_old_blood_vampire {ac=cape;o=cloak;pri=5c0a1e} {co=high;ey=b0161c;st=regal;hs=slick}
werewolf 9 9 @dark,nature !beast #wolf,moon,curse ~a_moon_cursed_werewolf {hw=ears;ac=tail;w=claws}
lich 7 9 @dark,ice !mage #undead,necromancy ~a_lich_king {hw=crown;o=robe;w=staff}
wraith 7 9 @dark,spirit !reaper #undead,ghost {o=cloak;au=shadow}
specter 6 8 @spirit,dark !reaper #ghost
spectre 6 8 @spirit,dark !reaper #ghost
banshee 7 8 @spirit,dark !bard #ghost,scream
ghost 9 8 @spirit !trickster #ghost,undead ~a_restless_ghost {o=cloak;au=motes}
phantom 8 9 @spirit,dark !ninja #ghost,stealth ~a_phantom {ac=mask;o=cloak}
poltergeist 5 7 @spirit !trickster #ghost
zombie 8 6 @dark,nature !brawler #undead ~a_shambling_zombie
skeleton 7 6 @dark !reaper #undead,bone
mummy 7 6 @dark,earth !reaper #undead,egypt
ghoul 6 7 @dark !reaper #undead
revenant 6 8 @dark,spirit !reaper #undead,vengeance
undead 6 7 @dark !reaper #undead
necro 4 7 @dark !summoner #undead
angelic 4 6 @light !celestial #angel
fairy 8 7 @nature,light !trickster #fae,wings,small {ac=wings;b=small;au=sparks}
faerie 5 7 @nature,light !trickster #fae,wings {ac=wings;b=small}
fae 5 7 @nature !trickster #fae
pixie 7 6 @nature,light !trickster #fae,small {ac=wings;b=small;au=sparks}
sprite 6 6 @nature,light !trickster #fae,small {b=small;au=sparks}
elf 8 8 @nature,light !ranger #elf,forest {hw=ears;w=bow;b=slim} {hw=leaves;hs=long}
dwarf 8 6 @earth,metal !artisan #dwarf,forge {b=small;w=hammer}
troll 7 6 @earth !brawler #troll {b=broad;w=hammer}
ogre 7 6 @earth !brawler #ogre {b=broad;w=hammer}
goblin 8 5 @earth !trickster #goblin {b=small;hw=ears}
orc 8 7 @earth,fire !warlord #orc {b=broad;w=hammer}
imp 6 5 @fire,dark !trickster #demon,small {b=small;hw=horns;ac=tail}
gnome 6 4 @earth !artisan #small {b=small;hw=hat}
hobbit 6 4 @nature !ordinary #small {b=small}
halfling 4 4 @nature !trickster #small {b=small}
manticore 6 8 @dark,nature !beast #lion,scorpion
wyvern 7 8 @wind,fire !beast #dragon,wings {ac=wings;w=claws}
wyrm 6 8 @earth,fire !beast #dragon {w=claws}
drake 6 7 @fire !beast #dragon {w=claws}
serpent 8 8 @water,nature !beast #snake,serpent {ac=tail}
kitsune 8 9 @fire,spirit !trickster #fox,japan,tails ~a_nine_tailed_kitsune {hw=ears;ac=tail;au=flames}
tengu 6 8 @wind !ninja #bird,japan {ac=wings;ac=mask}
oni 7 8 @fire,dark !brawler #demon,japan {hw=horns;w=hammer}
yokai 6 8 @spirit !trickster #japan,spirit
kappa 5 5 @water !trickster #japan
naga 6 8 @water !beast #serpent
siren 8 8 @water !bard #sea,song ~a_singing_siren
mermaid 8 7 @water !bard #sea {ac=tail}
merman 4 5 @water !warlord #sea
nymph 6 7 @nature,water !bard #fae
dryad 6 7 @nature !summoner #tree,fae {hw=leaves;au=leaves}
harpy 5 7 @wind !beast #bird {ac=wings;w=claws}
centaur 7 7 @nature !ranger #horse {w=bow}
satyr 5 6 @nature !bard #goat,music {hw=horns}
yeti 7 6 @ice !brawler #snow,beast {o=fur;b=broad}
sasquatch 5 5 @nature !brawler #forest {o=fur;b=broad}
bigfoot 7 5 @nature !brawler #forest {o=fur;b=broad}
chupacabra 5 6 @dark !beast #cryptid
thunderbird 6 8 @lightning,wind !beast #bird,storm {ac=wings;au=electric}
roc 4 7 @wind !beast #bird,giant {ac=wings}
salamander 6 6 @fire !beast #fire,lizard {ac=tail}
ifreet 2 6 @fire !brawler #djinn
juggernaut 7 8 @metal,earth !brawler #unstoppable {b=broad;o=armor}
gargoyle 6 7 @earth,dark !knight #stone,wings {ac=wings}
incubus 5 8 @dark !trickster #demon,dream
succubus 6 8 @dark !trickster #demon,dream {ac=wings;ac=tail}
hellhound 6 8 @fire,dark !beast #dog,hell {hw=ears;w=claws;au=flames}
direwolf 6 8 @ice,dark !beast #wolf {hw=ears;ac=tail;w=claws}
warg 5 7 @dark !beast #wolf {hw=ears;w=claws}
jabberwock 4 7 @void !trickster #nonsense
dementor 6 8 @dark,ice !reaper #soul {o=cloak;hw=hood}
reaper 9 9 @dark !reaper #death,scythe ~the_grim_reaper {hw=hood;o=cloak;w=scythe;au=shadow} =4 {ey=b0161c;st=sneaky}
grimreaper 7 9 @dark !reaper #death,scythe {hw=hood;o=cloak;w=scythe;au=shadow} =3
shinigami 7 9 @dark,spirit !reaper #death,japan {o=cloak;w=scythe}
valkyr 3 7 @light !knight #warrior
elemental 5 7 @spirit !summoner #elemental
wisp 6 7 @spirit,light !summoner #light,ghost {b=small;au=motes}
willowisp 3 6 @spirit,light !trickster #light,ghost
djinni 3 6 @wind !summoner #wish
chimaera 3 6 @fire !beast #hybrid
nue 2 5 @lightning !beast #japan
qilin 5 8 @light,fire !celestial #china,horn {hw=horns}
kirin 5 8 @light,lightning !celestial #japan,horn {hw=horns;au=electric}
baku 3 6 @spirit !beast #dream
jinmenju 1 4 @nature !trickster #tree
wendigo 7 8 @ice,dark !beast #hunger,cannibal {hw=horns;w=claws}
skinwalker 5 8 @dark !trickster #shapeshift
doppelganger 6 8 @void !trickster #copy,shapeshift
shapeshifter 5 7 @spirit !trickster #shapeshift
changeling 4 7 @nature !trickster #fae,shapeshift
kelpie 3 6 @water !trickster #horse
selkie 3 6 @water !bard #seal
leprechaun 6 5 @nature,metal !trickster #luck,gold {hw=hat;b=small}
cyborg 6 6 @metal,lightning !artisan #machine
android 6 6 @metal,lightning !artisan #machine
robot 8 6 @metal,lightning !artisan #machine
mecha 6 7 @metal !brawler #machine,giant {o=armor}
alien 7 7 @void !trickster #space,alien
martian 5 5 @fire,void !trickster #space,alien
monster 7 7 @dark !beast #monster
beast 7 8 @nature !beast #beast {w=claws}
abomination 4 8 @dark,void !brawler #monster
horror 6 8 @dark,void !trickster #monster,fear
eldritch 4 9 @void !mage #cosmic,horror =3
cthulhu 8 9 @water,void !beast #cosmic,horror,tentacles ~the_sleeper_in_rlyeh =2
`);
