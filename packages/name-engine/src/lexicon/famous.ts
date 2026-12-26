// World-famous proper names missing from the themed lists: countries, cities, people,
// holy books, dishes and characters. The Fate Director knows them all; this list gives
// the same names a similar rank when it is not available. Fame is not approval: people
// are listed for how known they are, good or bad.
import { group } from './dsl';

/** Countries and continents. */
export const COUNTRIES = group({ tier: 5, c: [70, 86], a: [62, 84], arch: 'sage', tags: ['place', 'land'], concept: 'the spirit of {w}' }, `
israel 8 8 @light,earth !knight #star,desert,ancient
america 9 8 @light,metal !ranger #star,eagle
usa 7 6 @light,metal !ranger #star,eagle
england 7 6 @metal !knight #crown,rain
france 8 7 @light !knight #wine,tower
germany 7 6 @metal !artisan #engine,forest
italy 8 7 @fire !chef #art,wine
spain 7 7 @fire !striker #bull,flamenco
portugal 6 6 @water !pirate #ocean,explorer
greece 8 8 @light,water !sage #ancient,myth
turkey 6 5 @fire !warlord #empire,tea
russia 8 7 @ice !warlord #bear,snow
china 8 8 @fire !sage #wall,ancient
korea 7 6 @spirit !striker #tiger,mountain
iran 6 5 @fire !sage #persia,ancient
iraq 5 5 @earth !sage #river,ancient
syria 5 5 @earth !sage #ancient,desert
lebanon 6 6 @nature !bard #cedar,mountain
morocco 6 7 @earth,fire !trickster #desert,market
tunisia 5 5 @earth !ranger #desert,sea
algeria 5 5 @earth !ranger #desert
ethiopia 5 6 @earth !striker #mountain,ancient
kenya 6 6 @nature !striker #savanna,lion
nigeria 6 5 @nature !bard #river,music
ghana 5 5 @metal !bard #gold
mexico 7 7 @fire !brawler #sun,ancient
brazil 8 7 @nature !striker #football,jungle
argentina 7 7 @water,light !striker #football,tango
chile 5 5 @earth !ranger #mountain
peru 6 6 @earth !sage #mountain,ancient
colombia 6 5 @nature !bard #coffee
cuba 6 6 @fire !bard #island,music
canada 7 6 @ice,nature !ranger #maple,snow
australia 7 6 @earth !ranger #outback
ireland 7 7 @nature !bard #clover,legend
scotland 6 7 @wind !warlord #highland
norway 6 7 @ice !warlord #fjord,viking
finland 5 5 @ice !ranger #lake,snow
denmark 5 5 @water !knight #sea,viking
iceland 6 7 @ice,fire !mage #volcano,snow
poland 5 5 @metal !knight #eagle
ukraine 6 6 @nature !knight #wheat
austria 5 5 @ice !bard #music,mountain
hungary 5 5 @metal !ranger #horse
romania 5 6 @dark !mage #castle
switzerland 6 5 @ice !artisan #mountain,clock
belgium 5 4 @none !chef #chocolate
holland 6 5 @wind !artisan #windmill,tulip
netherlands 5 4 @wind !artisan #windmill,tulip
thailand 6 6 @spirit !brawler #temple,elephant
vietnam 6 6 @nature !ninja #jungle,dragon
indonesia 5 5 @fire,water !ranger #volcano,island
malaysia 5 5 @nature !ranger #jungle
singapore 6 6 @water !artisan #lion,city
philippines 5 5 @water !pirate #island
pakistan 5 5 @earth !knight #mountain
afghanistan 5 5 @earth !warlord #mountain
mongolia 5 7 @wind !warlord #horse,steppe
nepal 6 7 @ice,spirit !monk #mountain
africa 9 8 @earth,nature !beast #savanna,lion,sun
europe 7 6 @none !knight #ancient
asia 7 7 @spirit !sage #ancient
`);

