// Adjectives / descriptors, colours, legendary places and foreign-tongue concepts.
import { group } from './dsl';

/** Descriptors (tier 8). Used mostly as modifiers in compound names. */
export const ADJECTIVES = group({ tier: 8, c: [40, 82], a: [30, 78], arch: 'ordinary', tags: ['adj'], pos: 'adj', concept: '{w}' }, `
black 9 8 @dark !ninja #black,dark
white 8 7 @light !celestial #white,pure
red 8 7 @fire !brawler #red
blue 8 6 @water !mage #blue
green 7 5 @nature !ranger #green
yellow 6 4 @light !striker #yellow
purple 6 6 @spirit !mage #purple
pink 6 5 @light !bard #pink
gray 5 4 @metal !ordinary #gray
grey 5 4 @metal !ordinary #gray
crimson 8 8 @fire !warlord #red,blood
scarlet 8 8 @fire !bard #red
azure 7 8 @water,wind !mage #blue,sky
cyan 4 5 @water !mage #blue
indigo 5 7 @spirit !mage #blue
ivory 5 6 @light !bard #white
ebony 6 7 @dark !ninja #black
ashen 5 7 @fire,dark !reaper #gray
pale 5 6 @light,dark !reaper #white,ghost
bright 6 6 @light !celestial #light
shining 5 7 @light !celestial #light
radiant 6 8 @light !celestial #light
brilliant 5 6 @light !sage #light
dim 3 3 @dark !ordinary
dread 7 9 @dark !reaper #fear =6
grim 7 8 @dark !reaper #death
dire 5 7 @dark !beast #danger
sinister 5 8 @dark !trickster #evil
wicked 6 7 @dark !trickster #evil
evil 7 8 @dark !reaper #evil
vile 4 6 @dark !trickster #evil
cursed 6 8 @dark !reaper #curse
haunted 5 7 @spirit,dark !reaper #ghost
holy 8 8 @light !celestial #holy
sacred 7 8 @light !celestial #holy
divine 8 9 @light !celestial #divine =5
blessed 5 6 @light !sage #holy
pure 6 7 @light !sage #pure
silent 8 8 @void !ninja #quiet,stealth
quiet 5 4 @void !ninja #quiet
hidden 6 7 @dark !ninja #hidden
secret 6 7 @dark !trickster #secret
lost 7 7 @void !ranger #lost
lonely 5 6 @void !bard #alone
lone 6 7 @wind !ranger #alone
savage 7 8 @nature,fire !beast #wild
feral 5 7 @nature !beast #wild
fierce 6 7 @fire !brawler #fierce
brave 7 6 @fire,light !knight #courage
bold 6 6 @fire !knight #courage
mighty 7 8 @earth !brawler #strong
strong 7 5 @earth !brawler #strong
great 7 6 @light !warlord #great
grand 6 6 @light !warlord #great
mega 5 5 @lightning !brawler #big
ultra 5 6 @lightning !striker #big
super 7 6 @light !striker #super
hyper 5 6 @lightning !striker #speed
giga 3 5 @lightning !brawler #big
big 6 3 @earth !brawler #big
small 5 2 @none !ordinary #small
tiny 5 4 @none !trickster #small
little 6 3 @none !ordinary #small
huge 5 4 @earth !brawler #big
swift 8 7 @wind !striker #speed
fast 6 4 @wind !striker #speed
quick 6 4 @wind !striker #speed
rapid 5 5 @wind !striker #speed
slow 4 2 @earth !ordinary #slow
sharp 6 6 @metal !ninja #sharp
frozen 7 7 @ice !mage #ice
icy 5 6 @ice !mage #ice
burning 6 7 @fire !mage #fire
blazing 5 7 @fire !striker #fire
fiery 5 6 @fire !mage #fire
molten 5 7 @fire,earth !brawler #fire
stormy 4 5 @lightning !mage #storm
ancient 8 9 @earth,spirit !sage #ancient =6
eternal 8 9 @light,void !celestial #eternal =4
immortal 8 9 @light !celestial #eternal =4
undying 6 8 @dark,light !reaper #eternal
infinite 6 8 @void !celestial #infinite =4
endless 5 7 @void !celestial #infinite
last 6 6 @void !ranger #end
first 6 6 @light !knight #beginning
final 7 7 @void !reaper #end
lucky 7 5 @light !trickster #luck
happy 6 3 @light !bard #joy
sad 5 3 @water !bard #sad
angry 5 4 @fire !brawler #anger
mad 6 5 @void !trickster #madness
crazy 6 5 @void !trickster #madness
insane 5 6 @void !trickster #madness
funny 5 3 @light !trickster #joke
silly 5 3 @light !trickster #joke
cute 6 4 @light !bard #cute
sweet 6 4 @light !bard #sweet
sour 4 3 @nature !trickster #sour
spicy 5 5 @fire !chef #spicy
salty 4 3 @water !trickster #salt
rich 5 4 @metal !trickster #wealth
poor 4 2 @earth !ordinary #poor
young 5 3 @light !ordinary #young
old 5 4 @earth !sage #old
elder 7 8 @earth,spirit !sage #old,wise
wise 6 6 @light !sage #wisdom
clever 5 4 @wind !trickster #clever
smart 5 3 @light !sage #clever
true 6 5 @light !knight #truth
false 4 4 @void !trickster #lie
real 5 3 @none !ordinary #real
fake 4 3 @void !trickster #lie
broken 6 7 @void !reaper #broken
fallen 7 8 @dark !reaper #fallen
risen 5 7 @light !celestial #rebirth
reborn 6 7 @fire,light !celestial #rebirth
hollow 6 8 @void !reaper #empty
empty 4 4 @void !ordinary #empty
deadly 6 7 @dark !reaper #death
dead 6 6 @dark !reaper #death
alive 5 4 @nature !ordinary #life
living 4 4 @nature !ordinary #life
electric 6 6 @lightning !striker #electric
magnetic 4 5 @metal !artisan #magnet
primal 6 8 @nature !beast #primal =6
mortal 5 5 @earth !ordinary #mortal
heavy 5 4 @earth,metal !brawler #heavy
soft 4 2 @none !ordinary #soft
hard 5 3 @earth !brawler #hard
tough 5 4 @earth !brawler #hard
lazy 5 3 @earth !ordinary #lazy
sleepy 5 3 @spirit !ordinary #sleep
hungry 5 3 @earth !chef #hunger
ghostly 4 6 @spirit !trickster #ghost
spooky 5 5 @dark !trickster #ghost
creepy 4 4 @dark !trickster #fear
scary 4 3 @dark !trickster #fear
proud 5 5 @light !warlord #pride
humble 4 4 @earth !monk #humble
gentle 5 5 @light !sage #gentle
kind 5 4 @light !sage #good
cruel 5 7 @dark !warlord #evil
cool 6 4 @ice !striker #cool
hot 6 4 @fire !brawler #fire
warm 5 3 @fire !ordinary #warm
fresh 4 3 @nature !ordinary #fresh
new 5 2 @light !ordinary #new
mysterious 5 7 @dark,spirit !trickster #mystery
strange 5 5 @void !trickster #strange
weird 5 4 @void !trickster #strange
odd 4 4 @void !trickster #strange
legendary 7 8 @light !knight #legend =6
mythic 6 8 @spirit !sage #legend =6
mythical 5 7 @spirit !sage #legend
heroic 5 7 @light !knight #hero
fatal 6 8 @dark !reaper #death
lethal 5 7 @dark !ninja #death
vicious 5 6 @dark !beast #wild
twisted 5 7 @void !trickster #twisted
noir 6 8 @dark !ninja #black
rouge 4 5 @fire !bard #red
`);

