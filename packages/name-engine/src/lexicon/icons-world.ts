// Iconic characters — comics, film, books, myth heroes, history, science, sports, music.
import { group } from './dsl';

const ICON = { kind: 'icon' as const, tier: 5 as const, c: [62, 94] as [number, number], a: [58, 92] as [number, number] };

export const ICONS_SCREEN = group({ ...ICON, tags: ['icon', 'screen'], concept: 'a hero of legend' }, `
batman 92 90 80 @dark !ninja #bat,detective,night,vigilante ~a_caped_guardian_of_the_night {ac=cape;ac=mask;o=armor;pri=1c1c28;hw=ears} {hw=ears;hv=cat;ac=cape;w=fists;o=armor;sec=3a3a48;tr=f6c431;mk=none;co=high;em=sigil;wr=gloves;ft=boots;st=sneaky;br=angled;fh=none;hs=short}
superman 94 92 94 @light,wind !celestial #flight,krypton,hero ~a_caped_flier_from_the_stars {ac=cape;o=jersey;pri=1d4fa0;sec=c81d25;w=fists} {hs=slick;hw=none;ac=cape;em=crest;co=round;wr=none;ft=boots;st=regal;br=sharp;ey=2f7fd0;hair=1a1a1a;fh=none}
spiderman 92 88 78 @nature !trickster #spider,web,hero ~a_friendly_wall_crawling_hero {ac=mask;o=jersey;pri=c81d25;sec=1d4fa0} {hs=short;hw=none;w=fists;em=sigil;co=round;wr=gloves;ft=shoes;st=athletic;fh=none}
ironman 84 82 74 @metal,lightning !artisan #armor,genius,tech ~a_genius_in_powered_armor {o=armor;hw=helmet;pri=b0161c;acc=f6c431;au=electric} {hv=visor;fh=goatee;em=circle;st=heavy;wr=gloves;ft=greaves}
hulk 88 86 86 @earth,nature !brawler #rage,smash,green ~an_unstoppable_green_giant {b=broad;w=fists;skin=6aa84f} {hs=messy;hw=none;bt=6aa84f;o=vest;sl=torn;co=none;br=thick;ey=4f9a3a;wr=none;ft=barefoot;st=heavy;fh=none;pri=6a3aa0} {em=none}
thanos 86 90 94 @void,metal !warlord #titan,gauntlet,infinity ~a_cosmic_warlord_with_a_gauntlet {b=broad;o=armor;w=fists;pri=6a4a9a} {hs=bald;hw=none;bt=8a6aa0;wr=gloves;em=crest;st=heavy;fh=none;co=mantle}
deadpool 86 84 76 @fire !trickster #mercenary,regeneration,jokes {ac=mask;w=sword;pri=b0161c}
harley 72 74 58 @void !trickster #chaos,mallet {w=hammer}
harleyquinn 66 76 62 @void !trickster #chaos,mallet {w=hammer}
groot 82 78 64 @nature !summoner #tree,i_am_groot {hw=leaves;au=leaves;pri=6b4a2b} {hs=shaggy;bt=8a6a4a;hair=4f8a3a;st=casual;ft=barefoot;fh=none}
carnage 72 82 76 @fire,dark !reaper #symbiote
magneto 76 84 86 @metal !warlord #magnetism {hw=helmet;ac=cape}
daredevil 72 78 68 @dark !ninja #blind,devil {ac=mask}
punisher 72 80 66 @dark,metal !ranger #skull,vigilante
catwoman 72 76 60 @dark !trickster #cat,thief {hw=ears;ac=mask}
wonderwoman 82 86 86 @light !knight #amazon,lasso {hw=crown;w=sword}
aquaman 76 76 74 @water !warlord #atlantis,trident {w=staff}
darkseid 70 86 92 @dark,void !warlord #apokolips
doomsday 72 84 88 @earth,dark !brawler #monster {b=broad}
luthor 56 70 62 @metal !trickster #genius,villain
riddler 64 72 58 @void !trickster #riddle
nightwing 64 74 66 @dark !ninja #acrobat
blackwidow 64 74 64 @dark !ninja #spy
hawkeye 62 70 60 @wind !ranger #archer {w=bow}
antman 64 66 62 @nature !trickster #shrink {b=small}
blackpanther 70 80 74 @dark,metal !beast #wakanda,claws {w=claws;hw=ears}
doctorstrange 66 80 84 @spirit !mage #sorcerer {ac=cape}
scarletwitch 62 80 86 @spirit !mage #chaos_magic
ultron 68 82 84 @metal,lightning !artisan #robot,ai
galactus 64 84 98 @void !celestial #devourer
silversurfer 56 76 84 @metal,void !striker #cosmic
ghostrider 64 82 78 @fire !reaper #skull,bike {au=flames}
vader 88 90 88 @dark !warlord #sith,force,breathing ~a_masked_dark_lord_in_black_armor {hw=helmet;ac=cape;o=armor;w=sword;pri=0f0f14} {hv=visor;co=mantle;wr=gloves;st=heavy;ft=boots} {au=shadow}
darthvader 84 90 88 @dark !warlord #sith,force {hw=helmet;ac=cape;o=armor;w=sword}
yoda 88 86 88 @spirit,nature !sage #jedi,force,wisdom ~a_tiny_ancient_master {b=small;o=robe;w=staff;skin=8fbf5a} {hs=bald;hw=none;bt=8fbf5a;st=arcane;ft=barefoot;fh=none}
skywalker 76 82 82 @light !knight #jedi,force {w=sword;o=robe}
leia 66 74 66 @light !warlord #princess,rebel
chewbacca 74 74 64 @nature !brawler #wookiee {o=fur;b=broad}
chewie 66 66 60 @nature !brawler #wookiee {o=fur}
obiwan 76 82 82 @light !sage #jedi,force {o=robe;w=sword}
kenobi 66 78 80 @light !sage #jedi {o=robe;w=sword}
anakin 74 82 84 @light,dark !knight #jedi,chosen_one {w=sword}
palpatine 66 82 88 @dark,lightning !mage #sith,emperor {hw=hood;au=electric}
sidious 60 82 88 @dark,lightning !mage #sith {hw=hood;au=electric}
kylo 62 76 76 @dark,fire !knight #sith,crossguard {w=sword}
grogu 66 70 66 @spirit !beast #force,child {b=small;hw=ears}
mandalorian 66 78 72 @metal !ranger #bounty_hunter {hw=helmet;o=armor}
jedi 82 86 80 @light,spirit !knight #jedi,force,saber {o=robe;w=sword}
sith 78 88 84 @dark !warlord #sith,force {o=cloak;w=sword}
gandalf 90 90 90 @light,fire !mage #wizard,staff,grey ~a_grey_bearded_wandering_wizard {hw=hat;o=robe;w=staff;hair=e0e0e0} {hv=wizard;fh=full;hs=long;br=thick;co=high;ft=boots;st=arcane}
frodo 78 76 54 @nature !ordinary #ring,hobbit {b=small;ac=cape}
bilbo 70 70 50 @nature !trickster #ring,hobbit {b=small}
aragorn 80 84 80 @metal !knight #king,ranger {w=sword;ac=cape} {hs=shaggy;fh=stubble;st=heavy}
legolas 82 84 76 @nature,wind !ranger #elf,archer {w=bow;hw=ears;hair=f4e7b0} {hs=long;hw=none;wr=bracers;ft=boots;st=sneaky;fh=none}
gimli 70 72 66 @earth,metal !brawler #dwarf,axe {b=small;w=hammer}
sauron 84 90 94 @fire,dark !warlord #dark_lord,eye,ring {o=armor;hw=helmet}
saruman 72 82 84 @light,dark !mage #wizard,white {w=staff;o=robe}
gollum 80 78 50 @dark,water !trickster #precious,ring {b=small}
smeagol 66 72 46 @water !trickster #precious {b=small}
smaug 74 86 86 @fire !beast #dragon,gold
balrog 70 86 88 @fire,dark !warlord #demon,whip {au=flames;hw=horns}
nazgul 62 82 80 @dark !reaper #ringwraith {hw=hood;o=cloak}
dumbledore 84 86 88 @light !mage #wizard,headmaster {hw=hat;o=robe;w=staff;hair=e8e8e8} {hv=wizard;fh=full;hs=long;st=arcane}
voldemort 84 90 88 @dark !mage #dark_lord,wand {o=robe;w=staff;hs=0} {hs=bald;bt=e8e8ec;st=arcane;ey=c81d25;fh=none}
snape 76 82 72 @dark !mage #potions {o=cloak}
hermione 76 76 66 @light !mage #witch,clever {w=staff}
hagrid 70 70 60 @nature !beast #giant,creatures {b=broad}
harrypotter 76 82 74 @light !mage #wizard,scar {w=staff}
sherlock 86 84 66 @dark !sage #detective,deduction {hw=hat;o=cloak} {hv=fedora;co=high;st=sneaky;fh=none;hs=curly}
holmes 70 76 64 @dark !sage #detective
moriarty 66 80 70 @dark !trickster #mastermind
dracula 88 90 86 @dark !reaper #vampire,count {ac=cape;o=cloak;pri=5c0a1e} {hs=slick;co=high;ey=b0161c;st=regal;fh=none;tr=b0161c}
frankenstein 80 80 72 @lightning !brawler #monster,stitched {b=broad}
godzilla 88 90 92 @fire,water !beast #kaiju,atomic {ac=tail;b=broad}
kong 76 80 82 @earth !brawler #ape,giant {b=broad}
kingkong 72 80 82 @earth !brawler #ape,giant {b=broad}
rambo 80 80 70 @fire,metal !ranger #soldier,survival {hw=headband}
terminator 82 86 80 @metal !brawler #robot,ill_be_back {o=jacket}
johnwick 70 82 72 @dark !ninja #assassin
wick 54 70 64 @dark !ninja #assassin
predator 72 82 76 @nature !ranger #hunter
xenomorph 62 84 78 @dark !beast #alien
shrek 84 76 60 @nature !brawler #ogre,swamp {b=broad;skin=8fbf5a} {hs=bald;bt=8fbf5a;o=vest;st=heavy;ft=boots;fh=none}
nemo 72 66 40 @water !beast #fish
dory 60 60 36 @water !trickster #fish,forgetful
simba 82 80 62 @fire,light !beast #lion,king {hw=ears;ac=tail} {bt=d9a441;hs=mane;hv=cat;st=feral}
mufasa 72 80 72 @light !warlord #lion,king {hw=ears}
elsa 82 82 76 @ice !mage #ice_queen,let_it_go {au=frost;o=dress;hair=e8f0ff} {hs=braid;hair=eef4ff;hw=none;o=dress;ac=cape;w=staff;sl=long;co=v;pri=8fd0f0;sec=e8f6ff;tr=bfe8ff;em=star;ey=8fd8ff;br=thin;fh=none;ft=shoes;st=regal;hf=glow}
olaf 70 68 44 @ice !trickster #snowman
moana 70 72 64 @water !ranger #ocean,voyager
maui 64 72 74 @nature !trickster #demigod,hook
stitch 76 74 58 @void !trickster #alien,chaos {hw=ears}
mickey 86 80 56 @light !trickster #mouse,classic {hw=ears;pri=c81d25} {hv=mouse;wr=gloves;ft=shoes;st=casual;hs=short;fh=none}
minnie 66 66 44 @light !bard #mouse {hw=ears}
goofy 70 64 40 @light !trickster #dog,clumsy
bambi 66 62 36 @nature !beast #deer
dumbo 66 62 40 @wind !beast #elephant,flight
pinocchio 76 72 46 @nature !trickster #puppet,lies
aladdin 78 78 60 @wind !trickster #lamp,street_rat
mulan 72 76 66 @metal !knight #warrior {w=sword}
buzzlightyear 64 70 60 @light !ranger #space_ranger
walle 66 66 48 @earth !artisan #robot
pooh 70 66 34 @nature !ordinary #bear,honey {b=broad}
garfield 74 70 40 @fire !ordinary #cat,lasagna,lazy {pri=f28c18}
snoopy 74 70 40 @light !bard #dog
scoobydoo 66 66 40 @nature !trickster #dog,mystery
scooby 64 66 40 @nature !trickster #dog,mystery
spongebob 82 76 50 @water !chef #sponge,fry_cook {o=apron;w=pan;pri=f6e24a}
tarzan 76 78 66 @nature !beast #jungle {hs=long;o=fur;hw=none;ac=none;ft=barefoot;st=feral}
zorro 78 82 68 @dark !knight #mask,sword {ac=mask;ac=cape;hw=hat;w=sword} {hv=wide;fh=mustache;st=swagger}
robinhood 82 82 66 @nature !ranger #outlaw,archer {hw=hat;w=bow;pri=2e7d32}
peterpan 72 76 62 @wind !trickster #never_grow_up
wonka 66 72 50 @light !chef #chocolate {hw=hat}
jacksparrow 74 80 66 @water !pirate #captain,rum {hw=hat;w=sword}
barbossa 56 72 66 @water !pirate #captain,cursed
indianajones 70 76 64 @earth !ranger #archaeologist,whip
jamesbond 74 80 66 @dark !ninja #spy,agent
pennywise 70 82 72 @void !trickster #clown,fear
chucky 66 74 56 @dark !trickster #doll
ghostface 56 72 58 @dark !trickster #mask
leatherface 54 74 62 @dark !brawler #chainsaw
`);

