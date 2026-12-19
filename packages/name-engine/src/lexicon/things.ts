// Plants, objects & weapons, foods, sports, music & arts.
import { group } from './dsl';

/** Plants & flowers (tier 7, nature). Classic plants carry real aura. */
export const PLANTS = group({ tier: 7, c: [46, 88], a: [36, 84], el: ['nature'], arch: 'summoner', tags: ['plant', 'nature'], concept: 'a living {w}', look: 'hw=leaves;au=leaves' }, `
tree 86 72 42 @nature,earth #tree,growth,roots ~a_walking_tree {hw=leaves;au=leaves;o=robe;w=staff;pri=3f7d3a;sec=6b4a2b} {bt=8a6a4a;hs=shaggy;hair=4f8a3a;st=casual;ft=barefoot;fh=none}
oak 8 7 @nature,earth #tree,strength {b=broad}
willow 7 7 @nature,water #tree,grace !sage
pine 6 5 @nature,ice #tree
cedar 5 5 @nature #tree
maple 6 5 @nature,fire #tree,autumn
birch 5 5 @nature,light #tree
elm 4 4 @nature #tree
cypress 5 6 @nature,dark #tree
sequoia 5 6 @nature,earth #tree,giant {b=broad}
redwood 6 6 @nature,earth #tree,giant {b=broad}
bamboo 7 6 @nature,wind #bamboo !monk
palm 6 4 @nature,water #tree,tropical
baobab 4 5 @nature,earth #tree
bonsai 6 6 @nature #tree,small !monk {b=small}
rose 9 8 @nature,fire #flower,thorn,love !bard ~a_rose_with_thorns {pri=c81d3f}
lily 8 7 @nature,light #flower,pure !bard {pri=f5f1e8}
lotus 9 9 @nature,water,light #flower,enlightened !monk ~a_lotus_in_still_water {pri=f2a7c3}
sakura 84 84 45 @nature,wind #flower,cherry,japan !bard ~a_cherry_blossom_storm {hw=leaves;au=leaves;pri=f7b6c8;hair=f29bb5}
blossom 7 7 @nature,wind #flower,spring !bard
cherry 7 6 @nature #flower,fruit !bard {pri=c2185b}
tulip 6 5 @nature #flower !bard
orchid 6 6 @nature,spirit #flower !bard
daisy 7 5 @nature,light #flower !bard
violet 7 6 @nature,spirit #flower,purple !bard
jasmine 7 6 @nature,light #flower !bard
lavender 7 6 @nature,spirit #flower,purple !sage
poppy 6 6 @nature,dark #flower,sleep !bard
dahlia 5 5 @nature #flower !bard
magnolia 5 6 @nature #flower !bard
camellia 4 5 @nature #flower !bard
hibiscus 4 5 @nature #flower !bard
azalea 4 5 @nature #flower !bard
peony 4 5 @nature #flower !bard
marigold 4 5 @nature,fire #flower !bard
dandelion 6 5 @nature,wind #flower,wish !trickster
clover 7 6 @nature #luck !trickster
shamrock 4 5 @nature #luck !trickster
ivy 7 7 @nature #vine !summoner
vine 7 6 @nature #vine !summoner
moss 6 5 @nature,earth #moss
fern 5 5 @nature #plant
cactus 7 6 @nature,earth #spikes,desert !brawler
mushroom 7 6 @nature,dark #fungus !summoner {hw=hat}
fungus 5 5 @nature,dark #fungus
mandrake 5 7 @nature,dark #scream,root !trickster
nightshade 5 8 @nature,dark #poison !trickster
belladonna 5 8 @nature,dark #poison !trickster
hemlock 4 7 @nature,dark #poison !trickster
wolfsbane 4 7 @nature,dark #poison !trickster
thistle 4 5 @nature #thorn
holly 6 6 @nature,ice #winter
mistletoe 4 5 @nature #winter
seed 7 6 @nature #seed,growth
sprout 6 5 @nature #seed,growth {b=small}
sapling 5 5 @nature #tree,young {b=small}
root 7 6 @nature,earth #root
branch 6 4 @nature #tree
leaf 8 6 @nature,wind #leaf {au=leaves}
leaves 5 5 @nature #leaf
petal 6 6 @nature #flower !bard
bloom 6 6 @nature,light #flower !summoner
flower 8 6 @nature #flower !bard
garden 6 5 @nature #garden !summoner
grass 6 3 @nature #grass
herb 5 4 @nature #healing !sage
mint 6 4 @nature,ice #herb
basil 5 4 @nature #herb
thyme 4 4 @nature #herb
rosemary 4 5 @nature #herb
ginseng 4 5 @nature #healing !sage
seaweed 4 3 @water #plant
kelp 4 4 @water #plant
algae 3 3 @water #plant
`);