/** Legendary & real places that carry myth. */
export const PLACES = group({ tier: 5, c: [50, 88], a: [50, 88], arch: 'sage', tags: ['place', 'myth'], concept: 'the lost realm of {w}' }, `
atlantis 8 9 @water !mage #lost_city,sea
avalon 7 9 @light,nature !sage #arthur,isle
olympia 4 6 @light !striker #games
babylon 7 8 @earth,light !warlord #ancient,city
troy 6 7 @earth,metal !knight #ancient,war
sparta 7 8 @metal !warlord #warrior,greece
rome 7 7 @metal,light !warlord #empire
athens 5 6 @light !sage #greece
egypt 6 7 @earth,light !sage #ancient
persia 5 7 @fire !warlord #ancient
carthage 4 7 @fire !warlord #ancient
camelot 6 8 @light,metal !knight #arthur,castle
elysium 6 9 @light !celestial #afterlife =3
utopia 6 7 @light !sage #ideal
shangrila 4 8 @light !monk #hidden
eldorado 5 8 @metal !pirate #gold
zion 5 7 @light !celestial #holy
jerusalem 5 7 @light !celestial #holy
mecca 4 7 @light !celestial #holy
tokyo 6 6 @lightning !ninja #city,japan
kyoto 4 6 @nature !monk #city,japan
paris 6 6 @light !bard #city,france
london 6 5 @water !ordinary #city
berlin 4 5 @metal !ordinary #city
moscow 4 5 @ice !ordinary #city
venice 5 6 @water !bard #city
vegas 5 5 @light !trickster #city,luck
hollywood 5 5 @light !bard #film
texas 5 5 @fire,earth !ranger #west
alaska 5 6 @ice !ranger #snow
sahara 6 7 @fire,earth !ranger #desert
everest 6 8 @ice,earth !monk #mountain
nile 5 6 @water !sage #river
amazon 7 7 @nature !ranger #jungle
arctic 6 7 @ice !ranger #ice
antarctica 4 6 @ice !ranger #ice
siberia 4 6 @ice !ranger #ice
hawaii 4 5 @water,fire !bard #island
tibet 4 6 @wind !monk #mountain
narnia 5 7 @nature,ice !summoner #fantasy
neverland 5 7 @wind !trickster #fantasy
wonderland 6 7 @void !trickster #fantasy
mordor 6 8 @fire,dark !warlord #fantasy,evil
gotham 5 7 @dark !ninja #city,night
hogwarts 5 7 @spirit !mage #magic,school
wakanda 5 7 @metal !warlord #kingdom
krypton 5 8 @light !celestial #planet
`);

