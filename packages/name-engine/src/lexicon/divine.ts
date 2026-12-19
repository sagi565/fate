// Pantheons, divine beings, religious figures, sacred places and artifacts.
// Everything here is allowed as a name (owner override #3); first come first served.
import { group } from './dsl';

const DIVINE = { tier: 2 as const, c: [64, 96] as [number, number], a: [72, 96] as [number, number], arch: 'celestial' as const };

export const GREEK = group({ ...DIVINE, tags: ['divine', 'greek', 'myth'], concept: 'greek god {w}' }, `
zeus 9 9 @lightning,light !celestial #king,thunder ~king_of_olympus {hw=crown;o=robe;w=staff;au=electric;hair=e8e8e8} {hs=waves;hair=f2f2f2;fh=full;hw=crown;hv=laurel;o=robe;w=staff;ac=cape;co=mantle;em=bolt;ey=8fd8ff;tr=d4af37;br=thick;ft=sandals;st=regal;hf=glow}
hera 7 8 @light !celestial #queen,marriage ~queen_of_olympus {hw=crown;o=dress}
poseidon 9 9 @water !warlord #sea,trident ~lord_of_the_seas {hw=crown;w=staff;au=motes;pri=1d6fa3} {hv=spiked;fh=full;hs=waves;st=regal;ft=sandals}
hades 9 9 @dark,fire !reaper #underworld,death ~lord_of_the_underworld {hw=crown;o=cloak;au=shadow} {hv=spiked;co=high;st=regal}
athena 8 9 @light,metal !knight #wisdom,war,owl ~goddess_of_wisdom_and_war {hw=helmet;o=armor;w=sword} {hv=open;st=regal}
apollo 8 9 @light,fire !bard #sun,music,archery ~god_of_sun_and_song {hw=leaves;w=bow;au=halo} {hs=curly;st=swagger}
artemis 8 9 @light,nature !ranger #moon,hunt,archery ~goddess_of_the_hunt {w=bow}
ares 8 9 @fire,metal !warlord #war ~god_of_war {hw=helmet;o=armor;w=sword;au=flames} {hv=open;st=heavy;fh=stubble}
aphrodite 8 9 @light,water !bard #love,beauty ~goddess_of_love {o=dress}
hermes 8 8 @wind !trickster #speed,messenger,thief ~messenger_of_the_gods {hw=hat;ac=wings}
hephaestus 6 8 @fire,metal !artisan #forge,smith ~god_of_the_forge {w=hammer;o=apron}
dionysus 6 8 @nature !bard #wine,party ~god_of_wine {hw=leaves}
demeter 5 7 @nature,earth !sage #harvest ~goddess_of_harvest {hw=leaves}
hestia 4 6 @fire !sage #hearth ~keeper_of_the_hearth
persephone 6 8 @nature,dark !summoner #spring,underworld ~queen_of_the_underworld {hw=crown;au=leaves}
kronos 8 9 @void,earth !sage #time,titan ~titan_of_time {w=scythe}
cronus 6 8 @void,earth !sage #time,titan ~devourer_titan {w=scythe}
gaia 8 8 @earth,nature !summoner #earth,mother ~mother_earth {hw=leaves;au=leaves}
nyx 7 9 @dark,void !mage #night ~primordial_night {o=cloak;au=shadow}
eros 6 8 @light !ranger #love,archery ~the_winged_archer_of_love {ac=wings;w=bow}
nike 6 8 @wind,light !striker #victory,speed ~winged_victory {ac=wings}
nemesis 7 9 @dark !reaper #revenge ~goddess_of_retribution {w=sword}
hecate 6 9 @dark,spirit !mage #witch,crossroads,magic ~queen_of_witches {o=robe;w=staff}
helios 7 9 @light,fire !celestial #sun ~the_sun_charioteer {au=halo}
selene 6 8 @light,spirit !celestial #moon ~goddess_of_the_moon
eos 4 7 @light !celestial #dawn ~rosy_fingered_dawn
prometheus 7 9 @fire !sage #titan,fire ~the_fire_thief
atlas 8 8 @earth !brawler #titan,strength ~the_titan_who_holds_the_sky {b=broad}
hyperion 6 9 @light !celestial #titan,sun ~titan_of_light
rhea 3 6 @earth !sage #titan,mother
oceanus 4 7 @water !celestial #titan,sea
thanatos 6 9 @dark !reaper #death ~the_gentle_death {w=scythe;ac=wings}
hypnos 5 8 @spirit !mage #sleep ~the_lord_of_sleep
morpheus 7 8 @spirit !mage #dream ~the_shaper_of_dreams
pan 6 6 @nature !bard #wild,music ~the_wild_piper {hw=horns}
iris 5 7 @light,water !bard #rainbow,messenger ~the_rainbow_messenger
tyche 3 6 @spirit !trickster #luck
nereus 2 6 @water !sage #sea
triton 5 8 @water !warlord #sea,trident ~herald_of_the_sea
erebus 5 9 @dark !mage #darkness ~primordial_darkness
tartarus 5 9 @dark,fire !reaper #underworld ~the_deepest_pit
chronos 8 9 @void !sage #time ~the_father_of_time
olympus 7 8 @light,wind !celestial #mountain,home ~the_seat_of_the_gods
asclepius 3 6 @light,nature !sage #healing,snake
eris 5 8 @void !trickster #chaos,discord ~goddess_of_discord
hebe 2 5 @light !bard #youth
psyche 5 7 @spirit !sage #soul
`);

