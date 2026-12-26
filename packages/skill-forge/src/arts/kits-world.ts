// Personal kits, part two: creatures, games, heroes, myths and stadiums. Format: see kits-anime.ts.
import { kit, type ArtKit } from './kit';

export const WORLD_KITS: ArtKit[] = [
  // ------------------------------------------------------------------ pocket creatures
  kit('pikachu raichu pichu', 'lightning', 'ffd83a/ffffe0', 'Shy Mouse, Spark Cheeks, Pocket Thunder, Storm Tail, Lightning Partner, Ten Million Volts', `
Tail Smack|kick|Slap!
Thunder Jolt|ricochet|It hops.
Quick Dash|crossdash|A yellow blur.
Iron Tail|greatcut x0.8 e:metal v:blade|It shines first.
Big Thunder Shock|dome|Cheeks out. Hair up.
Falling Thunder|skybolt|The cloud was his idea.
Electric Ball|megaball x0.7|Flicked off the tail.
Thunder Wave|wave s:shock|Everyone tingles.
Static Coat|aura|Do not pet him now.
Lightning Tackle|crossdash x2|He is the bolt.
Thunder Fang Combo|flurry n7|Zip. Zip. Zip.
Ten Million Volts|skybolt x2.2|With the hat on.
Storm of Sparks|dome x1.6|Chuuuu!
+Friendship|regen,crit|He held on because you asked.`),
  kit('charizard charmander charmeleon', 'fire', 'ff7a2a/ffe88a', 'Small Flame, Tail Torch, Winged Ember, Sky Lizard, Fire Dragon, Blue Blaze', `
Claw Swipe|cut v:claw e:none|The tail flame flickers.
Flamethrower|breath n6|He opens his mouth, and the forest is warmer.
Dragon Claw|flurry n4 v:claw|Green light on the claws.
Wing Cut|flyslash e:wind|One beat of the wings.
Flame Charge|crossdash|Nose down, wings back.
Fire Spin|vortex e:fire|A ring you cannot leave.
Sky Drop|slam|He picks you up. That is the first half.
Fire Blast|megaball x1.1|A burning star with five points.
Dragon Dance|aura up:atk,speed|He is showing off.
Overheat|dome x1.7|White hot.
Heat Wave|wave e:fire|The air itself.
Blue Dragon Shape|become x1.4 c:2a6aff/e0f0ff|Black scales, blue fire.
Burning Sky|megabeam x1.8|The stadium is on fire.
+Proud|atk,crit|He listens only if he respects you.`),
  kit('mewtwo mew', 'spirit', 'b06aff/ffe8ff', 'Glass Tank, Made Not Born, Psychic Clone, Armoured Mind, Strongest Mind, Reason to Live', `
Mind Tap|shot|He did not lift a finger. He lifted you.
Psychic Grip|grasp s:stun|Weight is only an opinion.
Shadow Sphere|megaball x0.7 e:dark|Quiet and purple.
Star Swarm|seeker n6 e:light|They never miss.
Teleport|blink|Elsewhere.
Psycho Cut|flyslash n2|A thought with an edge.
Barrier|wall v:shield|No.
Psychic Wave|dome|The glass broke first.
Spoon of Will|bigfist|Bent space, not bent metal.
Psystrike|vortex x1.8|The whole room folds.
Recover|heal|The cells remember.
Awakened Mind|become|Smaller, lighter, far worse.
Aura Storm|seeker n12|Every one of them thinks.
+Why Am I Here|mana,crit|He is still asking.`),
  // ------------------------------------------------------------------ games
  kit('mario supermario', 'fire', 'e83a2a/ffe07a', 'Plumber, Jumper, Mushroom Hero, Fire Flower, Star Runner, Super Plumber', `
Hammer Tap|cut v:hammer e:none|From the barrel days.
Stomp|slam e:none x0.9|Always on the head.
Bouncing Fire|lob v:fireball|Boing. Boing. Hot.
Coin Punch|uppercut e:metal|Ding!
Pipe Trip|blink e:none|In one, out another.
Cape Spin|tornado n3 e:wind|He bought it with a feather.
Super Mushroom|become x1.5|He grows. The music does not stop.
Shell Kick|ricochet v:rock e:none|Watch out, it comes back.
Giant Hammer|greatcut v:hammer e:none|Bigger than he is.
Fire Finale|breath n8 x1.4|Two arms, two spirals.
Block Wall|wall|One of them has a coin.
Invincible Star|become x1.2 c:ffe83a/ffffff|You know the tune.
Triple Jump Slam|slam x1.8|Wah! Wah! Yahoo!
+One More Life|regen,hp|Green mushroom.`),
  kit('sonic sonicthehedgehog', 'wind', '2a6aff/c8e8ff', 'Fast Kid, Ring Collector, Blue Blur, Loop Runner, Chaos Runner, Golden Hedgehog', `
Spin Kick|kick|Too slow.
Spin Dash|crossdash|Rev, rev, rev, gone.
Homing Attack|tackle s:stun|He just hits it.
Blue Tornado|tornado n5|He ran in a circle.
Ring Toss|volley n6 v:ring e:light|Pretty. Painful.
Bounce Slam|slam|Boing.
Sonic Wind|flyslash|A blade of blue air.
Light Speed Step|blink e:light|He followed the rings.
Figure Eight|flurry n9 v:fist|He was tapping his foot in between.
Chaos Pause|timestop c:3aff9a/ffffff|One green stone.
Loop the Loop|kickarc n4 x1.3|Round and round.
Golden Shape|become c:ffd83a/ffffff|Seven stones, and he floats.
Super Boost|crossdash x2 c:ffd83a/ffffff|The finish line moved.
+Chili Dogs|speed,regen|With everything.`),
  kit('kratos', 'fire', 'd83a2a/ffb060', 'Captain of Men, Ashen Warrior, Chained Blades, God Killer, Father, God of War', `
Chained Blades|whip n2|The chains are burned into his arms.
Blade Whirl|tornado n5|Two fires on two chains.
Leviathan Throw|boomerang e:ice v:blade s:freeze c:8ad8ff/ffffff|He opens his hand. It comes back.
Shield Bash|tackle e:metal|Boy. Stay behind him.
Chain Drag|grasp s:root|Come here.
Spartan Kick|bigfist e:none|Into the well.
Frost Cleave|greatcut e:ice c:8ad8ff/ffffff|The axe drinks the cold.
Rage|aura c:ff2a1a/ffb060|The quiet is over.
Arrows, Boy|pet v:clone b:shooter a:arrow|Loose!
Rage of the Gods|flurry n12 x1.6|Olympus remembers.
Spear Storm|volley n6 v:arrow e:wind|He made it himself. It breaks, and there is another.
Blade of Olympus|greatcut x2.2 e:light c:4ab8ff/ffffff|He ended a pantheon with it.
Chains of Olympus|whip n5 x1.7|Everything within reach.
+We Must Be Better|def,regen|Do not be sorry.`),
  kit('link', 'light', '4ac84a/ffffc8', 'Forest Boy, Village Hero, Sword of the Woods, Chosen Hero, Master of the Blade, Hero of Time', `
Sword Cut|cut|Hyah!
Spin Attack|tornado n3|Hold it. Hold it. Now.
Boomerang|boomerang v:blade e:wind|It brings back apples.
Rolling Cut|crossdash|He rolls everywhere. Everywhere.
Bow Shot|megabeam x0.6|Right in the eye.
Hook Chain|whip n1 e:metal|It is always in the third dungeon.
Mirror Shield|wall v:shield|Back to you.
Jump Slash|slam v:blade|From the rock.
Potion|heal|Red. In a bottle.
Sword of Sealing|flyslash n3 x1.3|At full hearts, the blade sings.
Bombs|lob v:ball e:fire|Next to the cracked wall.
Light Arrow|megabeam x1.8|For the final eye.
Fairy Fountain|dome x1.5|A small bell, and pink light.
+Pots|crit,regen|He will be back for the vase.`),
  kit('sephiroth', 'dark', '5a6a8a/e8f0ff', 'Perfect Soldier, Silver General, Long Blade, One Wing, Fallen Hero, Meteor Caller', `
Long Blade|cut|Two metres of it.
Eightfold Cut|flurry n8|Count them after.
Crescent Edge|flyslash n2|The air falls in pieces.
Shadow Flare|seeker n5|Little black suns.
One-Winged Glide|blink|Feathers, black ones.
Hell's Gate|greatcut|Down, with the whole blade.
Octave Thrust|crossdash|Straight through.
Pillar of Night|spikes n3|The church floor opened.
Wing|aura|Only one. It is enough.
Heartless Angel|grasp x1.8 s:stun|You have one breath left.
Endless Cuts|flurry n12|Slowly, for him.
Star Falls|meteor x2|A good day to become a god.
Burning Village|breath e:fire x1.5|He walked through the fire.
+Will Not Be a Memory|crit,atk|He said so.`),
  kit('subzero', 'ice', '6ac8ff/ffffff', 'Clan Apprentice, Cold Hands, Frozen Mask, Grandmaster, Winter Blood, Zero', `
Cold Palm|jab n2|The breath shows.
Ice Ball|shot s:freeze|Hold that pose.
Slide|crossdash|Low.
Ice Clone|wall v:clone|You hit it. Bad idea.
Frost Hammer|slam v:hammer|Made just now.
Ground Freeze|spikes n3 s:slow|Do not run.
Ice Daggers|volley n5 v:shard|One for each finger.
Cold Front|breath|He exhaled.
Chained Spear|whip e:fire s:stun c:ffb01a/ffffff|A rival's trick. Get over here, says the rival.
Deep Freeze|dome x1.8 s:freeze|Nothing moves.
Arctic Combo|flurry n8 v:fist|Finish it.
Absolute Zero|greatcut x1.8 s:freeze|Atoms stop too.
Winter Storm|meteor e:ice v:shard|The clan sends regards.
+Cold Blood|def,crit|Always calm.`),
  // ------------------------------------------------------------------ capes
  kit('batman brucewayne', 'dark', '3a4460/ffe03a', 'Orphan, Night Watcher, Masked Detective, Shadow of the City, Prepared Man, The Night', `
Gauntlet Strike|jab n2 e:none|Out of the dark.
Bat Blades|volley n3 v:bird e:metal|Always one more in the belt.
Grapple Pull|whip n1 e:metal s:stun|From the rooftop.
Cape Dive|slam|The gargoyle moved.
Smoke Vanish|blink|He does that.
Counter Combo|flurry n6 v:fist e:none|He heard you breathe.
Sticky Charge|lob v:ball e:fire|Beep. Beep.
Swarm Call|seeker n8 v:bird|A signal only they hear.
Fear|roar s:weaken|Criminals are a superstitious lot.
Night Car Run|crossdash x2 e:fire|The street is closed.
Plan for This|field s:slow|There is a plan for everyone.
Knightfall Storm|flurry n14 x1.6 v:fist|No powers. None at all.
Great Swarm|vortex x1.8 v:bird|The sky is wings.
+Prepared|def,crit|It is in the belt.`),
  kit('superman clarkkent kalel', 'light', '2a6aff/ff4a3a', 'Farm Boy, Clumsy Reporter, Red Cape, Hero of the City, Last Son, Tomorrow', `
Farm Punch|jab|He is being careful.
Eye Beams|megabeam x0.8 e:fire c:ff2a1a/ffd0a0|He is sorry about the wall.
Flying Punch|tackle|Is it a bird?
Ice Breath|breath e:ice s:freeze c:b0e8ff/ffffff|Mint.
Thunder Clap|roar e:wind|Just his hands.
Rooftop Slam|slam|He put the building back later.
Super Speed Blows|fistrain n9|All before the glasses hit the floor.
Lift and Throw|megaball e:earth v:rock|A truck. An empty one.
Sunlight|heal|A yellow star will do.
World of Cardboard|onepunch x2|For once, he can let go.
Eye Beam Sweep|megabeam x1.3 e:fire c:ff2a1a/ffffff|Left to right.
Sun Dive|become c:ffd83a/ffffff|He went into it. He came out.
Around the World|crossdash x2|He came back from the other side.
+Bulletproof|def,hp|It tickles.`),
  kit('spiderman peterparker', 'nature', 'e82a3a/ffffff', 'Bitten Kid, Friendly Neighbor, Wall Crawler, Web Swinger, Amazing Hero, Great Responsibility', `
Quick Kick|kick e:none|Sorry! Habit.
Web Shot|shot v:web s:slow|Right in the eyes.
Web Yank|whip n1 v:web|Come say hi.
Web Swing Kick|crossdash e:none|From the lamp post.
Web Bind|grasp v:web s:root|Stay. Police will be here soon.
Impact Web|onepunch x0.8 v:web|Splat.
Wall Hop|blink e:none|He is on the ceiling. Is he ever not?
Joke Combo|fistrain n8 e:none|He is still talking.
Web Trampoline|uppercut|Boing.
Maximum Web|dome x1.8 v:web s:root|Everything is sticky now.
Manhole Frisbee|disc e:metal|Classic.
Iron Legs|flurry n12 x1.6 e:metal c:e82a3a/ffd83a|Four extra arms. Thanks, mister.
Hold the Train|onepunch x1.8|He held it.
+Tingle|speed,crit|Behind you!`),
  kit('ironman tonystark', 'metal', 'e83a2a/ffe07a', 'Genius in a Cave, Boots and Palms, Red and Gold, House Party, Nano Suit, The Snap', `
Palm Shot|shot e:light c:9ae8ff/ffffff|Pew.
Chest Beam|megabeam c:9ae8ff/ffffff|All power to the front.
Boot Rush|tackle e:fire|Straight through the window.
Micro Missiles|seeker n8 e:fire|Little shoulder doors open.
Laser Sweep|flyslash e:light c:ff3a3a/ffffff|Everybody duck.
Palm Barrage|gunfire n7 e:light c:9ae8ff/ffffff|Both hands.
Suit Up|become x1.1|It fits in a suitcase.
House Party|pet n3 v:gear b:shooter a:beam|They fly themselves.
Energy Shield|wall v:shield|Nano.
Big Buster|bigfist x2|Sleep. Go to sleep.
Cluster Cannons|megabeam n2 e:light c:9ae8ff/ffffff|It opened like a flower.
The Snap|dome x2 e:light c:ffffff/ffd83a|And he...
Orbital Strike|skybolt x1.8 e:light|The satellite was his too.
+Genius|mana,crit|Built it with scraps.`),
  kit('hulk brucebanner', 'earth', '4ac83a/d0ff90', 'Mild Doctor, Angry Man, Green Fist, Rage Giant, World Breaker, Strongest There Is', `
Backhand|jab|Puny.
Ground Smash|slam x1.2|Both fists.
Thunder Clap|roar x1.1 e:wind|The windows left.
Rock Throw|megaball v:rock x0.9|It was part of the road.
Giant Leap|crossdash|Three blocks per jump.
Rag Doll|flurry n5 v:fist|Left. Right. Left. Right.
Angry|aura c:4aff3a/ffffff|You would not like it.
Rage Punches|fistrain n8 x1.3|He is only getting started.
Bite of Gamma|heal|It closed already.
World Breaker|spikes n8 x2|One step. The coast moved.
Car Gloves|bigfist x1.6 e:metal|A door on each hand.
Always Angry|become x1.8|That is his secret.
Endless Smash|fistrain n14 x1.9|The madder he gets.
+Madder and Stronger|atk,regen|There is no upper limit.`),
  kit('thor', 'lightning', '4a9aff/ffffff', 'Proud Prince, Banished God, Hammer Bearer, Prince of Storms, King of Thunder, Worthy', `
Hammer Swing|cut v:hammer|Have at thee.
Returning Hammer|boomerang v:hammer x1.2|It always knows the way home.
Thunder Call|skybolt|Point it up.
Hammer Flight|crossdash v:hammer|Throw it. Do not let go.
Spinning Hammer|tornado n4 v:hammer|A shield and a storm.
Forked Lightning|ricochet x1.2|It finds the others.
Thunder Landing|slam v:hammer x1.2|Every window in the street.
Godly Beam|megabeam|From the hammer to the horizon.
Goats|pet n2 v:beast|They scream.
Lord of Lightning|become x1.2|He was never the god of hammers.
Storm Axe|boomerang v:blade x1.6|It cut the rainbow.
Bring Them All|skybolt x2.4|He landed. The army did not.
Gathering Storm|vortex x1.5 e:lightning|The clouds take his side.
+Worthy|def,hp|Try to lift it. Go on.`),
  kit('thanos', 'void', 'a04aff/ffd83a', 'Mad Titan, Conqueror, Stone Collector, Golden Fist, Balance, Inevitable', `
Titan Fist|jab|Fun is not something one considers.
Power Stone Punch|onepunch c:a02aff/ffffff|Purple knuckles.
Double Blade|boomerang v:blade e:metal x1.3|It is balanced, of course.
Space Step|blink c:3a7aff/ffffff|Blue smoke.
Moon Throw|meteor x1.2|He pulled it down.
Mind Beam|megabeam c:ffd83a/ffffff|Submit.
Reality Ripple|dome s:confuse c:ff3a3a/ffffff|It was all bubbles.
Soul Pull|vortex e:spirit c:ff8a1a/ffffff|Hard choices.
Time Turn|timestop c:3aff8a/ffffff|Once more.
Six Stones|megabeam x1.9 c:ffb0ff/ffffff|All of them, at once.
Titan Rush|fistrain n8 x1.3|No stones. Just him.
Half|dome x2.2 c:ffd83a/ffffff|Snap.
Rain of Fire|meteor x1.6 e:fire|From the ship above.
+Inevitable|def,hp|Dread it. Run from it.`),
  kit('deadpool wadewilson', 'metal', 'e82a2a/ffffff', 'Patient, Mercenary, Red Suit, Fourth-Wall Breaker, Cannot Die, Star of This Game', `
Twin Swords|cut n2|Chop chop.
Two Pistols|gunfire n6|Counting bullets is hard.
Sword Dash|crossdash|Maximum effort!
Teleport Belt|blink|It works. Sometimes. Ow.
Grenade Surprise|lob v:ball e:fire|Is this yours?
Slice Party|flurry n9|Cue the music.
Grow It Back|heal|Tiny hand. Do not stare.
Giant Mallet|greatcut v:hammer|He found it backstage.
Taco Break|aura|He bought you one. No he did not.
Bang Bang Bang|gunfire n14 x1.4|Twelve bullets. He counted this time.
Talk to the Player|roar s:confuse|Hey, you. Yes, you, with the keyboard.
Superhero Landing|slam x2|It is really hard on the knees.
Everything in the Bag|flurry n14 x1.5|He forgot the bag last time.
+Healing Factor|regen,hp|That will be a problem for tomorrow.`),
  // ------------------------------------------------------------------ far galaxies and old books
  kit('vader darthvader anakin', 'dark', 'ff2a2a/ffffff', 'Desert Slave, Chosen Pilot, Fallen Student, Dark Lord, Black Armour, Father', `
Red Blade|cut|Breath in. Breath out.
Unseen Choke|grasp s:stun,silence|He finds your lack of faith disturbing.
Blade Throw|boomerang x1.3|It hums all the way back.
Force Shove|onepunch e:void c:9ab0ff/ffffff|You are in the way.
Relentless Lunge|crossdash|He only ever walks. Then, once, he does not.
Pull|vortex|Come here.
Hallway Walk|flurry n6|The lights went out. Then one came on.
Crushed Metal|meteor e:metal v:rock x0.9|He took the wall with him.
Meditation Shell|heal|The breathing gets slower.
Hallway of Red|flurry n14 x1.6|Open the door. OPEN THE DOOR.
Anger|aura c:ff1a1a/ffa0a0|Give in to it.
Fist of the Empire|grasp x2 s:stun|A whole ship, held still.
Red Judgment|flyslash n3 x1.3|He was once the best of them.
+Black Armour|def,hp|More machine now than man.`),
  kit('yoda skywalker lukeskywalker obiwan kenobi obiwankenobi jedi', 'light', '4aff6a/ffffff', 'Farm Student, Padawan of Dust, Green Blade, Master of Calm, Elder of the Order, One with Everything', `
Light Blade|cut|Hmmm.
Force Push|onepunch x0.9 e:wind|Size matters not.
Somersault Cut|tornado n5|The cane was not needed.
Blade Throw|boomerang x1.1|Back to the hand, it comes.
Leap|blink|High ground.
Lift the Ship|megaball v:rock e:earth|Do. Or do not.
Deflect|field|Every bolt goes home.
Calm Mind|heal|Breathe.
Mind Trick|roar s:confuse|These are not the ones.
Wave of the Living World|wave x1.8 e:spirit|It surrounds us. It binds us.
Flowing Form|flurry n9|Small. Everywhere.
Blue Ghosts|phantom n3 x1.7 e:spirit c:6ab8ff/ffffff|They were always with him.
Falling Stones|meteor v:rock e:earth|Old tricks.
+Patience|mana,regen|Nine hundred years of it.`),
  kit('gandalf', 'light', 'ffffff/ffe8a0', 'Grey Wanderer, Firework Maker, Staff Bearer, Bridge Keeper, White Rider, Keeper of the Flame', `
Staff Tap|cut v:staff|Never late.
Light of the Staff|megabeam x0.8|Look to the east.
Firework Dragon|dragon e:fire|The hobbits built it. Sort of.
Bridge Breaker|slam|The staff meets the stone.
Old Sword|crossdash e:metal c:9ad8ff/ffffff|It glows when they are near.
Blinding Flash|dome s:blind|Fools!
Smoke Ring Ship|vortex e:spirit|It sailed right through.
Lightning on the Peak|skybolt e:lightning|He fought it for ten days.
Great Eagles|pet n2 v:bird|Why not sooner? Do not ask.
Flame of the Secret Fire|breath n8 x1.8 e:fire|He serves it. He wields it.
Voice of Thunder|roar x1.4|The room grew dark.
White Return|become c:ffffff/fff0c0|He was sent back.
Dawn of the Fifth Day|wave x1.8 e:light|Riders, and the sun behind them.
+Long Beard|mana,def|Three hundred lives of men.`),
  kit('elsa icequeen', 'ice', '9ae0ff/ffffff', 'Hidden Princess, Cold Hands, Runaway Queen, Builder of Ice, Snow Queen, Fifth Spirit', `
Frost Flick|shot v:shard|The gloves are off.
Ice Spikes|spikes n3|Stay back!
Snow Swirl|tornado n4|It follows her hands.
Snowball Storm|volley n7 v:shard|Do you want to play?
Ice Slide|crossdash|A road appears under her.
Frozen Heart|grasp s:freeze|She did not mean to.
Ice Wall|wall v:shard|Leave her alone.
Snow Giant|pet v:beast|Marshmallow.
Winter Gown|aura|One step, and the dress was ice.
Endless Winter|dome x1.9 s:freeze|In July.
Snowflake Blade|disc|Six perfect points.
Horse of the Sea|wave x1.8 c:6ac8ff/ffffff|She tamed the water.
Palace of Ice|spikes n8 x2|One stamp of the foot.
+The Cold Does Not Bother Her|def,mana|It never has.`),
  kit('godzilla', 'lightning', '4ab8ff/ffffff', 'Deep Footprint, Something in the Bay, Walking Reactor, King of Monsters, Burning Giant, God of Destruction', `
Claw Swipe|cut v:claw e:none|A district.
Atomic Breath|megabeam x1.2|The spines light up first. Run then.
Tail Sweep|kickarc n1 x1.5 e:none|Slowly, then all at once.
City Rampage|tackle x1.4|Buildings are a kind of grass.
Roar|roar x1.3|You know this sound.
Stomp|slam x1.3 e:earth|A footprint with a street in it.
Tidal Rise|wave e:water|He stood up in the bay.
Nuclear Pulse|dome x1.3|From every scale.
Reactor Heal|heal|It eats radiation.
Violet Breath|megabeam x2 c:b04aff/ffffff|Thin as a thread, right through the city.
Tail Beam|flyslash n3 x1.4|From the other end.
Burning Shape|become x2 e:fire c:ff5a1a/ffe08a|The buildings melted before he touched them.
Down the Throat|megabeam x2.2|He held its jaws open.
+King|hp,def|Let them fight.`),
  kit('wukong sunwukong monkeyking', 'wind', 'ffb03a/ffe8a0', 'Stone Egg, Handsome Monkey, Staff Thief, Heaven Troublemaker, Great Sage, Buddha of Victory', `
Staff Poke|cut v:staff|It lives in his ear.
Growing Staff|bigfist v:staff e:metal|Longer. Longer!
Staff Whirl|tornado n5 v:staff|Nothing gets through.
Cloud Somersault|crossdash|A hundred thousand miles.
Hair Monkeys|pet n4 v:clone|Pluck. Blow.
Staff Quake|slam v:staff e:earth|Eight tons.
Stop!|grasp s:stun|A very rude spell.
Seventy-Two Shapes|become v:beast|A tiger. A temple. The tail gave it away.
Peach of Heaven|heal v:food|He ate all of them.
Pillar of the Sea|greatcut v:staff x2 e:metal c:ffc83a/ffffff|It used to hold down an ocean.
Golden Eyes|megabeam x0.8 e:fire|He sees what you really are.
Giant Ape|phantom n4 x2|Heaven sent an army. It was not enough.
Thousand Staffs|flurry n12 x1.5 v:staff|Every hair has one.
+Immortal Five Times Over|regen,def|They crossed his name out. He did it himself.`),
  kit('zeus jupiter', 'lightning', 'ffe85a/ffffff', 'Hidden Child, Cloud Gatherer, Titan Breaker, Lord of the Sky, King of Olympus, Father of Gods', `
Spark Flick|shot v:bolt|He was bored.
Thrown Bolt|megabeam x0.9|The one-eyed smiths made it.
Judgment|skybolt|From a clear sky.
Swan Step|blink|You did not see a swan.
Chain of Heaven|ricochet x1.2|Everyone who laughed.
Storm Mantle|dome|Do not come closer.
Eagle|pet v:bird|It sees everything. It tells him.
Cloud Fist|bigfist x1.4|A cloud with knuckles.
Aegis|wall v:shield|Even gods look away.
Wrath of Olympus|skybolt x2.3|Not one bolt. All of them.
Thunder Throne|dome x1.4|Kneel within the circle.
King of the Sky|become x1.5|He stopped pretending to be a man.
Titan Fall|meteor x1.7|He did this to his own father.
+King of Gods|atk,mana|Even fate asks politely.`),
  kit('odin wotan', 'spirit', '6a8aff/ffffff', 'One-Eyed Stranger, Rune Reader, Raven Lord, Spear of Fate, Hall of the Slain, All-Seeing', `
Spear Jab|cut|He needed only one eye.
Spear That Never Misses|dragon v:arrow x0.8|It has already hit you.
Two Ravens|pet n2 v:bird b:shooter a:feather|Thought and Memory.
Eight-Legged Charge|crossdash|The hooves do not touch the ground.
Rune Storm|seeker n7|Each one is a word.
Rune of Binding|grasp s:root|Nine nights on a tree for this.
Wolves|pet n2 v:beast|He gives them his dinner.
Hanged Man's Sight|aura up:crit,mana|One eye for a drink of water.
Cold Wind of the Hunt|flyslash n3 e:wind|Stay indoors tonight.
Wild Hunt|wave x1.8 v:beast|The dead ride with him.
Spear Rain|meteor v:arrow e:metal|The war begins when he throws.
Last Battle|phantom n5 x1.9|He knows how it ends. He goes anyway.
Hall of the Slain|dome x1.6|They fight all day and feast all night.
+Mead of Poets|mana,crit|He stole it as an eagle.`),
  kit('dracula vlad alucard', 'dark', 'c81a3a/ffc0c8', 'Pale Guest, Castle Lord, Bat Cloud, Night Count, Blood King, First of the Night', `
Claw|cut v:claw|Good evening.
Blood Drain|orbthrust s:bleed|I never drink... wine.
Bat Swarm|seeker n7 v:bird|He is all of them.
Mist Form|blink|Under the door.
Impaling Spikes|spikes n4 e:metal|An old habit.
Hypnotic Gaze|grasp s:sleep|Look at him. Closer.
Wolf Shape|crossdash v:beast|Children of the night.
Blood Lances|volley n6 c:d81a3a/ffffff|Yours, a moment ago.
Coffin Rest|heal|Do not open the curtain.
Red Night|dome x1.9|The moon turned with him.
Cape Sweep|tornado n4|Velvet, with an edge.
Great Bat|become v:bird x1.6|The windows burst.
River of Blood|wave x1.7 c:c81a2a/ffb0b0|All of them, still inside him.
+Undying|lifesteal,regen|Four hundred years.`),
  // ------------------------------------------------------------------ stadiums and rings
  kit('messi lionelmessi leomessi', 'light', '6ac8ff/ffd83a', 'Rosario Kid, Little Number Ten, Dribble Master, Free Kick Artist, Golden Boot, Champion of the World', `
Toe Poke|kickball e:none|Left foot.
Curling Free Kick|curveball|Over the wall, under the bar.
Dribble Run|crossdash e:wind|Five defenders. Then the keeper.
Nutmeg|iai e:none|Between the legs. Sorry.
Chip Shot|lob|The goalkeeper is still looking up.
One-Two Pass|ricochet v:ball|There and back.
Low Centre|blink e:wind|You kicked where he was.
Outside-Foot Bend|curveball x1.2 n2|It goes out, and then it does not.
Magic Left Foot|aura|The crowd stands up.
Run From Midfield|crossdash x2 c:ffd83a/ffffff|Sixty metres, eleven touches.
Volley|kickball x1.4|First time.
Golden Ball|megaball v:ball x1.8 c:ffd83a/ffffff|Eight of them on the shelf.
World Cup Night|curveball x1.6 n3 c:6ac8ff/ffffff|Finally.
+Low and Quick|speed,crit|You cannot foul what you cannot catch.`),
  kit('ronaldo cristiano cristianoronaldo cr7', 'fire', 'e82a3a/ffd83a', 'Island Kid, Stepover Winger, Number Seven, Header King, Goal Machine, Best Ever', `
Power Tap|kickball e:none|Training is over? Not for him.
Knuckle Free Kick|kickball x1.4|Legs wide. Breath. It does not spin. It wobbles.
Stepovers|flurry n5 v:fist e:none|Left, right, left, right, gone.
Hanging Header|slam e:wind|He is still up there.
Sprint|crossdash|Thirty-three kilometres an hour.
Bicycle Kick|kickarc n2 x1.3|The other fans clapped.
Penalty|kickball x1.2 n1|He never looks nervous.
Shin-Pad Flick|curveball|Little touch, big problem.
Turn in the Air|roar|You know the shout.
Rocket From Thirty Metres|megabeam v:ball x1.4|The net needed repairs.
Hat Trick|kickball n3|Three, please.
Champions Night|slam x2|When the music plays, he grows.
Thousandth Goal|megaball v:ball x1.9|And counting.
+First In, Last Out|atk,speed|Three thousand sit-ups.`),
  kit('brucelee', 'wind', 'ffd83a/ffffff', 'Street Kid, Student of the Fist, One Inch, Yellow Suit, Water, The Dragon', `
Straight Lead|jab n2 e:none|You did not see it.
One-Inch Punch|onepunch x0.8|One inch. Six metres.
Flying Side Kick|tackle v:fist e:none|Both feet left the ground.
Nunchaku|flurry n7 v:staff e:none|Wataaa!
Hundred Kicks|kickarc n8|He fears the one you practised.
Be Water|blink e:water|Cup. Teapot. River.
Finger Jab|iai v:fist s:stun|Shorter.
Dragon Cry|roar|Birds left the tree.
Bow First|aura up:speed,crit|Then begin.
Fury of the Dragon|dragon x1.7 c:ffd83a/ffffff|It enters.
Room of Mirrors|flurry n10 v:fist|Break the image.
Way of No Way|fistrain n14 x1.7|All styles. No style.
Dragon Kick|kickarc n3 x1.9|He never landed.
+Empty the Mind|speed,mana|Formless. Shapeless.`),
  kit('tyson miketyson', 'earth', 'd83a2a/ffffff', 'Pigeon Kid, Young Contender, Heavy Hands, Champion, Baddest Man, Undisputed', `
Jab Jab|jab n2|Everyone has a plan.
Peekaboo Hook|kickarc n1 v:fist|Under, then around.
Rising Uppercut|uppercut|Lights out.
Body Combination|fistrain n6|Rib. Rib. Chin.
Slip|blink e:none|You punched a shadow.
Overhand Right|onepunch|From the parking lot.
Ring Rush|tackle|The bell just rang.
Corner Pressure|flurry n8 v:fist|There is nowhere to go.
Second Wind|heal|Cut him, he says.
Thirty-Second Knockout|onepunch x2|People were still finding their seats.
Bee Sting|iai v:fist|Float first.
Championship Round|fistrain n14 x1.8|The twelfth.
Earthquake Hook|spikes n4 x1.5|The ring moved.
+Iron Chin|def,atk|Until he got punched.`),
  kit('jacksparrow sparrow', 'water', '3a8a9a/ffe0a0', 'Drunk Sailor, Captain of Sorts, Compass Thief, Black Sails, Cursed Coin, Legend of the Sea', `
Cutlass|cut e:metal|He is left-handed today.
One Shot Pistol|gunfire n1 x1.6 e:metal|He has been saving it.
Rope Swing|crossdash e:none|A plan! No, not a plan.
Rum Bottle|lob v:ball e:fire|Why is it always gone?
Barrel Roll|tackle v:rock|Three men in one wheel.
Fast Talk|roar s:confuse|Which was which again?
Broadside|volley n5 v:ball e:fire|Fire everything! No, not that.
Ghost Crew|pet n2 v:skull|By moonlight, they are thinner.
Run Away|blink|Bravely.
Black Ship|wave x1.9 v:anchor|Faster than the wind.
Duel on the Wheel|flurry n9 e:metal|Mind the gap.
Beast of the Deep|grasp x1.9 v:vine s:root|Hello, beastie.
Whirlpool Battle|vortex x1.7|Get married later.
+Captain's Luck|crit,speed|This is the day they almost caught him.`),
];
