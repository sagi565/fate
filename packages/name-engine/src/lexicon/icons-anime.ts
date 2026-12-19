// Iconic characters — anime & manga. Name only: the game never uses original art;
// looks are generic homages (a straw hat, an orange scarf), never logos.
import { group } from './dsl';

const ICON = { kind: 'icon' as const, tier: 5 as const, c: [62, 94] as [number, number], a: [58, 92] as [number, number], tags: ['icon', 'anime'], concept: 'a hero of legend' };

export const ICONS_ANIME = group(ICON, `
luffy 92 90 86 @wind,spirit !pirate #pirate,rubber,strawhat,captain ~a_rubber_limbed_pirate_captain {hw=strawhat;o=vest;w=fists;hair=1a1a1a;pri=c81d25;sec=2a5ca8;hs=2}
zoro 88 88 80 @metal,wind !knight #swordsman,three_swords,pirate ~a_three_sword_swordsman {w=sword;ac=belt;o=gi;hair=4caf50;pri=2e7d32}
sanji 82 82 76 @fire !chef #chef,kick,pirate ~a_kick_fighting_chef {o=jacket;w=fists;hair=f4d03f;au=flames}
nami 80 80 64 @lightning,water !trickster #navigator,weather,thief ~a_weather_witch_navigator {w=staff;hair=f08a24;au=electric}
usopp 76 72 56 @earth !ranger #sniper,liar,slingshot ~a_sniper_of_tall_tales {w=bow;hw=headband}
chopper 78 74 58 @nature !sage #doctor,reindeer ~a_reindeer_doctor {hw=hat;b=small;hw=horns}
franky 70 72 66 @metal !artisan #cyborg,shipwright ~a_cyborg_shipwright {o=vest;hair=3aa0e0}
brook 70 74 62 @spirit,ice !bard #skeleton,music ~a_skeleton_musician {hw=hat;w=sword}
jinbe 66 72 72 @water !monk #fishman,karate {o=gi;b=broad}
ace 82 86 82 @fire !brawler #fire,pirate,brother ~a_blazing_fisted_pirate {hw=hat;o=vest;au=flames;w=fists}
shanks 84 88 92 @wind !pirate #captain,willpower,red_hair ~a_red_haired_emperor {ac=cape;w=sword;hair=b0161c}
sabo 70 76 78 @fire !brawler #revolutionary,fire {hw=hat;au=flames}
trafalgar 64 76 80 @void !sage #surgeon,room {hw=hat;w=sword}
kaido 76 86 94 @wind,fire !beast #dragon,emperor {hw=horns;b=broad}
whitebeard 80 88 94 @earth !warlord #emperor,quake {b=broad;w=staff;hair=f2f2f2}
blackbeard 74 84 90 @dark,void !pirate #darkness,emperor {b=broad;au=shadow}
buggy 64 62 50 @void !trickster #clown,pirate {hw=hat}
mihawk 76 84 88 @metal !knight #swordsman {hw=hat;w=sword}
naruto 93 88 86 @wind,spirit !ninja #ninja,shinobi,shuriken,clones,fox ~an_orange_scarfed_ninja_with_a_fox_inside {hw=headband;ac=scarf;w=shuriken;o=jacket;hair=f6c431;pri=f28c18;sec=1d2d5c;hs=4}
sasuke 90 90 86 @lightning,fire !ninja #ninja,shinobi,mirror_eye,avenger ~a_lone_avenger_ninja {w=sword;o=cloak;hair=1c1c2e;pri=2a2a40;au=electric}
kakashi 84 86 82 @lightning !ninja #ninja,shinobi,copy ~a_masked_copy_ninja {ac=mask;hw=headband;w=shuriken;hair=d9d9d9}
itachi 86 90 88 @fire,dark !ninja #ninja,shinobi,crow,illusion ~a_crow_cloaked_ninja {o=cloak;hw=headband;hair=1a1a1a;pri=1a1a2a;sec=b0161c}
madara 82 90 94 @fire,dark !warlord #ninja,shinobi,legend {o=armor;hair=1a1a1a}
obito 72 82 86 @void !ninja #ninja,mask {ac=mask}
hinata 76 76 66 @water,light !monk #ninja,gentle_fist {o=jacket;hair=2b2b5a}
gaara 80 84 80 @earth !summoner #ninja,sand,gourd {o=robe;hair=b0161c;au=motes}
jiraiya 76 80 82 @fire,nature !sage #ninja,toad,sage {hair=f2f2f2;o=robe}
orochimaru 76 84 84 @dark,nature !summoner #ninja,snake {hair=1a1a1a}
minato 76 82 86 @lightning !striker #ninja,flash {ac=cape;hair=f6d33c}
boruto 70 70 70 @wind !ninja #ninja {hw=headband;w=shuriken}
tsunade 72 78 80 @earth !brawler #ninja,healer {w=fists}
neji 66 72 68 @wind !monk #ninja {hw=headband}
rocklee 60 70 66 @fire !brawler #ninja,taijutsu {o=gi;hw=headband}
goku 95 92 94 @light,wind !brawler #saiyan,martial,ki ~a_spiky_haired_martial_artist_from_the_stars {o=gi;w=fists;au=sparks;hair=1a1a1a;pri=f28c18;sec=1d4fa0;hs=5}
vegeta 88 90 92 @light,fire !warlord #saiyan,prince,pride ~a_proud_warrior_prince {o=armor;w=fists;hair=1a1a1a;au=sparks}
gohan 78 80 90 @light !brawler #saiyan,scholar {o=gi;w=fists}
piccolo 78 80 84 @nature !monk #namekian {ac=cape;o=gi;pri=6a1b9a}
frieza 82 88 92 @ice,void !warlord #tyrant,emperor {hw=horns;ac=tail}
majinbuu 60 72 90 @spirit !trickster #magic {b=broad}
buu 60 66 86 @spirit !trickster #magic {b=broad}
trunks 72 76 82 @light !knight #saiyan,sword {w=sword;o=jacket}
goten 60 62 74 @light !brawler #saiyan {o=gi}
krillin 70 70 66 @light !monk #monk {o=gi;hs=0}
bulma 70 70 50 @lightning !artisan #genius,invention
beerus 74 84 96 @void !celestial #god,destruction,cat {hw=ears}
broly 76 86 94 @light,nature !brawler #saiyan,berserk {b=broad;au=sparks}
gogeta 62 80 96 @light !brawler #fusion
vegito 62 80 96 @light !brawler #fusion
ichigo 86 88 86 @dark,spirit !reaper #soul_reaper,sword ~an_orange_haired_spirit_swordsman {w=sword;o=robe;hair=f28c18}
rukia 70 76 72 @ice !reaper #soul_reaper,ice {w=sword}
aizen 76 86 92 @void !trickster #betrayal,illusion {o=robe;w=sword}
byakuya 68 80 80 @nature,metal !knight #sakura,sword {w=sword}
ryuk 78 84 80 @dark !reaper #shinigami,apple {ac=wings}
kira 70 82 74 @dark !sage #death_note,justice {w=book}
kaneki 78 84 80 @dark !beast #ghoul,mask {ac=mask;hair=f2f2f2}
eren 82 86 86 @earth,fire !brawler #titan,freedom {o=jacket;w=sword}
mikasa 80 82 76 @metal,wind !knight #soldier,blades {ac=scarf;w=sword;hair=1a1a1a}
levi 82 86 82 @wind,metal !knight #soldier,blades,captain {w=sword;ac=cape}
armin 66 70 70 @light !sage #strategy
saitama 88 86 98 @light !brawler #one_punch,bald,hero ~a_bald_hero_who_ends_fights_in_a_single_blow {hs=0;ac=cape;o=jersey;w=fists;pri=f4d03f}
genos 70 76 76 @fire,metal !artisan #cyborg {au=flames}
tanjiro 84 84 78 @water,fire !knight #demon_slayer,sword,breath {w=sword;o=gi;pri=2e7d5b;sec=1a1a1a;hair=8b2a1a}
nezuko 80 80 72 @fire,nature !beast #demon,bamboo {o=dress;pri=e991b4}
zenitsu 74 78 74 @lightning !striker #demon_slayer,thunder {w=sword;hair=f6d33c;au=electric}
inosuke 72 78 72 @nature !beast #demon_slayer,boar {w=sword;o=fur}
rengoku 76 84 80 @fire !knight #demon_slayer,flame {w=sword;au=flames;hair=f6a623}
muzan 72 84 90 @dark !reaper #demon,king
gojo 86 90 94 @void,light !mage #sorcerer,infinity,blindfold ~a_blindfolded_sorcerer_of_infinity {ac=mask;hair=f2f2f2;au=motes}
sukuna 82 90 96 @fire,dark !reaper #curse,king {au=flames}
itadori 74 78 76 @earth !brawler #sorcerer,fists {w=fists}
yuji 62 70 74 @earth !brawler #sorcerer {w=fists}
megumi 64 72 76 @dark !summoner #sorcerer,shadows
deku 82 82 86 @lightning !brawler #hero,quirk {w=fists;au=electric;hair=2e7d32}
bakugo 78 82 80 @fire !brawler #hero,explosion {au=flames;w=fists}
todoroki 76 80 80 @fire,ice !mage #hero,duality {au=frost}
allmight 82 86 92 @light !brawler #hero,symbol {b=broad;w=fists}
alphonse 58 66 64 @metal !artisan #alchemy,armor {o=armor}
elric 64 74 72 @metal !artisan #alchemy {w=fists}
natsu 78 80 76 @fire !brawler #dragon_slayer,fire {ac=scarf;au=flames;hair=e991b4}
erza 72 78 74 @metal !knight #armor,sword {o=armor;w=sword;hair=b0161c}
gon 76 76 78 @nature !brawler #hunter,rock {w=fists;hair=1a1a1a}
killua 82 84 80 @lightning !ninja #assassin,hunter {w=claws;hair=f2f2f2;au=electric}
hisoka 78 86 82 @void !trickster #magician,cards
kurapika 70 78 76 @metal !summoner #chains {w=staff}
meruem 66 84 94 @nature !warlord #king,ant
vash 66 76 74 @light !ranger #gunman {o=jacket}
inuyasha 80 82 76 @nature !beast #half_demon,sword {hw=ears;w=sword;hair=f2f2f2;pri=b0161c}
sesshomaru 76 84 82 @light,dark !warlord #demon_lord {hair=f2f2f2;o=robe;w=sword}
kenshin 76 80 76 @wind !knight #rurouni,sword {w=sword;hair=b0161c}
guts 76 86 82 @dark,metal !brawler #berserk,greatsword {w=sword;o=armor;ac=cape}
griffith 72 84 84 @light,dark !warlord #hawk,betrayal {o=armor;hair=f2f2f2}
lelouch 78 86 82 @dark !warlord #geass,emperor {ac=cape}
kirito 80 80 74 @dark !knight #swordsman,game {o=cloak;w=sword}
asuna 70 72 66 @light !knight #swordsman {w=sword}
subaru 66 66 50 @void !ordinary #return_by_death
totoro 84 80 60 @nature !beast #forest_spirit {b=broad;hw=ears}
ponyo 66 66 48 @water !beast #goldfish
chihiro 60 66 50 @spirit !ordinary #spirited_away
haku 64 74 68 @water !beast #dragon,river
nausicaa 52 70 66 @wind !ranger #wind,valley
kiki 58 62 48 @wind !mage #witch,broom {hw=hat}
pikachu 90 84 68 @lightning !beast #pokemon,electric,mouse ~a_crackling_electric_mouse {hw=ears;ac=tail;au=electric;pri=f6d33c;sec=c0392b;b=small}
raichu 70 72 66 @lightning !beast #pokemon,electric {hw=ears;ac=tail;au=electric}
charizard 84 86 76 @fire !beast #pokemon,dragon,fire {ac=wings;ac=tail;au=flames;pri=e67e22}
charmander 74 72 50 @fire !beast #pokemon,fire {ac=tail;b=small}
squirtle 72 70 50 @water !beast #pokemon,water {b=small}
bulbasaur 72 70 50 @nature !beast #pokemon,plant {b=small}
blastoise 72 76 72 @water !beast #pokemon,cannon {o=armor}
venusaur 64 72 72 @nature !beast #pokemon,plant {hw=leaves}
mewtwo 86 90 92 @spirit !mage #pokemon,psychic,clone {ac=tail}
mew 80 86 88 @spirit !trickster #pokemon,psychic {ac=tail;b=small}
eevee 76 74 50 @nature !beast #pokemon,evolution {hw=ears;ac=tail}
snorlax 78 72 70 @earth !brawler #pokemon,sleep {b=broad}
gengar 78 82 74 @dark,spirit !trickster #pokemon,ghost
lucario 74 80 74 @metal,spirit !monk #pokemon,aura {hw=ears}
rayquaza 74 86 92 @wind !beast #pokemon,dragon,sky
lugia 72 84 90 @wind,water !beast #pokemon,sea {ac=wings}
arceus 70 88 98 @light !celestial #pokemon,god
jigglypuff 72 70 44 @light !bard #pokemon,song
psyduck 70 66 50 @water !trickster #pokemon,headache
magikarp 72 60 20 @water !ordinary #pokemon,splash
gyarados 74 82 82 @water !beast #pokemon,dragon,rage
dragonite 68 76 82 @wind !beast #pokemon,dragon {ac=wings}
greninja 70 78 74 @water !ninja #pokemon,ninja,frog {ac=scarf;w=shuriken}
pokemon 76 74 60 @nature !summoner #pokemon
digimon 66 66 60 @lightning !summoner #digital
agumon 60 62 56 @fire !beast #digimon
doraemon 80 76 62 @lightning !artisan #robot,cat,gadgets {hw=ears;pri=2a8fd6}
astroboy 64 70 70 @lightning !striker #robot
sailormoon 72 78 76 @light !celestial #magical_girl,moon {o=dress}
usagi 62 64 60 @light !bard #rabbit,moon
lawliet 62 74 70 @dark !sage #detective
ryuko 56 70 72 @fire !knight #scissor_blade
alucard 76 88 90 @dark !reaper #vampire {ac=cape;hw=hat;o=cloak}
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
jotaro 76 84 84 @spirit !brawler #stand,barrage {hw=hat;o=jacket;w=fists}
dio 78 88 90 @light,dark !warlord #vampire,world,time {o=jacket}
giorno 64 76 78 @nature !summoner #stand,gold
josuke 60 70 74 @spirit !brawler #stand
jojo 76 80 80 @spirit !brawler #stand,bizarre {o=jacket}
`);