/** Cities, mountains and rivers. */
export const CITIES = group({ tier: 6, c: [62, 84], a: [56, 82], arch: 'bard', tags: ['place', 'city'], concept: 'the pulse of {w}' }, `
telaviv 7 7 @water,light !bard #beach,night
haifa 5 5 @water !ranger #sea,mountain
eilat 5 6 @water,light !striker #sea,sun
naples 6 6 @fire !chef #pizza,volcano
madrid 7 7 @fire !striker #football,sun
barcelona 8 8 @light !striker #football,art
lisbon 5 6 @water !bard #sea
munich 5 4 @none !brawler #beer
vienna 6 7 @spirit !bard #music
prague 6 7 @dark !mage #castle
budapest 6 6 @water !bard #river
istanbul 7 8 @light !sage #bazaar,ancient
cairo 7 8 @earth !sage #pyramid,ancient
dubai 7 7 @metal,light !trickster #gold,tower
baghdad 6 7 @earth !trickster #ancient,bazaar
osaka 5 6 @water !chef #castle,food
seoul 6 6 @spirit !striker #neon
beijing 6 6 @fire !sage #palace
shanghai 6 7 @metal !trickster #neon,tower
hongkong 7 7 @metal !brawler #neon,harbor
bangkok 6 6 @fire !brawler #temple,market
mumbai 6 6 @water !bard #film,sea
delhi 6 6 @fire !sage #ancient,market
newyork 9 9 @metal,light !trickster #tower,neon
losangeles 7 7 @light !bard #film,beach
chicago 6 7 @wind !trickster #jazz,wind
boston 6 5 @water !striker #harbor
miami 7 7 @water,light !striker #beach,neon
california 8 8 @light,water !striker #sun,beach
lasvegas 7 8 @light !trickster #casino,neon
harlem 5 6 @spirit !bard #jazz
toronto 5 5 @ice !striker #tower
rio 6 7 @water,light !striker #carnival
havana 6 7 @fire !bard #music
amsterdam 7 6 @water !trickster #canal,tulip
marrakesh 7 8 @earth,fire !trickster #market,desert
casablanca 7 8 @light !bard #film
manchester 7 6 @metal !striker #football
liverpool 7 6 @water !striker #football,music
monaco 6 7 @metal !striker #casino,race
woodstock 7 8 @spirit !bard #music,festival
himalaya 7 9 @ice,wind !monk #mountain,snow
vesuvius 6 9 @fire !mage #volcano
fuji 7 9 @fire,ice !sage #volcano,mountain
kilimanjaro 6 8 @ice,earth !ranger #mountain
`);

/** Leaders, thinkers, artists, stars. */
export const PEOPLE = group({ kind: 'icon', tier: 5, c: [60, 92], a: [60, 94], tags: ['icon', 'history'], concept: 'a name history remembers' }, `
hitler 8 9 @dark,fire !warlord #tyrant,war ~a_tyrant_of_ruin
stalin 8 8 @metal,ice !warlord #tyrant,steel ~a_tyrant_of_steel
mussolini 6 5 @metal !warlord #tyrant
lenin 7 6 @fire !warlord #revolution
roosevelt 6 6 @light !knight #leader
kennedy 7 7 @light !knight #leader,moon
biden 5 3 @none !sage #leader
mandela 8 9 @light !sage #freedom,leader
thatcher 5 6 @metal !warlord #leader,iron
bengurion 6 7 @light,earth !sage #founder,desert
herzl 6 7 @light !sage #vision,founder
rabin 5 6 @light !knight #peace,leader
netanyahu 6 5 @metal !warlord #leader
goldameir 6 6 @metal !sage #leader
dayan 5 6 @dark !warlord #eyepatch,general
castro 5 6 @fire !warlord #revolution
cheguevara 8 8 @fire !warlord #revolution
mao 7 7 @fire !warlord #revolution
kissinger 4 4 @none !sage #diplomat
oppenheimer 8 9 @fire,void !sage #atom,scientist
copernicus 7 8 @light !sage #stars,scientist
freud 7 7 @spirit !sage #dream,mind
nietzsche 7 8 @void !sage #philosopher
marx 7 6 @fire !sage #philosopher
kafka 6 8 @dark !sage #writer,insect
tolstoy 6 7 @ice !sage #writer
dostoevsky 6 7 @dark !sage #writer
hemingway 6 7 @water !brawler #writer,sea
orwell 6 7 @dark !sage #writer
tolkien 8 8 @nature !sage #writer,ring
rowling 6 6 @spirit !mage #writer
twain 5 5 @water !bard #writer,river
poe 6 8 @dark !bard #raven,writer
voltaire 5 6 @light !sage #writer
descartes 6 6 @light !sage #philosopher
kant 5 5 @light !sage #philosopher
hegel 4 4 @void !sage #philosopher
spinoza 5 6 @light !sage #philosopher,lens
maimonides 6 6 @light !sage #healer,philosopher
rambam 6 6 @light !sage #healer,philosopher
laotzu 6 7 @spirit !monk #philosopher
euclid 6 6 @light !sage #geometry
hippocrates 6 6 @nature !sage #healer
rembrandt 7 7 @dark,light !artisan #painter
vermeer 5 6 @light !artisan #painter,pearl
monet 7 7 @water,light !artisan #painter,flower
dali 7 8 @void !trickster #painter,dream
warhol 6 7 @light !artisan #painter
banksy 6 8 @dark !trickster #painter,street
fridakahlo 7 8 @nature !artisan #painter,flower
donatello 6 6 @earth !artisan #sculptor
chopin 7 8 @spirit !bard #piano
vivaldi 6 7 @wind !bard #violin
verdi 5 6 @fire !bard #opera
tchaikovsky 6 7 @ice !bard #ballet
spielberg 7 7 @light !artisan #film
tarantino 7 7 @fire !trickster #film
kubrick 6 7 @void !artisan #film
chaplin 7 7 @none !trickster #film,comedy
schwarzenegger 7 7 @metal !brawler #muscle,film
stallone 6 6 @earth !brawler #boxing,film
travolta 5 5 @light !bard #dance,film
johnnydepp 6 6 @water !pirate #film
dicaprio 7 6 @light !bard #film
bradpitt 7 6 @light !striker #film
tomcruise 7 6 @wind !striker #film
clooney 5 5 @none !bard #film
marilynmonroe 8 9 @light !bard #film,star
audreyhepburn 6 7 @light !bard #film,pearl
beatles 8 8 @spirit !bard #music,beetle
metallica 7 8 @metal,lightning !bard #music,guitar
acdc 7 8 @lightning !bard #music,guitar
kanyewest 6 6 @fire !bard #music
ladygaga 7 7 @light !bard #music
bobmarley 8 8 @nature !bard #music
marley 6 6 @nature !bard #music
mccartney 6 6 @light !bard #music
jagger 6 7 @fire !bard #music
sinatra 7 7 @spirit !bard #music
pavarotti 6 7 @wind !bard #opera
bts 6 6 @light !bard #music
lebronjames 7 7 @metal !striker #basketball
ibrahimovic 6 7 @metal !striker #football
lionelmessi 8 8 @wind,light !striker #football,ball,speed
cristianoronaldo 9 9 @fire !striker #football,ball,speed
hamilton 6 6 @wind !striker #race
conormcgregor 6 7 @fire !brawler #fight
khabib 5 6 @earth !brawler #wrestling,bear
rockefeller 7 7 @metal !trickster #gold,oil
rothschild 7 7 @metal !trickster #gold
santaclaus 8 8 @ice,light !bard #christmas,gift
santa 7 7 @ice,light !bard #christmas,gift
`);

