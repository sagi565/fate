// World-famous proper names that are not people or characters. Everyone knows them, so
// everyone would try to claim them. (Mickeymouse is here as the brand's own two-word mark.)
import { group } from './dsl';

export const BRANDS = group({ kind: 'icon', tier: 7, c: [62, 90], a: [52, 84], arch: 'artisan', tags: ['icon', 'brand'], concept: 'a name on every sign' }, `
google 8 7 @lightning,light !sage #search,knowledge,internet
youtube 7 6 @light !bard #video,internet
facebook 5 3 @none !bard #social,internet
instagram 5 4 @light !bard #photo,internet
tiktok 6 5 @lightning !bard #dance,video
twitter 5 4 @wind !bard #bird,social
netflix 6 6 @dark !bard #film
spotify 5 5 @wind !bard #music
amazon 7 7 @nature,water !warlord #river,warrior
microsoft 5 4 @metal !artisan #computer
samsung 5 4 @metal !artisan #tech
iphone 5 4 @metal !artisan #phone
android 6 6 @metal !artisan #robot
windows 4 3 @light !artisan #glass,computer
sony 5 5 @metal !artisan #tech
nintendo 7 7 @light !trickster #game
playstation 6 6 @lightning !trickster #game
xbox 6 6 @metal !trickster #game
sega 5 6 @water !trickster #game
adidas 5 5 @wind !striker #sport,speed
puma 7 7 @nature !beast #cat,speed
gucci 6 7 @metal !trickster #fashion,gold
prada 5 6 @dark !trickster #fashion
chanel 5 7 @dark !trickster #fashion,perfume
rolex 7 8 @metal !artisan #clock,gold
ferrari 8 9 @fire,metal !striker #car,speed
porsche 6 8 @metal !striker #car,speed
lamborghini 7 9 @metal !striker #car,speed
bugatti 6 8 @metal !striker #car,speed
toyota 4 3 @metal !artisan #car
honda 4 4 @metal !artisan #car
mercedes 6 7 @metal !knight #car,star
bmw 5 6 @metal !striker #car
mcdonalds 5 3 @fire !chef #burger,food
pepsi 5 4 @water !trickster #drink,soda
cocacola 6 5 @water !trickster #drink,soda
nutella 6 6 @none !chef #chocolate,food
oreo 7 6 @dark !chef #cookie,food
lego 7 7 @earth !artisan #brick,build
barbie 8 7 @light !bard #doll,pink
mickeymouse 86 80 56 @light !trickster #mouse,classic ~a_cheerful_mouse_with_round_ears {hw=ears;pri=c81d25}
disney 8 8 @light !bard #magic,castle
marvel 7 8 @light !knight #hero,comics
pixar 5 6 @light !artisan #lamp,film
fortnite 6 6 @wind !ranger #game,build
roblox 6 5 @earth !artisan #game,brick
nasa 6 8 @void !sage #space,rocket
bitcoin 6 7 @metal !trickster #gold,coin
`);