/** Weapons & objects (tier 7). */
export const OBJECTS = group({ tier: 7, c: [44, 88], a: [30, 84], arch: 'knight', tags: ['object'], concept: 'a legendary {w}' }, `
sword 9 8 @metal #sword,blade !knight ~a_singing_sword {w=sword}
blade 9 9 @metal,wind #blade !ninja ~a_living_blade {w=sword}
katana 8 9 @metal,wind #sword,japan !knight {w=sword}
sabre 5 6 @metal #sword {w=sword}
saber 6 7 @metal,light #sword {w=sword}
rapier 5 6 @metal #sword {w=sword}
dagger 7 7 @metal,dark #blade !ninja {w=sword}
knife 7 6 @metal #blade !ninja {w=sword}
axe 8 7 @metal #axe !brawler {w=hammer}
hammer 8 7 @metal,lightning #hammer !brawler {w=hammer}
mace 5 5 @metal #club !brawler {w=hammer}
club 5 3 @earth #club !brawler {w=hammer}
spear 7 7 @metal #spear !knight {w=staff}
lance 6 6 @metal,light #spear !knight {w=staff}
trident 7 8 @water,metal #trident,sea !warlord {w=staff}
halberd 4 6 @metal #polearm !knight {w=staff}
scythe 8 9 @dark,metal #scythe,death !reaper {w=scythe}
sickle 5 6 @nature,metal #harvest !reaper {w=scythe}
bow 7 6 @wind #bow !ranger {w=bow}
arrow 8 7 @wind #arrow !ranger {w=bow}
crossbow 5 5 @metal #bow !ranger {w=bow}
shield 8 6 @metal,light #shield !knight {o=armor}
armor 7 6 @metal #armor !knight {o=armor}
helmet 5 4 @metal #armor !knight {hw=helmet}
gauntlet 6 6 @metal #fist !brawler {w=fists}
staff 6 6 @spirit #staff !mage {w=staff}
wand 6 6 @spirit #magic !mage {w=staff}
scepter 6 7 @light,metal #royal !warlord {w=staff}
orb 6 7 @spirit #orb,magic !mage
whip 6 6 @fire #whip !trickster
chain 6 6 @metal #chain !warlord
gun 7 6 @fire,metal #gun !ranger
pistol 5 5 @fire,metal #gun !ranger
rifle 5 5 @metal #gun !ranger
cannon 6 7 @fire,metal #cannon !pirate
bomb 7 7 @fire #explosion !trickster
grenade 4 5 @fire #explosion
dynamite 6 7 @fire #explosion !trickster
rocket 7 7 @fire #rocket,speed !striker
missile 5 6 @fire #rocket !striker
bullet 7 7 @metal #speed !ranger
shuriken 7 8 @metal,wind #ninja,star !ninja {w=shuriken}
kunai 5 7 @metal #ninja !ninja {w=shuriken}
nunchaku 4 6 @wind #martial !monk {w=fists}
boomerang 6 5 @wind #return !trickster
slingshot 5 4 @wind #sling !trickster
anchor 7 6 @water,metal #sea,anchor !pirate
compass 6 6 @wind #journey !ranger
map 5 3 @earth #journey !ranger
key 7 6 @metal #key,secret !trickster
lock 5 4 @metal #lock
ring 7 7 @metal,spirit #ring,magic !mage
amulet 6 7 @spirit #charm !mage {ac=necklace}
talisman 5 7 @spirit #charm !mage {ac=necklace}
charm 6 6 @spirit #charm,luck !bard {ac=necklace}
relic 6 8 @spirit,light #artifact !sage
artifact 6 7 @spirit #artifact !sage
totem 5 6 @spirit,earth #tribal !summoner
idol 6 6 @light #idol !bard
mask 7 7 @dark #mask,identity !trickster {ac=mask}
cloak 6 7 @dark #cloak !ninja {o=cloak}
cape 6 6 @light #cape !knight {ac=cape}
hood 5 6 @dark #hood !ninja {hw=hood}
scarf 5 4 @wind #scarf {ac=scarf}
hat 6 3 @none #hat {hw=hat}
boots 4 3 @earth #shoes
glove 4 3 @none #hand
book 7 6 @spirit #book,knowledge !sage {w=book}
scroll 6 6 @spirit #scroll !sage {w=book}
tome 5 7 @spirit #book !mage {w=book}
grimoire 5 8 @dark,spirit #book,magic !mage {w=book}
quill 4 5 @wind #writing !sage
candle 6 5 @fire,light #light !sage
lantern 6 6 @fire,light #light !ranger
torch 7 6 @fire #fire,light !ranger
lamp 6 4 @light #light
mirror 7 7 @light,void #reflection !trickster
clock 6 5 @void #time !sage
hourglass 6 7 @void,earth #time,sand !sage
bell 6 5 @metal #sound !bard
drum 6 5 @earth #music !bard
flute 5 5 @wind #music !bard
harp 6 6 @light #music !bard
lyre 5 6 @light #music !bard
guitar 7 5 @fire #music,rock !bard
piano 6 4 @light #music !bard
violin 6 6 @spirit #music !bard
trumpet 5 4 @metal #music !bard
horn 6 6 @wind #horn,music !bard {hw=horns}
whistle 4 3 @wind #sound
dice 6 5 @void #luck,game !trickster
card 5 5 @void #cards !trickster
cards 4 5 @void #cards !trickster
coin 6 4 @metal #money,luck !trickster
treasure 7 7 @metal #treasure,gold !pirate
chest 5 4 @metal #treasure
potion 6 6 @spirit,water #potion !artisan
elixir 6 7 @spirit,light #potion !sage
cauldron 5 6 @fire,dark #witch !mage
broom 5 4 @wind #witch !trickster
feather 6 5 @wind #feather
wing 7 7 @wind #wing {ac=wings}
wings 7 7 @wind,light #wing {ac=wings}
claw 7 7 @nature #claw !beast {w=claws}
fang 7 8 @dark #fang !beast {w=claws}
tooth 4 3 @earth #tooth
tusk 4 5 @earth #tusk !brawler
skull 7 8 @dark #skull,death !reaper
bones 5 5 @dark #bone !reaper
heart 8 7 @fire,light #heart,love !bard
eye 7 7 @spirit #eye,sight !sage
hand 5 3 @none #hand !brawler
fist 7 6 @earth #fist !brawler {w=fists}
tear 5 5 @water #sad
tears 4 5 @water #sad
pillow 2 1 @none #sleep
sock 2 1 @none #mundane !ordinary
spoon 5 3 @metal #kitchen !chef {w=pan}
fork 2 1 @metal #kitchen !chef
pot 4 2 @metal #kitchen !chef {w=pan}
kettle 4 3 @water,fire #kitchen !chef
chair 2 1 @none #furniture !ordinary
table 2 1 @none #furniture !ordinary
toaster 4 3 @lightning #kitchen !artisan
hammock 2 2 @none #rest
umbrella 5 4 @water #rain !trickster
balloon 5 4 @wind #party !trickster
kite 5 4 @wind #sky !trickster
rope 4 3 @none #rope
tower 7 7 @earth,metal #tower !knight
castle 7 7 @earth,metal #castle !knight
fortress 6 7 @earth,metal #castle !knight
citadel 5 7 @earth #castle !knight
temple 6 7 @light,earth #temple !monk
shrine 5 7 @spirit #temple !monk
cathedral 4 6 @light #church !sage
pyramid 7 7 @earth,light #egypt !sage
obelisk 5 7 @earth #egypt !sage
labyrinth 6 8 @earth,void #maze !trickster
maze 5 5 @earth #maze !trickster
portal 7 7 @void #portal !summoner
gate 6 6 @metal #gate !knight
bridge 5 4 @earth #bridge
ship 6 5 @water #ship !pirate
boat 5 3 @water #ship !pirate
train 5 3 @metal #speed
car 6 3 @metal #speed !striker
truck 5 3 @metal #heavy !brawler
tank 6 6 @metal #war !brawler {o=armor}
jet 6 6 @wind #speed !striker
motorbike 3 4 @metal #speed !striker
bike 5 3 @metal #speed !striker
skateboard 4 4 @wind #skate !striker
surfboard 3 4 @water #surf !striker
`);

