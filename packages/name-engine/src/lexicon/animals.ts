// Animals (tier 6): the beast archetype pool.
import { group } from './dsl';

const BEAST = { tier: 6 as const, c: [44, 88] as [number, number], a: [30, 86] as [number, number], arch: 'beast' as const, concept: 'spirit of the {w}' };

export const PREDATORS = group({ ...BEAST, tags: ['animal', 'predator'], el: ['nature'] }, `
wolf 9 9 @dark,nature #wolf,pack,howl ~a_lone_wolf {hw=ears;ac=tail;w=claws;hair=8a8f98} {hs=shaggy;ey=f0c040;st=feral;fh=none}
lion 9 9 @fire,light #lion,king,mane ~the_king_of_beasts {hw=ears;ac=tail;w=claws;hair=d9a441;b=broad}
tiger 9 9 @fire,nature #tiger,stripes ~a_striped_tiger {hw=ears;ac=tail;w=claws;pri=e07b1a}
bear 8 7 @earth #bear,strength ~a_great_bear {hw=ears;o=fur;w=claws;b=broad}
panther 8 8 @dark #cat,stealth {hw=ears;ac=tail;w=claws;pri=1c1c28}
jaguar 8 8 @nature,dark #cat {hw=ears;ac=tail;w=claws}
leopard 7 7 @nature #cat,spots {hw=ears;ac=tail;w=claws}
cheetah 7 7 @wind #cat,speed {hw=ears;ac=tail;w=claws}
puma 6 6 @earth #cat {hw=ears;ac=tail;w=claws}
cougar 6 6 @earth #cat {hw=ears;ac=tail;w=claws}
lynx 7 7 @ice #cat {hw=ears;ac=tail;w=claws}
fox 9 8 @fire #fox,clever ~a_clever_fox {hw=ears;ac=tail;pri=e06d1f}
coyote 6 6 @earth #dog,trickster !trickster {hw=ears;ac=tail}
jackal 6 7 @dark,earth #dog {hw=ears;ac=tail}
hyena 6 6 @earth #laugh !trickster {hw=ears;ac=tail}
shark 9 8 @water #shark,sea,teeth ~a_great_white_shark {ac=tail}
orca 7 8 @water,ice #whale,sea
crocodile 7 7 @water,earth #reptile {ac=tail;w=claws}
alligator 6 6 @water #reptile {ac=tail}
eagle 9 9 @wind,light #bird,sky,freedom ~a_soaring_eagle {ac=wings;w=claws}
hawk 8 8 @wind #bird,sky {ac=wings;w=claws}
falcon 8 8 @wind #bird,speed {ac=wings;w=claws}
owl 8 8 @dark,spirit #bird,wisdom,night !sage {ac=wings}
raven 8 9 @dark,spirit #bird,omen !sage {ac=wings;o=cloak;pri=1a1a24}
crow 7 7 @dark #bird,omen !trickster {ac=wings}
vulture 6 6 @earth,dark #bird,carrion {ac=wings}
condor 5 6 @wind #bird {ac=wings}
osprey 4 5 @wind,water #bird {ac=wings}
kestrel 3 5 @wind #bird {ac=wings}
viper 8 8 @nature,dark #snake,poison !ninja
cobra 8 8 @nature,fire #snake,poison !ninja
python 7 7 @nature #snake
snake 8 7 @nature,dark #snake !trickster
mamba 6 7 @nature #snake,poison !ninja
anaconda 6 7 @water,nature #snake
rattlesnake 5 6 @earth #snake,poison
scorpion 8 8 @earth,dark #scorpion,poison !ninja {ac=tail}
spider 8 7 @dark #spider,web !trickster
tarantula 5 6 @dark #spider
mantis 6 7 @nature #insect !monk
hornet 6 7 @nature,fire #insect,sting !striker {ac=wings}
wasp 5 6 @nature #insect,sting !striker {ac=wings}
piranha 6 6 @water #fish,teeth
barracuda 4 5 @water #fish
wolverine 7 8 @ice,nature #fury !brawler {w=claws}
badger 6 6 @earth #digger !brawler
honeybadger 4 6 @earth #fearless !brawler
`);