/** Characters from books, films and games. */
export const CHARACTERS = group({ kind: 'icon', tier: 5, c: [66, 90], a: [64, 90], tags: ['icon', 'screen'], concept: 'a hero of legend' }, `
jonsnow 7 8 @ice,dark !knight #wolf,snow
daenerys 6 8 @fire !warlord #dragon,queen
tyrion 5 6 @metal !trickster #lion
sherlockholmes 8 8 @spirit !sage #detective
robocop 6 7 @metal !knight #robot
homersimpson 7 5 @none !trickster #donut
bartsimpson 7 5 @none !trickster #skateboard
tintin 6 5 @wind !ranger #adventure
asterix 6 6 @nature !brawler #potion
obelix 6 6 @earth !brawler #stone
popeye 7 6 @water !pirate #spinach,sailor
bugsbunny 7 6 @nature !trickster #rabbit
donaldduck 7 6 @water !trickster #duck
cinderella 8 7 @light !bard #glass,princess
rapunzel 7 7 @light !mage #hair,tower
pocahontas 7 7 @nature,wind !ranger #river
winniethepooh 6 4 @nature !beast #bear,honey
walterwhite 6 7 @void !artisan #chemistry
heisenberg 7 8 @void !sage #chemistry,scientist
lukeskywalker 8 8 @light !knight #force,stars
hansolo 7 7 @wind !pirate #ship,stars
katniss 6 7 @fire !ranger #bow
`);

/** Holy books and holidays. */
export const SACRED = group({ tier: 5, c: [68, 88], a: [70, 90], arch: 'sage', tags: ['sacred'], concept: 'the breath of {w}' }, `
bible 9 8 @light #book,holy
torah 8 8 @light #book,holy
quran 9 8 @light #book,holy
talmud 6 6 @light #book
moshiach 6 8 @light !celestial #messiah
mashiach 6 8 @light !celestial #messiah
shabbat 7 7 @light !monk #rest,candle
hanukkah 7 6 @fire,light !bard #candle,miracle
purim 5 5 @none !trickster #mask,party
passover 6 5 @earth !sage #freedom
ramadan 7 7 @light,spirit !monk #moon,fast
diwali 6 7 @light,fire !bard #lamp
shalom 7 7 @light !monk #peace
`);

/** Dishes everybody knows. */
export const DISHES = group({ tier: 10, c: [66, 86], a: [50, 76], el: ['nature'], arch: 'chef', tags: ['food'], concept: 'a legendary {w}' }, `
falafel 6 4
hummus 6 4
shawarma 7 4 @fire
shakshuka 5 4 @fire
tiramisu 7 7 @dark #coffee
kebab 5 3 @fire
baklava 5 5 #honey
baguette 5 3
schnitzel 5 2
couscous 4 2
paella 5 4 @fire,water
nachos 5 4 @fire
`);

export const FAMOUS = [...COUNTRIES, ...CITIES, ...PEOPLE, ...CHARACTERS, ...SACRED, ...DISHES];