/** Foreign-tongue concepts (C ≈ 0.9 of the English concept, same power). */
export const FOREIGN = group({ tier: 4, c: [55, 88], a: [60, 90], arch: 'mage', tags: ['foreign'], concept: '{w}' }, `
hikari 86 88 88 @light !mage #light,japan %ja ~light_in_a_far_tongue =2
yami 78 86 82 @dark !ninja #dark,japan %ja ~the_darkness_beneath
kage 76 84 80 @dark !ninja #shadow,japan,ninja %ja ~shadow_walker {ac=mask;w=shuriken}
kaze 76 82 70 @wind !ninja #wind,japan %ja
mizu 70 76 70 @water !mage #water,japan %ja
hono 60 72 70 @fire !mage #fire,japan %ja
honoo 60 74 70 @fire !mage #fire,japan %ja
kori 58 70 68 @ice !mage #ice,japan %ja
tsuki 74 82 78 @light,spirit !celestial #moon,japan %ja
hoshi 72 80 76 @light !celestial #star,japan %ja
taiyo 62 76 82 @light,fire !celestial #sun,japan %ja
ryu 82 88 70 @fire,water !beast #dragon,japan %ja =5 {hw=horns;ac=tail}
tora 66 76 54 @fire !beast #tiger,japan %ja =6
kami 80 86 90 @light,spirit !celestial #god,japan %ja =2
akuma 80 88 76 @dark,fire !reaper #demon,japan %ja =5
tenshi 66 80 76 @light !celestial #angel,japan %ja =5
yuki 76 78 60 @ice !bard #snow,japan %ja
sora 80 82 74 @wind,light !celestial #sky,japan %ja
umi 62 72 70 @water !mage #sea,japan %ja
mori 58 66 56 @nature !summoner #forest,japan %ja
hana 72 74 40 @nature !bard #flower,japan %ja =7
kaminari 72 84 76 @lightning !striker #thunder,japan %ja
raikou 60 82 76 @lightning !striker #thunder,japan %ja
inazuma 66 84 76 @lightning !striker #lightning,japan %ja
shi 54 74 90 @dark !reaper #death,japan %ja =1
kuro 70 78 60 @dark !ninja #black,japan %ja =8
shiro 70 76 58 @light !knight #white,japan %ja =8
aka 50 60 50 @fire !brawler #red,japan %ja =8
yoru 64 78 76 @dark !ninja #night,japan %ja =3
asahi 56 70 62 @light !knight #dawn,japan %ja
lux 84 86 86 @light !mage #light,latin %la =2
nox 80 88 80 @dark !mage #night,latin %la =3
umbra 80 88 80 @dark !ninja #shadow,latin %la =3
ignis 82 86 72 @fire !mage #fire,latin %la
aqua 80 76 70 @water !mage #water,latin %la
terra 82 80 76 @earth !brawler #earth,latin %la
ventus 72 80 70 @wind !mage #wind,latin %la
glacies 54 70 70 @ice !mage #ice,latin %la
fulgur 52 74 74 @lightning !striker #lightning,latin %la
mors 70 82 94 @dark !reaper #death,latin %la =1
vita 72 76 90 @nature,light !sage #life,latin %la =1
deus 86 92 98 @light !celestial #god,latin %la =1
tempus 72 82 94 @void !sage #time,latin %la =1
fatum 64 80 94 @spirit !sage #fate,latin %la =1
anima 74 82 80 @spirit !summoner #soul,latin %la =3
astra 76 84 78 @light !celestial #star,latin %la =3
stella 72 78 76 @light !celestial #star,latin %la =3
caelum 62 78 80 @wind,light !celestial #sky,latin %la =3
infernus 60 82 80 @fire !reaper #hell,latin %la =3
rex 78 82 66 @light !warlord #king,latin %la =5
regina 60 72 64 @light !warlord #queen,latin %la =5
imperator 66 84 72 @metal !warlord #emperor,latin %la =5
bellum 56 76 84 @fire,metal !warlord #war,latin %la =3
veritas 66 80 80 @light !sage #truth,latin %la =3
nihil 66 84 90 @void !mage #nothing,latin %la =1
feuer 58 74 70 @fire !mage #fire,german %de
eis 50 66 70 @ice !mage #ice,german %de
blitz 72 80 74 @lightning !striker #lightning,german %de
donner 54 70 74 @lightning !brawler #thunder,german %de
schatten 56 76 78 @dark !ninja #shadow,german %de =3
tod 52 74 92 @dark !reaper #death,german %de =1
licht 58 72 84 @light !mage #light,german %de =2
nacht 58 76 76 @dark !ninja #night,german %de =3
fuego 70 78 70 @fire !mage #fire,spanish %es
agua 58 66 70 @water !mage #water,spanish %es
tierra 56 66 74 @earth !brawler #earth,spanish %es
muerte 70 84 94 @dark !reaper #death,spanish %es =1
luz 68 76 86 @light !mage #light,spanish %es =2
sombra 72 82 80 @dark !ninja #shadow,spanish %es =3
dios 76 86 98 @light !celestial #god,spanish %es =1
estrella 58 72 76 @light !celestial #star,spanish %es =3
lumiere 60 76 84 @light !mage #light,french %fr =2
ombre 56 74 78 @dark !ninja #shadow,french %fr =3
mort 58 76 92 @dark !reaper #death,french %fr =1
feu 50 64 70 @fire !mage #fire,french %fr
ciel 60 74 80 @wind,light !celestial #sky,french %fr =3
etoile 50 70 76 @light !celestial #star,french %fr =3
esh 54 70 70 @fire !mage #fire,hebrew %he
choshech 40 66 80 @dark !mage #darkness,hebrew %he =3
mavet 46 72 92 @dark !reaper #death,hebrew %he =1
shamayim 40 70 90 @light !celestial #heaven,hebrew %he =1
nar 46 62 70 @fire !mage #fire,arabic %ar
noor 66 76 84 @light !mage #light,arabic %ar =2
nur 56 70 84 @light !mage #light,arabic %ar =2
layl 44 66 74 @dark !ninja #night,arabic %ar =3
jannah 54 76 90 @light !celestial #heaven,arabic %ar =1
pyr 52 68 70 @fire !mage #fire,greek %el
phos 50 68 84 @light !mage #light,greek %el =2
skotos 50 76 80 @dark !mage #darkness,greek %el =3
logos 62 80 88 @light !sage #word,greek %el =2
kosmos 60 80 96 @void !celestial #cosmos,greek %el =1
helio 50 66 76 @light !celestial #sun,greek %el =3
ogon 48 64 70 @fire !mage #fire,slavic %ru
smert 52 76 92 @dark !reaper #death,slavic %ru =1
huo 44 60 70 @fire !mage #fire,chinese %zh
shui 44 58 70 @water !mage #water,chinese %zh
lei 44 62 74 @lightning !striker #thunder,chinese %zh
tian 58 74 88 @light !celestial #heaven,chinese %zh =2
yin 72 80 76 @dark !monk #duality,chinese %zh =3
yang 72 80 76 @light !monk #duality,chinese %zh =3
qi 66 76 74 @spirit !monk #energy,chinese %zh =3
`);
