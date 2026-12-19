// Dictionary compounds — real single words / fixed phrases that happen to be built
// from two words. They count as ONE word (no fusion penalty): Moonlight, Firefly...
import { group } from './dsl';

export const COMPOUNDS = group({ kind: 'compound', tier: 7, c: [46, 88], a: [44, 86], arch: 'ordinary', tags: ['compound'], concept: '{w}' }, `
moonlight 84 86 64 @light,spirit !celestial #moon,night ~a_moonlit_wanderer {au=motes;pri=b8c7e0}
sunlight 82 82 66 @light,fire !celestial #sun,light ~living_sunlight {au=halo}
starlight 82 86 66 @light !celestial #star,night ~starlight_made_flesh {au=sparks}
sunshine 80 76 52 @light !bard #sun,joy
sunset 78 80 54 @fire,light !bard #sun,dusk
sunrise 78 80 56 @light !knight #sun,dawn
sunbeam 66 72 52 @light !celestial #sun
moonbeam 66 76 54 @light,spirit !celestial #moon
moonstone 60 74 54 @light !mage #gem,moon
sunstone 52 70 54 @fire !mage #gem,sun
moonshine 66 70 44 @light !trickster #moon,drink
moonwalker 56 70 50 @wind !bard #dance,moon
sunflower 82 78 40 @nature,light !summoner #flower,sun ~a_sunflower_turning_to_the_light {hw=leaves;au=leaves;pri=f6c431}
firefly 82 78 44 @fire,light !trickster #insect,light ~a_drifting_firefly {ac=wings;au=sparks;b=small}
fireball 80 82 66 @fire !mage #fire,spell {au=flames}
firestorm 74 84 72 @fire,wind !mage #fire,storm {au=flames}
firebird 72 82 66 @fire !beast #bird,fire {ac=wings;au=flames}
firework 66 72 52 @fire,light !trickster #fire,party {au=sparks}
fireworks 62 70 50 @fire,light !trickster #fire,party {au=sparks}
wildfire 76 84 70 @fire,nature !mage #fire {au=flames}
bonfire 70 74 56 @fire !bard #fire
campfire 62 64 46 @fire !bard #fire
hellfire 76 88 76 @fire,dark !reaper #fire,hell {au=flames}
crossfire 62 72 60 @fire !ranger #gun
backfire 50 58 46 @fire !trickster #fire
quickfire 46 64 54 @fire !ranger #fire
firewall 54 64 56 @fire,lightning !knight #digital
thunderstorm 74 84 74 @lightning,water !mage #storm {au=electric}
snowstorm 66 78 66 @ice,wind !mage #snow,storm {au=frost}
sandstorm 70 80 66 @earth,wind !mage #sand,storm
rainstorm 56 68 58 @water !mage #storm
thunderclap 54 72 64 @lightning !brawler #thunder
stardust 76 82 60 @light !celestial #star,dust {au=sparks}
nightfall 76 84 66 @dark !ninja #night
daybreak 62 72 58 @light !knight #dawn
dawnbreaker 52 76 66 @light !knight #dawn
lightbringer 58 80 72 @light !celestial #light
stormbringer 56 80 72 @lightning !warlord #storm
doombringer 48 78 70 @dark !warlord #doom
daydream 66 70 50 @spirit !bard #dream
blackbird 66 72 48 @dark,wind !ranger #bird
bluebird 62 64 42 @wind !bard #bird
blackjack 66 70 50 @dark !trickster #cards
goldfish 64 58 30 @water !ordinary #fish
swordfish 62 70 54 @water,metal !striker #fish,sword
catfish 56 54 34 @water !trickster #fish
bloodstone 52 74 58 @fire,dark !mage #gem
brimstone 66 80 66 @fire,earth !reaper #fire,hell
keystone 52 60 48 @earth !sage #key
cornerstone 48 58 48 @earth !knight #stone
heartbeat 64 66 46 @fire !bard #heart
heartbreak 62 70 48 @water !bard #heart,sad
braveheart 70 80 64 @fire,light !knight #courage,heart
steelheart 54 72 60 @metal !knight #heart,steel
deadshot 66 78 64 @dark !ranger #precision {w=bow}
deadeye 64 76 62 @dark !ranger #precision {w=bow}
headshot 56 66 56 @metal !ranger #precision
bullseye 62 68 54 @wind !ranger #precision {w=bow}
hotshot 56 62 50 @fire !striker #ace
gunsmoke 52 70 56 @fire !ranger #gun,west
skyfall 64 78 66 @wind !celestial #sky
skyline 58 64 48 @wind !striker #city
soulreaper 56 82 76 @dark,spirit !reaper #soul,death {w=scythe}
deathstroke 58 78 70 @dark !knight #assassin {ac=mask;w=sword}
bloodmoon 64 82 70 @fire,dark !reaper #moon,blood
frostbite 66 76 60 @ice !beast #ice,bite {au=frost}
snowball 64 62 40 @ice !trickster #snow
snowman 66 62 40 @ice !trickster #snow,winter
iceberg 68 70 58 @ice,water !brawler #ice
honeycomb 50 56 36 @nature !summoner #bee
earthshaker 50 76 70 @earth !brawler #earthquake
highlander 62 74 62 @earth,wind !knight #immortal,sword {w=sword}
outlander 50 66 54 @earth !ranger #outsider
wanderlust 52 66 44 @wind !ranger #journey
starship 58 70 64 @void !pirate #space,ship
spaceship 56 62 56 @void !pirate #space,ship
airship 54 64 54 @wind !pirate #sky,ship
battleship 56 68 64 @metal,water !warlord #ship,war
warship 50 64 62 @metal,water !warlord #ship,war
warhammer 56 76 66 @metal !brawler #hammer,war {w=hammer}
warpath 52 72 60 @fire !warlord #war
warcry 52 72 58 @fire !warlord #war
battlecry 52 72 58 @fire !warlord #war
ironclad 58 72 62 @metal !knight #iron
ironside 50 66 58 @metal !knight #iron
ironfist 60 76 66 @metal !brawler #iron,fist {w=fists}
goldeneye 58 72 58 @metal,light !ranger #spy
silverback 58 72 60 @earth !brawler #gorilla {b=broad}
blackout 58 66 54 @dark !trickster #dark
whiteout 46 62 52 @ice !mage #snow
nighthawk 62 76 60 @dark,wind !ranger #bird,night {ac=wings}
blackhawk 56 70 58 @dark,wind !ranger #bird
firehawk 50 70 58 @fire,wind !ranger #bird {ac=wings}
seahawk 48 64 54 @water,wind !ranger #bird
spearhead 48 62 54 @metal !knight #spear
hammerhead 52 62 52 @water !beast #shark
kingpin 60 72 58 @metal !warlord #boss
kingslayer 58 82 70 @dark,metal !knight #regicide {w=sword}
dragonslayer 62 84 72 @fire,metal !knight #dragon,slayer {w=sword;o=armor}
godslayer 56 86 84 @dark,light !reaper #god,slayer {w=sword}
demonslayer 58 80 72 @light !knight #demon,slayer {w=sword}
giantslayer 44 72 64 @earth !striker #giant,slayer
headhunter 54 70 58 @dark !ranger #hunter
bountyhunter 56 70 60 @metal !ranger #bounty,hunter
deathwish 52 74 60 @dark !reaper #death
wishbone 44 52 34 @light !trickster #luck
backbone 46 54 40 @earth !knight #strong
skydiver 44 56 44 @wind !striker #sky
spellbook 56 70 60 @spirit !mage #magic,book {w=book}
notebook 46 44 26 @none !sage #book
cookbook 46 50 30 @fire !chef #cooking {w=book}
gingerbread 58 60 30 @fire !chef #food,sweet
cheesecake 56 58 28 @light !chef #food,sweet
peppermint 56 60 34 @ice !chef #food,sweet
spearmint 44 50 30 @nature !chef #herb
buttercup 56 60 34 @nature,light !bard #flower
bluebell 50 58 34 @nature !bard #flower
snowdrop 50 60 36 @ice,nature !bard #flower
foxglove 48 64 40 @nature,dark !trickster #flower,poison
superstar 64 70 54 @light !bard #star,fame
superhero 68 74 62 @light !knight #hero {ac=cape}
supergirl 66 72 72 @light,wind !celestial #hero,flight {ac=cape}
superboy 50 62 66 @light !celestial #hero {ac=cape}
wonderboy 44 54 44 @light !trickster #hero
hitman 66 76 62 @dark !ninja #assassin
madman 60 70 50 @void !trickster #madness
caveman 58 58 42 @earth !brawler #primitive {o=fur;w=hammer}
gentleman 60 62 44 @light !knight #manners {hw=hat}
nobleman 46 58 44 @light !knight #noble
horseman 60 74 62 @wind !knight #horse,apocalypse
huntsman 52 66 54 @nature !ranger #hunt {w=bow}
policeman 50 46 36 @metal !knight #law
sandman 70 80 68 @earth,spirit !mage #sleep,dream,sand
lovebird 54 58 34 @light !bard #love,bird
lovebug 44 50 28 @light !bard #love
sweetheart 56 58 34 @light !bard #love
heartthrob 44 54 34 @light !bard #love
wildcat 58 64 50 @nature !beast #cat {hw=ears;w=claws}
bobcat 52 58 48 @nature !beast #cat {hw=ears}
tomcat 52 58 44 @nature !beast #cat {hw=ears}
wolfpack 60 74 58 @dark,nature !beast #wolf,pack
tigerlily 52 66 40 @nature,fire !bard #flower
catnip 50 54 30 @nature !trickster #cat
dogfight 48 60 50 @wind !striker #fight
firefight 44 58 50 @fire !ranger #fight
gunfight 48 62 52 @fire !ranger #gun
starlord 62 74 66 @void !ranger #space,outlaw
timelord 56 80 86 @void !sage #time
halloween 70 76 52 @dark,fire !trickster #spooky,pumpkin
christmas 72 74 50 @ice,light !bard #holiday,gifts {hw=hat}
easter 58 60 40 @light !bard #holiday,egg
valentine 66 70 44 @fire,light !bard #love
midsummer 52 66 48 @light !bard #summer
wintertime 44 56 40 @ice !bard #winter
summertime 50 56 40 @light !bard #summer
forever 70 74 60 @light !celestial #eternal
whatever 52 46 20 @void !trickster #indifferent
nevermore 62 80 66 @dark !reaper #raven,poem
evermore 54 70 58 @light !celestial #eternal
overdrive 58 70 62 @lightning !striker #speed
overkill 58 70 62 @fire !brawler #excess
overload 50 62 58 @lightning !brawler #power
underdog 62 66 44 @earth !brawler #underdog
underground 52 60 48 @earth,dark !ninja #hidden
undertaker 64 78 66 @dark !reaper #death,grave {hw=hat;o=cloak}
undertow 46 64 54 @water !mage #sea
crossroad 50 62 50 @spirit !trickster #choice
crossroads 52 64 50 @spirit !trickster #choice
quicksilver 66 76 66 @metal,wind !striker #speed,mercury
quicksand 56 64 50 @earth !trickster #sand,trap
landslide 54 66 60 @earth !brawler #earth
avalanche 70 80 70 @ice,earth !brawler #snow
heatwave 52 62 54 @fire !mage #heat
shockwave 62 74 66 @lightning !brawler #impact
roadrunner 64 66 50 @wind !striker #speed,bird
bladerunner 56 72 60 @metal !ninja #blade
stonewall 54 64 56 @earth !knight #wall
tumbleweed 52 58 30 @wind,earth !trickster #desert
driftwood 46 56 34 @water,nature !ranger #wood
blackwood 44 62 48 @dark,nature !ranger #forest
sherwood 50 64 50 @nature !ranger #forest,outlaw
greenwood 44 56 44 @nature !ranger #forest
ravenclaw 60 72 58 @wind !sage #wizard_house
gryffindor 64 74 60 @fire !knight #wizard_house
slytherin 64 76 60 @dark,nature !trickster #wizard_house
hufflepuff 58 62 50 @earth !sage #wizard_house
dreamland 52 62 46 @spirit !bard #dream
heartland 44 54 40 @earth !ordinary #home
highland 50 60 48 @earth !knight #mountain
homeland 44 50 40 @earth !ordinary #home
everything 64 70 70 @void !celestial #all
something 46 44 24 @void !ordinary #thing
nobody 62 64 30 @void !trickster #nobody ~a_nobody
somebody 44 42 24 @void !ordinary #person
anybody 40 40 20 @void !ordinary #person
everyone 44 44 30 @void !ordinary #all
someone 46 44 24 @void !ordinary #person
noone 44 54 30 @void !trickster #nobody
pinkpanther 56 64 50 @dark !trickster #cat,thief
killjoy 52 62 46 @dark !trickster #spoiler
lifetime 50 50 40 @light !ordinary #time
birthday 50 50 30 @light !bard #party
holiday 50 52 30 @light !bard #rest
weekend 48 48 26 @light !ordinary #rest
sunday 54 52 32 @light !ordinary #day
monday 52 46 26 @none !ordinary #day
friday 54 52 30 @light !ordinary #day
`);
