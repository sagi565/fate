// Iconic characters — anime & manga. Name only: the game never uses original art;
// looks are generic homages (a straw hat, an orange scarf), never logos.
import { group } from './dsl';

const ICON = { kind: 'icon' as const, tier: 5 as const, c: [62, 94] as [number, number], a: [58, 92] as [number, number], tags: ['icon', 'anime'], concept: 'a hero of legend' };

export const ICONS_ANIME = group(ICON, `
luffy 92 90 86 @wind,spirit !pirate #pirate,rubber,strawhat,captain ~a_rubber_limbed_pirate_captain {hw=strawhat;o=vest;w=fists;hair=1a1a1a;pri=c81d25;sec=2a5ca8;hs=2} {hs=messy;ac=belt;mk=scar;ey=1a1a1a;br=soft;sl=none;co=v;tr=f6c431;em=none;wr=none;ft=sandals;st=swagger;fh=none}
zoro 88 88 80 @metal,wind !knight #swordsman,three_swords,pirate ~a_three_sword_swordsman {w=sword;ac=belt;o=gi;hair=4caf50;pri=2e7d32} {hs=short;hw=headband;hv=bandana;ac=belt;mk=scar;br=thick;ey=1a1a1a;sl=short;co=v;wr=wraps;ft=boots;st=swagger;fh=none;em=none}
sanji 82 82 76 @fire !chef #chef,kick,pirate ~a_kick_fighting_chef {o=jacket;w=fists;hair=f4d03f;au=flames} {hs=sideswept;hw=none;co=v;fh=goatee;br=angled;ey=2a5ca8;ft=shoes;wr=none;st=swagger;pri=1a1a2a;em=none}
nami 80 80 64 @lightning,water !trickster #navigator,weather,thief ~a_weather_witch_navigator {w=staff;hair=f08a24;au=electric} {hs=waves;hw=none;mk=tattoo;br=soft;st=swagger;ft=sandals;fh=none}
usopp 76 72 56 @earth !ranger #sniper,liar,slingshot ~a_sniper_of_tall_tales {w=bow;hw=headband} {hs=curly;hv=bandana;br=thick;st=sneaky;ft=sandals;fh=none}
chopper 78 74 58 @nature !sage #doctor,reindeer ~a_reindeer_doctor {hw=hat;b=small;hw=horns} {hs=shaggy;hv=antlers;bt=a0704a;ac=none;br=soft;mk=blush;fh=none;ft=barefoot;st=casual}
franky 70 72 66 @metal !artisan #cyborg,shipwright ~a_cyborg_shipwright {o=vest;hair=3aa0e0}
brook 70 74 62 @spirit,ice !bard #skeleton,music ~a_skeleton_musician {hw=hat;w=sword}
jinbe 66 72 72 @water !monk #fishman,karate {o=gi;b=broad}
ace 82 86 82 @fire !brawler #fire,pirate,brother ~a_blazing_fisted_pirate {hw=hat;o=vest;au=flames;w=fists} {hs=messy;hv=wide;mk=freckles;o=vest;sl=none;co=none;ac=belt;br=soft;fh=none;wr=bands;ft=boots;st=swagger}
shanks 84 88 92 @wind !pirate #captain,willpower,red_hair ~a_red_haired_emperor {ac=cape;w=sword;hair=b0161c} {hs=shaggy;hw=none;mk=scar;fh=stubble;o=cloak;st=swagger;ft=boots;ey=1a1a1a}
sabo 70 76 78 @fire !brawler #revolutionary,fire {hw=hat;au=flames}
trafalgar 64 76 80 @void !sage #surgeon,room {hw=hat;w=sword}
kaido 76 86 94 @wind,fire !beast #dragon,emperor {hw=horns;b=broad}
whitebeard 80 88 94 @earth !warlord #emperor,quake {b=broad;w=staff;hair=f2f2f2} {hs=slick;hw=none;fh=mustache;mk=scar;ac=cape;co=mantle;st=heavy;ft=boots}
blackbeard 74 84 90 @dark,void !pirate #darkness,emperor {b=broad;au=shadow}
buggy 64 62 50 @void !trickster #clown,pirate {hw=hat}
mihawk 76 84 88 @metal !knight #swordsman {hw=hat;w=sword}
naruto 93 88 86 @wind,spirit !ninja #ninja,shinobi,shuriken,clones,fox ~an_orange_scarfed_ninja_with_a_fox_inside {hw=headband;ac=scarf;w=shuriken;o=jacket;hair=f6c431;pri=f28c18;sec=1d2d5c;hs=4} {hs=spiky;hv=plate-band;mk=whiskers;ey=2a8fd6;br=soft;co=high;sl=long;tr=1d2d5c;em=circle;wr=wraps;ft=sandals;st=swagger;fh=none}
sasuke 90 90 86 @lightning,fire !ninja #ninja,shinobi,mirror_eye,avenger ~a_lone_avenger_ninja {w=sword;o=cloak;hair=1c1c2e;pri=2a2a40;au=electric} {hs=spiky;hw=none;br=sharp;ey=1a1a1a;mk=none;fh=none;co=high;sl=long;em=none;wr=wraps;ft=sandals;st=sneaky}
kakashi 84 86 82 @lightning !ninja #ninja,shinobi,copy ~a_masked_copy_ninja {ac=mask;hw=headband;w=shuriken;hair=d9d9d9} {hs=spiky;hv=plate-band;mk=scar;br=thin;ey=4a4a4a;fh=none;co=high;wr=gloves;ft=sandals;st=casual;pri=3a5a3a}
itachi 86 90 88 @fire,dark !ninja #ninja,shinobi,crow,illusion ~a_crow_cloaked_ninja {o=cloak;hw=headband;hair=1a1a1a;pri=1a1a2a;sec=b0161c} {hs=ponytail;hv=plate-band;br=thin;ey=b0161c;mk=none;fh=none;co=high;wr=wraps;ft=sandals;st=sneaky;em=none}
madara 82 90 94 @fire,dark !warlord #ninja,shinobi,legend {o=armor;hair=1a1a1a}
obito 72 82 86 @void !ninja #ninja,mask {ac=mask}
hinata 76 76 66 @water,light !monk #ninja,gentle_fist {o=jacket;hair=2b2b5a} {hs=hime;hv=plate-band;hw=headband;ey=e8e8f0;br=soft;mk=none;fh=none;wr=wraps;ft=sandals;st=martial}
gaara 80 84 80 @earth !summoner #ninja,sand,gourd {o=robe;hair=b0161c;au=motes} {hs=short;hw=none;mk=tattoo;br=thin;ey=6ad0b0;fh=none;co=round;ft=sandals;st=arcane;ac=belt}
jiraiya 76 80 82 @fire,nature !sage #ninja,toad,sage {hair=f2f2f2;o=robe} {hs=mane;hv=plate-band;hw=headband;mk=tattoo;fh=none;br=thick;st=swagger;ft=sandals}
orochimaru 76 84 84 @dark,nature !summoner #ninja,snake {hair=1a1a1a}
minato 76 82 86 @lightning !striker #ninja,flash {ac=cape;hair=f6d33c}
boruto 70 70 70 @wind !ninja #ninja {hw=headband;w=shuriken}
tsunade 72 78 80 @earth !brawler #ninja,healer {w=fists}
neji 66 72 68 @wind !monk #ninja {hw=headband}
rocklee 60 70 66 @fire !brawler #ninja,taijutsu {o=gi;hw=headband} {hs=bob;hv=plate-band;br=thick;ey=1a1a1a;o=gi;pri=2e7d32;sec=f28c18;mk=none;fh=none;sl=long;co=round;wr=wraps;ft=sandals;st=martial;hair=1a1a1a}
goku 95 92 94 @light,wind !brawler #saiyan,martial,ki ~a_spiky_haired_martial_artist_from_the_stars {o=gi;w=fists;au=sparks;hair=1a1a1a;pri=f28c18;sec=1d4fa0;hs=5} {hs=flare;hw=none;ac=belt;b=broad;br=thick;ey=1a1a1a;mk=none;fh=none;sl=short;co=v;tr=1d4fa0;em=circle;wr=bands;ft=boots;st=martial;hf=none}
vegeta 88 90 92 @light,fire !warlord #saiyan,prince,pride ~a_proud_warrior_prince {o=armor;w=fists;hair=1a1a1a;au=sparks} {hs=flare;hw=none;ac=none;br=angled;ey=1a1a1a;mk=none;fh=none;sl=short;co=round;tr=f2f2f2;em=none;wr=gloves;ft=boots;st=swagger;pri=1d3f8a;sec=f2f2f2}
gohan 78 80 90 @light !brawler #saiyan,scholar {o=gi;w=fists} {hs=spiky;hw=none;ac=belt;fh=none;br=soft;ey=1a1a1a;sl=short;co=v;wr=bands;ft=boots;st=martial;pri=5a3a9a;sec=c81d25}
piccolo 78 80 84 @nature !monk #namekian {ac=cape;o=gi;pri=6a1b9a} {hs=bald;hw=none;bt=6aa84f;ac=cape;co=mantle;sl=short;br=angled;ey=1a1a1a;mk=none;fh=none;wr=wraps;ft=boots;st=martial}
frieza 82 88 92 @ice,void !warlord #tyrant,emperor {hw=horns;ac=tail} {hs=bald;hv=straight;bt=f2eef6;o=armor;co=round;br=thin;ey=b0161c;mk=gem;fh=none;ft=barefoot;wr=none;st=regal;tr=8a3ab0}
majinbuu 60 72 90 @spirit !trickster #magic {b=broad}
buu 60 66 86 @spirit !trickster #magic {b=broad}
trunks 72 76 82 @light !knight #saiyan,sword {w=sword;o=jacket}
goten 60 62 74 @light !brawler #saiyan {o=gi}
krillin 70 70 66 @light !monk #monk {o=gi;hs=0} {hs=bald;hw=none;ac=belt;br=soft;mk=none;fh=none;sl=short;co=v;wr=bands;ft=boots;st=martial;pri=f28c18;sec=1d4fa0}
bulma 70 70 50 @lightning !artisan #genius,invention
beerus 74 84 96 @void !celestial #god,destruction,cat {hw=ears} {hs=bald;bt=9a7ab0;hv=cat;mk=none;st=regal;fh=none}
broly 76 86 94 @light,nature !brawler #saiyan,berserk {b=broad;au=sparks} {hs=mane;hw=none;o=vest;ac=belt;sl=none;co=none;br=thick;ey=6ad06a;fh=none;wr=bracers;ft=boots;st=heavy;hf=glow;ht=9be36b}
gogeta 62 80 96 @light !brawler #fusion
vegito 62 80 96 @light !brawler #fusion
ichigo 86 88 86 @dark,spirit !reaper #soul_reaper,sword ~an_orange_haired_spirit_swordsman {w=sword;o=robe;hair=f28c18} {hs=spiky;hw=none;pri=1a1a1a;sec=f2f2f2;co=v;sl=long;br=angled;ey=8a5a2a;fh=none;ft=sandals;wr=none;st=martial;em=none}
rukia 70 76 72 @ice !reaper #soul_reaper,ice {w=sword}
aizen 76 86 92 @void !trickster #betrayal,illusion {o=robe;w=sword}
byakuya 68 80 80 @nature,metal !knight #sakura,sword {w=sword}
ryuk 78 84 80 @dark !reaper #shinigami,apple {ac=wings} {bt=6a6a7a;hs=spiky;ey=c81d25;st=sneaky}
kira 70 82 74 @dark !sage #death_note,justice {w=book}
kaneki 78 84 80 @dark !beast #ghoul,mask {ac=mask;hair=f2f2f2}
eren 82 86 86 @earth,fire !brawler #titan,freedom {o=jacket;w=sword} {hs=shaggy;hw=none;ey=3fbf9a;br=angled;st=martial;ft=boots;fh=none}
mikasa 80 82 76 @metal,wind !knight #soldier,blades {ac=scarf;w=sword;hair=1a1a1a} {hs=bob;hw=none;ac=scarf;pri=c81d25;st=sneaky;ft=boots;fh=none}
levi 82 86 82 @wind,metal !knight #soldier,blades,captain {w=sword;ac=cape} {hs=undercut;hw=none;br=thin;st=sneaky;ft=boots;fh=none;co=high}
armin 66 70 70 @light !sage #strategy
saitama 88 86 98 @light !brawler #one_punch,bald,hero ~a_bald_hero_who_ends_fights_in_a_single_blow {hs=0;ac=cape;o=jersey;w=fists;pri=f4d03f} {hs=bald;hw=none;br=thin;ey=1a1a1a;mk=none;fh=none;sl=long;co=round;em=none;wr=gloves;ft=boots;st=casual;tr=c81d25}
genos 70 76 76 @fire,metal !artisan #cyborg {au=flames}
tanjiro 84 84 78 @water,fire !knight #demon_slayer,sword,breath {w=sword;o=gi;pri=2e7d5b;sec=1a1a1a;hair=8b2a1a} {hs=messy;hw=none;mk=scar;ey=b04a3a;co=v;sl=long;fh=none;ft=sandals;st=martial;ht=b0161c}
nezuko 80 80 72 @fire,nature !beast #demon,bamboo {o=dress;pri=e991b4}
zenitsu 74 78 74 @lightning !striker #demon_slayer,thunder {w=sword;hair=f6d33c;au=electric} {hs=spiky;hw=none;ht=f28c18;co=v;ft=sandals;st=sneaky;fh=none}
inosuke 72 78 72 @nature !beast #demon_slayer,boar {w=sword;o=fur}
rengoku 76 84 80 @fire !knight #demon_slayer,flame {w=sword;au=flames;hair=f6a623} {hs=flare;hw=none;ht=c81d25;hf=flicker;ac=cape;co=v;br=thick;ey=f0c040;st=heavy;ft=sandals;fh=none}
muzan 72 84 90 @dark !reaper #demon,king
gojo 86 90 94 @void,light !mage #sorcerer,infinity,blindfold ~a_blindfolded_sorcerer_of_infinity {ac=mask;hair=f2f2f2;au=motes} {hs=spiky;hw=none;ey=8fd8ff;pri=1a1a2a;co=high;sl=long;br=thin;fh=none;st=casual;ft=shoes;em=none}
sukuna 82 90 96 @fire,dark !reaper #curse,king {au=flames}
itadori 74 78 76 @earth !brawler #sorcerer,fists {w=fists}
yuji 62 70 74 @earth !brawler #sorcerer {w=fists}
megumi 64 72 76 @dark !summoner #sorcerer,shadows
deku 82 82 86 @lightning !brawler #hero,quirk {w=fists;au=electric;hair=2e7d32} {hs=curly;hw=none;mk=freckles;pri=2e7d5b;ey=2e7d32;br=soft;wr=gloves;ft=boots;st=martial;fh=none}
bakugo 78 82 80 @fire !brawler #hero,explosion {au=flames;w=fists} {hs=spiky;hw=none;hair=f2e2a0;ey=c81d25;br=angled;wr=gloves;ft=boots;st=swagger;fh=none}
todoroki 76 80 80 @fire,ice !mage #hero,duality {au=frost} {hs=sideswept;hw=none;hair=f2f2f2;ht=c81d25;mk=scar;ey=5ab0ff;br=thin;st=sneaky;fh=none}
allmight 82 86 92 @light !brawler #hero,symbol {b=broad;w=fists}
alphonse 58 66 64 @metal !artisan #alchemy,armor {o=armor}
elric 64 74 72 @metal !artisan #alchemy {w=fists}
natsu 78 80 76 @fire !brawler #dragon_slayer,fire {ac=scarf;au=flames;hair=e991b4} {hs=spiky;hw=none;mk=scar;ac=scarf;sl=none;o=vest;ft=sandals;st=swagger;hf=flicker;fh=none}
erza 72 78 74 @metal !knight #armor,sword {o=armor;w=sword;hair=b0161c} {hs=long;hw=none;hv=open;st=heavy;fh=none}
gon 76 76 78 @nature !brawler #hunter,rock {w=fists;hair=1a1a1a} {hs=spiky;hw=none;ey=8a5a2a;br=thick;st=martial;ft=boots;fh=none;pri=2e7d32}
killua 82 84 80 @lightning !ninja #assassin,hunter {w=claws;hair=f2f2f2;au=electric} {hs=messy;hw=none;ey=5ab0ff;br=thin;st=sneaky;ft=shoes;fh=none}
hisoka 78 86 82 @void !trickster #magician,cards
kurapika 70 78 76 @metal !summoner #chains {w=staff}
meruem 66 84 94 @nature !warlord #king,ant
vash 66 76 74 @light !ranger #gunman {o=jacket}
inuyasha 80 82 76 @nature !beast #half_demon,sword {hw=ears;w=sword;hair=f2f2f2;pri=b0161c} {hs=long;hv=wolf;ey=f0c040;br=sharp;ft=barefoot;st=feral;fh=none;co=v}
sesshomaru 76 84 82 @light,dark !warlord #demon_lord {hair=f2f2f2;o=robe;w=sword}
kenshin 76 80 76 @wind !knight #rurouni,sword {w=sword;hair=b0161c}
guts 76 86 82 @dark,metal !brawler #berserk,greatsword {w=sword;o=armor;ac=cape} {hs=messy;hw=none;mk=scar;fh=none;br=thick;st=heavy}
griffith 72 84 84 @light,dark !warlord #hawk,betrayal {o=armor;hair=f2f2f2}
lelouch 78 86 82 @dark !warlord #geass,emperor {ac=cape}
kirito 80 80 74 @dark !knight #swordsman,game {o=cloak;w=sword} {hs=shaggy;hw=none;pri=1a1a1a;co=high;st=sneaky;fh=none;ey=1a1a1a}
asuna 70 72 66 @light !knight #swordsman {w=sword}
subaru 66 66 50 @void !ordinary #return_by_death
totoro 84 80 60 @nature !beast #forest_spirit {b=broad;hw=ears} {hs=bald;hv=rabbit;bt=8a8f98;hair=8a8f98;o=fur;ac=none;mk=none;fh=none;ft=barefoot;st=casual;w=fists}
ponyo 66 66 48 @water !beast #goldfish
chihiro 60 66 50 @spirit !ordinary #spirited_away
haku 64 74 68 @water !beast #dragon,river
nausicaa 52 70 66 @wind !ranger #wind,valley
kiki 58 62 48 @wind !mage #witch,broom {hw=hat}
pikachu 90 84 68 @lightning !beast #pokemon,electric,mouse ~a_crackling_electric_mouse {hw=ears;ac=tail;au=electric;pri=f6d33c;sec=c0392b;b=small} {hs=short;hair=f6d33c;bt=f6d33c;hv=mouse;mk=blush;ey=1a1a1a;br=soft;o=fur;w=claws;sl=none;co=none;em=bolt;wr=none;ft=barefoot;st=feral;fh=none;hf=none}
raichu 70 72 66 @lightning !beast #pokemon,electric {hw=ears;ac=tail;au=electric} {bt=e8a33a;hair=e8a33a;hv=mouse;mk=blush;hs=short;st=feral}
charizard 84 86 76 @fire !beast #pokemon,dragon,fire {ac=wings;ac=tail;au=flames;pri=e67e22} {hs=bald;hw=horns;hv=straight;bt=e67e22;hair=e67e22;ft=barefoot;st=feral;fh=none;ey=3a8fd6}
charmander 74 72 50 @fire !beast #pokemon,fire {ac=tail;b=small} {hs=bald;bt=f08a3a;hair=f08a3a;ft=barefoot;st=feral}
squirtle 72 70 50 @water !beast #pokemon,water {b=small} {hs=bald;bt=7ac8e8;hair=7ac8e8;o=armor;st=casual}
bulbasaur 72 70 50 @nature !beast #pokemon,plant {b=small} {hs=bald;bt=7ac8a0;hair=7ac8a0;hw=leaves;st=casual}
blastoise 72 76 72 @water !beast #pokemon,cannon {o=armor}
venusaur 64 72 72 @nature !beast #pokemon,plant {hw=leaves}
mewtwo 86 90 92 @spirit !mage #pokemon,psychic,clone {ac=tail} {hs=bald;bt=d8cce0;hair=d8cce0;ey=8a3ab0;st=arcane;ft=barefoot;fh=none}
mew 80 86 88 @spirit !trickster #pokemon,psychic {ac=tail;b=small} {hs=bald;bt=f2bfd8;hair=f2bfd8;st=arcane;ft=barefoot}
eevee 76 74 50 @nature !beast #pokemon,evolution {hw=ears;ac=tail} {hs=shaggy;bt=a8743a;hair=a8743a;hv=fox;st=feral}
snorlax 78 72 70 @earth !brawler #pokemon,sleep {b=broad} {hs=bald;bt=2a5a6a;hair=2a5a6a;hw=ears;hv=bear;st=heavy}
gengar 78 82 74 @dark,spirit !trickster #pokemon,ghost {hs=spiky;bt=6a3aa0;hair=6a3aa0;ey=c81d25;st=sneaky}
lucario 74 80 74 @metal,spirit !monk #pokemon,aura {hw=ears} {hs=bald;hw=ears;hv=wolf;bt=3a6ab0;hair=3a6ab0;ey=c81d25;st=martial;wr=bands}
rayquaza 74 86 92 @wind !beast #pokemon,dragon,sky
lugia 72 84 90 @wind,water !beast #pokemon,sea {ac=wings}
arceus 70 88 98 @light !celestial #pokemon,god
jigglypuff 72 70 44 @light !bard #pokemon,song {hs=curly;bt=f2a7c3;hair=f2a7c3;mk=blush;st=casual}
psyduck 70 66 50 @water !trickster #pokemon,headache
magikarp 72 60 20 @water !ordinary #pokemon,splash
gyarados 74 82 82 @water !beast #pokemon,dragon,rage
dragonite 68 76 82 @wind !beast #pokemon,dragon {ac=wings}
greninja 70 78 74 @water !ninja #pokemon,ninja,frog {ac=scarf;w=shuriken} {hs=bald;bt=2a5ca8;hair=2a5ca8;st=sneaky;ft=barefoot}
pokemon 76 74 60 @nature !summoner #pokemon
digimon 66 66 60 @lightning !summoner #digital
agumon 60 62 56 @fire !beast #digimon
doraemon 80 76 62 @lightning !artisan #robot,cat,gadgets {hw=ears;pri=2a8fd6} {hs=bald;hw=none;bt=2a8fd6;mk=whiskers;ac=necklace;b=small;st=casual;fh=none}
astroboy 64 70 70 @lightning !striker #robot
sailormoon 72 78 76 @light !celestial #magical_girl,moon {o=dress}
usagi 62 64 60 @light !bard #rabbit,moon
lawliet 62 74 70 @dark !sage #detective
ryuko 56 70 72 @fire !knight #scissor_blade
alucard 76 88 90 @dark !reaper #vampire {ac=cape;hw=hat;o=cloak} {hv=wide;co=high;ey=b0161c;st=regal;fh=none}
yugi 70 76 70 @spirit !trickster #cards,puzzle
kaiba 66 76 70 @light !warlord #cards,dragon {ac=cape}
anya 60 62 56 @spirit !trickster #telepath
loid 52 62 64 @dark !ninja #spy
yor 54 66 72 @dark !ninja #assassin {w=sword}
denji 72 78 76 @fire,metal !brawler #chainsaw {w=sword}
makima 70 82 86 @spirit !summoner #control
pochita 62 66 66 @fire !beast #chainsaw,dog
asta 70 76 74 @void !brawler #anti_magic,sword {w=sword}
ainz 66 84 92 @dark !mage #overlord,skeleton {o=robe;w=staff}
rimuru 70 78 88 @water !summoner #slime
senku 62 66 60 @lightning !artisan #science
jotaro 76 84 84 @spirit !brawler #stand,barrage {hw=hat;o=jacket;w=fists} {hv=cap;co=high;ac=belt;st=swagger;fh=none}
dio 78 88 90 @light,dark !warlord #vampire,world,time {o=jacket}
giorno 64 76 78 @nature !summoner #stand,gold
josuke 60 70 74 @spirit !brawler #stand
jojo 76 80 80 @spirit !brawler #stand,bizarre {o=jacket}
`);