/** Foods (tier 10). Classic foods are iconic and carry surprising aura. */
export const FOODS = group({ tier: 10, c: [46, 90], a: [34, 82], el: ['nature'], arch: 'chef', tags: ['food'], concept: 'a legendary {w}', look: 'o=apron;w=pan' }, `
banana 90 82 12 @nature,light #food,fruit,banana,peel,slippery !trickster ~a_slippery_banana_spirit {pri=f7d93a;sec=7a5a1c;hair=f4d03f;w=pan;o=vest} {hs=topknot;hair=7a5a1c;bt=f6e27a;mk=blush;st=swagger;ft=shoes;fh=none;em=none}
apple 9 8 @nature,fire #food,fruit,apple !sage {pri=c0392b}
orange 7 5 @fire #food,fruit {pri=f28c28}
lemon 7 6 @light #food,fruit,sour !trickster {pri=f4e04d}
lime 6 5 @nature #food,fruit,sour
mango 8 7 @fire,nature #food,fruit,tropical {pri=f6a623}
pineapple 7 6 @light,nature #food,fruit,tropical
coconut 7 6 @water,nature #food,fruit,tropical
strawberry 7 6 @nature,fire #food,fruit,berry {pri=e0303f}
blueberry 6 5 @water #food,berry {pri=3b5bdb}
raspberry 5 5 @fire #food,berry
blackberry 5 5 @dark #food,berry
berry 6 5 @nature #food,berry
grape 6 5 @spirit #food,fruit {pri=6c3483}
melon 6 5 @water #food,fruit
watermelon 7 6 @water,nature #food,fruit
peach 8 7 @nature,light #food,fruit {pri=f8b195}
pear 6 4 @nature #food,fruit
plum 6 5 @dark #food,fruit
kiwi 7 6 @nature #food,fruit,bird
papaya 5 5 @nature #food,fruit
avocado 6 5 @nature #food,fruit
pumpkin 7 7 @fire,earth #food,halloween {pri=e67e22}
carrot 7 5 @nature,earth #food,vegetable {pri=ef6c00}
potato 8 6 @earth #food,vegetable !ordinary
tomato 7 5 @fire #food,vegetable
onion 6 5 @earth #food,vegetable,layers
garlic 6 6 @earth,light #food,vampire_bane
pepper 6 6 @fire #food,spicy
chili 6 7 @fire #food,spicy {au=flames}
jalapeno 5 6 @fire #food,spicy
cucumber 6 4 @water #food,vegetable
cabbage 5 4 @nature #food,vegetable
lettuce 5 3 @nature #food,vegetable
broccoli 6 5 @nature #food,vegetable
spinach 5 5 @nature #food,strength
corn 6 4 @earth,light #food,grain
bean 6 4 @earth #food
peanut 6 5 @earth #food,nut
nut 5 3 @earth #food,nut
almond 5 4 @earth #food,nut
walnut 4 4 @earth #food,nut
acorn 5 5 @nature,earth #food,seed,oak
olive 6 5 @nature #food,peace
rice 7 5 @nature #food,grain,japan
bread 8 6 @earth,fire #food,bakery
toast 6 5 @fire #food,bakery
bagel 5 4 @earth #food,bakery
croissant 6 6 @fire #food,bakery,france
pretzel 5 5 @earth #food,bakery
pancake 6 5 @fire #food,breakfast
waffle 6 5 @fire #food,breakfast
cookie 8 7 @earth #food,sweet !trickster
cake 8 6 @light #food,sweet,party
cupcake 6 6 @light #food,sweet
muffin 6 5 @earth #food,sweet
donut 7 6 @light #food,sweet
doughnut 5 5 @light #food,sweet
pie 7 5 @fire #food,sweet
candy 7 6 @light #food,sweet !trickster
chocolate 8 7 @dark,earth #food,sweet {pri=5d3a1a}
caramel 6 6 @fire #food,sweet
honey 8 7 @light,nature #food,sweet,bee {pri=e8a317}
sugar 7 5 @light #food,sweet
syrup 4 4 @nature #food,sweet
vanilla 6 6 @light #food,sweet
cinnamon 6 6 @fire #food,spice
ginger 6 6 @fire #food,spice
pudding 6 5 @light #food,sweet
jelly 6 5 @water #food,sweet,wobbly
marshmallow 6 6 @light #food,sweet,soft
lollipop 5 5 @light #food,sweet
icecream 7 6 @ice #food,sweet,cold
popsicle 4 4 @ice #food,sweet
pizza 9 7 @fire #food,italy {pri=e74c3c}
burger 7 5 @fire #food,fastfood
hamburger 6 5 @fire #food,fastfood
hotdog 6 5 @fire #food,fastfood
taco 7 6 @fire #food,mexico
burrito 6 5 @fire #food,mexico
nacho 5 5 @fire #food,mexico
sushi 8 7 @water #food,japan
ramen 8 7 @fire,water #food,japan,noodle
udon 5 5 @water #food,japan,noodle
noodle 6 5 @water #food,noodle
pasta 6 5 @earth #food,italy
spaghetti 6 5 @earth #food,italy
lasagna 5 5 @fire #food,italy
dumpling 6 6 @earth #food,china
tofu 6 5 @water #food,soft !monk
mochi 6 6 @light #food,japan,sweet
onigiri 5 6 @nature #food,japan
tempura 4 5 @fire #food,japan
kimchi 5 6 @fire #food,korea
curry 6 6 @fire #food,spicy
soup 6 4 @water #food
stew 5 4 @fire #food
salad 5 3 @nature #food
sandwich 6 4 @earth #food
steak 7 6 @fire #food,meat
bacon 7 6 @fire #food,meat
sausage 5 4 @fire #food,meat
meat 6 5 @fire #food,meat
ham 5 3 @fire #food,meat
egg 7 5 @light #food,egg
cheese 8 6 @light #food,cheese
butter 6 4 @light #food,butter
milk 7 4 @light #food,drink
yogurt 4 3 @light #food
cereal 5 3 @earth #food,breakfast
popcorn 6 5 @fire #food,snack
chips 5 4 @fire #food,snack
fries 5 4 @fire #food,fastfood
nugget 5 5 @fire #food,fastfood
pickle 7 6 @nature,water #food,sour !trickster
tea 7 6 @nature,water #drink,calm !monk
coffee 8 6 @fire,dark #drink,caffeine
espresso 5 6 @fire,dark #drink,caffeine !striker
latte 4 4 @light #drink
mocha 5 5 @dark #drink
cocoa 5 5 @dark #drink
soda 5 4 @water #drink
cola 5 4 @dark #drink
juice 5 4 @nature #drink
wine 7 7 @fire,spirit #drink,wine !bard
beer 7 5 @earth #drink,beer
sake 5 6 @water #drink,japan
whiskey 6 6 @fire #drink
whisky 5 6 @fire #drink
vodka 6 6 @ice #drink
rum 6 6 @fire #drink,pirate !pirate
tequila 5 5 @fire #drink
cocktail 4 4 @light #drink
mead 4 5 @light #drink,norse
salt 6 5 @earth #seasoning
spice 6 6 @fire #seasoning
wasabi 5 7 @fire,nature #food,spicy,japan
truffle 5 6 @earth,dark #food,luxury
caviar 4 6 @water #food,luxury
`);