export const ICONS_HISTORY = group({ ...ICON, tags: ['icon', 'history'], concept: 'a legend of history' }, `
hercules 90 88 90 @earth,light !brawler #demigod,strength,labors ~a_demigod_of_twelve_labors {b=broad;w=fists;o=fur} {hs=curly;co=none;sl=none;ft=sandals;wr=bracers;st=heavy}
heracles 82 86 90 @earth,light !brawler #demigod,strength {b=broad;o=fur}
achilles 88 88 86 @metal,light !knight #demigod,heel,warrior {hw=helmet;w=sword;o=armor} {hv=open;ft=sandals;st=martial}
perseus 78 82 80 @light !knight #gorgon_slayer {w=sword}
theseus 70 76 76 @earth !brawler #minotaur_slayer {w=sword}
odysseus 78 82 78 @water,wind !trickster #cunning,voyage {w=bow}
ulysses 70 76 76 @water !trickster #cunning
ajax 66 74 74 @metal !knight #warrior,shield {o=armor}
beowulf 74 82 80 @metal !brawler #monster_slayer {w=sword}
siegfried 62 80 80 @metal !knight #dragon_slayer {w=sword}
kingarthur 76 86 84 @light,metal !knight #king,excalibur {hw=crown;w=sword}
merlin 90 90 90 @spirit,light !mage #wizard,arthur,prophecy ~the_wizard_of_camelot {hw=hat;o=robe;w=staff;hair=e8e8e8} {hv=wizard;fh=full;hs=long;br=thick;st=arcane}
lancelot 76 82 78 @metal,light !knight #knight,round_table {o=armor;w=sword}
galahad 60 78 76 @light !knight #grail {o=armor;w=sword}
gawain 54 74 72 @light !knight #green_knight {o=armor;w=sword}
percival 52 70 68 @light !knight #grail
morgana 68 82 82 @dark,spirit !mage #sorceress,fay
gilgamesh 82 88 90 @metal,light !warlord #king,epic {hw=crown;o=armor}
enkidu 58 76 80 @nature !beast #wild_man
cuchulainn 56 80 82 @fire !brawler #hound,spear
sunwukong 82 88 90 @wind,fire !brawler #monkey_king,staff,clouds ~the_monkey_king {ac=tail;w=staff;hw=crown}
wukong 84 88 90 @wind,fire !brawler #monkey_king,staff {ac=tail;w=staff;hw=crown}
monkeyking 74 84 88 @wind !brawler #monkey_king {ac=tail;w=staff}
caesar 88 88 80 @metal,light !warlord #emperor,rome ~a_conquering_caesar {hw=leaves;o=robe;ac=cape} {hw=crown;hv=laurel;st=regal;ft=sandals}
napoleon 88 88 78 @metal,fire !warlord #emperor,france,cannon {hw=hat;o=jacket;ac=cape} {hv=tricorn;co=high;st=regal}
cleopatra 86 86 74 @light,water !trickster #queen,egypt,snake {hw=crown;o=dress} {hv=circlet;hs=hime;st=regal;ft=sandals;mk=none}
genghis 82 86 82 @wind,metal !warlord #khan,conquest {hw=hat;o=fur}
genghiskhan 76 86 82 @wind,metal !warlord #khan,conquest {hw=hat;o=fur}
attila 74 84 78 @fire,earth !warlord #hun,scourge
hannibal 74 82 76 @earth !warlord #elephants,carthage
spartacus 78 84 72 @metal !brawler #gladiator,rebel {w=sword}
leonidas 80 86 76 @metal !warlord #sparta,three_hundred {hw=helmet;ac=cape;w=sword} {hv=open;fh=full;ft=sandals;st=heavy}
augustus 62 76 76 @light !warlord #emperor,rome
charlemagne 60 78 78 @metal !warlord #emperor {hw=crown}
saladin 62 78 74 @light,metal !knight #sultan {w=sword}
musashi 72 82 76 @metal !knight #samurai,two_swords {w=sword}
nobunaga 64 80 78 @fire !warlord #warlord,japan
hattori 54 72 68 @dark !ninja #ninja
joanofarc 62 82 74 @fire,light !knight #saint,warrior {o=armor;w=sword}
lionheart 72 84 74 @fire,light !knight #king,crusade {o=armor}
vlad 74 84 76 @dark !reaper #impaler {ac=cape}
rasputin 74 82 72 @dark,spirit !trickster #mystic {o=robe}
tutankhamun 64 78 70 @light !warlord #pharaoh {hw=crown}
ramses 66 80 78 @light,earth !warlord #pharaoh {hw=crown}
nefertiti 64 80 66 @light !bard #queen {hw=crown}
einstein 92 86 86 @lightning,void !sage #genius,relativity,science ~a_wild_haired_genius_of_relativity {o=robe;w=book;hair=e8e8e8;au=electric} {hs=shaggy;o=jacket;fh=mustache;st=casual}
newton 82 80 80 @earth !sage #gravity,apple {w=book}
tesla 84 84 82 @lightning !artisan #electricity,inventor {au=electric}
darwin 76 74 72 @nature !sage #evolution {w=book}
galileo 74 76 72 @light !sage #stars,telescope
davinci 82 84 80 @light !artisan #genius,inventor {w=book}
michelangelo 70 76 70 @light !artisan #sculptor
picasso 74 76 62 @light !artisan #cubism
vangogh 70 76 62 @light !artisan #stars,sunflowers
mozart 82 82 72 @light !bard #composer,genius
beethoven 80 82 74 @lightning !bard #composer,symphony
bach 66 72 66 @light !bard #composer
shakespeare 82 82 72 @spirit !bard #playwright,poet {w=book}
socrates 78 80 76 @light !sage #philosopher
plato 74 78 76 @light !sage #philosopher
aristotle 74 78 76 @light !sage #philosopher
archimedes 66 72 70 @water !artisan #eureka
pythagoras 62 70 68 @light !sage #math
hawking 66 74 80 @void !sage #black_holes
curie 62 70 74 @lightning !sage #radiation
edison 66 68 64 @lightning !artisan #inventor
gandhi 82 84 76 @light !monk #peace {o=robe;hs=0}
lincoln 70 76 68 @light !warlord #president
churchill 66 76 70 @fire !warlord #war
cicero 52 66 60 @light !sage #orator
sunzi 62 78 74 @wind !sage #art_of_war
suntzu 66 80 74 @wind !sage #art_of_war
machiavelli 62 78 70 @dark !trickster #prince,cunning
columbus 62 68 60 @water !pirate #explorer
magellan 54 66 60 @water !pirate #explorer
houdini 72 78 62 @void !trickster #escape,magician
`);

