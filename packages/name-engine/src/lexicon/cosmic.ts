// Cosmic absolutes, primal forces, celestial bodies, emotions & virtues.
import { group } from './dsl';

/** T1 — cosmic / absolute concepts. Explicit C A P. */
export const COSMIC = group({ tier: 1, c: [70, 99], a: [70, 99], arch: 'celestial', tags: ['cosmic'], concept: 'the {w} itself' }, `
god 99 98 100 @light,void !celestial #divine,creator,holy ~the_one_above_all {hw=halo;o=robe;au=halo;w=staff;glow=fff3b0} {hs=long;hair=f2f2f2;fh=full;ft=sandals;st=regal;em=star;hf=glow}
death 96 96 97 @dark,void !reaper #death,end,soul ~death_itself {hw=hood;o=cloak;w=scythe;au=shadow} {bt=ece4d0;hs=bald;ey=b0161c}
time 92 92 98 @void,spirit !sage #time,clock ~keeper_of_time {o=robe;w=staff;au=motes}
void 92 93 97 @void,dark !mage #nothing,abyss ~the_hungry_void {o=cloak;au=shadow}
infinity 90 91 99 @void,light !celestial #infinite ~endless_infinity {au=motes}
eternity 88 89 97 @light,void !celestial #infinite,time ~eternity_unbroken
fate 90 90 96 @spirit,void !sage #destiny,thread ~the_thread_of_fate {o=robe;au=motes}
destiny 86 86 95 @spirit,light !sage #destiny,thread ~written_destiny
life 90 88 95 @nature,light !sage #life,growth,healing ~the_spark_of_life {au=leaves}
creation 82 86 97 @light,nature !celestial #creator ~the_first_creation
oblivion 84 90 95 @void,dark !reaper #nothing,end ~sweet_oblivion
genesis 84 88 96 @light !celestial #creator,beginning ~the_first_day
apocalypse 84 90 94 @fire,dark !reaper #end,doom ~the_last_day
armageddon 80 88 94 @fire,dark !warlord #end,war,doom ~the_final_war
ragnarok 84 92 95 @fire,ice !warlord #norse,end,doom ~twilight_of_the_gods
universe 86 88 99 @void,light !celestial #space,stars ~all_that_is
cosmos 86 90 98 @void,light !celestial #space,stars ~the_ordered_cosmos
existence 70 74 95 @spirit !sage #being ~raw_existence
nothing 72 78 92 @void !trickster #nothing ~nothing_at_all
omega 86 90 92 @void,light !celestial #end,greek ~the_last_letter
alpha 86 86 88 @light !warlord #beginning,leader,greek ~the_first_and_foremost
soul 88 88 90 @spirit !summoner #soul,spirit ~a_naked_soul {au=motes}
karma 82 82 88 @spirit !monk #balance ~the_wheel_of_karma {o=gi;au=motes}
reality 72 76 94 @void !sage #truth ~the_fabric_of_reality
truth 80 80 88 @light !sage #truth,wisdom ~naked_truth
heaven 90 92 95 @light !celestial #divine,holy,sky ~the_gates_of_heaven {hw=halo;o=robe;au=halo;ac=wings}
hell 88 92 94 @fire,dark !reaper #infernal,demon ~the_burning_pit {hw=horns;au=flames}
paradise 80 84 90 @light,nature !celestial #holy ~lost_paradise
dream 84 82 85 @spirit !sage #sleep,mind ~a_waking_dream =3 {au=motes}
nightmare 84 90 88 @dark,spirit !trickster #fear,sleep ~a_living_nightmare =3 {au=shadow}
entropy 72 84 94 @void !mage #decay ~the_slow_unmaking
singularity 70 84 97 @void !mage #space ~a_point_of_infinite_weight
divinity 78 88 96 @light !celestial #divine,holy ~pure_divinity {hw=halo;au=halo}
deity 78 86 96 @light !celestial #divine ~a_nameless_deity {hw=halo;au=halo}
almighty 76 88 98 @light !celestial #divine ~the_almighty {hw=halo;au=halo}
creator 80 86 98 @light !celestial #creator,divine ~maker_of_worlds
absolute 72 84 96 @void,light !celestial #infinite ~the_absolute
eden 84 86 88 @nature,light !celestial #holy,garden ~the_first_garden {hw=leaves}
abyss 88 92 88 @dark,void !reaper #abyss,deep ~the_bottomless_abyss =3
zero 82 84 80 @void,ice !ninja #nothing,number ~absolute_zero =3
nexus 70 80 86 @void !summoner #portal ~the_nexus_of_worlds =2
`);