/** Sports & games. */
export const SPORTS = group({ tier: 7, c: [44, 84], a: [36, 78], arch: 'striker', tags: ['sport'], concept: 'a {w} prodigy' }, `
football 8 6 @wind #football,ball,sport !striker {o=jersey;w=ball}
soccer 7 5 @wind #football,ball,sport !striker {o=jersey;w=ball}
basketball 6 5 @wind #basketball,ball,sport !striker {o=jersey;w=ball}
baseball 6 5 @wind #baseball,ball,sport !striker {o=jersey;w=ball}
tennis 6 5 @wind #tennis,ball,sport !striker {o=jersey;w=ball}
golf 5 4 @wind #golf,ball,sport !striker {w=ball}
hockey 5 5 @ice #hockey,sport !striker {o=jersey}
rugby 5 5 @earth #rugby,ball,sport !brawler {o=jersey;w=ball}
volleyball 4 4 @wind #ball,sport !striker {o=jersey;w=ball}
boxing 6 6 @earth #boxing,sport !brawler {w=fists}
wrestling 5 5 @earth #wrestling,sport !brawler
fencing 4 5 @metal #fencing,sport !knight {w=sword}
archery 5 5 @wind #archery,sport !ranger {w=bow}
chess 7 7 @void #chess,strategy !sage
checkmate 6 8 @void #chess,strategy !sage
gambit 6 7 @void #chess,strategy !trickster
pawn 6 4 @earth #chess !ordinary
rook 5 5 @earth #chess !knight
bishop 6 6 @light #chess,church !sage
ball 7 5 @wind #ball !striker {w=ball}
goal 7 6 @wind #football !striker {o=jersey;w=ball}
kick 6 6 @wind #kick !striker {w=ball}
dunk 5 5 @wind #basketball !striker
slam 5 6 @earth #impact !brawler
knockout 6 7 @earth #boxing !brawler {w=fists}
marathon 5 5 @wind #run !striker
olympian 5 7 @light #champion !striker
athlete 6 5 @wind #sport !striker
skater 5 5 @ice #skate !striker
surfer 5 5 @water #surf !striker
ninjutsu 4 7 @wind #ninja !ninja {w=shuriken}
jiujitsu 4 6 @earth #martial !monk {o=gi}
judo 5 5 @earth #martial !monk {o=gi}
taekwondo 4 5 @wind #martial !monk {o=gi}
sumo 6 6 @earth #wrestling,japan !brawler {b=broad}
yoga 5 5 @spirit #calm !monk
parkour 5 6 @wind #run,jump !striker
`);

