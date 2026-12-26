// ============================================================================
// Kits for a kind of character instead of one person: the sniper, the doctor,
// the wolf, the pizza. Every name that is not somebody we know plays one of
// these whenever the AI has not written its path, so the moves always belong
// to the meaning of the name. Same line format as the personal kits.
// `names` holds the tags the kit answers to, strongest kinds first in the list.
// ============================================================================
import { kit, type ArtKit } from './kit';

export const THEME_KITS: ArtKit[] = [
  // ---------------------------------------------------------- roles and trades
  kit('gun sniper soldier spy detective military army', 'metal', 'b8c878/ffffd0', 'Recruit, Sharpshooter, Ghost Marksman, Longshot, One Bullet Legend, The Last Shot', `
Steady Shot|shot v:arrow|Breathe out. Squeeze.
Long Shot|megabeam x0.8|One line, from here to very far away.
Slide to Cover|tackle|Never fire twice from the same place.
Bouncing Round|ricochet v:arrow|Off the pipe, off the sign, off the helmet.
Tripwire|spikes n3 e:fire c:ff8a3a/ffe8a0|They were warned. By the click.
Smoke and Gone|blink c:c8d0d8/ffffff|A puff of grey, and an empty rooftop.
Through the Wall|megabeam x1.2 s:bleed|The wall was only a suggestion.
Suppressing Fire|gunfire n9|Heads down. All of them.
Incendiary Case|lob e:fire c:ff7a2a/ffe08a|It lands softly. It does not stay soft.
Headshot|megabeam x1.8 c:ffe07a/ffffff|One breath, one bullet, one very long silence.
Marked Targets|seeker n6 v:arrow|Every red dot is a promise.
One Bullet, One Legend|megabeam x2.4 c:ff5a4a/fff0d8|Fired yesterday. Arriving now.
Called Strike|meteor x1.4 e:fire c:ff8a3a/ffe8a0|They only whispered the coordinates.
+Cold Breath|crit|Between two heartbeats there is all the time in the world.
+High Ground|atk,speed|They were up there before you were.`),
  kit('archer archery bow hunter hunt', 'wind', '8ad060/f0ffd0', 'Fletcher, Trail Hunter, Longbow, Hawkeye, Master of Arrows, Arrow of Fate', `
Quick Arrow|shot v:arrow|Nock, draw, gone.
Triple Nock|volley n3 v:arrow|Three on one string.
Hunter's Leap|tackle|Over the log, already drawing.
Skewer Shot|megabeam x0.8|It goes through the first one out of politeness.
Hawk on the Wrist|seeker n3 v:bird|She sees better than you run.
Snare Line|grasp e:nature|Quiet rope, loud surprise.
Splitting Arrow|curveball v:arrow|It bends around the tree. The tree is grateful.
Wolfhound|pet v:beast|Good boy. Fetch.
Fire Arrows|gunfire n6 e:fire v:arrow|Dip, light, loose.
Rain of Arrows|skybolt n10 v:arrow x1.4|Shade first. Then the arrows.
Ricochet Feather|ricochet v:arrow|Once for each of you.
The Arrow That Never Lands|megabeam x2.2 c:c8ff8a/ffffff|It left the string an age ago and it still finds you.
Forest of Shafts|spikes n9 v:arrow x1.3|By morning birds will nest in it.
+Eagle Eye|crit|The far branch, the left leaf, the small vein.
+Light Step|speed|Not one twig.`),
  kit('ninja shinobi assassin stealth thief shadow', 'dark', '5a4a8a/d8c8ff', 'Lookout, Night Runner, Silent Blade, Shadow Double, Master of the Unseen, Nobody', `
Throwing Star|shot v:shuriken|From somewhere. Nobody saw.
Fan of Stars|volley n5 v:shuriken|Open the hand, close the door.
Backstab Dash|crossdash|Excuse me. Behind you.
Rope Dart|whip|Out, around the ankle, back.
Smoke Pellet|blink c:9a9ab8/ffffff|Cough, blink, alone.
Poisoned Needles|gunfire n8 e:nature c:7ad05a/e8ffc8|Small as a doubt.
Great Star|disc v:shuriken x1.3|The big one from the wall. It was not a decoration.
Shadow Hands|grasp x1.2|Your own shadow has changed sides.
Echo Selves|pet n2 v:clone|Three of them. One is real. Probably.
Thousand Cuts in the Dark|flurry n12 x1.5|The lamp goes out. The lamp comes back. Everyone is sitting down.
Dropping from the Beam|slam x1.2|They were up there all evening.
Night Without a Moon|dome x1.8 c:2a1f4a/b8a0ff|Inside it there is only them, and they are everywhere.
Last Draw|iai x1.6|You heard the click. That was the sheath closing.
+Soft Soles|speed|Even the floor forgets them.
+First Strike|crit,atk|There is rarely a second.`),
  kit('pirate ship captain treasure', 'water', '3a9ac8/ffe8a0', 'Deckhand, Buccaneer, First Mate, Captain, Terror of the Seas, King of the Tide', `
Cutlass Swing|cut n2|Rust on the edge, salt on the grip.
Flintlock|gunfire n3 e:metal|One shot. Fine, three.
Swing from the Rigging|tackle|Rope, wind, boots first.
Powder Keg|lob e:fire v:rock c:ff8a2a/ffe08a|Everybody off the barrel.
Hook and Haul|whip e:metal|Come here, treasure.
Broadside|volley n6 v:rock e:metal|All the guns on the left. Now.
Boarding Party|pet n2 v:clone|They were promised rum.
Anchor Drop|slam v:anchor x1.3|It holds a whole ship. It will hold you.
Bottle of Courage|heal|Medicinal.
Beast from Below|grasp x2 c:7a4ac8/e8c8ff|The sea has arms tonight.
Rolling Swell|wave|She rises when the captain whistles.
The Ghost Ship|phantom x2.2 c:5affc8/f0fff8|No crew, no wind, full sail, straight through you.
Storm of Cannons|meteor n8 v:rock x1.5 e:fire|The whole fleet says good evening.
+Sea Legs|def,speed|The ground is what feels strange.
+Share of the Loot|crit|One for you. Nine for me.`),
  kit('healer healing medicine doctor nurse', 'light', '5ad8c0/ffffff', 'Intern, Medic, Doctor, Surgeon, Chief of Medicine, Cure for Everything', `
Syringe Dart|shot v:spike|A small pinch.
Scalpel Work|flurry n4 e:metal|Clean lines, steady hands.
Ambulance Coming|tackle c:ff5a5a/ffffff|Out of the way, out of the way.
Defibrillator|jab x1.2 n2 e:lightning s:stun|Clear!
Bandage Wrap|grasp c:f4ecd8/ffffff|You will not be moving for six weeks.
First Aid|heal|Look at me. You are fine.
Pill Storm|volley n8 v:seed c:ff7a8a/ffffff|Twice a day, with food, in the face.
Ether Cloud|breath s:sleep c:b8e8e0/ffffff|Count back from ten.
Nurses on Shift|pet n2 v:clone|They run this place.
Open Surgery|phantom n6 x1.6 e:metal c:c8f0f0/ffffff|Six gloved hands, one bright lamp.
Bone Saw|disc e:metal x1.3|It has a very particular sound.
Miracle Cure|become x1.5|They take their own medicine. All of it.
Flatline|megabeam x2 c:7affc8/ffffff|One long note.
+Bedside Manner|regen|A calm voice does half the work.
+Do No Harm, Mostly|def|An oath with a footnote.`),
  kit('chef cooking food baking bakery fastfood sweet fruit vegetable meat drink spicy market', 'fire', 'ff9a3a/fff0b0', 'Dishwasher, Line Cook, Sous-Chef, Head Chef, Master Chef, Chef of the Gods', `
Pan Bonk|cut v:pan|Lunch bell.
Knife Juggle|volley n4 v:blade e:metal|Five in the air. Now four.
Greased Floor|tackle s:slip|Somebody spilled the oil. They slide on it.
Flambé|breath|Stand back. Further.
Hot Slice|boomerang v:food|Thrown fresh. Comes back empty.
Rolling Pin|slam e:none|Flat. Flatter.
Pepper Blast|gunfire n8 v:seed s:blind c:ff4a2a/ffd0a0|Just a pinch, from a cannon.
Family Meal|heal|Sit. Eat. Nobody argues.
Dough Trap|grasp e:none c:ffe8b8/ffffff|It rises. It closes.
Kitchen Inferno|spikes n9 x1.6|Every burner, all the way up.
Flying Dishes|seeker n6 v:pan e:none|The guests were rude.
The Last Supper Rush|flurry n12 x1.6|Two hundred covers, one cook, no survivors.
Oven of the World|dome x2 c:ff6a1a/ffe88a|Preheated since the beginning of time.
+Secret Recipe|atk|They write it down wrong on purpose.
+Taste Everything|regen|It is called quality control.`),
  kit('music song guitar flute dance singer party', 'light', 'c06aff/ffe0ff', 'Busker, Street Band, Virtuoso, Headliner, Maestro, Song of Creation', `
Loose Note|shot v:note|Flat, but it hits.
Power Chord|breath n4 v:note|Everything up to eleven.
Knee Slide|tackle|The stage is long and so is the solo.
Snapped String|whip e:metal|It sings on the way out.
Drum Roll|fistrain n8|Wait for it.
Chorus|seeker n5 v:note|Now everybody.
Bass Drop|slam x1.3 c:8a3aff/ffd0ff|The floor learns the rhythm.
Backing Band|pet n2 v:clone|One plays, one mostly smiles.
Record Toss|disc v:ring c:3a3a4a/ff9aff|Side B is sharper.
Encore|roar x1.9|They asked for more. They should not have.
Feedback|ricochet v:note e:lightning|From speaker to speaker to you.
Symphony of the End|wave n3 x2 v:note c:ffb0ff/ffffff|A hundred players, one held breath, and then all of it.
Falling Chandelier|meteor v:crown x1.4|The high note did that.
+Perfect Pitch|crit|They can hear your knees shaking. In B flat.
+In the Groove|speed|Never late. Never early.`),
  kit('football soccer ball basketball baseball tennis golf sport', 'wind', '5ac86a/ffffff', 'Benchwarmer, Starter, Playmaker, Captain, World Champion, Greatest of All Time', `
First Touch|kickball|Off the toe, off your nose.
Power Shot|kickball x1.3|The net is still moving.
Dribble Through|crossdash|Left, right, gone.
Curling Shot|curveball|Around the wall, into the corner.
Sliding Tackle|tackle s:stun|All ball. Mostly.
Overhead Smash|slam x1.1|Up over everyone, then down.
Off the Post|ricochet v:ball|Post, bar, keeper, you.
Teammates|pet n2 v:clone|Pass! Pass!
Training Drill|gunfire n9 v:ball|A hundred more, then we go home.
Final Minute|megaball x1.6 c:ffd84a/ffffff|The whole stadium breathes in.
Victory Lap|tornado n5|Shirt off, arms out, spinning.
The Shot They Show Forever|kickball n3 x2.4 c:ffe07a/ffffff|From their own half. With their weaker foot.
Roar of the Stands|roar x1.8|A hundred thousand people, one name.
+Home Crowd|atk,speed|They came to see them.
+Extra Time|regen|They are just getting started.`),
  kit('boxing karate taijutsu kungfu martial fist fight fighter', 'none', 'ff8a4a/fff0d0', 'White Belt, Sparring Partner, Contender, Champion, Grandmaster, The Undefeated', `
One Two|jab n2|Left to ask, right to answer.
Open Palm|orbthrust|All the breath of the body, in one hand.
Flying Knee|tackle|The shortest way is through the air.
Body Combination|fistrain n6|Rib, rib, liver, rib.
Rising Hook|uppercut|Look at the ceiling.
Roundhouse|kickarc n2|The hip does the talking.
Counter Step|iai s:stun|They let you miss first.
Second Wind|heal|Bell. Stool. Water. Bell.
Earth Stomp|slam|The dojo has asked them to stop.
A Thousand Fists|fistrain n12 x1.7|Ten years of mornings, all at once.
Whirlwind Kick|tornado n5|Both feet left. Neither came back alone.
The One Practised Punch|onepunch x2|Ten thousand times. For this.
Spirit of the Fist|phantom n6 x2 c:ffd86a/ffffff|Every master of the school stands up behind them and strikes.
+Iron Chin|def|You will need a bigger hammer.
+Discipline|atk,crit|Again. Again. Again.`),
  kit('robot tech digital ai internet computer machine rocket car system car screen energy', 'lightning', '4ad8ff/e8ffff', 'Prototype, Beta Unit, Combat Model, Mark Seven, Singularity, The Final Version', `
Pulse Shot|shot v:orb|Test fire. Test passed.
Laser Line|megabeam x0.8|Straight, bright and very rude.
Booster Rush|tackle e:fire|Warranty void above this speed.
Homing Rockets|seeker n4 e:fire v:arrow|Target acquired. Targets acquired.
Shock Clamp|grasp|Please remain still for the update.
Saw Arm|disc v:gear e:metal|Attachment number nine.
Overclock|aura|Fans at maximum.
Chain Current|ricochet v:bolt|You are all on the same network now.
Repair Drones|pet n2 v:orb|Beep. Beep beep.
Orbital Laser|skybolt n8 x1.6 c:ff5a7a/ffe0ff|The satellite says hello.
Minigun Arm|gunfire n12 e:metal|Spinning up.
Full Power Core|megaball x2.2|Do not look at it. Do not stand near it. Goodbye.
Factory Reset|dome x1.6 c:7affff/ffffff|Everything returns to nothing.
+Steel Plating|def|Scratches buff right out.
+Learning Mode|crit,atk|It will not fall for that twice.`),
  kit('cards luck game gambling chess magician circus clown trick joker illusion chaos party', 'light', 'e84a8a/ffe8f0', 'Street Hustler, Card Sharp, Trickster, Grand Illusionist, House of Cards, The Wild Card', `
Flicked Card|shot v:card|Is this your card?
Fifty-Two Pickup|volley n8 v:card|Now pick them up.
Now You See Me|crossdash|And now you do not.
Loaded Dice|ricochet v:rock|Seven. Always seven.
Endless Scarf|whip c:ff8ad8/ffffff|It keeps coming out of the sleeve.
Jack in the Box|lob s:stun e:fire|Turn the handle. Go on.
Vanishing Cabinet|blink|The door opens. Empty.
Returning Hat|boomerang v:ring|The rabbit is furious.
House of Cards|tornado n7 v:card|Do not breathe.
Royal Flush|flurry n12 x1.5 c:ffd84a/ffffff|Ten, jack, queen, king, you.
Doves|seeker n6 v:bird|So many doves. Where did they keep them?
The Final Trick|vortex x2|They put the whole room in the hat.
Jackpot|meteor n10 v:coin c:ffd84a/ffffd8 x1.4|Three cherries. Take cover.
+Ace up the Sleeve|crit|Both sleeves. And the hat.
+Beginner's Luck|speed|They have been a beginner for twenty years.`),
  kit('gold wealth merchant money coin trade thiefking bank', 'metal', 'ffc83a/fff8c8', 'Peddler, Shopkeeper, Trader, Tycoon, Golden Hand, The One Who Owns It All', `
Coin Toss|shot v:coin|Heads, you lose.
Handful of Change|volley n6 v:coin|Exact change only.
Express Delivery|tackle|Signed for or not.
Money Bag|lob v:coin s:stun|It is heavy being rich.
Ricochet Penny|ricochet v:coin|Every one of you owes them something.
Heavy Ledger|slam v:book|You are in it. Page nine.
Hired Guards|pet n2 v:clone|Paid by the hour.
Golden Touch|grasp|You will look lovely in the hall.
Stack the Vault|spikes n5 v:coin|Pillars of savings.
Rain of Gold|meteor n10 v:coin x1.5|Everyone looks up, smiling. For a moment.
Closing Offer|bigfist x1.4|Final. Not negotiable.
Buy the World|dome x2|They bought the ground you are standing on. Get off.
Golden Tide|wave v:coin x1.6|The vault door was only holding it back.
+Good Bargain|crit|They would have paid triple.
+Compound Interest|regen|It grows while they sleep.`),
  kit('book wisdom knowledge study science genius writer writing philosopher poetry story chess time school teaching law search', 'light', '7ab0ff/fff8d8', 'Student, Scholar, Professor, Genius, Great Mind, The Answer', `
Paper Plane|shot v:feather|Folded during the lecture.
Heavy Volume|lob v:book s:stun|Read it. All of it.
Bright Idea|crossdash c:ffe86a/ffffff|They are across the room before they finish the thought.
Ink Lash|whip e:dark|One long underline.
Flying Pages|volley n7 v:book|Chapter by chapter by chapter.
Equation|orbthrust|It balances. You do not.
Bubbling Flask|lob e:nature v:bubble|They were fairly sure about the green one.
Pocket Watch|timestop x0.8|Hold that thought.
Chain Reaction|ricochet e:lightning|If A, then B. If B, then ouch.
Theory of Everything|vortex x1.8|It fits on one line. The line is falling on you.
Sharpened Quills|gunfire n9 v:feather|Notes in the margin.
The Last Page|dome x2 c:fff0c0/ffffff|They already wrote how this ends.
Library Avalanche|meteor n9 v:book x1.4|Silence, please.
+Photographic Memory|crit|You did that same move last Tuesday.
+Strong Coffee|speed,mana|The fourth cup is where the science happens.`),
  kit('forge smith hammer axe builder profession work iron tools', 'metal', 'e0903a/ffe8b0', 'Apprentice, Journeyman, Craftsman, Master Builder, Legend of the Trade, Maker of Worlds', `
Hammer Tap|cut v:hammer|To see if it is solid. It is not.
Wrench Throw|boomerang v:hammer|They always get their tools back.
Runaway Cart|tackle|The brakes were next on the list.
Nail Volley|gunfire n7 v:spike|Measure once, nail seven times.
Big Swing|slam v:hammer|That will need a new floor.
Chain and Hook|whip|Heave.
Red-Hot Iron|flyslash e:fire c:ff6a2a/ffe08a|Straight out of the furnace.
Brick Wall|wall|Up before lunch.
Falling Beam|skybolt n4 v:hammer|Hard hats were available.
The Great Hammer|slam x2 v:hammer c:ffb84a/ffffff|It takes four people to lift. Or one, on a good day.
Circular Saw|disc v:gear|Mind the fingers.
Crew of Thousands|phantom n8 x1.9|Every hand that ever built anything, swinging with them.
Demolition Day|spikes n9 x1.6 e:fire|The part of the job they like best.
+Calloused Hands|def|Forty years of work gloves.
+Double Shift|regen,atk|The whistle is only a suggestion.`),
  kit('king queen royal emperor ruler prince princess empress crown leader pharaoh title noble castle', 'light', 'ffd04a/fff8d8', 'Heir, Young Regent, Crowned, Conqueror, Sovereign, Emperor of All', `
Sceptre Tap|cut v:staff|You may stand. No, lower.
Royal Decree|flyslash|Signed, sealed, thrown.
Charge of the Cavalry|tackle|They ride when a finger is raised.
Kneel|slam s:stun|It was not a request.
Crown Throw|boomerang v:crown|It always finds the right head again.
Lances Forward|volley n6 v:spike e:metal|The front row, please.
Royal Guard|pet n2 v:clone|They have not blinked since the coronation.
Banners Raised|aura|Trumpets. More trumpets.
Dungeon Chains|grasp e:metal|There is a room under the throne.
The Whole Army|wave n3 x1.5 e:metal|It takes an hour for all of them to pass.
Cannon Salute|megaball x1.1 e:fire|Twenty-one of them. All aimed.
Judgement of the Throne|phantom n6 x2|Every ruler of this line stands up behind the chair.
Falling Palace|meteor x1.8 v:crown|If the crown goes, everything goes.
+Born to Rule|atk|Even the doors open early.
+Loyal Subjects|def,regen|Somebody else always takes the arrow.`),
  // ------------------------------------------------------------ steel and spells
  kit('sword swordsman samurai katana knight warrior blade blades guardian shield armor arthur honor spear war', 'metal', 'b0c4e8/ffffff', 'Squire, Swordhand, Knight, Blademaster, Sword Saint, The Unbroken Blade', `
Clean Cut|cut n2|High, low, done.
Lunge|crossdash|One step, one line.
Crescent Slash|flyslash|The blade stops. The cut keeps going.
Shield Charge|tackle s:stun|The shield was never only for hiding.
Overhead Cleave|greatcut|Both hands and a deep breath.
Parry and Answer|iai|Thank you for coming so close.
Steel Whirl|tornado n5|Make some room.
Oath|aura|Said once. Kept always.
Hail of Steel|flurry n8|Too many to parry.
Heaven-Splitting Stroke|greatcut n2 x1.8|The clouds are still in two halves.
Thrown Blade|disc v:blade x1.2|They have another.
Ten Thousand Swords|meteor n12 v:blade x1.7|Every sword ever dropped on this field gets up.
One Final Cut|iai x2|No sound. Then the sheath.
+Whetstone|crit|Every night, by the fire.
+Heavy Plate|def|The dents tell stories.`),
  kit('wizard magic sorcerer warlock witch arcane potion mage spell fantasy', 'void', '8a6aff/f0e0ff', 'Apprentice, Hedge Mage, Spellwright, Archmage, Master of the Arcane, First Magic', `
Wand Spark|shot v:star|Swish. Not flick. Swish.
Arcane Bolts|seeker n4 v:orb|They know the way.
Broom Dash|tackle|Hold on to the hat.
Runes Underfoot|spikes n4|Written this morning, read right now.
Bubbling Brew|lob e:nature v:bubble c:7ad85a/e8ffb0|It should not be that green.
Spell Beam|megabeam|They have been saving that word.
Familiar|pet v:bird|She does the difficult spells.
Binding Circle|grasp|Do not smudge the chalk.
Step Through|blink|Two doors, one wizard.
Gate to Elsewhere|vortex x1.7|Something on the other side is breathing in.
Falling Stars|skybolt n7 v:star c:ffe07a/ffffff|They asked them nicely.
The Forbidden Word|dome x2 c:b03aff/ffd8ff|Read aloud exactly once.
Comet|meteor x1.9 c:7a9aff/ffffff|It was on its way since they were born.
+Deep Mana|mana|The well has no bottom they have ever found.
+Pointed Hat|crit|It is where the thinking happens.`),
  // ---------------------------------------------------------------- the beyond
  kit('dragon dinosaur saiyan', 'fire', 'e8502a/ffd88a', 'Hatchling, Fledgling Wyrm, Drake, Sky Terror, Elder Dragon, The First Flame', `
Claw|cut v:claw n2|Small claws. For now.
Fire Breath|breath|It started as a hiccup.
Swooping Charge|tackle|The shadow arrives first.
Tail Sweep|kickarc|Mind the tail. Too late.
Fang Rush|flurry n5|Every tooth is a sword someone lost.
Wing Gale|tornado n4 e:wind|Two beats and the roofs are gone.
Molten Spit|lob n2|It melts what it lands on.
Dragon's Roar|roar x1.3|The mountain answers.
Scales Like Shields|aura e:metal|Go on. Try the sword.
Great Fire|dragon x1.5|It has its own shape, and its own hunger.
Talon Drop|slam x1.4|From above the clouds to here.
End of the Age|meteor x2|The last thing the old kings saw.
Burning Horizon|megabeam x2 n1|The line where the sky used to be.
+Hoard|crit|They have counted it. They will count it again.
+Ancient Blood|def,regen|Older than the word old.`),
  kit('angel holy god divine sacred prophet messiah religion heaven church wings celestial', 'light', 'ffe07a/ffffff', 'Pilgrim, Cleric, Herald, Seraph, Archangel, Light Before Light', `
Spark of Grace|shot v:star|Small, warm, unarguable.
Radiant Lance|megabeam x0.8|It was a prayer a second ago.
Winged Rush|tackle|A gust, a feather, a bruise.
Feather Storm|volley n7 v:feather|Soft, until it is not.
Blessing|heal|Go on. Up you get.
Halo|disc v:ring|It comes off. It comes back.
Pillars of Light|skybolt n5|One for each thing you did.
Bell of Judgement|roar|The sound arrives in your bones.
Chains of Mercy|grasp|Held, not hurt. Mostly.
Host of Heaven|phantom n8 x1.7|The clouds open, and they are all looking at you.
Sword of Dawn|greatcut x1.3|Morning, sharpened.
Let There Be Light|dome x2.2|And there was.
Fallen Star|meteor x1.7 v:star|It came down gladly.
+Halo's Warmth|regen|Wounds are ashamed to stay.
+Faith|def|It has carried heavier things.`),
  kit('death undead ghost demon devil hell vampire curse zombie skeleton underworld evil infernal shinigami scythe grave doom blood monster horror afterlife', 'dark', '8a3ac8/e8c0ff', 'Restless Soul, Grave Walker, Night Terror, Reaper, Lord of the Dead, The End', `
Scythe Nick|cut|Just a line in the ledger.
Grave Hands|spikes n4 v:spike|They have been waiting down there.
Pale Rush|crossdash|Cold, for a moment, all the way through.
Wailing Skulls|seeker n4 v:skull|They only want to be held.
Life Drain|whip s:weaken c:c83a5a/ffc0d0|They were thirsty.
Reaping Arc|flyslash x1.2|A whole row at a time.
Rise Again|pet n2 v:clone|Not asleep. Not any more.
Coffin Lid|grasp|Made to measure.
Curse|orbthrust|Whispered into the ribs.
The Gate Below|vortex x1.7|Somebody left it open.
Midnight Bats|gunfire n10 v:wing|The chandelier was not a chandelier.
Death in Person|phantom n5 x2.1|They do not run. They have never needed to.
Funeral Bell|dome x1.8 c:3a1f5a/c8a0ff|It rings for everyone inside.
+Already Dead|def|You cannot do it twice.
+Cold Kiss|lifesteal,atk|A little warmth from each of you.`),
  kit('star space cosmic sun moon planet stars galaxy night sky zodiac dream eternal infinite', 'void', '6a7aff/fff0c0', 'Stargazer, Moonwalker, Comet Rider, Constellation, Heart of a Sun, The Whole Sky', `
Twinkle|shot v:star|You can wish on it, quickly.
Shooting Stars|volley n5 v:star|Make five.
Comet Trail|crossdash c:7ae0ff/ffffff|A long bright scratch across the night.
Moon Disc|disc v:ring c:e8ecff/ffffff|Full tonight.
Gravity Well|vortex|Everything falls. Even sideways.
Solar Flare|breath e:fire c:ffb03a/fff8c8|Eight minutes late and still too hot.
Orbit|tornado n6 v:orb|Everything goes round something.
Eclipse|field e:dark|The birds go quiet.
Starlight Beam|megabeam x1.2|It set out before there were eyes.
Meteor Shower|meteor n10 x1.5 v:star|Bring a blanket. And a helmet.
Constellation|ricochet v:star|Draw a line between you, and you, and you.
Supernova|dome x2.4 c:ffd87a/ffffff|The last thing a star says.
Falling Moon|megaball x2.2 c:d8dcff/ffffff|It was closer than it looked.
+Night Sky|mana,crit|Vast, quiet, on their side.
+Weightless|speed|Feet are for planets.`),
  // --------------------------------------------------------------- the elements
  kit('fire flame lava volcano burn explosion phoenix hot desert summer anger rage', 'fire', 'ff6a2a/ffe88a', 'Spark, Kindling, Wildfire, Blaze Lord, Inferno, The First Fire', `
Ember|shot v:fireball|It only wants company.
Fireball|megaball x0.7|The classic.
Burning Rush|tackle|Trailing smoke, laughing.
Flame Whip|whip|It crackles before it cracks.
Fire Wheel|tornado n5|Round and round and out of control.
Geyser of Lava|spikes n4|The ground had a fever.
Matchbox|lob n3 v:fireball|All of them at once.
Heat Haze|field|Even the air gives up.
Dragon's Tongue|breath x1.2|Long, bright, hungry.
Volcano Wakes|meteor n8 x1.6 v:rock|It was only resting its eyes.
White-Hot Hand|bigfist x1.3|Shake on it.
World on Fire|wave n3 x2|From one end of the sky to the other.
Heart of the Sun|dome x2 c:ffb02a/ffffff|Step closer. You can put your coat down.
+Warm Blood|regen|Never once cold.
+Short Fuse|atk,crit|Careful.`),
  kit('ice snow frost winter cold', 'ice', '8ad8ff/ffffff', 'Snowflake, Frostbitten, Icebound, Winter Lord, Heart of the Glacier, The Long Winter', `
Snowball|shot v:ball|There is a stone in it.
Icicle Volley|volley n5 v:shard|Straight off the roof.
Ice Skate|crossdash|One smooth line.
Frozen Ground|spikes n4 v:shard|Watch your step. Oh.
Cold Grip|grasp|It climbs from the ankles.
Blizzard Breath|breath|You can see it. That is the problem.
Snow Bear|pet v:beast|They melt in spring. Not today.
Skate Blade|disc v:ring|Thin ice, thinner edge.
Hailstones|skybolt n8 v:shard|The size of fists.
Avalanche|wave n3 x1.6|One small sneeze.
Mirror of Ice|ricochet v:shard|From face to face to face.
Absolute Zero|dome x2.2|Even the sound stops.
Falling Glacier|meteor x1.9 v:shard|Ten thousand years of hurry.
+Cold Blood|def|Pain takes longer to arrive.
+First Snow|crit,speed|Everything is quiet, and they are quick.`),
  kit('fishing angler', 'water', '3a9ad8/e0f8ff', 'Angler, Deckhand, Harpooner, Deep Hunter, Master of the Catch, Terror of the Deep', `
Cast the Line|whip|Out, and back, and out.
Harpoon|megabeam x0.8 e:metal|Rope attached.
Slippery Deck|tackle|Boots optional.
Flying Fish|volley n5 v:shard|Fresh this morning.
Net Throw|grasp|Everything in reach comes along.
Anchor Swing|slam v:anchor|It stops ships.
Depth Charge|lob n2 v:rock|Wait for the bubbles.
Hungry Gulls|seeker n6 v:bird e:wind|They smell lunch.
Bait Bucket|field s:slow|Nobody wants to stand there.
The One That Got Away|dragon x1.6|It was THIS big. Now it is back.
Undertow|vortex x1.2|The sea takes a step back.
Jaws from Below|grasp x2.2|The water goes flat. Then it does not.
Great Wave|wave n3 x1.7|They saw it coming. They are a fisherman.
+Endless Patience|crit|Four hours. Five. There.
+Salt Skin|def,regen|Weather gave up on them.`),
  kit('water sea river rain ocean trident beach island lake shark fish', 'water', '3a9aff/d8f8ff', 'Puddle Jumper, River Runner, Wave Rider, Tide Caller, Lord of the Deep, The Ocean Itself', `
Splash|shot v:bubble|Playful. Cold.
Water Jet|megabeam x0.8|It cuts stone, given time. It has no time.
Ride the Wave|tackle|Knees bent, arms out.
Bubble Prison|grasp v:bubble|Quiet in there.
Whirlpool|tornado n5|Round, and down.
Geysers|spikes n4|From under the floor.
Hard Rain|skybolt n9|Umbrellas do not help.
Healing Spring|heal|Drink.
Coral Edge|flyslash|Pretty. Sharp.
Tidal Wave|wave n3 x1.6|First the beach gets bigger.
Water Serpent|dragon|It pours itself into teeth.
The Deep|dome x2.1 c:1f4aa8/a8e0ff|No light, no air, no hurry.
Maelstrom|vortex x1.8|Ships have names. It does not care.
+Flow|speed,regen|Around, never against.
+Pressure|def|They grew up under miles of it.`),
  kit('lightning thunder storm electric wind weather hurricane cloud speed', 'lightning', 'ffd83a/ffffe0', 'Static, Gust, Stormchaser, Thunderclap, Eye of the Storm, The Sky Unleashed', `
Static|shot v:bolt|Touch the doorknob.
Chain Lightning|ricochet v:bolt|You, then you, then you.
Flash Step|crossdash|The light arrives. They were in it.
Gale Cut|flyslash e:wind c:a8ffe0/ffffff|You can hear it thinking.
Thunder Palm|orbthrust|Hold a storm. Now let go.
Twister|tornado n6 e:wind|The barn went that way.
Bolt from the Blue|skybolt n4|Not a cloud in sight.
Charged Up|aura|Every hair on end.
Thunderclap|roar|Count the seconds. There are none.
Wrath of the Storm|skybolt n12 x1.7|Everywhere, twice.
Ball Lightning|megaball|It wanders. It chooses.
The Sky Falls Silent|megabeam x2.3|White. Then the sound.
Hurricane|wave n3 x1.8 e:wind|They will name it after them.
+Faster than Sound|speed|You hear them when they are gone.
+Live Wire|crit|Do not shake their hand.`),
  kit('tree plant flower forest nature garden leaf jungle harvest mushroom growth green farm plants', 'nature', '5ac84a/e8ffb0', 'Seedling, Sapling, Thornkeeper, Old Growth, Heart of the Forest, World Tree', `
Seed Spit|shot v:seed|Give it a year. Or a second.
Leaf Blades|volley n6 v:leaf|Autumn, thrown.
Vine Swing|tackle v:vine|Let go at the top.
Thorn Lash|whip v:vine|The rose had enough.
Roots Below|spikes n5 v:vine|They were here first.
Pollen Cloud|breath s:sleep c:f0e05a/ffffd0|Bless you.
Saplings|pet n2 v:plant|They grow up so fast.
Strangling Vines|grasp v:vine|Slow, for a plant. Fast, for you.
Spinning Petals|tornado n8 v:leaf c:ff9ac8/ffffff|Beautiful from outside.
The Forest Walks|wave n3 x1.6 v:tree|It took one step. The hill is gone.
Falling Fruit|lob n4 v:rock|Ripe.
World Tree|phantom n6 x2.2|The branches hold up the sky, and they are reaching down.
Deep Green|dome x1.8|Nothing in there is in a hurry.
+Bark|def|Rings upon rings.
+Sunlight|regen|Lunch.`),
  kit('earth stone mountain rock gem metal giant sand crystal titan golem', 'earth', 'c89a5a/ffe8b8', 'Pebble, Boulder, Stoneheart, Moving Mountain, Titan, Bones of the World', `
Pebble|shot v:rock|It adds up.
Boulder Throw|lob v:rock x1.2|Catch.
Rolling Stone|tackle|No moss.
Stone Spikes|spikes n5|The floor disagrees with you.
Quake|slam|They only stamped once.
Crystal Shards|volley n6 v:shard c:7ae0d8/ffffff|Expensive. Sharp.
Rock Fist|bigfist|A quarry with knuckles.
Wall of Stone|wall|It was a hill yesterday.
Sandstorm|tornado n6 c:e8c88a/fff0c8|Close your eyes. All of them.
Mountain Drop|meteor x1.7 v:rock|They put it back where they found it. On you.
Buried Deep|grasp x1.3|The ground makes room.
The World Cracks|spikes n9 x2.1 c:ff8a3a/ffe08a|You can see all the way down.
Titan's Heel|slam x2.2|It covers the sun first.
+Granite|def|Ask the wind how long it took.
+Patience of Mountains|regen,atk|They can wait.`),
  // --------------------------------------------------------------- the creatures
  kit('bird eagle hawk owl raven feather crow flight', 'wind', '7ab8e8/ffffff', 'Fledgling, Gliding Wing, Sky Hunter, Storm Wing, King of the Air, Above Everything', `
Peck|jab n2|Precise. Personal.
Feather Darts|volley n5 v:feather|Moulting season.
Dive|tackle|The mouse never looks up.
Talon Rake|flurry n4 v:claw|Four lines, evenly spaced.
Wing Gust|flyslash|One beat.
Piercing Cry|roar|Glass does not like it.
Flock|seeker n7 v:bird|They were on the wire the whole time.
Up and Away|blink|One feather, floating.
Dropped Stone|skybolt n4 v:rock|Birds are cleverer than you think.
A Thousand Wings|gunfire n12 v:bird x1.4|The sky turns black and has opinions.
Cyclone of Feathers|tornado n8 v:feather|Soft walls. Hard to leave.
Shadow of the Great Bird|phantom n4 x2.2|Noon goes dark.
Dive from the Sun|meteor x1.8 c:ffb84a/ffffff|Nobody can look at them long enough to dodge.
+Sharp Eyes|crit|They can read your watch from there.
+Hollow Bones|speed|Almost nothing to carry.`),
  kit('snake serpent poison insect spider scorpion reptile bug tentacles', 'nature', '7ac83a/f0ffa8', 'Hatchling, Creeper, Venom Fang, Nest Lord, Apex Venom, Mother of Poisons', `
Fang|cut n2 v:claw|Two neat holes.
Venom Spit|gunfire n4 v:bubble|Right in the eye.
Strike|crossdash|Coiled, and then not.
Constrict|grasp|Every time you breathe out.
Tail Lash|whip|The other end is also a problem.
Sticky Web|lob v:web s:slow|Stay for dinner.
The Swarm|seeker n8 v:seed|A sound like rain, with legs.
Shed Skin|blink|You are holding an empty one.
Acid Breath|breath c:b8e83a/ffffc8|The shield is dripping.
Nest Bursts|spikes n9 v:vine x1.5|You were standing on it.
Hundred Bites|flurry n10|All of them small.
The Great Serpent|dragon x2.1|It circles the hill twice and there is still more of it.
Drowned in Venom|dome x1.8|Purple, green, dark.
+Venom Glands|atk|A drop is plenty.
+Slow Blood|def,regen|It hardly noticed.`),
  kit('horse deer bull horn elephant goat stag rabbit unicorn sheep cow antler panda', 'earth', 'd8a86a/fff0d0', 'Foal, Young Horn, Pathbreaker, Herd Leader, Thunder of Hooves, The Unstoppable', `
Headbutt|jab|Hello.
Horn Charge|tackle|Head down. Eyes closed. Forward.
Back Kick|kickarc|Never stand behind them.
Stomp|slam|Four feet, one opinion.
Dust Cloud|breath s:blind c:d8b88a/fff0d0|Pawing the ground is a warning.
Horn Toss|uppercut|Up you go.
Gallop Through|crossdash n2|They were at the far end of the field.
The Herd|pet n2 v:beast|They came as one.
Broken Ground|spikes n4|Hooves like hammers.
Stampede|wave n4 x1.6|First the cups rattle.
Bellow|roar x1.2|It carries over three valleys.
Horns of the Mountain|phantom n4 x2.1|The hill lowered its head.
Trampled|slam x2.1|And again. And again.
+Thick Hide|def|Thorns bend.
+Long Road|speed,regen|They have not even started breathing hard.`),
  kit('wolf bear lion tiger cat dog fox predator leopard panther hound animal beast mouse rat ape monkey creature wild primal bat', 'none', 'e0a050/fff0c8', 'Cub, Prowler, Pack Hunter, Alpha, Apex Predator, King of Beasts', `
Claw Swipe|cut n3 v:claw|Three lines and a lesson.
Pounce|tackle|The grass moved.
Mauling Claws|flurry n5 v:claw|They are not playing. They might be playing.
Bite and Shake|grasp s:bleed|The jaw locks. That is the design.
Tail Whip|whip|It has a mind of its own.
Warning Growl|roar x0.9|The only one you get.
Crossing Pounce|crossdash n2 v:claw|From the left. No, the other left.
The Pack|pet n2 v:beast|Never hunt alone.
Earth-Raking Claws|flyslash n3 v:claw|The trees behind you are also cut.
Feeding Frenzy|flurry n12 x1.6 v:claw|Something woke up hungry.
Leap from the Cliff|slam x1.3|All that weight, all at once.
Spirit of the Wild|phantom n5 x2.1|Bigger than the forest, with the same eyes.
Howl at the Moon|roar x2|Every animal for a hundred miles stops and answers.
+Keen Nose|crit|You had soup.
+Thick Fur|def,regen|Winter is a rumour.`),
  // ----------------------------------------------------------- things that woke up
  kit('object furniture lamp ring toy tower house', 'none', 'd8a86a/ffe8c0', 'Household Item, Something Moved, It Is Alive, Haunted Heirloom, Terror of the Attic, The Thing Itself', `
Bump|jab|It was not there a moment ago.
Topple|slam|It simply falls over. On you.
Sliding Across the Floor|tackle|Nobody pushed it.
Loose Screws|gunfire n6 v:spike e:metal|It was missing a few anyway.
Flying Drawer|boomerang v:rock|Slams open. Slams shut.
Splinters|volley n6 v:spike|You will be finding them for weeks.
Creak in the Night|roar|Everyone in the house is awake now.
Spinning in Place|tornado n5|Things on top of it leave first.
Tangled Cord|whip|It was behind the couch the whole time.
Everything Not Nailed Down|meteor n9 x1.5|Plates, books, a clock, the other shoe.
Dust Cloud|breath s:blind c:d8d0c0/ffffff|Forty years of it.
Grown to the Ceiling|become x1.6|It was only small because nobody looked.
The House Joins In|wave n3 x1.8|Every door, every floorboard, every chair.
+Solidly Built|def|They do not make them like this now.
+Always Been Here|regen|Longer than the walls.`),
  // ------------------------------------------------------- feelings, people, the unknown
  kit('love heart emotion joy beauty cute sad peace hope friend family mother', 'light', 'ff7ab0/ffe8f4', 'Shy Smile, Warm Hand, Heartkeeper, Beloved, Heart of Many, Love Itself', `
Blown Kiss|shot v:star|Caught you.
Thrown Bouquet|lob v:leaf|Thorns included.
Running Hug|tackle|Brace.
Heartstrings|whip|One small tug.
Paper Hearts|volley n6 v:card|One for everybody in class.
Heartbeat|slam|You felt that in your chest.
Warm Embrace|heal|It was going to be alright all along.
Broken Heart|ricochet v:shard|It breaks, and then it breaks you.
Never Letting Go|grasp|Never.
Storm of Tears|skybolt n9 e:water|Let it all out.
Rose Whirl|tornado n8 v:leaf c:ff5a7a/ffd8e0|Every petal says yes. The last one says no.
Everyone Who Ever Loved You|phantom n8 x1.9|They are standing right behind you.
One Great Heart|megaball x2.2|Big enough for the whole world. Here it comes.
+Open Heart|regen|It heals faster that way.
+Someone to Protect|def,atk|Step behind me.`),
  kit('hero superhero freedom courage justice legend other', 'none', '3a7ae8/ffe07a', 'Sidekick, Neighbourhood Hero, Masked Hero, Champion of the City, World Saver, The Symbol', `
Hero Punch|jab n2|For great justice.
Flying Fist|bigfist|It arrives a moment before they do.
Cape Dash|tackle|Swoosh is not a sound effect. They say it.
Hero Landing|slam|Bad for the knees.
Thrown Shield|boomerang v:shield e:metal|It always comes back to good people.
Rooftop Kick|kickarc|From the fourth floor.
Up, and Away|uppercut|Taking this fight outside.
City Lights|aura c:ffe07a/ffffff|They are all watching. Stand up straight.
Combo of Justice|fistrain n9|One for each headline.
Save the Day|crossdash n3 x1.7|They caught the bus, the baby and the bad guy.
Lifted Car|lob v:rock x1.4|They will leave a note.
The Punch Heard Everywhere|onepunch x2.1|The clouds left. The windows left.
Signal in the Sky|skybolt n8 x1.5 c:ffe07a/ffffff|They called. They came.
+Never Give Up|def,regen|They got up. They always get up.
+Secret Identity|crit|Nobody would ever guess.`),
  kit('street place city land', 'none', 'ff7a3a/ffe8c0', 'New in Town, Street Brawler, Local Legend, Heart of the Crew, Boss of the Block, Name on Every Wall', `
Quick Jab|jab n2|Sorry. Reflex.
Skateboard Rush|tackle|Mind your ankles.
Spray Can|breath c:ff5ac8/ffffff s:blind|That is going to be on the wall forever.
Bottle Rocket|gunfire n4 e:fire|Stand back. More.
Chain Swing|whip e:metal|Borrowed from the bike.
Backpack Slam|slam|Six schoolbooks and a brick.
Thrown Sneakers|boomerang v:ball|Limited edition.
The Crew|pet n2 v:clone|You touch one, you touch all.
Trash Can Lid|disc v:ring e:metal|Best shield in the city.
Whole Block Brawl|flurry n12 x1.6|Someone's grandmother is in there too.
Fence Hop Kick|kickarc n3|Over and through.
Name in Lights|phantom n6 x2 c:ff4a9a/ffffff|The mural stepped off the wall.
Fireworks|skybolt n10 e:fire x1.5 c:ffb03a/ffffff|From every roof at once.
+Street Smart|crit,speed|They know a shortcut.
+Nothing to Lose|atk|Try them.`),
  kit('unwritten painter art', 'void', '5ab8c8/f0ffff', 'Blank Page, First Line, Rewritten, Author of Fate, Living Legend, The Unwritten', `
Ink Flick|shot v:orb|A dot. Where every story starts.
Struck Line|flyslash|Crossed out.
Skip Ahead|crossdash|They turned two pages at once.
Spilled Ink|spikes n4 e:dark|It spreads. It has corners.
Loose Pages|volley n6 v:card|None of them numbered.
Name It|orbthrust|They decide what you are called.
Echo of a Self|pet v:clone|An earlier draft.
Margins Close|grasp|There is less and less room.
Torn Edge|disc v:shard|The part that was left out.
Rewrite|vortex x1.7|Everything goes back into the pen.
Great Blot|slam e:dark x1.3|Oops.
The Unwritten Ending|phantom n7 x2.1|It has every face they might have had.
Blank Again|dome x2.1 c:e8f8ff/ffffff|White. Quiet. Begin.
+No Such Name|crit|You cannot look them up.
+Still Being Written|regen|Not finished yet.`),
];