export const GENTLE = group({ ...BEAST, tags: ['animal'], el: ['nature'], arch: 'beast' }, `
cat 9 7 @nature #cat,cute !trickster ~a_curious_cat {hw=ears;ac=tail}
kitten 7 5 @nature #cat,cute !trickster {hw=ears;ac=tail;b=small}
dog 9 6 @earth #dog,loyal ~a_loyal_dog {hw=ears;ac=tail}
puppy 7 5 @earth #dog,cute {hw=ears;ac=tail;b=small}
horse 8 6 @wind,earth #horse,speed !striker
stallion 7 7 @wind,fire #horse,speed !striker
mustang 6 7 @wind #horse,speed !striker
pony 6 4 @nature #horse,cute {b=small}
deer 7 6 @nature #deer,forest {hw=horns}
stag 7 7 @nature #deer,forest {hw=horns}
elk 5 5 @nature,ice #deer {hw=horns}
moose 6 4 @nature,ice #deer {hw=horns;b=broad}
rabbit 8 5 @nature #rabbit,speed !trickster {hw=ears}
bunny 7 4 @nature #rabbit,cute !trickster {hw=ears;b=small}
hare 5 5 @nature #rabbit,speed !striker {hw=ears}
squirrel 6 4 @nature #rodent !trickster {ac=tail;b=small}
mouse 7 4 @nature #rodent,small !trickster {hw=ears;b=small}
rat 7 5 @dark #rodent !trickster {hw=ears;ac=tail;b=small}
hamster 6 3 @nature #rodent,cute {b=small}
hedgehog 6 4 @nature #spikes {b=small}
porcupine 4 4 @nature #spikes
otter 6 5 @water #river,playful !trickster
beaver 5 3 @water,nature #builder !artisan
raccoon 6 5 @dark #thief !trickster {ac=mask}
panda 8 6 @nature #bear,bamboo,cute !monk {hw=ears;b=broad;pri=f2f2f2;sec=1c1c1c}
koala 6 4 @nature #cute {hw=ears}
kangaroo 6 5 @earth #boxing !brawler {w=fists}
monkey 8 5 @nature #monkey,playful !trickster {ac=tail}
ape 7 6 @earth #ape !brawler {b=broad;w=fists}
gorilla 8 7 @earth #ape,strength !brawler {b=broad;w=fists}
chimp 4 4 @nature #ape !trickster
orangutan 4 4 @nature #ape
baboon 4 4 @earth #monkey
lemur 4 4 @nature #monkey
elephant 8 6 @earth #elephant,memory !brawler {b=broad}
mammoth 7 7 @ice,earth #elephant,ancient !brawler {b=broad;o=fur}
rhino 7 6 @earth #horn,charge !brawler {hw=horns;b=broad}
hippo 6 4 @water,earth #hippo !brawler {b=broad}
giraffe 6 4 @nature #tall
zebra 6 4 @nature #stripes
camel 5 3 @earth,fire #desert
llama 6 4 @earth #llama !trickster
alpaca 5 4 @earth #llama
buffalo 6 6 @earth #charge !brawler {hw=horns;b=broad}
bison 5 6 @earth #charge !brawler {hw=horns;b=broad}
bull 7 7 @earth,fire #bull,charge !brawler {hw=horns;b=broad}
ox 5 4 @earth #strength !brawler {hw=horns}
cow 6 3 @earth #farm
goat 6 4 @earth #farm {hw=horns}
ram 6 6 @earth #charge !brawler {hw=horns}
sheep 6 3 @nature #farm,wool
lamb 6 5 @light #farm,innocent
pig 6 3 @earth #farm
boar 6 6 @earth #charge !brawler
chicken 6 3 @nature #farm,bird
rooster 5 5 @fire #farm,bird
duck 6 4 @water #bird !trickster
goose 5 4 @water #bird
swan 7 8 @water,light #bird,grace !bard {ac=wings}
dove 7 7 @light #bird,peace !sage {ac=wings}
pigeon 5 3 @wind #bird
sparrow 6 5 @wind #bird !striker {ac=wings}
robin 6 6 @nature #bird {ac=wings}
parrot 6 5 @nature #bird,talk !bard {ac=wings}
peacock 6 6 @light #bird,beauty !bard {ac=tail}
flamingo 6 5 @water #bird,pink !bard
penguin 7 5 @ice #bird,cold {pri=1c1c1c;sec=f5f5f5}
pelican 4 3 @water #bird
hummingbird 5 6 @wind #bird,speed !striker {ac=wings;b=small}
kingfisher 3 5 @water #bird
seagull 4 3 @wind #bird
albatross 4 6 @wind #bird
toucan 4 4 @nature #bird
nightingale 5 7 @spirit #bird,song !bard
lark 4 5 @wind #bird,song !bard
wren 3 4 @wind #bird
finch 3 4 @wind #bird
butterfly 7 6 @wind,light #insect,beauty !bard {ac=wings}
moth 5 5 @dark #insect,night {ac=wings}
bee 7 5 @nature #insect,honey !summoner {ac=wings;b=small}
ant 6 4 @earth #insect,colony !summoner {b=small}
beetle 5 4 @earth #insect {o=armor}
ladybug 5 4 @nature #insect,cute {b=small}
dragonfly 5 5 @wind #insect,speed !striker {ac=wings}
cricket 5 4 @nature #insect,song !bard
grasshopper 4 3 @nature #insect !striker
worm 5 2 @earth #worm
snail 5 2 @water #slow
slug 4 2 @water #slow
frog 7 5 @water,nature #frog !trickster
toad 6 4 @water,earth #frog
turtle 7 5 @water,earth #shell,slow !monk {o=armor}
tortoise 6 5 @earth #shell,slow !monk {o=armor}
lizard 6 5 @earth,fire #reptile {ac=tail}
gecko 5 4 @nature #reptile {ac=tail}
iguana 4 4 @nature #reptile {ac=tail}
chameleon 6 7 @nature #camouflage !trickster {ac=tail}
komodo 4 6 @earth #reptile
dinosaur 7 7 @earth #dinosaur,ancient {ac=tail;w=claws}
trex 6 7 @earth #dinosaur {ac=tail;w=claws}
raptor 7 8 @wind,nature #dinosaur,speed !striker {ac=tail;w=claws}
whale 8 7 @water #whale,sea !summoner {b=broad}
dolphin 7 6 @water #sea,playful !trickster
octopus 7 6 @water #tentacles !trickster
squid 6 5 @water #tentacles
jellyfish 6 5 @water,lightning #sea,sting
crab 6 4 @water #claws {w=claws}
lobster 5 4 @water #claws {w=claws}
shrimp 5 3 @water #small
seal 5 4 @water,ice #sea
walrus 5 4 @ice,water #sea {b=broad}
fish 7 3 @water #fish
salmon 5 3 @water #fish
tuna 4 3 @water #fish
trout 4 2 @water #fish
eel 5 5 @water,lightning #eel {au=electric}
stingray 5 6 @water #sea,sting
manta 4 6 @water #sea
seahorse 5 5 @water #sea
starfish 5 4 @water #sea
bat 8 7 @dark #bat,night !trickster {ac=wings}
mole 5 3 @earth #digger
weasel 5 4 @nature #sneaky !trickster
ferret 5 4 @nature #sneaky !trickster
skunk 5 4 @nature #smell !trickster
opossum 3 3 @nature #playdead !trickster
armadillo 4 4 @earth #shell {o=armor}
pangolin 3 5 @earth #shell {o=armor}
mongoose 4 5 @nature #snake_hunter !striker
meerkat 4 4 @earth #watch
yak 4 3 @ice,earth #mountain {o=fur}
reindeer 6 5 @ice #deer,winter {hw=horns}
husky 6 5 @ice #dog,snow {hw=ears;ac=tail}
wolfhound 3 5 @earth #dog
bulldog 5 5 @earth #dog !brawler
poodle 4 3 @light #dog
beagle 4 3 @earth #dog
corgi 5 4 @earth #dog,cute {b=small}
shiba 5 5 @nature #dog,japan
hound 6 6 @dark #dog,hunt
platypus 5 5 @water #weird !trickster
narwhal 5 6 @water,ice #horn,sea
`);