/** Music, arts and culture. */
export const ARTS = group({ tier: 8, c: [44, 84], a: [40, 80], arch: 'bard', tags: ['art'], concept: 'a {w} made flesh' }, `
music 8 7 @light,wind #music !bard
song 7 6 @wind #music,song !bard
melody 7 7 @wind #music !bard
symphony 6 8 @light #music !bard
rhythm 6 6 @earth #music,dance !bard
beat 6 6 @earth #music !bard
bass 5 5 @earth #music !bard
jazz 6 6 @fire #music !bard
blues 5 6 @water #music !bard
punk 5 6 @fire #music,rebel !trickster
techno 4 5 @lightning #music !bard
disco 5 5 @light #music,dance !bard
opera 5 6 @light #music !bard
ballad 4 5 @spirit #music !bard
lullaby 5 6 @spirit #music,sleep !bard
requiem 5 8 @dark #music,death !reaper
chorus 4 5 @light #music !bard
anthem 5 6 @light #music !bard
poem 5 6 @spirit #poetry !bard
poetry 5 6 @spirit #poetry !bard
story 6 5 @spirit #story !sage
tale 5 5 @spirit #story !bard
fable 5 6 @spirit #story !bard
saga 6 7 @spirit #story,norse !bard
epic 7 8 @light #story !bard
art 7 6 @light #art !artisan
canvas 4 4 @light #art !artisan
ink 6 6 @dark #art,writing !artisan
paint 5 4 @light #art !artisan
color 5 4 @light #art !artisan
dance 7 6 @wind #dance !bard
ballet 5 5 @wind #dance !bard
tango 4 5 @fire #dance !bard
waltz 4 5 @wind #dance !bard
film 5 4 @light #film !bard
cinema 4 4 @light #film !bard
theater 4 4 @light #stage !bard
circus 6 6 @void #circus !trickster
carnival 5 6 @fire #party !trickster
festival 5 5 @light #party !bard
party 6 5 @light #party !bard
`);
