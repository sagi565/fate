// Hero archetypes, titles of rank, professions and roles.
import { group } from './dsl';

/** Classic fantasy / martial archetypes (tier 5). */
export const ARCHETYPES = group({ tier: 5, c: [50, 90], a: [50, 90], arch: 'knight', tags: ['hero'], concept: 'a wandering {w}' }, `
ninja 9 9 @wind,dark !ninja #ninja,stealth,shuriken ~a_shadow_ninja {hw=headband;ac=mask;w=shuriken;o=gi;pri=22223a} {hs=spiky;st=sneaky}
samurai 9 9 @metal,wind !knight #samurai,katana,honor ~a_masterless_samurai {o=armor;w=sword;hw=headband} {hs=topknot;hv=cloth-band;st=martial}
shinobi 7 8 @wind,dark !ninja #ninja,stealth {ac=mask;w=shuriken;o=gi}
ronin 7 8 @metal,wind !knight #samurai,wanderer {hw=strawhat;w=sword;o=gi}
shogun 7 8 @metal,fire !warlord #samurai,lord {hw=helmet;o=armor;w=sword}
knight 9 8 @metal,light !knight #knight,honor,sword {o=armor;hw=helmet;w=sword;ac=cape} {hv=visor}
paladin 7 9 @light,metal !knight #holy,knight {o=armor;w=hammer;au=halo}
wizard 9 8 @spirit !mage #magic,wizard {hw=hat;o=robe;w=staff;au=motes} {hv=wizard;fh=full;hs=long}
sorcerer 8 9 @spirit,dark !mage #magic {o=robe;w=staff;au=motes}
sorceress 6 8 @spirit !mage #magic {o=dress;w=staff}
warlock 8 9 @dark,spirit !mage #magic,pact {o=robe;hw=hood;w=book;au=shadow}
witch 9 8 @dark,nature !mage #witch,magic,broom {hw=hat;o=dress;w=staff} {hv=witch;hs=long}
mage 7 8 @spirit !mage #magic {o=robe;w=staff;au=motes}
magician 6 6 @spirit !trickster #magic,stage {hw=hat;w=staff}
shaman 7 8 @spirit,nature !summoner #spirit,tribal {o=fur;w=staff}
druid 7 8 @nature !summoner #nature,forest {hw=leaves;o=robe;w=staff;au=leaves}
mystic 6 7 @spirit !sage #mystic {o=robe}
pirate 9 8 @water !pirate #pirate,sea,treasure ~a_feared_pirate {hw=hat;w=sword;ac=cape} {hv=tricorn;mk=eyepatch;fh=full}
buccaneer 5 7 @water !pirate #pirate,sea {hw=hat;w=sword}
corsair 5 7 @water !pirate #pirate,sea {hw=hat;w=sword}
viking 9 8 @ice,metal !warlord #viking,norse,axe {hw=helmet;o=fur;w=hammer;b=broad} {hv=horned;fh=full;hs=braid}
gladiator 7 8 @metal,earth !brawler #arena,warrior {hw=helmet;w=sword;b=broad}
spartan 8 8 @metal !warlord #warrior,shield {hw=helmet;w=sword;ac=cape;b=broad}
assassin 9 9 @dark !ninja #assassin,stealth,blade {hw=hood;ac=mask;w=sword}
hunter 7 7 @nature !ranger #hunt,bow {w=bow;hw=hood}
ranger 7 7 @nature,wind !ranger #bow,forest {w=bow;hw=hood;ac=cape}
archer 7 7 @wind !ranger #bow {w=bow}
marksman 5 6 @wind !ranger #bow {w=bow}
sniper 7 7 @wind,metal !ranger #gun,precision {w=bow}
warrior 9 8 @metal,fire !brawler #warrior {w=sword;b=broad}
berserker 7 9 @fire !brawler #rage,axe {w=hammer;o=fur;au=flames}
barbarian 7 7 @earth,fire !brawler #rage {o=fur;w=hammer;b=broad}
champion 8 8 @light,metal !knight #champion,victory {ac=cape}
hero 9 9 @light !knight #hero ~a_true_hero {ac=cape;w=sword}
heroine 5 7 @light !knight #hero {ac=cape;w=sword}
villain 7 8 @dark !trickster #villain {ac=cape;au=shadow}
antihero 4 6 @dark !knight #hero
slayer 7 9 @dark,metal !reaper #slayer,hunter {w=sword}
destroyer 7 9 @fire,dark !warlord #destroyer {w=hammer}
conqueror 7 9 @fire,metal !warlord #conquest {hw=crown;w=sword}
avenger 7 8 @fire !knight #vengeance {ac=cape}
guardian 8 8 @light,earth !knight #guardian,shield {o=armor}
sentinel 7 8 @metal !knight #guardian {o=armor}
warden 7 7 @nature,metal !knight #guardian
defender 6 6 @metal !knight #guardian {o=armor}
protector 6 6 @light !knight #guardian
outlaw 8 8 @dark !ranger #outlaw,bandit {hw=hat;ac=scarf}
bandit 7 6 @earth !trickster #bandit,thief {ac=mask}
rogue 7 8 @dark !ninja #thief,stealth {hw=hood;ac=mask;w=sword}
thief 8 7 @dark !trickster #thief,stealth {hw=hood;ac=mask}
spy 7 7 @dark !ninja #spy,stealth {hw=hat}
agent 6 6 @dark !ninja #spy
soldier 7 5 @metal !knight #soldier,army {hw=helmet;o=armor}
mercenary 6 7 @metal !warlord #sellsword {w=sword}
captain 7 7 @water,metal !pirate #captain,leader {hw=hat;ac=cape}
general 7 7 @metal,fire !warlord #army,leader {ac=cape}
admiral 6 7 @water !warlord #navy,leader {hw=hat}
commander 7 7 @metal !warlord #leader {ac=cape}
marshal 5 6 @metal !knight #leader
sheriff 6 6 @metal !ranger #law,west {hw=hat}
cowboy 7 6 @earth,fire !ranger #west,horse {hw=hat;ac=scarf}
gunslinger 6 8 @fire,metal !ranger #west,gun {hw=hat}
alchemist 7 8 @spirit,metal !artisan #alchemy,potion {o=robe;w=book}
necromancer 8 9 @dark !summoner #necromancy,undead {o=robe;hw=hood;w=staff;au=shadow}
summoner 6 8 @spirit !summoner #summon {o=robe;w=book}
bard 7 6 @light !bard #music,song {hw=hat;ac=cape}
minstrel 5 5 @light !bard #music
jester 7 7 @void !trickster #jester,joke {hw=hat}
joker 7 8 @void !trickster #jester,cards ~the_wild_card
trickster 7 8 @void !trickster #trickery
sage 7 8 @light,spirit !sage #wisdom {o=robe;w=staff}
oracle 8 8 @light,spirit !sage #prophecy {o=robe}
seer 6 7 @spirit !sage #prophecy
prophetess 3 6 @spirit !sage #prophecy
sensei 6 6 @spirit !monk #teacher,martial {o=gi}
master 7 7 @spirit !monk #master,teacher
grandmaster 5 7 @spirit !monk #master
disciple 4 4 @spirit !monk #student
apprentice 5 4 @spirit !mage #student
scholar 6 5 @light !sage #study {w=book}
fighter 7 6 @earth !brawler #fight {w=fists}
brawler 6 6 @earth !brawler #fight {w=fists}
boxer 7 6 @earth !brawler #boxing {w=fists}
wrestler 6 6 @earth !brawler #wrestling {w=fists;b=broad}
karate 6 6 @wind !monk #martial {o=gi;hw=headband;w=fists}
kungfu 6 7 @wind !monk #martial {o=gi;w=fists}
judoka 2 4 @earth !monk #martial {o=gi}
striker 6 6 @wind !striker #football,speed {o=jersey;w=ball}
duelist 5 7 @metal !knight #duel {w=sword}
swordsman 6 6 @metal !knight #sword {w=sword}
swordmaster 4 7 @metal !knight #sword {w=sword}
blademaster 4 8 @metal,wind !knight #sword {w=sword}
lancer 5 6 @metal !knight #spear
dragoon 5 7 @wind,metal !knight #spear,jump
cavalier 5 6 @metal !knight #horse
musketeer 6 6 @metal !knight #musket,france {hw=hat;w=sword}
huntress 5 6 @nature !ranger #hunt {w=bow}
tamer 4 5 @nature !summoner #beast
beastmaster 5 7 @nature !summoner #beast {o=fur}
nomad 6 6 @earth,wind !ranger #wanderer {hw=hood}
wanderer 6 6 @wind !ranger #wanderer {hw=hood;ac=cape}
drifter 5 5 @wind !ranger #wanderer {hw=hat}
pilgrim 4 4 @light !monk #journey {hw=hood}
exile 5 6 @dark !ranger #outcast {hw=hood}
outcast 5 6 @dark !trickster #outcast {hw=hood}
rebel 6 7 @fire !warlord #rebel {ac=scarf}
renegade 5 7 @fire,dark !ranger #rebel
traitor 5 6 @dark !trickster #betrayer
prisoner 3 3 @dark !ordinary #prison
survivor 6 6 @earth !ranger #survival
explorer 6 5 @earth,wind !ranger #explore {hw=hat}
adventurer 6 5 @earth !ranger #adventure {hw=hat}
pioneer 4 4 @earth !ranger #explore
voyager 5 6 @water,wind !pirate #journey
navigator 4 4 @water,wind !pirate #sea
sailor 6 4 @water !pirate #sea {hw=hat}
pyromancer 5 8 @fire !mage #fire,magic {o=robe;au=flames}
cryomancer 3 7 @ice !mage #ice,magic {o=robe;au=frost}
geomancer 3 7 @earth !mage #earth,magic {o=robe}
aeromancer 2 7 @wind !mage #wind,magic {o=robe}
hydromancer 2 7 @water !mage #water,magic {o=robe}
electromancer 2 7 @lightning !mage #lightning,magic {o=robe;au=electric}
chronomancer 2 8 @void !mage #time,magic {o=robe}
enchanter 4 6 @spirit !mage #magic
enchantress 4 7 @spirit !mage #magic
illusionist 4 7 @spirit !trickster #illusion,magic
conjurer 4 6 @spirit !summoner #magic
spellblade 3 7 @spirit,metal !knight #magic,sword {w=sword}
battlemage 3 7 @spirit,fire !mage #magic {w=staff}
runeknight 2 7 @spirit,metal !knight #rune {o=armor}
deathknight 4 9 @dark,ice !knight #undead,knight {o=armor;w=sword;au=shadow} =4
darkknight 4 8 @dark,metal !knight #knight {o=armor;w=sword;au=shadow}
blackknight 4 8 @dark,metal !knight #knight {o=armor;w=sword}
whiteknight 3 7 @light,metal !knight #knight {o=armor;w=sword}
`);