/** T3 — primal forces. */
export const PRIMAL = group({ tier: 3, c: [60, 92], a: [66, 94], arch: 'mage', tags: ['primal'], concept: 'primal {w}' }, `
shadow 92 92 82 @dark !ninja #shadow,stealth ~a_living_shadow {hw=hood;o=cloak;ac=mask;au=shadow} {hs=shaggy;bt=4a4458;ey=b070ff;st=sneaky;fh=none;mk=none}
chaos 92 93 88 @void,fire !trickster #chaos,disorder ~raw_chaos {au=sparks}
storm 92 92 84 @lightning,wind !mage #storm,weather ~the_storm_incarnate {au=electric}
tempest 86 90 84 @wind,lightning !mage #storm,sea ~a_roaring_tempest {au=electric}
doom 86 90 86 @dark,fire !warlord #doom,end ~certain_doom {o=armor;hw=helmet}
ruin 76 82 80 @dark,earth !reaper #ruin,decay ~bringer_of_ruin
wrath 84 88 82 @fire !warlord #sin,anger ~divine_wrath {au=flames}
fury 82 86 80 @fire !brawler #anger ~pure_fury {w=fists;au=flames}
rage 80 84 78 @fire !brawler #anger ~unbound_rage {w=fists;au=flames}
plague 80 86 82 @nature,dark !reaper #disease,decay ~the_walking_plague {ac=mask;o=cloak}
war 88 90 88 @fire,metal !warlord #war,battle ~war_itself {o=armor;hw=helmet;w=sword}
famine 70 80 80 @earth,dark !reaper #hunger,horseman ~gaunt_famine
pestilence 66 80 80 @nature,dark !reaper #disease,horseman ~the_pale_pestilence
conquest 74 82 80 @fire,metal !warlord #war,horseman ~the_white_conqueror
cataclysm 78 88 86 @earth,fire !mage #disaster ~the_world_breaker
calamity 76 86 84 @fire,earth !mage #disaster ~walking_calamity
silence 78 82 76 @void !ninja #quiet,stealth ~deadly_silence {ac=mask}
night 90 90 80 @dark !ninja #night,dark ~the_endless_night {o=cloak;au=shadow}
darkness 90 92 84 @dark !mage #dark ~the_first_darkness {o=cloak;au=shadow}
light 96 94 90 @light !mage #light,radiance,holy ~pure_radiance {o=robe;au=halo;glow=fffbe0} =2
power 78 80 82 @spirit !brawler #power ~raw_power
glory 80 84 78 @light !knight #glory,honor ~undying_glory {o=armor}
honor 78 80 70 @light,metal !knight #honor ~the_honor_bound {o=armor;w=sword}
justice 82 86 80 @light !knight #law,justice ~blind_justice {o=armor;w=sword}
vengeance 82 88 80 @dark,fire !warlord #revenge ~cold_vengeance {o=cloak;w=sword}
revenge 76 82 76 @dark !warlord #revenge ~sworn_revenge
sin 80 86 82 @dark !reaper #sin ~original_sin
blood 86 88 74 @fire,dark !reaper #blood,vampire ~blood_and_iron {au=flames}
bone 72 74 60 @dark,earth !reaper #bone,undead ~bleached_bone
nova 84 86 82 @light,fire !celestial #star,explosion ~a_newborn_star {au=sparks}
legend 82 86 76 @light !knight #legend,hero ~a_living_legend {ac=cape}
myth 80 84 76 @spirit !sage #legend,story ~a_forgotten_myth
magic 86 86 80 @spirit !mage #magic,arcane ~raw_magic {o=robe;w=staff;au=motes}
mana 74 76 72 @spirit !mage #magic,arcane ~flowing_mana
rune 78 82 70 @spirit,earth !mage #magic,arcane,norse ~a_carved_rune
arcane 80 86 80 @spirit !mage #magic,arcane ~arcane_secrets {o=robe;w=book}
spell 72 76 68 @spirit !mage #magic ~a_whispered_spell {w=book}
curse 80 86 74 @dark !trickster #curse,hex ~an_old_curse
hex 72 80 66 @dark !trickster #curse,hex ~a_witchs_hex
omen 72 82 70 @spirit,dark !sage #prophecy ~a_dark_omen
prophecy 74 84 80 @light,spirit !sage #prophecy ~an_unfulfilled_prophecy
miracle 76 84 82 @light !celestial #holy,miracle ~a_small_miracle {au=halo}
blessing 70 78 74 @light !sage #holy ~a_quiet_blessing
gravity 76 82 80 @void,earth !mage #gravity,space ~the_pull_of_gravity
quantum 70 80 82 @void,lightning !mage #science ~quantum_uncertainty
energy 72 74 74 @lightning !mage #energy ~pure_energy
force 74 78 78 @wind,spirit !monk #force ~an_unseen_force
echo 76 80 60 @wind,spirit !bard #sound ~an_echo_that_never_fades
mirage 72 80 62 @fire,light !trickster #illusion ~a_desert_mirage
illusion 70 80 66 @spirit !trickster #illusion ~a_perfect_illusion
phantasm 64 80 66 @spirit !trickster #illusion,ghost ~a_phantasm
order 72 76 80 @light,metal !knight #law ~iron_order
balance 72 76 78 @spirit !monk #balance ~perfect_balance {o=gi}
harmony 74 78 70 @spirit,nature !bard #music,peace ~sweet_harmony
peace 76 76 66 @light !monk #peace ~hard_won_peace
`);

