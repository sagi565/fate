// Elements, forces of nature, weather, terrain, gems and materials.
import { group } from './dsl';

export const ELEMENTS = group({ tier: 4, c: [55, 93], a: [55, 90], arch: 'mage', tags: ['element'], concept: 'living {w}' }, `
fire 93 85 72 @fire !mage #fire,flame ~a_living_flame {au=flames;pri=e4572e;glow=ffb347} {hs=flare;hf=flicker;ht=ffd166;ey=ff8a3a;em=flame;st=arcane}
flame 88 86 70 @fire !mage #fire ~an_undying_flame {au=flames}
blaze 84 86 70 @fire !striker #fire,speed ~a_wild_blaze {au=flames}
inferno 84 90 76 @fire !mage #fire,hell ~a_roaring_inferno {au=flames}
ember 82 84 62 @fire !mage #fire,spark ~a_glowing_ember {au=sparks}
ash 78 80 58 @fire,dark !reaper #fire,ash ~drifting_ash {au=motes}
cinder 70 76 58 @fire,dark !mage #fire ~a_smouldering_cinder
pyre 66 78 64 @fire !reaper #fire,funeral ~a_funeral_pyre
spark 80 80 58 @lightning,fire !striker #spark ~a_bright_spark {au=sparks}
heat 60 60 52 @fire !brawler #fire
magma 80 86 74 @fire,earth !brawler #fire,earth,lava ~molten_magma {au=flames}
lava 80 84 72 @fire,earth !brawler #fire,lava ~flowing_lava {au=flames}
volcano 82 86 78 @fire,earth !brawler #fire,mountain ~a_waking_volcano {b=broad;au=flames}
sulfur 54 70 56 @fire,earth !mage #fire,alchemy
pyro 70 78 62 @fire !mage #fire ~a_pyromaniac
water 92 82 72 @water !mage #water ~living_water {au=motes;pri=2a7fbf}
ocean 90 88 78 @water !summoner #sea,water ~the_endless_ocean
sea 86 84 74 @water !pirate #sea,water ~the_restless_sea
wave 82 80 64 @water !striker #sea,water ~a_breaking_wave
tide 80 82 66 @water !mage #sea,moon ~the_turning_tide
tsunami 80 88 78 @water !brawler #sea,disaster ~a_world_drowning_tsunami
rain 84 80 60 @water !bard #rain,weather ~a_gentle_rain
river 80 76 60 @water,nature !monk #river ~a_wandering_river
lake 70 66 54 @water !sage #lake
flood 70 76 66 @water !mage #disaster
torrent 70 78 64 @water !striker #river
abyssal 54 76 66 @water,dark !reaper #deep
deep 66 74 62 @water,dark !summoner #deep
ice 92 86 72 @ice !mage #ice,cold ~living_ice {au=frost;pri=7fd1e8} {hs=hime;hf=glow;ht=e8f6ff;ey=8fd8ff;em=star;st=arcane}
frost 88 86 68 @ice !mage #ice,cold ~creeping_frost {au=frost}
snow 86 82 60 @ice !bard #snow,winter ~first_snow {au=frost}
blizzard 82 86 72 @ice,wind !mage #snow,storm ~a_howling_blizzard {au=frost}
glacier 78 82 72 @ice,earth !brawler #ice ~an_ancient_glacier {b=broad}
hail 66 70 58 @ice !striker #ice,weather
winter 86 86 70 @ice !knight #winter,season ~winter_is_coming {au=frost}
freeze 70 74 64 @ice !mage #ice
icicle 62 70 54 @ice !striker #ice
permafrost 50 72 64 @ice,earth !brawler #ice
snowflake 70 72 48 @ice !bard #snow
earth 90 84 78 @earth !brawler #earth,ground ~the_living_earth {b=broad}
stone 84 76 64 @earth !brawler #earth,stone ~unmoving_stone {b=broad}
rock 82 74 62 @earth !brawler #earth,stone ~solid_rock {b=broad}
mountain 84 82 72 @earth !monk #earth,mountain ~an_unmoving_mountain {b=broad}
boulder 64 66 56 @earth !brawler #stone
quake 76 82 72 @earth !brawler #earthquake ~a_rolling_quake
earthquake 74 82 76 @earth !brawler #earthquake
sand 76 72 56 @earth !trickster #desert,sand ~shifting_sand
dust 70 72 50 @earth,wind !trickster #dust ~drifting_dust
desert 78 78 64 @earth,fire !ranger #desert ~the_endless_desert
dune 70 74 58 @earth,wind !ranger #desert
mud 54 50 36 @earth,water !ordinary #mud
clay 60 58 42 @earth !artisan #clay
soil 56 54 42 @earth,nature !sage #earth
canyon 64 70 56 @earth !ranger #earth
cliff 60 64 50 @earth !ranger #earth
cave 64 66 50 @earth,dark !beast #cave
wind 90 86 72 @wind !mage #wind,air ~the_free_wind {au=motes}
gale 74 80 66 @wind !striker #wind
gust 66 70 56 @wind !striker #wind
breeze 74 72 52 @wind !bard #wind ~a_soft_breeze
tornado 82 88 76 @wind !brawler #wind,storm ~a_spinning_tornado
hurricane 82 88 78 @wind,water !brawler #wind,storm ~a_raging_hurricane
typhoon 78 86 76 @wind,water !brawler #wind,storm
cyclone 76 84 74 @wind !brawler #wind,storm
zephyr 76 84 64 @wind !striker #wind,west ~the_west_wind
air 82 76 68 @wind !monk #wind,air
thunder 92 90 76 @lightning !brawler #thunder,storm ~rolling_thunder {au=electric;pri=f5d000} {hs=spiky;hf=flicker;em=bolt;ey=f2c230;st=martial}
lightning 92 90 78 @lightning !striker #lightning,speed ~a_bolt_of_lightning {au=electric}
bolt 80 82 68 @lightning !striker #lightning,speed ~a_lightning_bolt {au=electric}
volt 74 78 64 @lightning !striker #electric {au=electric}
static 62 66 54 @lightning !trickster #electric
plasma 76 84 76 @lightning,fire !mage #energy
thunderbolt 80 86 76 @lightning !striker #lightning {au=electric}
radiance 78 86 76 @light !celestial #light ~blinding_radiance {au=halo}
prism 72 80 66 @light !mage #light,rainbow
rainbow 82 80 58 @light,water !bard #rainbow,colors ~the_rainbow
dark 88 88 74 @dark !mage #dark ~the_dark {o=cloak;au=shadow}
gloom 72 80 64 @dark !reaper #dark
umbral 54 78 66 @dark !ninja #shadow
shade 74 80 64 @dark !ninja #shadow,ghost ~a_lingering_shade
metal 82 76 70 @metal !artisan #metal
iron 88 80 68 @metal !knight #iron,metal ~unbending_iron {o=armor}
steel 88 82 70 @metal !knight #steel,metal ~tempered_steel {o=armor;w=sword}
gold 90 86 70 @metal,light !warlord #gold,wealth ~living_gold {pri=d4af37;glow=ffe680}
golden 72 80 60 @metal,light !warlord #gold
silver 86 82 64 @metal,light !knight #silver ~moonlit_silver {pri=c0c0c0}
bronze 74 72 58 @metal !knight #bronze
copper 70 66 54 @metal !artisan #copper
titanium 74 78 66 @metal !knight #metal
chrome 70 76 60 @metal !striker #metal
platinum 72 78 62 @metal,light !warlord #metal,wealth
cobalt 66 74 60 @metal,water !artisan #metal,blue
mithril 72 86 72 @metal,light !knight #metal,fantasy
adamant 66 82 70 @metal !knight #metal,unbreakable
adamantium 64 82 72 @metal !brawler #metal,unbreakable
tungsten 54 66 58 @metal !artisan #metal
nickel 46 50 38 @metal !ordinary #metal,coin
rust 64 70 52 @metal,earth !reaper #decay
nature 84 80 72 @nature !summoner #nature,growth ~the_wild_itself {au=leaves;hw=leaves}
wood 74 68 56 @nature !artisan #wood,tree
thorn 80 82 62 @nature,dark !ranger #thorn,plant ~a_crown_of_thorns
spirit 86 86 80 @spirit !summoner #spirit,soul ~a_wandering_spirit {au=motes}
poison 82 86 66 @nature,dark !trickster #poison ~a_drop_of_poison
venom 86 88 68 @nature,dark !trickster #poison,snake ~living_venom
toxin 72 80 62 @nature,dark !trickster #poison
toxic 70 78 60 @nature,dark !trickster #poison
acid 74 80 64 @nature,water !trickster #poison,acid
crystal 84 86 66 @light,ice !mage #crystal,gem ~a_singing_crystal {au=sparks}
diamond 88 86 68 @light,ice !knight #gem,diamond ~an_unbreakable_diamond {au=sparks}
ruby 84 84 60 @fire !bard #gem,red ~a_blood_red_ruby {pri=c2185b}
sapphire 82 84 62 @water !mage #gem,blue ~a_deep_sapphire {pri=1e4fa3}
emerald 84 84 62 @nature !summoner #gem,green ~an_emerald_heart {pri=1f9d55}
obsidian 80 86 66 @dark,earth !reaper #gem,volcanic ~black_obsidian {pri=1f1b2e}
quartz 68 72 54 @earth,light !artisan #gem
amber 80 80 58 @fire,nature !bard #gem,amber ~a_heart_of_amber {pri=e8a23a}
jade 80 82 60 @nature !monk #gem,jade ~carved_jade {pri=3aa776}
pearl 80 80 56 @water,light !bard #gem,sea ~a_black_pearl
onyx 78 84 60 @dark !ninja #gem ~polished_onyx
topaz 70 74 56 @light !bard #gem
opal 72 76 56 @light,water !bard #gem
garnet 66 70 54 @fire !bard #gem
amethyst 74 80 58 @spirit !mage #gem,purple {pri=8e44ad}
gem 72 74 52 @light !artisan #gem
jewel 74 76 52 @light !bard #gem
mist 82 84 62 @water,spirit !ninja #mist,fog ~a_drifting_mist {au=motes}
fog 72 74 56 @water !ninja #fog
cloud 82 78 60 @wind,water !monk #cloud,sky ~a_drifting_cloud
steam 70 72 58 @water,fire !artisan #steam
vapor 62 70 56 @water !trickster #steam
haze 64 72 54 @wind !trickster #fog
aether 72 86 80 @spirit,light !mage #aether,heaven ~the_upper_air =3
ether 66 80 74 @spirit !mage #aether =3
magnet 64 70 60 @metal,lightning !artisan #magnet
atom 72 76 70 @lightning !mage #science
nuclear 68 80 78 @fire,lightning !mage #science,explosion
radiation 64 76 72 @lightning,void !mage #science
laser 74 80 68 @light !ranger #light,tech {w=bow}
neon 74 80 58 @lightning,light !striker #city,light
pixel 66 70 50 @light !artisan #digital,game
glitch 70 78 56 @void,lightning !trickster #digital,error ~a_glitch_in_the_world
cyber 66 74 58 @lightning,metal !artisan #digital,tech
digital 54 62 50 @lightning !artisan #digital
binary 58 70 58 @void !sage #digital
data 54 58 50 @lightning !sage #digital
code 64 66 54 @void !sage #digital
virus 70 80 62 @nature,void !trickster #disease,digital
`);