export const ICONS_STARS = group({ ...ICON, tags: ['icon', 'celebrity'], concept: 'a living legend' }, `
messi 92 86 72 @wind,light !striker #football,ball,dribble,goat ~a_little_wizard_of_football {o=jersey;w=ball;pri=6cace4;sec=f2f2f2;b=small} {hs=short;hw=none;fh=full;co=round;tr=f2f2f2;em=number;wr=none;ft=cleats;st=athletic}
ronaldo 90 86 72 @wind,fire !striker #football,ball,header,celebration ~a_record_breaking_striker {o=jersey;w=ball;pri=c81d25;b=broad} {hs=undercut;hw=none;fh=none;em=number;ft=cleats;st=athletic}
cristiano 80 82 72 @wind,fire !striker #football,ball {o=jersey;w=ball}
neymar 80 78 64 @wind !striker #football,ball,skill {o=jersey;w=ball;pri=f6d33c} {hs=undercut;hw=none;em=number;ft=cleats;st=athletic}
mbappe 82 82 70 @wind,lightning !striker #football,ball,speed {o=jersey;w=ball;pri=1d4fa0}
haaland 76 78 68 @ice,earth !striker #football,ball,goals {o=jersey;w=ball}
pele 84 84 72 @wind,light !striker #football,ball,king {o=jersey;w=ball}
maradona 82 84 70 @wind !striker #football,ball,hand_of_god {o=jersey;w=ball}
zidane 78 82 70 @wind !striker #football,ball,headbutt {o=jersey;w=ball;hs=0}
beckham 74 76 62 @wind !striker #football,ball,curve {o=jersey;w=ball}
ronaldinho 74 78 66 @wind !striker #football,ball,smile {o=jersey;w=ball}
salah 72 74 64 @wind !striker #football,ball {o=jersey;w=ball}
lewandowski 66 72 66 @earth !striker #football,ball {o=jersey;w=ball}
modric 64 70 62 @wind !striker #football,ball {o=jersey;w=ball}
iniesta 60 68 60 @wind !striker #football,ball {o=jersey;w=ball}
buffon 60 70 62 @earth !knight #goalkeeper {o=jersey}
yashin 54 70 62 @dark !knight #goalkeeper {o=jersey}
michaeljordan 80 84 72 @wind !striker #basketball,ball,dunk {o=jersey;w=ball}
kobe 80 82 70 @wind !striker #basketball,ball,mamba {o=jersey;w=ball}
lebron 82 82 72 @wind,earth !striker #basketball,ball,king {o=jersey;w=ball;b=broad} {hw=headband;hv=sweatband;fh=full;em=number;ft=shoes;st=athletic}
shaq 74 74 68 @earth !brawler #basketball,ball {o=jersey;w=ball;b=broad}
muhammadali 76 84 74 @wind !brawler #boxing,butterfly,bee {w=fists}
tyson 80 82 74 @earth !brawler #boxing,knockout {w=fists;b=broad} {hs=buzz;mk=tattoo;wr=gloves;o=vest;sl=none;ft=shoes;st=martial}
mcgregor 66 74 66 @fire !brawler #mma {w=fists}
brucelee 82 86 76 @wind !monk #kung_fu,water {o=gi;w=fists}
jackiechan 72 76 64 @wind !monk #kung_fu,stunts {w=fists}
usainbolt 74 80 66 @lightning !striker #sprint,speed
federer 74 76 66 @wind !striker #tennis {w=ball}
nadal 72 74 66 @earth !striker #tennis,clay {w=ball}
djokovic 70 74 66 @wind !striker #tennis {w=ball}
tigerwoods 66 72 60 @nature !striker #golf {w=ball}
phelps 62 70 64 @water !striker #swimming
gretzky 58 70 64 @ice !striker #hockey
senna 66 78 66 @wind !striker #racing,speed
schumacher 62 72 64 @wind !striker #racing
elvis 84 82 62 @fire !bard #rock_n_roll,king {hs=6;o=jacket} {hw=none;hs=slick;co=high;st=swagger}
beyonce 80 84 66 @light !bard #queen,diva {o=dress}
rihanna 76 78 60 @light !bard #diva
madonna 76 80 62 @light !bard #pop,queen
eminem 82 84 64 @fire !bard #rap,slim_shady {hw=hood}
tupac 80 84 64 @fire !bard #rap,legend {hw=headband}
shakira 74 76 60 @fire !bard #hips {o=dress}
adele 68 72 58 @water !bard #ballad
taylorswift 70 76 60 @light !bard #pop
michaeljackson 80 86 70 @light !bard #king_of_pop,moonwalk {hw=hat;o=jacket}
freddiemercury 74 82 66 @light !bard #queen,rock
bowie 72 80 64 @spirit !bard #starman
lennon 70 76 62 @light !bard #imagine
hendrix 70 78 62 @fire !bard #guitar
cobain 66 76 58 @dark !bard #grunge
ozzy 66 76 60 @dark !bard #prince_of_darkness
snoopdogg 64 70 52 @nature !bard #rap
kanye 70 74 58 @light !bard #rap,ego
blackpink 64 70 56 @dark,light !bard #kpop
mrbeast 70 70 54 @metal !trickster #youtube,money
pewdiepie 66 66 48 @lightning !trickster #youtube
elonmusk 76 78 70 @lightning,void !artisan #rocket,tech
musk 54 60 50 @nature !ordinary #scent
stevejobs 66 72 64 @light !artisan #apple,tech
billgates 62 66 62 @metal !artisan #software
zuckerberg 58 62 58 @lightning !artisan #social
bezos 56 62 60 @metal !trickster #commerce
trump 76 80 70 @metal,fire !warlord #president,tower
obama 74 76 68 @light !sage #president,hope
putin 70 78 74 @ice !warlord #president
`);