/** Celestial bodies, sky phenomena and the zodiac. */
export const CELESTIAL = group({ tier: 4, c: [55, 90], a: [65, 90], arch: 'celestial', tags: ['celestial', 'sky'], concept: 'the {w} above' }, `
sun 95 92 90 @light,fire !celestial #sun,day ~the_burning_sun =2 {au=halo;pri=ffb703;glow=ffe066} {hs=flare;hf=glow;ht=ffe066}
moon 94 92 85 @light,spirit !celestial #moon,night ~the_silver_moon =2 {au=motes;pri=c9d6ea;glow=e8f0ff} {hs=hime;hf=glow}
star 92 90 84 @light !celestial #star,night ~a_falling_star =3 {au=sparks}
comet 84 86 76 @light,ice !striker #star,speed ~a_blazing_comet
meteor 84 86 78 @fire,earth !striker #star,impact ~a_meteor_strike
galaxy 86 90 92 @void,light !celestial #space,stars ~a_spiral_galaxy =2
nebula 80 86 88 @void,light !mage #space,stars ~a_cradle_of_stars =2
supernova 82 90 92 @light,fire !celestial #star,explosion ~a_dying_star =2
quasar 72 84 90 @light,void !mage #space ~a_quasar =2
pulsar 70 82 86 @lightning,void !mage #space ~a_spinning_pulsar =3
planet 76 78 80 @earth !celestial #space ~a_wandering_planet =3
asteroid 70 74 70 @earth !striker #space,impact ~a_drifting_asteroid
sky 86 84 78 @wind,light !celestial #sky ~the_open_sky
aurora 86 90 76 @light,ice !bard #sky,lights ~the_northern_lights
zenith 76 84 74 @light !celestial #peak ~the_zenith
horizon 76 80 66 @light,wind !ranger #journey ~the_far_horizon
twilight 84 88 74 @dark,light !mage #dusk ~the_hour_of_twilight
dawn 86 86 74 @light !knight #morning ~the_first_light_of_dawn
dusk 84 86 72 @dark !ninja #evening ~falling_dusk
midnight 86 88 76 @dark !ninja #night ~the_midnight_hour
eclipse 88 92 86 @dark,light !celestial #sun,moon,duality ~the_great_eclipse =3
equinox 74 82 76 @light,dark !sage #balance ~the_equinox
solstice 74 82 76 @light !sage #season ~the_solstice
polaris 70 82 74 @light,ice !ranger #star,guide ~the_guiding_star
sirius 76 84 74 @light !celestial #star,dog ~the_dog_star
vega 72 80 70 @light !celestial #star ~a_bright_star
orion 84 88 76 @light !ranger #star,hunter ~the_hunter_in_the_sky {w=bow}
andromeda 78 86 80 @light,void !celestial #galaxy,greek ~the_chained_princess
pleiades 60 76 70 @light !bard #star ~the_seven_sisters
betelgeuse 64 76 72 @fire !celestial #star ~a_red_giant
rigel 62 76 70 @light !celestial #star ~a_blue_giant
antares 64 78 72 @fire !warlord #star ~the_rival_of_mars
cassiopeia 62 78 70 @light !celestial #star,queen ~the_seated_queen
lyra 62 76 66 @light !bard #star,music ~the_star_lyre
draco 72 84 74 @dark !beast #star,dragon ~the_dragon_star
mercury 80 82 80 @metal,lightning !striker #planet,speed,messenger ~the_swift_planet
venus 84 88 82 @light !bard #planet,love ~the_morning_star =2
mars 86 88 84 @fire !warlord #planet,war ~the_red_planet =2
jupiter 86 88 88 @lightning !celestial #planet,king ~king_of_planets =2
saturn 82 86 84 @earth,void !sage #planet,rings,time ~the_ringed_planet =2
uranus 66 70 76 @ice !celestial #planet ~the_sideways_planet
neptune 82 86 86 @water !celestial #planet,sea ~lord_of_the_deep_blue =2
pluto 78 80 74 @ice,dark !reaper #planet,underworld ~the_lost_planet
zodiac 72 80 72 @spirit !sage #star,fate ~the_wheel_of_the_zodiac
aries 74 80 68 @fire !brawler #zodiac,ram ~the_ram
taurus 70 76 66 @earth !brawler #zodiac,bull ~the_bull
gemini 76 82 68 @wind !trickster #zodiac,twins ~the_twins
leo 80 82 66 @fire !warlord #zodiac,lion ~the_lion
virgo 66 72 62 @nature !sage #zodiac ~the_maiden
libra 68 74 64 @wind !sage #zodiac,balance ~the_scales
scorpio 76 84 68 @dark !ninja #zodiac,scorpion ~the_scorpion
sagittarius 66 76 68 @fire !ranger #zodiac,archer ~the_archer {w=bow}
capricorn 64 72 64 @earth !sage #zodiac,goat ~the_sea_goat
aquarius 70 78 68 @water !mage #zodiac ~the_water_bearer
pisces 66 74 62 @water !bard #zodiac,fish ~the_fishes
constellation 66 78 76 @light !celestial #star ~a_constellation
cosmic 74 82 82 @void,light !celestial #space ~something_cosmic
stellar 72 80 76 @light !celestial #star ~stellar_fire
solar 76 80 78 @light,fire !celestial #sun ~solar_fire
lunar 76 82 74 @light,spirit !celestial #moon ~lunar_grace
astral 76 86 80 @spirit,light !summoner #spirit,space ~an_astral_wanderer
celestial 76 88 86 @light !celestial #divine,sky ~a_celestial_being
eclipsed 50 70 60 @dark !celestial #moon ~something_eclipsed
starfall 70 84 76 @light,fire !striker #star ~a_night_of_starfall
meteorite 64 74 66 @earth,fire !striker #star ~a_fallen_meteorite
`);