export const ROMAN = group({ ...DIVINE, tags: ['divine', 'roman', 'myth'], concept: 'roman god {w}' }, `
juno 6 8 @light !celestial #queen
minerva 6 8 @light,metal !sage #wisdom,owl {w=book}
vulcan 7 8 @fire,metal !artisan #forge ~god_of_the_volcanic_forge {w=hammer}
bacchus 5 7 @nature !bard #wine,party
diana 6 8 @light,nature !ranger #moon,hunt {w=bow}
ceres 4 6 @nature,earth !sage #harvest
vesta 4 6 @fire !sage #hearth
janus 6 8 @void !sage #doors,time,duality ~the_two_faced_god
cupid 7 7 @light !ranger #love,archery {ac=wings;w=bow}
sol 7 8 @light,fire !celestial #sun ~the_unconquered_sun
luna 8 8 @light,spirit !celestial #moon ~the_moon_goddess
aurora 8 9 @light !celestial #dawn,lights ~goddess_of_dawn
fortuna 6 8 @spirit !trickster #luck,wheel ~lady_luck
pax 4 6 @light !monk #peace
victoria 4 7 @light !knight #victory
faunus 3 6 @nature !beast #wild
`);

export const NORSE = group({ ...DIVINE, tags: ['divine', 'norse', 'myth'], concept: 'norse god {w}' }, `
odin 9 9 @wind,spirit !sage #allfather,raven,wisdom ~the_allfather {hw=hat;ac=cape;w=staff;hair=d8d8d8} {hv=wide;fh=full;mk=eyepatch;st=regal}
thor 9 9 @lightning !brawler #thunder,hammer ~god_of_thunder {w=hammer;ac=cape;au=electric;hair=d14b1f;b=broad} {hs=long;hair=e8c062;fh=stubble;o=armor;ac=cape;hw=none;w=hammer;sec=b0161c;pri=5a6a7a;co=mantle;em=circle;wr=bracers;ft=boots;st=heavy;ey=5ab0ff;br=thick;tr=d8dde6;hf=flicker}
loki 9 9 @fire,void !trickster #trickery,shapeshift ~the_trickster_god {hw=horns;ac=cape;pri=2f7d32} {hw=helmet;hv=horned;hs=slick;hair=1a1a1a;co=high;st=sneaky;fh=none} {o=cloak;w=staff}
freya 7 8 @light,nature !summoner #love,war,cats ~lady_of_the_vanir
frigg 5 7 @light !sage #queen,foresight
baldur 6 8 @light !celestial #beauty,light ~the_shining_god {au=halo}
tyr 6 8 @metal !knight #war,law ~the_one_handed_god {w=sword}
heimdall 7 8 @light !knight #guardian,horn ~watcher_of_the_bridge {hw=helmet;o=armor;w=sword}
hel 6 9 @dark,ice !reaper #underworld,death ~queen_of_the_dead
fenrir 8 9 @dark,ice !beast #wolf ~the_world_devouring_wolf {hw=ears;ac=tail;w=claws}
jormungandr 6 9 @water,dark !beast #serpent ~the_world_serpent
sleipnir 5 8 @wind !beast #horse ~the_eight_legged_steed
valkyrie 8 9 @light,wind !knight #warrior,afterlife ~chooser_of_the_slain {hw=helmet;ac=wings;w=sword} {hv=winged;hs=braid;st=heavy}
ymir 5 8 @ice,earth !brawler #giant ~the_first_giant {b=broad}
surtr 5 9 @fire !warlord #giant,fire ~the_fire_giant {au=flames;w=sword}
njord 3 6 @water,wind !sage #sea
freyr 4 7 @nature,light !sage #harvest
idun 3 6 @nature !sage #youth,apple
bragi 3 6 @spirit !bard #poetry
vidar 3 7 @earth !brawler #vengeance
mjolnir 7 9 @lightning,metal !brawler #hammer,weapon ~the_thunder_hammer {w=hammer;au=electric}
yggdrasil 7 9 @nature,spirit !summoner #tree,world ~the_world_tree {hw=leaves;au=leaves}
valhalla 7 9 @light,metal !warlord #afterlife,hall ~the_hall_of_heroes
asgard 7 8 @light !celestial #realm ~realm_of_the_gods
midgard 5 6 @earth !ordinary #realm
muspelheim 3 8 @fire !mage #realm
niflheim 3 8 @ice !mage #realm
bifrost 5 8 @light !celestial #bridge,rainbow
fafnir 4 8 @metal,dark !beast #dragon,gold
`);