/** Titles of rank and nobility. */
export const TITLES = group({ tier: 5, c: [52, 92], a: [50, 92], arch: 'warlord', tags: ['title', 'royal'], concept: 'a {w} without a throne' }, `
king 92 90 68 @light,metal !warlord #king,crown,ruler ~a_crowned_king {hw=crown;ac=cape;w=sword;pri=7b1e3b;acc=d4af37} {hv=spiked;fh=full;co=fur;st=regal;hs=slick}
queen 90 90 68 @light,spirit !warlord #queen,crown,ruler ~a_crowned_queen {hw=crown;ac=cape;o=dress} {hv=circlet;hs=waves;co=mantle;st=regal}
emperor 88 92 72 @light,metal !warlord #emperor,crown,ruler {hw=crown;ac=cape;o=robe} =4
empress 84 90 72 @light,spirit !warlord #empress,crown,ruler {hw=crown;o=dress} =4
prince 84 82 60 @light !knight #prince,royal {hw=crown;ac=cape;w=sword}
princess 84 82 58 @light !bard #princess,royal {hw=crown;o=dress}
lord 84 84 62 @dark,metal !warlord #lord,ruler {ac=cape}
lady 74 76 52 @light !bard #lady {o=dress}
duke 72 74 56 @metal !warlord #noble {ac=cape}
duchess 64 70 54 @light !bard #noble {o=dress}
baron 70 74 56 @metal !warlord #noble {hw=hat}
baroness 54 66 52 @light !bard #noble {o=dress}
count 62 66 52 @dark !warlord #noble,vampire {ac=cape}
countess 56 70 54 @dark !bard #noble {o=dress}
earl 52 60 48 @metal !warlord #noble
marquis 50 64 50 @light !warlord #noble
sultan 74 80 64 @light,fire !warlord #king,desert {hw=hat;o=robe}
caliph 58 74 62 @light !warlord #king
shah 60 72 60 @fire !warlord #king
tsar 70 78 66 @ice,metal !warlord #king,russia {hw=crown;o=fur}
czar 68 76 66 @ice,metal !warlord #king,russia {hw=crown;o=fur}
kaiser 70 80 66 @metal !warlord #emperor,germany {hw=helmet}
khan 74 82 66 @wind,metal !warlord #emperor,steppe {hw=hat;o=fur}
raja 56 72 62 @light !warlord #king
maharaja 56 74 64 @light !warlord #king
chieftain 64 72 58 @earth !warlord #tribal {o=fur}
chief 70 70 54 @earth !warlord #leader
warlord 80 88 66 @fire,metal !warlord #war,leader {o=armor;w=sword}
overlord 74 88 70 @dark,metal !warlord #ruler {hw=crown;o=armor;ac=cape} =4
monarch 70 82 70 @light !warlord #ruler {hw=crown;ac=cape}
sovereign 72 86 72 @light !warlord #ruler {hw=crown;ac=cape}
regent 52 66 58 @light !warlord #ruler
ruler 62 70 60 @metal !warlord #ruler {hw=crown}
tyrant 72 86 68 @fire,dark !warlord #ruler,evil {hw=crown;o=armor}
dictator 58 72 60 @metal !warlord #ruler
despot 46 70 58 @dark !warlord #ruler
majesty 62 80 62 @light !warlord #royal
highness 50 70 56 @light !warlord #royal
royal 68 76 56 @light !warlord #royal {hw=crown}
noble 70 76 54 @light !knight #noble {ac=cape}
crown 82 84 60 @light,metal !warlord #crown,royal {hw=crown} =7
throne 80 86 66 @light,metal !warlord #throne,royal {hw=crown} =7
heir 60 70 54 @light !knight #royal
dynasty 60 76 64 @light !warlord #royal
kingdom 72 78 66 @light !warlord #realm
empire 76 84 72 @metal !warlord #realm
legion 76 84 68 @metal !warlord #army {o=armor}
army 66 68 60 @metal !warlord #army
horde 66 80 64 @fire !warlord #army
`);