/** Emotions, sins, virtues and states of mind. */
export const EMOTIONS = group({ tier: 8, c: [50, 86], a: [50, 86], arch: 'bard', tags: ['emotion'], concept: 'embodied {w}' }, `
love 90 86 74 @light,fire !bard #love,heart ~love_itself =3 {au=sparks}
hate 82 86 72 @dark,fire !warlord #hate ~burning_hate =3
hope 82 80 68 @light !sage #hope ~the_last_hope =4
joy 74 72 48 @light !bard #joy
sorrow 74 80 54 @water,dark !bard #sad ~endless_sorrow
fear 82 86 70 @dark !trickster #fear ~fear_made_flesh =4
anger 72 76 58 @fire !brawler #anger
pride 78 82 62 @fire,light !warlord #sin,lion ~sin_of_pride
envy 74 80 58 @nature,dark !trickster #sin ~green_eyed_envy
greed 76 82 60 @metal,dark !trickster #sin,gold ~bottomless_greed
lust 72 80 56 @fire !bard #sin ~sin_of_lust
gluttony 64 74 54 @earth !chef #sin,food ~sin_of_gluttony
sloth 66 66 46 @earth !ordinary #sin,lazy ~sin_of_sloth
courage 78 80 60 @light,fire !knight #courage ~unshaken_courage
valor 78 84 62 @light,metal !knight #courage ~valor_in_battle {o=armor}
faith 80 82 66 @light !celestial #holy,faith ~unbreakable_faith
despair 74 84 62 @dark,water !reaper #sad ~bottomless_despair
agony 70 80 58 @dark !reaper #pain ~endless_agony
misery 62 72 48 @dark,water !reaper #sad
bliss 70 74 50 @light !bard #joy ~pure_bliss
euphoria 66 76 52 @light !bard #joy
madness 78 86 66 @void,dark !trickster #madness ~divine_madness
insanity 66 80 62 @void !trickster #madness
lunacy 62 78 58 @spirit !trickster #madness,moon
wisdom 82 82 70 @light,spirit !sage #wisdom ~ancient_wisdom {o=robe;w=book}
mind 76 78 68 @spirit !sage #mind ~a_mind_unbound
will 72 76 60 @spirit !monk #will ~iron_will
memory 70 76 60 @spirit !sage #memory ~a_lost_memory
serenity 74 80 58 @water,light !monk #peace ~still_serenity
tranquility 62 72 52 @water !monk #peace
desire 70 76 54 @fire !bard #love
passion 72 78 56 @fire !bard #love
grief 70 78 54 @water,dark !bard #sad
regret 60 70 46 @water !bard #sad
loneliness 56 70 44 @void !bard #sad
solitude 66 78 50 @void,wind !ninja #alone ~deep_solitude
temptation 64 78 54 @fire,dark !trickster #sin
vanity 62 70 46 @light !bard #sin
malice 70 82 60 @dark !trickster #evil
spite 60 72 48 @dark !trickster #evil
cruelty 60 76 52 @dark !warlord #evil
kindness 66 66 46 @light !sage #good
mercy 72 80 60 @light !sage #holy
grace 74 80 58 @light !bard #holy,elegance
patience 58 60 42 @earth !monk #calm
chaotic 50 70 50 @void !trickster #chaos
fearless 66 78 52 @fire !knight #courage
reckless 58 70 48 @fire !brawler #wild
wonder 70 74 52 @light !bard #awe
awe 62 72 50 @light !celestial #awe
`);