export const EGYPTIAN = group({ ...DIVINE, tags: ['divine', 'egyptian', 'myth'], concept: 'egyptian god {w}' }, `
ra 9 9 @light,fire !celestial #sun ~the_sun_god {hw=crown;au=halo}
isis 7 8 @spirit,water !mage #magic,mother ~mistress_of_magic {ac=wings}
osiris 7 9 @nature,dark !reaper #afterlife ~lord_of_the_dead
horus 8 9 @light,wind !celestial #falcon,sky ~the_falcon_god {ac=wings}
anubis 9 9 @dark !reaper #jackal,afterlife ~guide_of_the_dead {hw=ears;w=staff} {bt=2a2420;hv=wolf;st=regal;ft=sandals}
set 3 7 @earth,fire !warlord #desert,chaos ~lord_of_the_red_desert
seth 4 7 @earth,fire !warlord #desert,chaos
thoth 6 8 @spirit !sage #wisdom,writing,ibis {w=book}
bastet 6 8 @nature,light !beast #cat ~the_cat_goddess {hw=ears;ac=tail}
sekhmet 5 9 @fire !warlord #lion,war ~the_lioness_of_war
ptah 2 6 @earth !artisan #craft
amun 4 8 @wind,light !celestial #hidden
aten 4 8 @light !celestial #sun
hathor 4 7 @light !bard #love,music
sobek 5 8 @water !beast #crocodile
apep 4 9 @dark,void !beast #serpent,chaos ~the_serpent_of_chaos
apophis 5 9 @dark,void !beast #serpent,chaos
geb 2 6 @earth !sage #earth
maat 3 7 @light !sage #truth,balance
khonsu 2 7 @light !celestial #moon
nephthys 3 7 @dark !reaper #mourning
pharaoh 8 9 @light,earth !warlord #king,egypt ~a_god_king_of_the_nile {hw=crown;pri=d4a017} =5
sphinx 8 9 @earth,light !sage #riddle,lion ~the_riddling_sphinx =5
`);