/** Terrain & landscape features (lower power, still evocative). */
export const TERRAIN = group({ tier: 7, c: [46, 86], a: [40, 82], arch: 'ranger', tags: ['place'], concept: 'spirit of the {w}' }, `
forest 8 7 @nature !ranger #forest,tree
jungle 7 7 @nature !beast #jungle,wild
woods 6 6 @nature !ranger #forest
grove 5 6 @nature !summoner #forest,sacred
swamp 5 6 @water,nature !trickster #swamp
marsh 4 5 @water,nature !ranger #swamp
valley 6 5 @earth,nature !ranger #valley
meadow 5 5 @nature !bard #field,flowers
field 5 3 @nature !ordinary #field
island 6 6 @water !pirate #island,sea
volcanic 4 6 @fire,earth !brawler #fire
tundra 5 6 @ice !ranger #ice
peak 6 6 @earth,wind !monk #mountain
summit 6 6 @earth,wind !monk #mountain
glade 4 6 @nature !summoner #forest
oasis 6 7 @water,nature !sage #desert,water
abyssos 1 4 @dark !reaper #deep
crater 5 6 @earth,fire !brawler #impact
reef 5 5 @water !beast #sea
lagoon 5 6 @water !bard #sea
waterfall 7 7 @water !monk #river
cascade 5 6 @water !striker #river
spring 6 5 @water,nature !sage #season,water
summer 7 6 @fire,light !bard #season,sun
autumn 7 7 @nature,fire !bard #season,leaves {au=leaves}
fall 5 4 @nature !ordinary #season
harvest 6 6 @nature,earth !chef #season,farm
wild 8 8 @nature !beast #wild ~the_untamed_wild
wilderness 6 7 @nature !ranger #wild
frontier 5 6 @earth !ranger #journey
wasteland 6 7 @earth,dark !warlord #ruin
underworld 7 9 @dark !reaper #underworld,death =3
netherworld 4 8 @dark !reaper #underworld =3
nether 6 8 @dark !reaper #underworld =4
`);