/** Professions — everyday jobs with game flavour (tier 8). */
export const PROFESSIONS = group({ tier: 8, c: [42, 82], a: [30, 70], arch: 'artisan', tags: ['profession'], concept: 'a {w} by trade' }, `
chef 8 6 @fire !chef #chef,cooking,food {o=apron;w=pan;hw=hat} {hv=chef;fh=mustache}
cook 7 4 @fire !chef #cooking,food {o=apron;w=pan}
baker 7 4 @fire !chef #baking,bread,food {o=apron;w=pan}
butcher 6 6 @metal !chef #meat,cleaver {o=apron;w=sword}
doctor 8 5 @light !sage #healing,medicine {o=robe;w=book}
nurse 7 4 @light !sage #healing {o=robe}
healer 7 6 @light,nature !sage #healing {o=robe;w=staff;au=halo}
medic 6 5 @light !sage #healing
surgeon 6 5 @metal !sage #healing,blade
teacher 6 3 @light !sage #teaching {w=book}
professor 6 5 @light !sage #study {w=book}
student 5 2 @light !ordinary #study {w=book}
farmer 7 4 @nature,earth !artisan #farm,plants {hw=strawhat;w=hammer}
gardener 5 4 @nature !summoner #garden,plants {hw=strawhat;hw=leaves}
fisher 4 3 @water !ranger #fishing
fisherman 6 3 @water !ranger #fishing {hw=hat}
miner 6 4 @earth !artisan #mining {hw=helmet;w=hammer}
smith 7 5 @fire,metal !artisan #forge {o=apron;w=hammer}
blacksmith 8 6 @fire,metal !artisan #forge {o=apron;w=hammer;b=broad}
carpenter 5 3 @nature !artisan #wood {w=hammer}
builder 6 4 @earth !artisan #build {hw=helmet;w=hammer}
engineer 6 5 @metal,lightning !artisan #tech {w=hammer}
mechanic 5 4 @metal !artisan #tech {w=hammer}
inventor 6 6 @lightning,metal !artisan #invent
scientist 7 5 @lightning !sage #science
pilot 6 6 @wind !striker #flight
driver 5 3 @metal !striker #speed
racer 6 6 @wind !striker #speed
runner 6 5 @wind !striker #speed
sprinter 5 5 @wind !striker #speed
dancer 7 6 @wind !bard #dance
singer 7 5 @light !bard #music,song
musician 6 5 @light !bard #music
drummer 6 5 @earth !bard #music,drum
piper 4 5 @wind !bard #music,flute
painter 6 4 @light !artisan #art
artist 7 5 @light !artisan #art
sculptor 4 4 @earth !artisan #art
poet 6 6 @spirit !bard #poetry
writer 6 4 @spirit !sage #writing {w=book}
author 5 4 @spirit !sage #writing {w=book}
librarian 4 4 @light !sage #books {w=book}
lawyer 5 4 @light !sage #law
judge 7 7 @light !knight #law {hw=hat}
banker 5 4 @metal !trickster #money
merchant 7 5 @metal !trickster #trade,money
trader 5 3 @metal !trickster #trade
gambler 6 6 @void !trickster #luck,cards
clown 7 5 @void !trickster #circus,joke {hw=hat}
acrobat 5 5 @wind !trickster #circus
juggler 4 4 @wind !trickster #circus
mime 4 4 @void !trickster #silence
detective 7 6 @dark !sage #mystery {hw=hat}
police 6 4 @metal !knight #law
cop 6 4 @metal !knight #law
officer 5 4 @metal !knight #law
firefighter 5 5 @water !knight #fire,rescue {hw=helmet}
fireman 5 5 @water !knight #rescue {hw=helmet}
astronaut 7 7 @void !celestial #space {hw=helmet}
cosmonaut 4 6 @void !celestial #space {hw=helmet}
diver 5 4 @water !ranger #sea
lumberjack 6 5 @nature !brawler #wood,axe {w=hammer;b=broad}
woodcutter 4 4 @nature !brawler #wood,axe {w=hammer}
shepherd 5 4 @nature !sage #sheep,staff {w=staff}
hermit 6 7 @spirit !sage #alone {hw=hood;w=staff}
beggar 4 3 @earth !ordinary #poor
peasant 5 3 @earth !ordinary #poor {hw=strawhat}
servant 4 2 @light !ordinary #service
butler 5 4 @light !ordinary #service
maid 6 4 @light !ordinary #service {o=apron}
waiter 4 2 @light !chef #service {o=apron}
barista 4 3 @fire !chef #coffee {o=apron}
bartender 5 4 @fire !chef #drinks {o=apron}
brewer 4 4 @fire !chef #beer {o=apron}
postman 4 2 @wind !striker #delivery
courier 4 4 @wind !striker #delivery
messenger 5 5 @wind !striker #delivery
guard 6 4 @metal !knight #guard {hw=helmet;o=armor}
watchman 3 3 @light !knight #guard
gamer 7 5 @lightning !trickster #game
hacker 7 7 @lightning,void !trickster #digital,hacker {hw=hood}
coder 4 4 @lightning !sage #digital
programmer 4 3 @lightning !sage #digital
streamer 4 4 @lightning !bard #digital
youtuber 4 4 @lightning !bard #digital
influencer 3 3 @light !bard #digital
model 5 4 @light !bard #beauty
actor 6 5 @light !bard #stage
actress 5 5 @light !bard #stage
director 5 5 @light !sage #film
photographer 4 3 @light !artisan #camera
tailor 4 3 @light !artisan #cloth
jeweler 3 4 @light !artisan #gem
potter 5 3 @earth !artisan #clay
trapper 4 4 @nature !ranger #hunt
poacher 3 4 @nature !ranger #hunt
admin 5 6 @void !sage #system,staff ~a_keeper_of_the_world_ledger
administrator 4 5 @void !sage #system,staff
moderator 4 5 @light !knight #system,staff ~a_warden_of_the_square
mod 3 4 @light !knight #system,staff
gamemaster 4 7 @void !sage #system,staff ~a_master_of_the_game
system 6 7 @void,lightning !sage #system ~the_system_itself
operator 4 5 @lightning !artisan #system
npc 4 4 @none !ordinary #system ~a_background_character
player 6 4 @none !ordinary #game
noob 6 4 @none !ordinary #game,beginner ~an_eternal_beginner
newbie 5 3 @none !ordinary #game,beginner
pro 5 5 @none !striker #game
boss 7 7 @dark !warlord #game,boss ~the_final_boss
`);