export const HINDU = group({ ...DIVINE, tags: ['divine', 'hindu', 'religion'], concept: 'hindu deity {w}' }, `
shiva 9 9 @void,fire !monk #destroyer,dance ~the_destroyer_who_dances {o=robe;au=flames;w=staff} {bt=5a8ac8;hs=topknot;mk=gem;st=arcane;ft=barefoot}
vishnu 8 9 @light,water !celestial #preserver ~the_preserver
brahma 8 9 @light !celestial #creator ~the_creator
krishna 8 9 @light !bard #flute,love ~the_divine_flautist {bt=4a6ab0;hs=long;st=casual}
rama 7 8 @light !ranger #archery,king {w=bow}
ganesha 8 8 @earth !sage #elephant,wisdom ~remover_of_obstacles
kali 8 9 @dark,fire !reaper #destroyer,time ~the_black_mother {au=flames}
durga 6 9 @fire,light !warlord #warrior ~the_invincible
lakshmi 6 8 @light,metal !sage #wealth,lotus
saraswati 5 8 @light !bard #knowledge,music
indra 7 9 @lightning !warlord #thunder,king ~king_of_heaven {au=electric}
agni 7 9 @fire !mage #fire ~the_sacred_fire {au=flames}
surya 6 8 @light,fire !celestial #sun
varuna 4 7 @water !celestial #sea
hanuman 8 9 @wind !brawler #monkey,strength ~the_monkey_god {ac=tail;w=hammer}
garuda 7 9 @wind,fire !beast #bird ~the_divine_eagle {ac=wings}
parvati 5 8 @nature !sage #mother
yama 6 9 @dark !reaper #death,judge
vayu 4 7 @wind !mage #wind
kama 3 6 @light !bard #love
nataraja 4 8 @fire !monk #dance
avatar 7 8 @spirit,light !celestial #incarnation ~a_living_avatar
`);

export const ASIAN = group({ ...DIVINE, tags: ['divine', 'asian', 'myth'], concept: '{w} of the eastern heavens' }, `
amaterasu 8 9 @light,fire !celestial #sun,japan ~the_sun_goddess {au=halo;o=robe}
susanoo 7 9 @wind,water !warlord #storm,japan ~the_storm_god {w=sword}
tsukuyomi 7 9 @light,dark !mage #moon,japan ~the_moon_god
izanagi 6 8 @light !celestial #creator,japan
izanami 6 8 @dark !reaper #creator,death,japan
raijin 7 9 @lightning !brawler #thunder,japan ~the_thunder_drummer {au=electric}
fujin 6 8 @wind !mage #wind,japan
inari 6 8 @nature !summoner #fox,rice,japan {hw=ears;ac=tail}
hachiman 4 8 @metal !knight #war,japan
bishamon 4 8 @metal !knight #war,japan
benzaiten 3 7 @water !bard #music,japan
kannon 5 8 @light !monk #mercy ~goddess_of_mercy
guanyin 6 8 @light,water !monk #mercy ~the_bodhisattva_of_mercy
nuwa 5 8 @earth !summoner #creator,serpent
fuxi 3 7 @light !sage #creator
pangu 5 8 @earth !brawler #creator,giant
shennong 3 6 @nature !sage #medicine
jade 2 6 @nature !sage #emperor
`);

