// ============================================================================
// Personal kits, part one. Each block is one character:
//   first line  the basic attack, then two moves per job (jobs 0..5);
//   the first move of jobs 4 and 5 is the ultimate when the rank may hold one;
//   lines starting with + are traits (passives).
// Move line: Name | form options | flavour. Options are explained in forms.ts (ArtOpts).
// The names are our own; the moves themselves play and look like the character.
// ============================================================================
import { kit, type ArtKit } from './kit';

export const ANIME_KITS: ArtKit[] = [
  // ------------------------------------------------------------------ pirates
  kit('zoro roronoazoro roronoa', 'metal', '3fbf6a/d8ffe0', 'Lost Swordsman, Bounty Blade, Three-Blade Hunter, Demon of the East, One-Eyed Sword King, Strongest Blade Alive', `
Three-Blade Cut|cut n3|One in each hand. One in the teeth.
Ogre Cross|crossdash n3|Three blades cross, and he is already behind you.
Tiger Drop|greatcut n2 x0.8|Both blades over the shoulder, then the whole tiger comes down.
Hundredweight Cannon|flyslash|A cut thrown so hard it forgets to stop.
Dragon Whirl|tornado n5|Spin once. Let the wind do the cutting.
Lion Strand|iai|Breathe. One stroke. Sheathe. Even steel falls in half.
Three-Hundredweight Phoenix|flyslash n3 x0.9|Three cutting waves, one for each blade.
Black Rope Hurricane|tornado n7 x1.4 c:2a3b34/7dffb0|A black twister with teeth in it.
Purgatory Ogre Cross|crossdash n3 x1.4 c:6a2fc0/e0b0ff|The same cross, from much further down.
Nine-Blade Spirit|phantom n9 x1.4 c:7a35d8/f0c8ff|Three faces, six arms, nine blades. One of them is smiling.
Dragon-Slaying Flame|greatcut n2 x1.3 e:fire c:ff6a1f/ffe08a|A cut that burns what it opens.
King of the Underworld|phantom n9 x1.8 c:2f9e5a/c8ffd8|Black blades, green lightning, and a king who bows to one captain.
Three Thousand Worlds|crossdash n3 x1.8 c:3fe08a/ffffff|Blades spinning like a mill, and then silence.
+Never Lost a Direction|crit,atk|He knows exactly where he is going. He is wrong.
+Scar on the Chest|def,lifesteal|A wound on the back is a swordsman's shame.`),
  kit('luffy monkeydluffy strawhat strawhatluffy', 'wind', 'e8402a/ffd9b0', 'Rubber Kid, Stretch Rookie, Straw Hat Captain, Steam Fighter, Bounding Giant, Laughing Sun', `
Rubber Jab|jab n2|It comes back. It always comes back.
Stretch Pistol|bigfist|Pull back. Further. Let go.
Rubber Gatling|fistrain n9|Like rain on a deck. Very hard rain.
Slingshot Rocket|tackle|Grab the mast, lean back, become the cannonball.
Rubber Bazooka|bigfist n2 x1.1|Both palms. Full recoil.
Stretch Axe|slam x1.1|A foot goes up past the mast, and then comes down.
Whip Kick|kickarc n2 x1.3|A leg as long as the deck.
Steam Jet Gatling|fistrain n12 x1.2 c:ff7a8a/ffffff|Blood pumping, skin steaming, fists you cannot see.
Red Hawk Fist|bigfist x1.2 e:fire c:ff5a1a/ffe07a|A punch for a brother, on fire.
Giant Knuckle|bigfist x2.2|Blow into the thumb. Keep blowing.
Bounding King Gatling|fistrain n12 x1.7 c:8a1f3a/ffc0c8|Black fists the size of cannonballs, everywhere at once.
Drums of Freedom|become x1.5 c:ffffff/ffe8ff|White hair, white clouds, and a laugh that bends the world.
Island Fist|bigfist x2.8 c:f4ecff/c890ff|A fist as large as an island, swung from the clouds.
+Rubber Body|def,regen|Blunt things only make him laugh.
+Meat First|atk,regen|Better after the third roast.`),
  kit('sanji vinsmokesanji blackleg', 'fire', 'ff8a1f/fff0a0', 'Sea Cook, Black Leg, Kitchen Fighter, Burning Leg, Sky Walker, Prince of Kicks', `
Table Kick|kick n2|Hands are for cooking.
Shoulder Course|kickarc n3 e:none s:stun|A full course, starting with the shoulder.
Mutton Shot|bigfist e:none s:stun x0.9|One straight kick, well done.
Devil's Heel|slam c:ff5a1a/ffe27a|He spins until the shoe glows red.
Sky Walk|blink e:wind|Kick the air. The air holds.
Flame Mutton|kickarc n4 x1.2|The same course, over open fire.
Party Table Spin|tornado n5 e:none|Upside down, legs out, everyone is served.
Hell's Memory|crossdash x1.2 c:ff3a1a/ffd070|A memory from a very bad kitchen.
Grill Shot|spikes n3|Grid marks, both sides.
Blue-Flame Strike|kickarc n8 x1.6 c:3a8aff/e8f8ff|The flame turned blue. The kitchen is closed.
Rain of Kicks|fistrain n10|Too many shoes to count.
Boar of the Blue Flame|crossdash x2 c:2a7aff/ffffff|He is a line of blue fire, and then he is behind you lighting a cigarette.
Collier Finale|flurry n12 c:ffb02a/ffffff|Neck, shoulder, rib, loin, dessert.
+Gentleman's Rule|speed,crit|Some opponents he will simply not kick.
+All Blue Dream|atk,regen|A sea with every fish in it.`),
  kit('ace portgasdace fireace firefist', 'fire', 'ff6a1a/ffe88a', 'Drifter in a Hat, Spade Captain, Flame Brawler, Second Commander, Burning Emperor, Will of the Flame', `
Ember Jab|jab n2|Tip of the hat, spark of the knuckle.
Blazing Fist|bigfist|A fist of fire as tall as a ship.
Fire Guns|gunfire n6|Two fingers. Ten little fires.
Fire Pillar|spikes n3|The ground remembers it used to be a volcano.
Burning Dash|tackle|He is the fire. The fire is in a hurry.
Heat Haze Wall|breath n5|A wall of fire, thrown.
Cross Fire|flyslash|Two arms crossed, one burning cross.
Flame Mirror|field|A ring of flame nobody walks through.
Firefly Glow|seeker n6|Tiny green lights. Do not touch them.
Great Flame Emperor|megaball x1.3 c:ff7a1a/fff4c0|He holds up a second sun.
Fire Dragon Fist|dragon|It leaves his arm with its mouth open.
Last Sunrise|meteor x1.6|Thank you for loving me.
Brother's Flame|bigfist x2|The same fist, passed from hand to hand.
+Logia of Fire|def,regen|You cannot punch a campfire.`),
  kit('trafalgar law trafalgarlaw', 'void', '4ab0ff/e0f8ff', 'Quiet Doctor, Heart Captain, Room Surgeon, Warlord of Hearts, Surgeon of Death, King of the Operating Room', `
Long Blade|cut|Very long. Very sharp. Very calm.
Operating Room|dome|Inside the sphere, he decides where your arm is.
Swap|blink|You were there. Now a pebble is.
Counter Shock|orbthrust e:lightning|Clear!
Injection Shot|iai s:bleed|A small pinch.
Amputate|flyslash x1.2|The cut goes through. You simply come apart.
Rising Rocks|spikes n3 e:earth|The floor stands up at his finger.
Gamma Knife|orbthrust x1.2 c:4affa0/ffffff|Not a mark on the skin.
Radio Cut|flurry n6|The pieces will not go back together. For a while.
Shockwave Room|greatcut n2 x1.6|A blade as long as the island.
Heart Grip|grasp s:stun|He is holding something. It is beating.
Puncture World|dome x1.7 c:3a7aff/ffffff|The room reaches the bottom of the world.
Silent Ward|field s:silence|Quiet, please. Patients are sleeping.
+Steady Hands|crit,speed|Not even a tremor.`),
  kit('kaido', 'lightning', '6a7aff/e0e0ff', 'Unkillable Boy, Raid Captain, Horned Tyrant, Dragon Chief, King of Beasts, Strongest Creature', `
Iron Club|cut v:hammer s:stun|A club with more names than victims. Barely.
Thunder Club|crossdash v:hammer|You did not see him move. Your ribs did.
Blast Breath|megabeam e:fire c:ff7a2a/fff0a0|A mountain was in the way.
Dragon Winds|flyslash n3 e:wind c:60d0ff/ffffff|The dragon inhales. The sky is cut to ribbons.
Drunken Swing|tornado n3 v:hammer|Crying, laughing, swinging.
Dragon Twister|tornado n6 x1.5 e:wind|A storm for each claw.
Sky Bolts|skybolt|He owns the clouds.
Ragnar Smash|slam x1.6|The ground apologises.
Dragon Body|become v:beast x1.6|A blue serpent, longer than the island.
Rising Fire Dragon|dragon x1.5 e:fire c:ff4a1a/ffe080|He is the torch. He is the dragon.
Conqueror's Club|onepunch e:dark c:6a2aff/ffffff|It never touched you. It did not need to.
Eight-Headed Swing|greatcut n8 x1.8|Eight blows arrive as one.
Flame Clouds|meteor e:fire|Clouds he walks on, until he does not.
+Cannot Die|def,regen|They tried forty times.`),
  kit('whitebeard edwardnewgate', 'earth', 'e8f0ff/ffffff', 'Harbour Orphan, Old Sailor, Father of Many, Quake Emperor, Strongest Man, Sea of Sons', `
Great Halberd|cut|One tired swing. Eleven ships.
Quake Fist|onepunch s:stun|He punches the air, and the air cracks.
Halberd Sweep|tornado n2 x1.2|Make room.
Tide-Splitting Charge|tackle x1.2|He walks forward, and the sea gets out of the way.
Air Crack|flyslash s:stun|A crack in nothing at all, moving fast.
Grab the Sky|grasp s:stun|He takes hold of the horizon and pulls.
Tidal Wall|wave e:water|Two waves, one on each side.
Father's Wrath|slam x1.4|Nobody touches his sons.
Loyal Commanders|pet n2 v:clone|Family first.
World Shaker|spikes n6 x1.8|He could break the world. Today he only breaks this.
Island Tilt|vortex x1.3|Everyone slides.
Last Stand of the Old Age|onepunch x1.7 s:stun|He died standing. Not today.
Halberd of Tremors|greatcut x1.6 s:stun|The tremor sits on the blade like dew.
+Standing Tall|def,atk|Not one wound on his back.`),
  kit('shanks redhairshanks redhair', 'metal', 'd8283a/ffd0c0', 'Cabin Boy, Easygoing Captain, Red-Haired Blade, One-Armed Duelist, Emperor of the Sea, Will of the Conqueror', `
Saber Cut|cut|He put the cup down first.
Drawing Cut|iai|One arm is plenty.
Glare|roar s:stun c:d81a3a/ffb0b0|Half the ship fell asleep.
Red Wave|flyslash|A red line across the sea.
Party Trick|flurry n5|He is still laughing.
Divine Parting|greatcut x1.2 c:c81a2a/ffffff|The clouds step aside.
Captain's Step|blink|He was sitting over there.
Black Lightning Edge|crossdash e:lightning c:1a1a2a/ff4a5a|The blade never touched.
Crushing Will|dome s:stun,weaken|The air becomes very heavy.
Split the Heavens|greatcut x2 c:e81a3a/ffffff|Two swords met. The sky did not survive.
Thousand Duels|flurry n9|They used to fight every day.
Emperor's Will|roar x1.8 n3 s:stun|Do you want to continue? No? Good.
Farewell to an Age|flyslash n2 x1.5|A straw hat, handed on.
+Easy Smile|speed,crit|Spill rum on him, fine. Touch his friends, less fine.`),
  // ------------------------------------------------------------------ ninja
  kit('naruto narutouzumaki uzumaki boruto kurama', 'wind', 'ff9a1f/fff0b0', 'Prankster, Loud Rookie, Orange Ninja, Fox Vessel, Toad Hermit, Hero of the Hidden Village', `
Kunai Rush|jab n2|Kunai in the left. Fist in the right.
Whirling Palm Sphere|orbthrust c:4ab8ff/e8faff|A storm folded into one palm.
Shuriken Fan|volley n5 v:shuriken e:metal|Three stars, then two more for luck.
Shadow Doubles|pet n3 v:clone|One of him was already too loud.
Log Swap|blink e:wind|The blade hits wood. He is already behind you.
Giant Palm Sphere|orbthrust x1.7 c:3aa8ff/ffffff|It got bigger. A lot bigger.
Clone Uppercut Combo|fistrain n6 e:none|Kick, kick, kick, and one from above.
Gale Star Disc|disc x1.7 c:9ae8ff/ffffff|A sphere with four blades of wind, screaming.
Red Fox Cloak|aura c:ff3a1a/ffb060|Something old and angry lends a hand.
Fox Bomb|megaball x1.4 e:dark c:5a1a6a/ff7a4a|Black and white, squeezed until it hums.
Toad Oil Fire|breath e:fire|Hermit wind, toad oil, one spark.
Golden Fox Mode|become x1.5 c:ffc81f/ffffe0|He and the fox bump fists.
Sphere Barrage|fistrain n12 x1.5 c:4ab8ff/ffffff|A thousand of him. A sphere in every hand.
+Never Gives Up|regen,atk|That is his way.
+Endless Stamina|hp,regen|He should have been tired hours ago.`),
  kit('sasuke uchiha sasukeuchiha', 'lightning', '6a7aff/e8f0ff', 'Last Heir, Cold Rookie, Lightning Hand, Avenger, Eye of the Storm, Shadow of the Village', `
Straight Blade|cut|No wasted motion.
Thousand Birds|orbthrust x0.9 c:5ab0ff/ffffff|It sounds like a thousand birds, screaming in one hand.
Great Fireball|megaball e:fire x0.8 c:ff6a1a/ffe88a|Every child of the clan learns this one.
Lightning Lance|iai|The blade ends. The lightning does not.
Lightning Stream|dome|Lightning from every pore.
Lion Drop|slam e:none s:knockup|Kick them up. Follow. Come down heel first.
Phoenix Flowers|volley n7 e:fire v:fireball|Small fires with stars inside.
Black Flame|grasp e:fire s:burn c:1a0a1a/9a3aff|It burns until there is nothing left to burn.
Blade of Storm|flyslash|A cut that arrives with the thunder.
Heavenly Thunder Beast|skybolt x1.8 c:7ab8ff/ffffff|A beast of lightning, falling. It cannot be dodged.
Violet Guardian Arrow|dragon v:arrow e:dark c:8a3aff/f0d0ff|A giant draws the bow.
Perfect Violet Guardian|phantom n4 x1.9 e:dark c:7a2aff/f0d0ff|Wings, armour, a blade as tall as a hill.
Arrow of Every Bird|megabeam c:9a5aff/ffffff|All that hatred, on one string.
+Red Eye|crit,speed|He saw it before you thought it.`),
  kit('kakashi kakashihatake hatake', 'lightning', '9ac8ff/ffffff', 'Late Again, Masked Tutor, Lightning Cutter, Copy Ninja, Captain in the Mask, Reluctant Chief', `
Kunai Slash|cut|He is reading while he does this.
Lightning Cutter|orbthrust|He once cut a lightning bolt in half.
Headhunter|spikes e:earth s:root|Surprise. From below.
Water Dragon|dragon e:water c:3a9aff/d8f8ff|He copied it. It works better now.
Twin Lightning Wolf|crossdash|A wolf made of lightning runs ahead of him.
Ninja Hounds|pet n3 v:beast|Good dogs. Very good dogs.
Mud Wall|wall|With little dogs carved on it.
Purple Bolt|skybolt c:a05aff/f0e0ff|He gave away the eye. He kept the thunder.
Warp Gaze|vortex e:void|A small hole in the world, exactly where you stand.
Copied Arsenal|flurry n10 e:none|A thousand arts. None of them his. All of them his.
Lightning Net|dome|Do not step on the wires.
Two-Eyed Guardian|phantom n4 x1.7 c:6aa8ff/ffffff|For one battle, a friend lends him both eyes.
Lightning Star Disc|disc x1.5|Folded space, thrown.
+Little Orange Book|mana,speed|Do not interrupt.`),
  kit('itachi itachiuchiha', 'fire', 'd81a2a/ffb0a0', 'Quiet Prodigy, Masked Captain, Crow Walker, Clan Shadow, Red Moon, The Truth', `
Kunai Flick|shot v:shuriken e:metal|His hands never moved.
Crow Scatter|seeker n5 v:bird e:dark|He was crows the whole time.
Great Fireball|megaball x0.8|Calm voice. Enormous fire.
Eightfold Shuriken|volley n8 v:shuriken e:metal|Two collide. Eight arrive.
Crow Step|blink e:dark|Feathers.
Black Flame|grasp s:burn c:140a14/ff3a3a|Fire the colour of nothing.
Finger Point|grasp s:stun e:dark|You looked at his finger. It is already over.
Crimson Moon|dome s:stun,weaken e:dark c:c81a2a/ff9090|Three days, in one blink.
Water Fangs|spikes e:water n3|Nobody saw the hand signs.
Red Guardian|phantom n3 x1.7 c:ff4a1a/ffd0a0|Ribs, then arms, then a sword from an old song.
Mirror of Refusal|wall v:shield|It turns away everything.
Loop of Fate|timestop c:c81a2a/ffd0d0|You will do this again. And again. Until you understand.
Sealing Blade|greatcut x1.6|What it cuts, sleeps forever.
+Sees Everything|crit,mana|Forgive him. Another time.`),
  kit('madara madarauchiha', 'fire', 'b81a3a/ffb070', 'Riverside Boy, Clan Head, Fan of War, Ghost of the Clan, Master of the Moon, Dream of Eternity', `
War Fan|cut e:wind|It is a fan. It is also a wall. It is also a club.
Sea of Fire|breath n6 x1.2|It took a hundred ninja to put it out.
War Dance|crossdash n3|One man against an army. The army is losing.
Fan Return|flyslash e:wind|Thank you. Have it back.
Fire Dragon Heads|dragon|One breath, many heads.
Blue Ribs|phantom n2 c:3a7aff/d0e8ff|A skeleton of light stands around him.
Black Rods|volley n6 v:spike e:dark s:slow|Sit down.
Heavenly Pull|vortex e:void|Come here.
Blue Guardian Blades|phantom n4 x1.3 c:3a7aff/ffffff|And do you want it to use its legs?
Falling Star|meteor x1.8|He dropped a mountain. Then he dropped another.
Forest Bloom|spikes n4 e:nature s:sleep|Flowers as big as houses.
Perfect Blue Guardian|phantom n6 x2 c:2a6aff/ffffff|The swing cut the mountains behind you.
Infinite Dream|dome x1.7 s:sleep c:d8283a/ffe0e0|The moon opens its eye.
+Bored of Weaklings|atk,def|Entertain him.`),
  kit('minato yellowflash', 'lightning', 'ffd83a/ffffff', 'Gentle Genius, Marked Kunai, Yellow Flash, Fourth Shadow, Fastest Alive, Father of the Fox', `
Marked Kunai|shot v:shuriken|Where it lands, he lands.
Flash Step Cut|iai|By then he was already behind you.
Palm Sphere|orbthrust e:wind c:4ab8ff/ffffff|He invented it. It took three years.
Kunai Rain|volley n8 v:shuriken|Look at all the places he could be.
Flash|blink|A yellow light.
Second Step|crossdash|Throw, vanish, catch, strike.
Guiding Thunder|vortex e:void|Send that somewhere else, please.
Rotating Flash|flurry n8|Everywhere at once is still a place.
Seal of the Reaper|grasp e:dark s:silence|A price he agreed to pay.
Flash Barrage|flurry n12 x1.5|Eleven marks. Eleven of him.
Giant Toad Drop|slam x1.6 e:earth|The toad was not consulted.
Golden Fox Father|become x1.4|Half the fox. All of the love.
Flash Sphere|orbthrust x1.8 e:wind c:ffd83a/ffffff|Sphere in hand, already there.
+Faster Than Orders|speed,crit|Enemies are told to run on sight.`),
  kit('gaara', 'earth', 'd8b070/fff0c8', 'Lonely Child, Sand Walker, Gourd Bearer, Desert Fist, Chief of the Sand, Shield of the Desert', `
Sand Slap|whip n1|His arms stay crossed.
Sand Coffin|grasp s:root|It closes slowly.
Sand Shuriken|volley n6|A fistful of desert.
Sand Cloud|blink|He floats away on it.
Sand Wave|wave|The desert gets up and walks.
Desert Burial|grasp s:stun x1.4|And then it closes quickly.
Iron-Hard Spear|bigfist|Hard sand, one long arm.
Sand Hail|meteor|Boulders of packed sand.
Third Eye|field|He watches from above.
Great Desert Funeral|wave x1.8|A sea of sand. Then pressure.
Sand Shield|wall|It moves before he does.
One-Tailed Beast|phantom n4 x1.9|Something laughs inside the sand.
Quicksand Pyramid|vortex x1.5|Seal it. Bury it. Forget it.
+Mother's Sand|def,hp|It protects him even when he sleeps.`),
  kit('rocklee mightguy guy', 'fire', '3fbf4a/ffe07a', 'Handsome Green Student, Hard Worker, Weighted Legs, Gate Opener, Red Steam, Eighth Gate', `
Straight Punch|jab n2 e:none|Five hundred of these before breakfast.
Leaf Whirl|kickarc n3 e:wind|High kick, low kick, wind.
Rising Kick|uppercut e:none|And up you go.
Lotus Drop|slam e:none|Wrapped in bandages, head first.
Reverse Lotus|crossdash|Hit from every side while falling up.
Drop the Weights|aura up:speed,atk|The ground cracked where they landed.
Drunken Fist|flurry n7 v:fist e:none|He thought it was medicine.
Morning Peacock|fistrain n12|Punches so fast they catch fire.
Leaf Storm|tornado n5 e:wind|The leaves are not a metaphor.
Daytime Tiger|onepunch x1.3 c:4ab8ff/ffffff|Not energy. Just air, punched very hard.
Gate of Steam|dome e:fire|Green steam, rising.
Night of the Red Dragon|dragon x1.8 c:ff1a2a/ffd070|Space itself bends around the kick.
Evening Elephant|onepunch x1.7 c:ff3a3a/ffffff|One step. Two steps. Five.
+Genius of Hard Work|atk,speed|No talent. No excuses.`),
  // ------------------------------------------------------------------ martial epic
  kit('goku kakarot songoku goten gogeta vegito bardock saiyan', 'light', '4ac0ff/ffffff', 'Mountain Boy, Turtle Student, Orange Fighter, Golden Warrior, Fusion of Fury, Silver Instinct', `
Quick Combo|jab n3 e:none|He is smiling the whole time.
Turtle Wave|megabeam c:4ab8ff/ffffff|Cupped hands. A deep breath. A long, long shout.
Afterimage Rush|fistrain n7 e:none|Which one hit you? All of them.
Two-Finger Step|blink|Two fingers to the forehead. Gone.
Meteor Kick Combo|kickarc n4 e:none|Up. Up. Then very much down.
Energy Volley|volley n7 c:ffe060/ffffff|Left, right, left, right, smoke.
Red Fist Surge|aura c:ff2a2a/ffb0a0|Three times. No, four times!
Dragon Fist|dragon c:ffc83a/ffffe0|The punch had a dragon in it.
Warp Wave|megabeam x1.3 c:3aa8ff/ffffff|The wave was over there. He is over here.
Golden Hair|become x1.2 c:ffd83a/ffffe8|Something snapped. Something golden.
Splitting Disc|disc c:ffe88a/ffffff|Do not try to catch it.
Everyone's Light|megaball x2.2 c:6ad0ff/ffffff|Raise your hands. He only needs a little from each of you.
Silver Reflex|flurry n14 v:fist c:c8d8ff/ffffff|No thought. The body simply answers.
+Endless Appetite|regen,hp|Nine bowls. Ten.
+Love of a Strong Foe|atk,crit|You are strong? Great. Again!`),
  kit('vegeta princevegeta', 'light', 'ffd83a/a0c8ff', 'Exiled Prince, Elite Warrior, Proud Rival, Golden Prince, Royal Blue, Ego Without End', `
Elite Combo|jab n3 e:none|Is that all?
Violet Cannon|megabeam c:a03aff/f0c8ff|Kneel, or be erased.
Prideful Barrage|volley n9 c:ffe060/ffffff|IS THAT ALL?
Elite Rush|tackle e:none|An elite never steps aside.
Explosive Wave|dome c:ffe88a/ffffff|Get. Away. From. Him.
Cosmic Burst Shot|megaball x0.8 c:60b0ff/ffffff|One hand. One blast.
Heel of the Prince|kickarc n3 e:none|A royal opinion, delivered by foot.
Golden Final Beam|megabeam x1.5 c:ffe03a/ffffff|Arms wide. Everything in between is gone.
Royal Fury|aura c:ffd83a/ffffd0|He refuses to be second.
Golden Prince|become x1.2|It hurt his pride. That was the key.
Atomic Knuckle|onepunch c:ffd83a/ffffff|For his son. For his wife. Even for that clown.
Final Sacrifice|dome x1.9 c:fff0a0/ffffff|For once, for them.
Purple Ego|fistrain n14 x1.3 c:a02aff/ffc0ff|The more it hurts, the harder he hits.
+Pride of a Prince|atk,def|Royal blood. Royal grudge.`),
  kit('piccolo', 'nature', '4ac84a/e8ffb0', 'Green Stranger, Desert Teacher, Demon Clan, Fused Warrior, Guardian of Earth, Orange Giant', `
Long-Arm Jab|whip n1 e:none|His arm is longer than you think.
Drill Beam|megabeam x0.8 c:ffd83a/c060ff|Two fingers. One spiral. It goes all the way through.
Stretch Grab|bigfist e:none|Back here.
Cape Rush|tackle|The cape arrives first. The fist does not wait for it.
Demon Wave|breath n5 c:ffe060/ffffff|No warning.
Giant Growth|become x1.7|Look up.
Scatter Shot|seeker n8 c:ffe860/ffffff|They all missed. They are all behind you.
Regrow|heal|It was only an arm.
Hell's Cage|dome|Nowhere left to stand.
Light Grenade|megaball x1.4 c:d8ff5a/ffffff|Both hands. All of it.
Heavy Cape Drop|aura up:speed,def|The cape hit the ground like an anvil.
Orange Awakening|become x2 c:ff8a1f/ffffff|The dragon owed him a favour.
Great Drill Beam|megabeam x1.6 c:ffb03a/d080ff|He has been charging it the whole fight.
+Meditation|mana,regen|Floating. Do not disturb.`),
  kit('frieza freeza', 'void', 'c050ff/ffe0ff', 'Little Tyrant, Hover-Chair Heir, Second Shape, Third Shape, Final Shape, Golden Emperor', `
Tail Whip|whip n1 e:none|How dare you.
Finger Beam|gunfire n5 c:ff4ac0/ffffff|He points. That is all.
Death Saucer|disc n2 c:e05aff/ffffff|It follows. Politely.
Eye Flash|shot n2|You bored him.
Nova Strike|crossdash c:ff80ff/ffffff|A purple star with a smile.
Next Shape|become x1.4|You should feel honoured.
Finger Barrage|gunfire n10|He is laughing now.
Tail Throw|slam e:none|Into the planet.
Mind Grip|grasp s:stun|Up you go. Pop.
Planet Breaker|megaball x2 e:fire c:ff7a1a/fff0a0|The planet has five minutes.
Prison Ball|grasp x1.3 s:root|Kick it. It explodes.
Golden Tyrant|become x1.2 c:ffd03a/ffffff|He trained. For the first time ever. For four months.
Emperor's Edge|flyslash n3 x1.3|A cut through half a world.
+Survives in Space|hp,def|You will need to do better than that.`),
  kit('ichigo ichigokurosaki kurosaki', 'dark', '2a6aff/d0e8ff', 'Kid Who Sees Ghosts, Substitute, Great Cleaver, Black Robe, Hollow Mask, Two Souls', `
Cleaver Swing|cut|It is as big as he is.
Moon Fang|flyslash x1.2 c:4ab0ff/ffffff|The sword eats his spirit and spits a crescent.
Cleaver Drop|slam v:blade|Gravity helps.
Flash Step|blink|You blinked.
Cloth Spin|tornado n4|Hold the cloth. Spin the sword.
Black Moon Fang|flyslash x1.5 c:1a0a1a/ff2a3a|Smaller sword. Much bigger problem.
Hyper Speed Cuts|flurry n9 c:1a0a1a/ff4a4a|The coat arrives later.
Bone Mask|aura c:ffffff/ff3a3a|Someone else is grinning.
Fang Rush|crossdash c:1a0a1a/ff3a4a|A black line with a boy at the end.
Horned Mask Blast|megabeam c:ff2a3a/ffd0d0|He is not in there right now.
Fang Barrage|flyslash n3 x1.1 c:2a1a3a/ff5a5a|Again. Again. Again.
Final Moon|greatcut x2 c:14101a/9ab0ff|To swing it, he had to become it.
Twin Blades of Truth|crossdash x1.5 c:2a6aff/ffffff|One for each soul.
+Protector|def,atk|It is in the name.`),
  kit('eren erenyeager yeager', 'earth', 'c87a4a/ffe08a', 'Angry Kid, Recruit, Shifter, Attack Giant, Hammer Giant, The Rumbling', `
Twin Blades|cut n2 e:metal|Grip. Hook. Swing.
Hook Dash|crossdash e:metal|Wires, gas, and rage.
Giant's Fist|bigfist x1.2|One arm. Fifteen metres of it.
Nape Cut|iai e:metal|Deep, and only there.
Bite the Hand|skybolt e:lightning c:ffd83a/ffffff|Lightning, then teeth.
Giant Shift|become x1.8|He bites. The sky answers.
Giant's Roar|roar|Every one of them turned to look.
Hardened Knuckles|fistrain n6 x1.2 e:metal c:9ad8ff/ffffff|Crystal over bone.
Stomp|slam x1.5|He did not look down.
War Hammer Spikes|spikes n6 x1.6 e:metal c:e8f0ff/ffffff|A forest of white spears.
Crystal Shell|wall|Nobody gets in. Or out.
The Rumbling|spikes n10 x2 e:fire c:c84a2a/ffd090|Steam on the horizon. Then footsteps. Millions.
Founding Bones|phantom n4 x1.9|Ribs like a cathedral.
+Keep Moving Forward|speed,atk|Until all his enemies are gone.`),
  kit('levi leviackerman ackerman', 'metal', 'b8d0e0/ffffff', 'Street Thief, Clean Freak, Squad Captain, Spinning Blade, Strongest Soldier, Ackerman', `
Reverse Grip|cut n2|He holds it backwards. It works.
Spinning Blades|tornado n6|A buzz saw with a cravat.
Hook Dash|crossdash|He was on the roof.
Wire Zip|blink|Two hooks, a hiss of gas.
Heel-to-Nape|flurry n7|From the wrist to the neck in one turn.
Thunder Spears|volley n2 e:fire v:arrow x1.4|Pull the pin, then leave.
Discipline|kickarc n2|The best teacher is pain.
Slice the Arm|iai|He did it to a giant. The giant did not notice.
Dust Kick|spikes n2 e:earth|He hates dirt. He will use it.
Hurricane of Steel|tornado n10 x1.7|Four giants. Nine seconds.
Broken Blade Throw|volley n3 v:blade|There are more in the box.
Humanity's Strongest|flurry n14 x1.5|An army is a small number.
Promise to the Commander|greatcut x1.7|He kept it.
+No Regrets|speed,crit|Choose, and do not look back.`),
  kit('saitama onepunch onepunchman', 'light', 'ffe03a/ff4a3a', 'Jobless Guy, Hero for Fun, Class C Hero, Bald Cape, Strongest Man, Just a Hero', `
Normal Punch|jab|He was thinking about groceries.
One Punch|onepunch|OK.
Normal Rapid Punches|fistrain n9|He is holding back. Really.
Side Hops|blink|Very serious side hops.
Table Flip|spikes n2 e:earth|Including the ground under it.
Sneeze|breath n2 e:wind|Excuse him.
Headbutt|tackle|His head is fine. Yours is not.
Really Fast Punches|fistrain n12 x1.3|Still thinking about groceries.
Jump From the Moon|slam x1.6|He held his breath.
Serious One|onepunch x1.7|The clouds parted, all the way around the world.
Bargain Day Dash|crossdash|The sale ends at six.
Serious Table Flip|spikes n8 x2 e:earth|He flipped the moon.
Serious Rapid Ones|fistrain n14 x1.8|Is it Saturday already?
+Hundred Push-Ups|atk,def|Plus sit-ups, squats, and ten kilometres. Every day.
+Bald|speed,crit|Aerodynamic.`),
  kit('genos', 'fire', 'ffa03a/fff0c0', 'Lone Cyborg, Disciple, Incineration Arms, Demon Cyborg, Overdriven Core, Upgraded Again', `
Machine Punch|jab n3 e:metal|Sensei, please watch.
Incinerate|breath n5|Both palms. Full output.
Machine Gun Blows|fistrain n9|Sixty per second.
Rocket Stomp|slam|Boosters in the heels.
Rocket Dash|tackle|He left a trench.
Spiral Burn|megabeam c:ff7a2a/fff0a0|Shoulder cannons, twisted together.
Lightning Eye|iai e:lightning|A new part.
Rocket Arm|bigfist e:metal|It detaches.
Overdrive Core|aura c:ff5a1a/ffffff|Warning. Warning.
Super Spiral Burn|megabeam x1.8|Everything, including the core.
Arrow Barrage|seeker n8|Locked on.
Last Upgrade|become x1.2 c:ffd03a/ffffff|For ten seconds, he is god.
Core Cannon|megaball x1.6|He will apologise to the doctor later.
+Notebook of Advice|crit,mana|Twenty words or less.`),
  kit('tanjiro tanjirokamado kamado', 'water', '3a9aff/e0f8ff', 'Charcoal Boy, Water Student, Checkered Haori, Slayer, Dancer of the Sun, Bright Red Blade', `
Water Cut|cut|A gentle blade.
Water Wheel|tornado n3|He rolls through the air like a mill.
Surface Slash|flyslash|One calm horizontal line.
Flowing Dance|flurry n5|Between the raindrops.
Striking Tide|crossdash|Many blows, one river.
Whirlpool|vortex|From under the water, a fang.
Hard Forehead|tackle e:none s:stun|He is very sorry about this.
Constant Flux|dragon c:3a9aff/ffffff|Every turn, the dragon grows.
Waterfall Basin|greatcut|Down like a falls.
Dance of the Fire God|flurry n9 x1.4 e:fire c:ff6a1a/ffe88a|His father danced it until dawn.
Clear Blue Sky|tornado n4 x1.4 e:fire c:ff7a2a/fff0b0|A full circle of sun.
Thirteenth Form|crossdash x1.9 e:fire c:ff3a1a/ffffff|Twelve dances, joined without a breath.
Sun Halo Dragon|dragon x1.7 e:fire|The river became the sun.
+Kind Heart|regen,def|He prays for the ones he cuts.`),
  kit('zenitsu zenitsuagatsuma', 'lightning', 'ffd83a/ffffd0', 'Crybaby, Thunder Student, Sleeping Slayer, Lightning Step, Godspeed, Seventh Form', `
Panicked Swing|cut|His eyes were closed.
Thunderclap Flash|iai|He is asleep. That is the bad news.
Six-Step Flash|crossdash|Wall, roof, wall, floor, wall, you.
Terrified Flail|flurry n6|Nooooo!
Distant Thunder|flyslash|Heard after it lands.
Eight-Step Flash|crossdash x1.3|He got faster. Still asleep.
Static Breath|dome|The hair stands up first.
Rice Spirit|skybolt|Grandpa would be proud.
Lightning Blink|blink|Gone, crying.
Godspeed|iai x2|Both legs broke. It was worth it.
Heat Lightning|flurry n8|The blade leaves cracks of light.
Flaming Thunder God|dragon x1.8 c:ffc81a/ffffff|His own form. The only one he ever needed.
Rolling Thunder|skybolt x1.5|It goes on and on.
+Only One Form|crit,speed|Then master it completely.`),
  kit('rengoku kyojurorengoku', 'fire', 'ff5a1a/ffe03a', 'Bright Student, Flame Slayer, Flame Pillar, Big Brother, Blazing Heart, Ninth Form', `
Flame Cut|cut|Delicious!
Unknowing Fire|crossdash|Straight ahead!
Rising Scorch|uppercut v:blade s:burn|From the ground to the sun!
Blooming Flame|tornado n4|A circle of fire, both hands!
Blazing Universe|greatcut|Down like a furnace door!
Flame Tiger|dragon v:beast|The tiger has his eyebrows!
Bright Shout|roar e:fire|He is right next to you!
Flame Rush|flurry n7|Good! Good! Again!
Set Your Heart Ablaze|aura|Hold your head high.
Ninth Form|crossdash x2|A dragon of fire, and he is its heart.
Pillar's Wall|field|No one on this train dies.
Dawn Blade|greatcut x2|The sun was almost up.
Great Flame Tiger|dragon x1.8 v:beast|Louder!
+Eats Well|regen,hp|Eleven lunch boxes.`),
  kit('gojo satorugojo', 'void', '6ab8ff/ffffff', 'Blindfolded Teacher, Six-Eyed Child, Limitless, Strongest Sorcerer, Honoured One, Infinity', `
Casual Flick|jab n2 e:none|One hand in the pocket.
Blue Pull|vortex c:3a8aff/e0f0ff|Everything wants to be closer.
Red Push|onepunch c:ff2a3a/ffd0d0|Everything wants to be further away.
Infinity Step|blink|Distance is a suggestion.
Untouchable|dome|You are slowing down. Forever.
Blue Rush|fistrain n8 c:3a8aff/ffffff|Every punch pulls you into the next.
Red Shot|megaball x0.7 c:ff2a3a/ffffff|Small. Very bright.
Maximum Blue|vortex x1.5 c:2a7aff/ffffff|He crumpled the street like paper.
Blindfold Off|aura c:8ad8ff/ffffff|Finally.
Hollow Violet|megaball x2 c:a03aff/ffd8ff|Red, blue, and a hole where the world was.
Teacher's Lesson|flurry n8 v:fist|Pay attention, class.
Domain of Endless Void|timestop x1.3 c:5a7aff/ffffff|You now know everything. You cannot move.
Full Violet|megaball x2.6 c:b04aff/ffffff|From the sky. For everyone.
+Sweet Tooth|mana,regen|The brain needs sugar.
+The Strongest|def,crit|Nah. He would win.`),
  kit('sukuna ryomensukuna', 'dark', 'd81a3a/ffc0b0', 'Cursed Finger, Uninvited Guest, King in Chains, Curse King, Fallen One, Malevolent King', `
Flick|cut|You are not worth a fist.
Dismantle|flyslash n2|The building slid apart.
Cleave|grasp s:bleed|Exactly as much as you need.
Web of Cuts|spikes n4|The ground is lines now.
King's Stride|crossdash n3|He never runs. You are simply cut by the time he arrives.
Palm on the Chest|orbthrust|Stay still.
Rapid Dismantle|flyslash n4 x0.9|Dodge. Go on.
Fire Arrow|megabeam e:fire c:ff5a1a/ffe08a|Open.
Reversed Wounds|heal|How dull.
Malevolent Kitchen|dome x1.9 c:c81a2a/ffffff|No walls. No doors. Only cuts.
Shadow Wheel|tornado n5 x1.4|It has already adapted.
World-Cutting Slash|greatcut x2.4 c:1a0a14/ff4a5a|He did not cut you. He cut where you are.
True Shape|become x1.4|Four arms. Two mouths. One king.
+King of Curses|atk,lifesteal|Know your place.`),
  kit('itadori yujiitadori yuji', 'earth', 'ff5a7a/ffe0e0', 'Strong Kid, Curse Eater, Divergent Fist, Black Flash, Tiger of the West, Soul Puncher', `
Heavy Jab|jab n2|Fifty metres in three seconds.
Divergent Fist|bigfist x0.8 n2|You get hit. Then you get hit.
Drop Kick|kickarc n2|Both feet.
Black Flash|onepunch e:lightning c:14101a/ff2a3a|A spark, black as ink.
Flying Knee|tackle|Straight through the door.
Rapid Knuckles|fistrain n8|He does not stop when it hurts.
Manhole Throw|disc e:metal|He was improvising.
Brother's Clap|blink|Clap. Switched.
Ground Breaker|slam x1.2|The street lost.
Four Black Flashes|fistrain n8 x1.6 e:lightning c:14101a/ff2a3a|In a row.
Soul Strike|orbthrust e:spirit|It hits what is inside.
Blood and Cuts|flurry n12 x1.5 e:dark c:d81a3a/ffffff|He learned it from the worst tenant ever.
Tiger's Last Punch|onepunch x1.8|For everyone who had a proper death, and everyone who did not.
+Just a Cog|atk,hp|He will keep going until he rusts.`),
  kit('deku izukumidoriya midoriya', 'lightning', '3ae08a/ffffff', 'Fanboy, Borrowed Power, Rookie Hero, Full Cowl, Black Whip, Ninth Wielder', `
Five-Percent Punch|jab n2|Arms intact. Good.
Detroit-Size Swing|onepunch e:wind|All the way from the hips. It broke his arm.
Finger Flick|flyslash e:wind|One finger. One hurricane.
Full Cowl Rush|crossdash|Green sparks from head to toe.
Shoot Style|kickarc n3|He has legs too!
Black Whip|whip e:dark c:14281e/3ae08a|Somebody else's power, on loan.
Air Force|gunfire n4 e:wind|New gloves.
Float|blink|Do not look down.
Smokescreen|field e:none s:blind|Muttering in the fog.
One Hundred Percent|onepunch x1.7 c:3ae08a/ffffff|Smile, so they know they are safe.
Danger Sense Combo|flurry n8 v:fist|He felt it coming.
United Strength|fistrain n14 x1.8 e:wind c:3ae08a/fff0a0|Nine lives in one fist.
Saint-Size Heel|slam x1.7|Down!
+Notebook Number Fourteen|crit,mana|He wrote you down. Two pages.`),
  kit('bakugo katsukibakugo kacchan', 'fire', 'ff8a1f/fff0a0', 'Loud Kid, Sweaty Palms, Exploding Rookie, Gauntlet Hero, Howitzer, Great Explosion', `
Right Hook Blast|jab n2|DIE!
Palm Explosion|orbthrust|Nitro sweat and a bad mood.
Blast Rush|tackle|Explosions are also engines.
Stun Flash|dome e:light s:blind|Look here!
Machine Gun Pop|gunfire n8 v:fireball|POP POP POP
Gauntlet Cannon|megabeam c:ff7a1a/fff0a0|He pulled the pin.
Blast Turn|blink|Over your head. Behind your back.
Howitzer Spin|tornado n5 x1.2|He became the shell.
Armour-Piercing Shot|shot x1.3|A small explosion, aimed.
Howitzer Impact|slam x2|He became the shell, and then he landed.
Strafe Panzer|flurry n8 v:fireball|He got it into his head.
Cluster|seeker n12|Sweat beads. Wait for it.
Great Explosion Murder Drop|meteor x1.7|The name was his idea.
+Win to Save|atk,crit|Second place is losing.`),
  kit('todoroki shototodoroki', 'ice', '9ae0ff/ffffff', 'Half and Half, Cold Rookie, Icy Hot, Burning Side, Balanced Hero, Phosphor', `
Ice Kick|kick|The right side.
Ice Wall Rush|spikes n4|He froze the whole building. Casually.
Flame Arc|breath e:fire|The left side. He is trying.
Glacier Slide|crossdash|He makes the road as he goes.
Frost Bind|grasp s:freeze|Sorry. It is cold.
Flashfire Fist|bigfist e:fire|From his father. His own way.
Heat Burst|dome e:fire|Cold air, meet hot air.
Ice Barricade|wall v:shard|Solid.
Ember Lance|megabeam e:fire x0.8|A thin red line.
Heaven-Piercing Ice|spikes n8 x2.2|It went over the stadium roof.
Ice and Flame|flurry n8|Left. Right. Left.
White-Blue Balance|become c:9ae0ff/ff8a5a|A cross of cold fire on his chest.
Great Glacial Aegis|wave x1.7|A wave that stopped, and then did not.
+It Is Your Power|mana,def|Not his father's.`),
  kit('allmight', 'light', 'ffd83a/4a8aff', 'Skinny Man, Grinning Hero, Number One, Smash Hero, Symbol of Peace, Last Ember', `
Hero Jab|jab n2|Ha ha ha!
Texas-Size Punch|onepunch e:wind|The rain stopped.
Carolina-Size Cross|crossdash|Two chops, one X.
Hero Landing|slam|I am here!
Missouri-Size Chop|greatcut v:fist x0.8|A hand like a cleaver.
Hero Rush|fistrain n9|Three hundred punches, all at full strength.
Leap|blink e:wind|Three blocks.
Oklahoma-Size Spin|tornado n4|Let go of him. Please.
Bold Entrance|aura|Fear not!
Beyond the Limit|fistrain n14 x1.7|Go further. Then further than that.
Detroit-Size Uppercut|uppercut x1.6|It changed the weather.
Farewell Punch|onepunch x2.2|The last ember. The brightest.
United Slam|slam x2|One for everyone.
+Smile|hp,regen|The ones who smile are the strongest.`),
  kit('natsu natsudragneel dragneel', 'fire', 'ff5a2a/ffe07a', 'Hungry Mage, Guild Troublemaker, Fire Eater, Lightning Flame, Dragon Child, Fire King', `
Fire Jab|jab n2|He is all fired up.
Fire Dragon's Roar|breath n6|He breathed in first. That was the warning.
Fire Dragon's Knuckle|bigfist|Iron would have been softer.
Fire Dragon's Horn|tackle|Head first. As usual.
Fire Dragon's Wing Sweep|tornado n3|Both arms, wide open.
Fire Dragon's Talon|kickarc n2|Heels like torches.
Eat the Fire|heal|Tasty.
Lightning-Flame Roar|megabeam e:lightning c:ffb03a/ffffff|It gave him a stomach ache.
Crimson Lotus Blades|flurry n9|Claws of flame, a whole storm of them.
Lotus Phoenix Sword|dragon x1.6|The last dragon art.
Guild Mark|aura|Nobody hurts his friends.
Fire Dragon King|become x1.4|Seven flames.
King's Demolition Fist|bigfist x2.4|The whole guild is in it.
+Motion Sickness|atk,regen|Please, no trains.`),
  kit('gon gonfreecss', 'nature', '5ac84a/ffe88a', 'Island Boy, Rookie Hunter, Fishing Rod, Rock Fist, Promise Keeper, Everything He Had', `
Fishing Rod|whip n1|Hook, line, and you.
Rock|onepunch x0.8 c:ffc83a/ffffff|First comes...
Scissors|flyslash x0.9 c:ffe060/ffffff|A blade between two fingers.
Paper|shot v:orb x1.2|An open hand, and something leaves it.
Forest Sprint|tackle|Raised by trees. Faster than anything between them.
Wild Rush|fistrain n6|He thinks this is fun.
Forest Senses|aura up:crit,speed|He smelled you an hour ago.
Charged Rock|onepunch x1.2 c:ffb02a/ffffff|He told you it was coming.
Animal Friends|pet n2 v:beast|They just like him.
Bone Rock|onepunch x1.8|First comes rock. There was no second.
Long Cast|whip n3 x1.3|Got you.
All of It, Now|become x1.3 c:14101a/5aff8a|He does not care if this is the end.
Grown Rock|onepunch x2.4 c:1a2a1a/7affa0|The forest is gone.
+Stubborn|def,regen|He will not say it. Break the other arm.`),
  kit('killua killuazoldyck zoldyck', 'lightning', '9ac8ff/ffffff', 'Runaway, Sweet Tooth, Silent Steps, Yo-Yo Assassin, Godspeed, Lightning Friend', `
Claw Hand|cut v:claw|His nails were not like that before.
Lightning Palm|orbthrust|Just a little shock.
Rhythm Echo|flurry n6 v:claw|Seven of him are walking around you.
Yo-Yo Smash|boomerang v:hammer|Fifty kilos each.
Speed of Lightning|crossdash|The body moves before the thought.
Snake Awakens|whip n4|His arm bends in places arms do not.
Whirlwind|tornado n4|Godspeed, by choice.
Lightning From Above|skybolt|Look up.
Recharge|heal|A wall socket. Really.
Godspeed|flurry n12 x1.5 v:fist|He reacts before you decide.
Twin Yo-Yos|boomerang n2 v:hammer x1.2|Both hands now.
Narukami|skybolt x2|The whole battery.
Heart Thief|iai s:bleed|Is this yours?
+Chocolate Robots|speed,crit|All his allowance.`),
  kit('hisoka', 'void', 'ff4ab0/ffe0f0', 'Card Player, Magician, Bungee Trickster, Fourth Spider, Grinning Joker, Undying Magician', `
Card Flick|shot v:card|Pick one.
Razor Cards|volley n6 v:card e:metal|All of them, then.
Gum Snap|whip n2|Stretchy. Sticky. Attached to your face.
Fake Surface|blink|That was only a picture of him.
Gum Pull|bigfist|Come closer.
Card Storm|tornado n5 v:card|Fifty-two and he is wild.
Tower of Cards|dome|He likes knocking it down.
Snap Back|boomerang v:card n2|You forgot about that one.
Unripe Fruit|aura|He is having such a good time.
Joker's Hand|flurry n12 v:card x1.4|The joker is always him.
Ceiling Drop|slam|Attached earlier. Very quietly.
Restart the Heart|heal|He told the gum what to do before he died.
Last Trick|vortex x1.6|Both hands are empty. Look again.
+Unpredictable|crit,speed|Transmuters lie.`),
  kit('guts', 'metal', '6a6a7a/ff5a4a', 'Mercenary Boy, Raider Captain, Slab of Iron, Branded, Black Swordsman, Armour of the Beast', `
Iron Slab|cut|Too big to be called a sword.
Great Swing|greatcut|Horse and rider.
Crossbow Arm|gunfire n6 v:arrow|The left hand clicks.
Cannon Arm|shot e:fire v:fireball x1.8|The left hand also has a cannon in it.
Charge|crossdash|Too angry to stop.
Hundred-Man Fight|flurry n6|He counted, later.
Sweeping Slab|tornado n3 x1.2|Stand back. Further.
Throwing Knives|volley n5 v:blade|One in the eye.
Grit|heal|Elf dust. It stings.
Armour of the Beast|become c:14101a/ff2a2a|The helmet has teeth.
Apostle Hunter|greatcut n2 x1.5|Whatever it is, it bleeds.
Black Hound|phantom n6 x1.8 c:14101a/ff2a2a|It stands behind him and it is hungry.
Struggle|flurry n12 x1.6|Endure. Contend.
+Branded|atk,lifesteal|They come every night. So does he.`),
  kit('jotaro jotarokujo kujo jojo', 'spirit', '7a4aff/ffe88a', 'Delinquent, Haunted Boy, Hat and Coat, Star Spirit, Traveler of Time, Marine Scientist', `
Spirit Jab|jab n3|He did not take his hands out of his pockets.
Spirit Barrage|fistrain n12|The shouting is part of it.
Star Finger|megabeam x0.6 c:9a6aff/ffffff|One finger, suddenly very long.
Spirit Rush|crossdash|He walked toward you anyway.
Spirit Catch|grasp s:stun|It can catch a bullet.
Ground Pound|slam|He asked you to be quiet.
Pocket Bearings|gunfire n6 e:metal|A flick and a small steel ball.
Good Grief|roar s:stun|Give him a break.
Reversed Punch|bigfist x1.2|You sent the bill. He is paying it.
Stopped Seconds|timestop c:7a4aff/ffffff|Two seconds are enough.
Longer Barrage|fistrain n14 x1.4|Through the wall, the street, and the next wall.
The World Stands Still|timestop x1.4 c:ffd83a/ffffff|You have already lost. You just have not been told.
Final Barrage|fistrain n16 x1.8|There is only one reason you lost. You made him angry.
+Precise Spirit|crit,speed|It can draw a fly in the dark.`),
  kit('dio diobrando', 'light', 'ffd83a/ffffff', 'Adopted Son, Stone Mask, Night Lord, Golden Spirit, Lord of Time, Over Heaven', `
Useless Jab|jab n3|Pointless.
Useless Barrage|fistrain n12|Useless, useless, useless!
Knife Fan|volley n7 v:blade e:metal|He has more. He always has more.
Stolen Blood|orbthrust e:dark s:bleed c:d81a3a/ffc0c0|How many breads have you eaten?
Vampire's Step|blink|You blinked. He did not.
Freezing Touch|grasp e:ice s:freeze|Cold hands.
Oh, You Are Approaching|dome s:weaken|Come as close as you like.
Knives in the Pause|seeker n10 v:blade e:metal|They were not there a second ago.
Eye Jets|megabeam x0.6 e:water|Pressurised. Disgusting.
The World|timestop x1.2|Time belongs to him alone.
Golden Kick|kickarc n4 x1.3|Off the lamp post.
Road Roller|meteor x1.4 e:metal|Out of nowhere. A road roller.
Checkmate|timestop x1.5|Nine seconds now.
+Immortal Pride|lifesteal,regen|He rejects being human.`),
  kit('ryuk kira lightyagami', 'dark', '5a5a6a/ff3a3a', 'Bored Spirit, Apple Eater, Dropped Notebook, Shinigami, Watcher of Names, Last Page', `
Claw|cut v:claw|Hee hee.
Written Name|grasp s:stun|Forty seconds.
Bone Wings|crossdash|Through the wall.
Apple Toss|lob v:food|Only the red ones.
Page Storm|volley n8 v:book|Every page has a name on it.
Laugh|roar|Humans are so interesting.
Heart Stop|skybolt|Exactly as described.
Shadow Hover|blink|Only you can see him.
Chain of Rules|whip n3 e:metal|Rule one.
Forty Seconds|timestop x1.2|Tick.
Scythe of Bones|greatcut|Older than writing.
Last Page|dome x1.9|He writes one more name.
Notebook Rain|meteor v:book|It gets dull up there.
+Bored|crit,speed|Entertain him.`),
];