export const AMERICAS = group({ ...DIVINE, tags: ['divine', 'myth'], concept: 'ancient god {w}' }, `
quetzalcoatl 8 9 @wind,light !celestial #serpent,feathers,aztec ~the_feathered_serpent {ac=wings}
tezcatlipoca 5 9 @dark !trickster #jaguar,mirror,aztec ~the_smoking_mirror
huitzilopochtli 4 9 @fire,light !warlord #sun,war,aztec
tlaloc 5 8 @water,lightning !mage #rain,aztec
kukulkan 6 9 @wind !celestial #serpent,maya
xolotl 3 7 @fire,dark !beast #dog,aztec
itzamna 2 7 @light !sage #maya
inti 4 8 @light,fire !celestial #sun,inca
viracocha 3 8 @light !celestial #creator,inca
pachamama 5 7 @earth,nature !summoner #mother,inca
wakan 2 6 @spirit !sage #spirit
manitou 4 7 @spirit !summoner #spirit
`);

export const CELTIC = group({ ...DIVINE, tags: ['divine', 'celtic', 'myth'], concept: 'celtic god {w}' }, `
dagda 4 7 @earth !brawler #club,father
morrigan 6 9 @dark !reaper #crow,war ~the_phantom_queen {o=cloak}
lugh 5 8 @light,lightning !knight #spear,craft
brigid 4 7 @fire !artisan #forge,poetry
cernunnos 5 8 @nature !beast #horns,forest ~the_horned_one {hw=horns}
danu 3 7 @water,nature !sage #mother
epona 3 6 @nature !beast #horse
nuada 3 7 @metal !knight #king,sword
manannan 3 7 @water !sage #sea
`);

export const NEAR_EAST = group({ ...DIVINE, tags: ['divine', 'myth', 'ancient'], concept: 'ancient deity {w}' }, `
marduk 6 9 @lightning,light !warlord #king,dragon,babylon ~slayer_of_tiamat
tiamat 7 9 @water,void !beast #dragon,chaos,babylon ~the_primordial_sea_dragon
ishtar 6 9 @light,fire !bard #love,war,babylon
inanna 5 8 @light !bard #love,war,sumer
enlil 3 8 @wind !celestial #storm,sumer
enki 3 8 @water !sage #wisdom,sumer
anu 3 8 @light !celestial #sky,sumer
baal 6 9 @lightning,fire !warlord #storm,king
moloch 5 9 @fire,dark !reaper #sacrifice
dagon 5 8 @water,dark !beast #fish,deep
ahriman 4 9 @dark !reaper #evil,persia
mithras 4 8 @light !knight #sun,bull
perun 5 8 @lightning !brawler #thunder,slavic {w=hammer}
veles 4 8 @earth,dark !trickster #underworld,slavic
svarog 3 8 @fire,metal !artisan #forge,slavic
morana 4 8 @ice,dark !reaper #winter,death,slavic
dazbog 2 7 @light !celestial #sun,slavic
`);

/** Abrahamic & world religion figures, angels and demons. */
export const RELIGION = group({ tier: 2, c: [62, 97], a: [70, 97], arch: 'celestial', tags: ['divine', 'religion'], concept: 'holy {w}' }, `
jesus 97 96 99 @light !celestial #messiah,holy,christ ~the_son_of_man {hw=halo;o=robe;au=halo;hair=5a3a22;pri=f2efe6} =1 {hs=long;fh=full;ft=sandals;st=regal;co=v}
christ 92 94 98 @light !celestial #messiah,holy ~the_anointed_one {hw=halo;o=robe;au=halo} =1
allah 97 97 100 @light !celestial #god,holy,islam ~the_one_god {au=halo;o=robe;glow=e9f5db} =1
yahweh 90 94 100 @light !celestial #god,holy ~i_am_that_i_am {au=halo;o=robe} =1
jehovah 88 92 100 @light !celestial #god,holy {au=halo;o=robe} =1
elohim 80 88 99 @light !celestial #god,holy {au=halo} =1
adonai 70 84 98 @light !celestial #god,holy {au=halo} =1
messiah 86 90 96 @light !celestial #holy,savior ~the_promised_one {hw=halo;au=halo;o=robe} =1
buddha 94 94 96 @light,spirit !monk #enlightened,peace ~the_awakened_one {o=robe;au=halo;b=broad;hs=0} {hs=topknot;mk=gem;ft=barefoot;st=arcane}
bodhisattva 66 84 90 @light !monk #enlightened {o=robe;au=halo}
moses 90 90 92 @water,light !sage #prophet,staff ~parter_of_the_sea {w=staff;o=robe;hair=e0e0e0} {fh=full;hs=long;ft=sandals}
abraham 84 86 88 @light !sage #prophet,father {o=robe;w=staff}
muhammad 90 92 94 @light !sage #prophet,islam {o=robe}
mohammed 86 90 94 @light !sage #prophet,islam {o=robe}
noah 66 72 72 @water !sage #prophet,ark,flood {o=robe;w=staff}
adam 68 74 72 @nature !ordinary #first,man ~the_first_man
eve 70 76 70 @nature !trickster #first,apple ~the_first_woman
mary 70 78 80 @light !celestial #holy,mother {hw=hood;o=robe;au=halo}
david 64 72 70 @earth !striker #king,sling ~the_giant_slayer {w=ball} {hw=none;ac=none;o=vest;hs=curly;st=athletic;ft=sandals} {co=v;wr=none}
goliath 82 84 74 @earth,metal !brawler #giant ~the_giant {b=broad;o=armor;w=sword}
solomon 82 86 84 @light !sage #king,wisdom {hw=crown;o=robe;w=book}
samson 80 84 76 @earth !brawler #strength,hair {b=broad;w=fists}
elijah 72 82 82 @fire !sage #prophet,chariot
isaiah 60 76 76 @light !sage #prophet
jonah 56 66 58 @water !ordinary #prophet,whale
judas 82 86 70 @dark,metal !trickster #betrayer,silver ~the_betrayer
peter 46 60 56 @earth !ordinary #saint,keys
lazarus 74 82 76 @light,dark !reaper #resurrection ~the_one_who_rose
gabriel 76 84 88 @light !celestial #angel,messenger ~herald_of_heaven {ac=wings;au=halo;hw=halo}
michael 56 70 82 @light,fire !knight #angel,warrior {ac=wings;w=sword;au=halo} {hs=waves;st=heavy}
raphael 70 80 84 @light,nature !sage #angel,healer {ac=wings;au=halo}
uriel 76 86 88 @fire,light !knight #angel,fire {ac=wings;w=sword;au=flames}
metatron 80 90 94 @light !celestial #angel,voice {ac=wings;au=halo}
azrael 82 90 92 @dark,light !reaper #angel,death ~the_angel_of_death {ac=wings;w=scythe}
seraph 80 88 88 @light,fire !celestial #angel ~a_six_winged_seraph {ac=wings;au=halo}
seraphim 78 88 88 @light,fire !celestial #angel {ac=wings;au=halo}
cherub 72 76 76 @light !bard #angel {ac=wings;au=halo}
archangel 84 92 92 @light !knight #angel ~an_archangel {ac=wings;w=sword;au=halo}
angel 92 90 84 @light !celestial #angel,holy ~a_guardian_angel =5 {ac=wings;au=halo;hw=halo;o=robe} {hs=waves;st=regal;ft=sandals}
lucifer 94 96 96 @light,dark !celestial #fallen,angel,devil ~the_light_bringer_who_fell {ac=wings;hw=horns;au=flames}
satan 94 96 96 @fire,dark !reaper #devil,infernal ~the_adversary {hw=horns;ac=tail;au=flames;pri=8b0000}
devil 90 92 88 @fire,dark !trickster #devil,infernal ~a_horned_devil =3 {hw=horns;ac=tail;au=flames}
demon 90 92 82 @dark,fire !reaper #demon,infernal ~a_demon_unchained =5 {hw=horns;au=shadow} {hv=curled;mk=tattoo;ey=b0161c;st=swagger}
beelzebub 82 90 90 @dark,nature !summoner #demon,flies ~lord_of_the_flies {hw=horns}
belial 70 86 88 @dark !trickster #demon {hw=horns}
azazel 76 88 88 @dark,fire !warlord #demon,fallen {hw=horns;ac=wings}
samael 70 86 88 @dark !reaper #angel,death {ac=wings}
abaddon 76 90 90 @dark,void !reaper #demon,destroyer {hw=horns;ac=wings}
mammon 70 82 82 @metal,dark !trickster #demon,greed,gold
asmodeus 74 88 88 @fire,dark !trickster #demon,lust {hw=horns}
leviathan 86 92 90 @water,dark !beast #sea,serpent,demon ~the_great_sea_serpent {ac=tail}
behemoth 82 90 88 @earth !brawler #beast,giant ~the_unstoppable_behemoth {b=broad}
baphomet 70 88 86 @dark !mage #occult,goat {hw=horns}
lilith 84 90 88 @dark !trickster #demon,night ~the_first_rebel {ac=wings}
mephisto 76 88 86 @fire,dark !trickster #demon,deal {hw=horns}
mephistopheles 66 86 86 @fire,dark !trickster #demon,deal {hw=horns}
diablo 84 90 88 @fire,dark !reaper #devil ~lord_of_terror {hw=horns;au=flames}
saint 76 80 74 @light !sage #holy ~a_wandering_saint =5 {hw=halo;o=robe}
prophet 80 84 82 @light !sage #prophet ~a_prophet_of_the_end =3 {o=robe;w=staff}
pope 76 80 72 @light !sage #holy,church {hw=crown;o=robe;w=staff} =5
priest 72 70 52 @light !sage #holy,church {o=robe;w=book} =7
monk 82 80 60 @spirit !monk #monk,temple {o=gi;hs=0} =5
nun 64 64 44 @light !sage #holy,church {hw=hood;o=robe} =7
templar 80 84 66 @light,metal !knight #holy,knight,crusade {o=armor;hw=helmet;w=sword} =5
crusader 78 82 64 @light,metal !knight #holy,knight {o=armor;hw=helmet;w=sword} =5
zoroaster 66 82 82 @fire,light !sage #prophet,fire
confucius 80 84 76 @light !sage #philosopher,china {o=robe;w=book}
laozi 66 82 80 @wind,spirit !monk #tao {o=robe}
nirvana 82 86 90 @light,spirit !monk #enlightened ~beyond_suffering =1
zen 80 80 70 @spirit !monk #calm {o=gi} =3
tao 72 82 82 @spirit,wind !monk #balance ~the_way =3
chakra 74 80 72 @spirit !monk #energy =3
mantra 66 74 62 @spirit !monk #chant =5
dharma 66 80 80 @light !monk #law =3
samsara 62 80 84 @spirit !monk #rebirth =3
genie 82 84 76 @spirit,wind !summoner #wish,lamp ~a_genie_of_three_wishes =5 {ac=necklace}
djinn 80 88 80 @fire,wind !summoner #wish,fire =5 {au=flames}
jinn 72 84 78 @fire,wind !summoner #wish =5
ifrit 76 88 78 @fire !brawler #fire,djinn =5 {au=flames}
golem 80 82 66 @earth !brawler #clay,construct ~an_awakened_golem =5 {b=broad} {hs=bald;st=heavy;fh=none}
kabbalah 54 80 80 @light,spirit !mage #mystic =3
grail 80 88 90 @light !knight #holy,artifact ~the_holy_grail =3
excalibur 86 92 82 @light,metal !knight #sword,artifact,arthur ~the_sword_in_the_stone =3 {w=sword;au=halo}
ark 72 80 82 @light,metal !sage #holy,artifact =3
halo 80 84 72 @light !celestial #holy,ring =5 {hw=halo;au=halo}
`);
