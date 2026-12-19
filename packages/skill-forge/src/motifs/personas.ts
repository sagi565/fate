// ============================================================================
// Personas: ordinary given names (Bob, Kevin, Sarah...) don't MEAN a power, so
// fate hands each one an everyday calling — chosen from the sound of the name
// and its seed. Bob the Handyman and Kevin the Courier fight nothing alike.
// ============================================================================
import { hash32, type NameGenome } from '@fate/shared';
import { br, idn, motif, myth, pa, sig, ult, ut, type Motif } from './types';

type Feel = 'hard' | 'soft' | 'sharp';

interface Persona { feel: Feel[]; motif: Motif }

const P = (feel: Feel[], m: Motif): Persona => ({ feel, motif: m });

export const PERSONAS: Persona[] = [
  P(['soft', 'sharp'], motif({
    id: 'persona:barista', keys: [], elements: ['fire', 'water'], archetypes: ['ordinary'],
    titles: ['Morning Shift', 'Barista', 'Head Barista', 'Roastmaster', 'Espresso Sage', 'The Bottomless Cup'],
    basic: ['Spoon Flick', 'creates: hot coffee drops; motion: flicked fast'],
    skills: [
      sig('Espresso Shot', 'creates: espresso shot; motion: fired fast, piercing; onHit: may burn', 'Double. No sugar. Through three goblins.', { evolve: ['Double Shot', 'Triple Shot', 'Ristretto Lance', 'Midnight Roast', '{Name}’s Bottomless Shot'] }),
      br('Latte Art', 'creates: swirling foam heart; motion: thrown spinning, homing; onHit: confuse', 'It’s a leaf. Or a swan. Either way, it hits.', { minJob: 1, deeds: ['arcane', 'precision'], style: { motion: 'spiral', impact: 'splash' } }),
      br('Steam Wand', 'creates: scalding steam jet; motion: sprays in a cone; onHit: burn', 'Pssshhhh.', { minJob: 1, deeds: ['violence'] }),
      br('Spilled Order', 'creates: puddle of hot coffee; behavior: lingers; onHit: slow', 'Careful, it’s hot. And everywhere.', { minJob: 1, deeds: ['guard'] }),
      br('Bean Barrage', 'creates: coffee beans; motion: thrown in a volley, bouncing', 'Freshly ground. Freshly thrown.', { minJob: 2, deeds: ['violence', 'precision'] }),
      br('Rush Hour', 'motion: dashes through the queue, zigzag; onHit: confuse', 'Order for… everyone.', { minJob: 2, deeds: ['wander'] }),
      ut('Caffeine Kick', 'behavior: caffeine buzz, boosts speed and attack', 'Hands shaking. Reflexes perfect.', { minJob: 1 }),
      pa('Regulars', 'behavior: warm familiarity, raising regeneration and mana', 'They come back for you, not the coffee.', { minJob: 2 }),
      idn('Coffee Golem', 'creates: towering coffee golem; motion: summons; behavior: fights beside you, splashing', 'Brewed for one hour. Angry for twelve.', { minJob: 3 }),
      ult('Grand Opening', 'creates: huge whirlpool of boiling coffee; behavior: engulfs everything; onHit: burn and slow', 'Free refills for everyone. Hot ones.', { minJob: 4 }),
      myth('The Bottomless Cup', 'motion: transforms into a giant steaming coffee titan | creates: rain of mugs; motion: rains down from the sky; onHit: stun', 'It never empties. Neither do you.', { minJob: 5 }),
    ],
  })),
  P(['hard'], motif({
    id: 'persona:handyman', keys: [], elements: ['metal', 'water'], archetypes: ['ordinary'],
    titles: ['Apprentice', 'Handyman', 'Fixer', 'Master Plumber', 'Foreman', 'The One Who Fixes Everything'],
    basic: ['Wrench Whack', 'creates: wrench; motion: bonk smash'],
    skills: [
      sig('Thrown Wrench', 'creates: spinning wrench; motion: thrown spinning, returns; onHit: may stun', 'Lefty loosey. Righty… returny.', { evolve: ['Monkey Wrench', 'Pipe Wrench', 'Torque Wrench', 'Master Wrench', '{Name}’s Golden Wrench'] }),
      br('Burst Pipe', 'creates: high pressure water jet; motion: sprays in a cone, knockback; onHit: slow', 'That’s not a leak. That’s a geyser.', { minJob: 1, deeds: ['violence'] }),
      br('Plunger Pull', 'creates: plunger on a rope; motion: fired fast, piercing; onHit: roots them', 'Thhhwop.', { minJob: 1, deeds: ['precision'] }),
      br('Duct Tape', 'behavior: patches you up, fortify defense', 'Holds everything. Including you.', { minJob: 1, deeds: ['guard', 'survival'] }),
      br('Toolbox Drop', 'creates: heavy toolbox; motion: lobbed high, heavy; onHit: stun', 'Mind your toes.', { minJob: 2, deeds: ['brawl'] }),
      br('Flood the Basement', 'creates: flooded floor; behavior: lingers; onHit: slows', 'Should’ve called me sooner.', { minJob: 2, deeds: ['guard', 'arcane'] }),
      ut('Crawlspace', 'motion: slides forward under everything, short hop', 'Fits where nothing fits.', { minJob: 1 }),
      pa('Seen Worse', 'behavior: grit, raising defense and regeneration', 'This? This is nothing.', { minJob: 2 }),
      idn('Pipe Maze', 'creates: wall of pipes; motion: raises', 'Every pipe leads somewhere. Mostly into them.', { minJob: 3 }),
      ult('Main Valve', 'creates: rain of pipes and bolts; motion: rains down from the sky; onHit: stun', 'Turn it all the way. All the way.', { minJob: 4 }),
      myth('The One Who Fixes Everything', 'motion: transforms into a giant clockwork repair titan | creates: swarm of tiny repair drones; motion: summons; behavior: shoots bolts at foes', 'Broken? Not anymore.', { minJob: 5 }),
    ],
  })),
  P(['sharp', 'soft'], motif({
    id: 'persona:office', keys: [], elements: ['none', 'lightning'], archetypes: ['ordinary'],
    titles: ['Intern', 'Clerk', 'Team Lead', 'Manager', 'Director', 'Employee of the Millennium'],
    basic: ['Stapler Snap', 'creates: staples; motion: fired fast'],
    skills: [
      sig('Paper Plane', 'creates: paper plane; motion: thrown, curving, homing; onHit: may bleed', 'Memo: you’re hit.', { evolve: ['Memo Glider', 'Report Jet', 'Quarterly Bomber', 'Executive Jet', '{Name}’s Final Memo'] }),
      br('Paper Cut Flurry', 'creates: sheets of paper; motion: thrown in a fan, fast; onHit: bleed', 'Small, sharp, everywhere.', { minJob: 1, deeds: ['violence', 'precision'] }),
      br('Printer Jam', 'creates: jammed printer zone; behavior: lingers; onHit: silence', 'PC LOAD LETTER.', { minJob: 1, deeds: ['guard', 'defiance'] }),
      br('Rolling Chair', 'creates: rolling office chair; motion: charges forward, tackle; onHit: stun', 'Wheels squeaking. Unstoppable.', { minJob: 1, deeds: ['brawl', 'wander'] }),
      br('Reply All', 'creates: email lightning; motion: fired, bouncing between foes; onHit: confuse', 'Everyone gets it. Everyone.', { minJob: 2, deeds: ['bond', 'arcane'], style: { motion: 'chain' } }),
      br('Deadline', 'creates: ticking deadline; behavior: erupts on the target; onHit: stun', 'Due yesterday.', { minJob: 2, deeds: ['violence'] }),
      ut('Coffee Break', 'behavior: catches breath, restores health; target: self', 'Five minutes. Ten, tops.', { minJob: 1 }),
      pa('Spreadsheet Mind', 'behavior: careful planning, raising crit and mana', 'Everything has a cell.', { minJob: 2 }),
      idn('Middle Management', 'creates: two interns; motion: summons; behavior: taunts and distracts', 'Delegation is a superpower.', { minJob: 3 }),
      ult('Hostile Takeover', 'creates: huge boardroom domain; behavior: surrounds you; onHit: weaken | behavior: empowers attack of the party; target: party', 'Sign here. And here.', { minJob: 4 }),
      myth('Employee of the Millennium', 'motion: becomes a giant golden executive | creates: rain of paperwork; motion: rains down from the sky; onHit: confuse', 'Promoted past fate itself.', { minJob: 5 }),
    ],
  })),
  P(['soft'], motif({
    id: 'persona:gardener', keys: [], elements: ['nature', 'earth'], archetypes: ['ordinary'],
    titles: ['Weeder', 'Gardener', 'Groundskeeper', 'Head Gardener', 'Greenwarden', 'The Gardener of Fate'],
    basic: ['Trowel Poke', 'creates: trowel; motion: quick stab'],
    skills: [
      sig('Seed Spitter', 'creates: seeds; motion: fired in a fan, fast; onHit: may root them', 'Plant now. Harvest later. Hurt immediately.', { evolve: ['Seed Storm', 'Bulb Barrage', 'Orchard Volley', 'Harvest Volley', '{Name}’s Eternal Spring'] }),
      br('Garden Hose', 'creates: water jet; motion: sprays in a cone, knockback; onHit: slow', 'Off my lawn.', { minJob: 1, deeds: ['violence'] }),
      br('Garden Gnome', 'creates: garden gnome; motion: plants; behavior: shoots pebbles at foes', 'He’s watching. He’s always watching.', { minJob: 1, deeds: ['bond', 'guard'] }),
      br('Weed Whip', 'creates: thorny weeds; motion: lashes out, long reach; onHit: bleed', 'Pulled from the root.', { minJob: 1, deeds: ['brawl'] }),
      br('Compost Heap', 'creates: rotting compost pile; behavior: lingers; onHit: poison', 'Nature’s recycling. Smelly.', { minJob: 2, deeds: ['arcane'] }),
      br('Rake Step', 'motion: steps on a rake, launched forward, leap; onHit: stun', 'Thwack. Ow. Worth it.', { minJob: 2, deeds: ['wander'] }),
      ut('Fresh Air', 'behavior: fresh air, grants speed and regeneration', 'Breathe in green.', { minJob: 1 }),
      pa('Green Thumb', 'behavior: patience, raising regeneration and defense', 'Everything grows for you.', { minJob: 2 }),
      idn('Sunflower Sentry', 'creates: sunflower turrets; motion: plants; behavior: shoots seeds at foes', 'They follow the sun. And the enemy.', { minJob: 3 }),
      ult('Overgrowth', 'creates: huge field of thorns; behavior: engulfs everything; onHit: roots them', 'The garden takes it all back.', { minJob: 4 }),
      myth('The Gardener of Fate', 'motion: transforms into a giant blooming tree spirit | creates: grove of fighting trees; motion: summons; behavior: fights beside you', 'You planted a seed once. It became a forest.', { minJob: 5 }),
    ],
  })),
  P(['hard'], motif({
    id: 'persona:gym', keys: [], elements: ['earth', 'fire'], archetypes: ['ordinary'],
    titles: ['Newbie', 'Gym Regular', 'Lifter', 'Powerlifter', 'Iron Titan', 'Never Skips Leg Day'],
    basic: ['Rep Punch', 'motion: quick jab punches'],
    skills: [
      sig('Dumbbell Toss', 'creates: dumbbell; motion: thrown heavy, knockback; onHit: may stun', 'Twenty kilos. Airborne.', { evolve: ['Kettlebell Toss', 'Barbell Hurl', 'Plate Discus', 'Titan Toss', '{Name}’s Personal Record'] }),
      br('Deadlift Slam', 'creates: barbell; motion: slams down, smash, knockback; onHit: stun', 'From the floor. Onto them.', { minJob: 1, deeds: ['brawl', 'violence'] }),
      br('Protein Shake', 'behavior: protein shake, restores health; target: self', 'Gains. Immediately.', { minJob: 1, deeds: ['survival'] }),
      br('Weight Plate', 'creates: weight plate; motion: thrown spinning, piercing', 'Discus, but rude.', { minJob: 1, deeds: ['precision'] }),
      br('Spotter', 'creates: gym buddy; motion: summons; behavior: fights beside you', 'I got you. Push!', { minJob: 2, deeds: ['bond'] }),
      br('Burpee Rush', 'motion: charges forward, tackle; onHit: knockback', 'Down, up, through you.', { minJob: 2, deeds: ['wander', 'brawl'] }),
      ut('Pre-Workout', 'behavior: pre-workout surge, boosts attack and speed', 'Heart rate: yes.', { minJob: 1 }),
      pa('Iron Discipline', 'behavior: discipline, raising attack and defense', '5 a.m. Every day.', { minJob: 2 }),
      idn('Flex', 'creates: radiating flex shockwave; behavior: radiates around you; onHit: weaken', 'Gun show. Front row.', { minJob: 3 }),
      ult('Max Out', 'motion: transforms into a giant muscle titan', 'One rep. Maximum everything.', { minJob: 4 }),
      myth('Never Skips Leg Day', 'motion: leaping stomp from the sky | creates: huge earthquake; behavior: engulfs everything; onHit: stun', 'Legs like pillars. Pillars like quakes.', { minJob: 5 }),
    ],
  })),
  P(['sharp'], motif({
    id: 'persona:gamer', keys: [], elements: ['lightning', 'void'], archetypes: ['ordinary', 'glitch'],
    titles: ['Noob', 'Casual', 'Tryhard', 'Pro Gamer', 'Speedrunner', 'Final Boss'],
    basic: ['Button Mash', 'motion: rapid jab strikes'],
    skills: [
      sig('Combo Input', 'creates: pixel blast; motion: fired fast, bouncing between foes; onHit: may shock', 'Down, forward, punch.', { evolve: ['Frame Perfect', 'Hyper Combo', 'Ultra Combo', 'Perfect Run', '{Name}’s High Score'] }),
      br('Lag Spike', 'motion: blinks forward, teleports; onHit: confuse', 'You saw me there. I wasn’t.', { minJob: 1, deeds: ['wander', 'defiance'], style: { trail: 'pixels' } }),
      br('Rage Quit', 'creates: thrown controller; motion: thrown, heavy, knockback; onHit: stun', 'GG. Not.', { minJob: 1, deeds: ['violence'] }),
      br('Respawn Point', 'behavior: checkpoint, restores health; target: self', 'Continue? Yes.', { minJob: 1, deeds: ['survival'] }),
      br('Camping', 'creates: pixel turret; motion: deploys; behavior: shoots at foes', 'Not cheap. Tactical.', { minJob: 2, deeds: ['guard', 'precision'] }),
      br('Speedrun Skip', 'motion: dashes far, clipping through walls; onHit: shock', 'Out of bounds. On purpose.', { minJob: 2, deeds: ['wander'] }),
      ut('Power-Up', 'behavior: power-up, boosts attack and crit', 'Ding!', { minJob: 1 }),
      pa('Muscle Memory', 'behavior: reflexes, raising crit and speed', 'Ten thousand hours.', { minJob: 2 }),
      idn('Co-op Mode', 'creates: two pixel teammates; motion: summons; behavior: fights beside you', 'Player two has joined.', { minJob: 3 }),
      ult('Boss Rush', 'creates: rain of pixel meteors; motion: rains down from the sky, explodes; onHit: shock', 'Every boss. At once.', { minJob: 4 }),
      myth('Final Boss', 'motion: transforms into a giant glitching final boss | creates: glitch storm; behavior: engulfs everything; onHit: confuse', 'Now you’re the one they speedrun.', { minJob: 5 }),
    ],
  })),
  P(['hard', 'sharp'], motif({
    id: 'persona:courier', keys: [], elements: ['wind', 'none'], archetypes: ['ordinary', 'striker'],
    titles: ['Paperboy', 'Courier', 'Express Rider', 'Dispatcher', 'Postmaster', 'Delivered by Fate'],
    basic: ['Parcel Bonk', 'creates: parcel; motion: bonk smash'],
    skills: [
      sig('Express Parcel', 'creates: parcel; motion: thrown fast, bouncing; onHit: may stun', 'Signed for. Delivered. Hard.', { evolve: ['Priority Parcel', 'Overnight Parcel', 'Fragile Parcel', 'Global Express', '{Name}’s Last Delivery'] }),
      br('Doorstep Drop', 'creates: heavy box; motion: lobbed high, splits into packing peanuts; onHit: stun', 'Left at the door. On their heads.', { minJob: 1, deeds: ['violence'] }),
      br('Bike Bell', 'creates: ringing shockwave; behavior: radiates around you; onHit: confuse', 'Ding ding. Move.', { minJob: 1, deeds: ['guard'] }),
      br('Letter Storm', 'creates: letters; motion: thrown in a fan, fast; onHit: bleed', 'Junk mail, weaponised.', { minJob: 1, deeds: ['precision'] }),
      br('Rush Delivery', 'motion: sprints forward in a zigzag, dashes far; onHit: knockback', 'Same day. Same second.', { minJob: 2, deeds: ['wander', 'brawl'] }),
      br('Return to Sender', 'creates: boomerang parcel; motion: thrown, returns; onHit: weaken', 'Wrong address.', { minJob: 2, deeds: ['defiance'] }),
      ut('Shortcut', 'motion: takes a shortcut, dashes far', 'I know every alley.', { minJob: 1 }),
      pa('Every Road', 'behavior: endurance, raising speed and jump', 'Rain, snow, goblins.', { minJob: 2 }),
      idn('Mail Dog', 'creates: loyal mail dog; motion: summons; behavior: fights beside you, biting', 'The one dog that likes the mailman.', { minJob: 3 }),
      ult('Peak Season', 'creates: rain of parcels; motion: rains down from the sky; onHit: stun', 'Everyone ordered at once.', { minJob: 4 }),
      myth('Delivered by Fate', 'motion: becomes a giant winged courier | creates: storm of letters; behavior: engulfs everything; onHit: bleed', 'Every message reaches its reader.', { minJob: 5 }),
    ],
  })),
  P(['soft', 'sharp'], motif({
    id: 'persona:teacher', keys: [], elements: ['light', 'none'], archetypes: ['ordinary', 'sage'],
    titles: ['Student Teacher', 'Teacher', 'Senior Teacher', 'Headteacher', 'Professor', 'The Lesson Itself'],
    basic: ['Chalk Flick', 'creates: chalk; motion: flicked fast'],
    skills: [
      sig('Chalk Barrage', 'creates: pieces of chalk; motion: thrown in a fan, fast; onHit: may stun', 'Eyes on the board.', { evolve: ['Chalk Volley', 'Chalk Storm', 'Blackboard Volley', 'Faculty Volley', '{Name}’s Final Exam'] }),
      br('Ruler Smack', 'creates: wooden ruler; motion: slashes, fast; onHit: stun', 'Knuckles. Now.', { minJob: 1, deeds: ['brawl'] }),
      br('Pop Quiz', 'creates: quiz paper; behavior: erupts on the target; onHit: confuse', 'Pencils down.', { minJob: 1, deeds: ['arcane', 'precision'] }),
      br('Detention', 'creates: detention zone; behavior: lingers; onHit: roots them', 'You. Stay.', { minJob: 1, deeds: ['guard'] }),
      br('Gold Star', 'behavior: praise, raising attack and crit of the party; target: party', 'Well done, everyone.', { minJob: 2, deeds: ['bond', 'mentor'] }),
      br('Red Pen', 'creates: red ink mark; motion: fired fast, piercing; onHit: weaken', 'See me after class.', { minJob: 2, deeds: ['precision'], style: { trail: 'ink', impact: 'stamp' } }),
      ut('Hall Pass', 'motion: walks briskly forward, dashes', 'I have a pass.', { minJob: 1 }),
      pa('Patience of a Saint', 'behavior: patience, raising defense and mana', 'Thirty kids. Every day.', { minJob: 2 }),
      idn('Field Trip', 'creates: class of students; motion: summons; behavior: fights beside you', 'Stay together! Hold hands!', { minJob: 3 }),
      ult('Final Exam', 'creates: huge exam hall domain; behavior: surrounds you; onHit: silence and weaken', 'No talking. No escaping.', { minJob: 4 }),
      myth('The Lesson Itself', 'motion: becomes the giant spirit of every lesson | creates: rain of textbooks; motion: rains down from the sky; onHit: stun', 'Everyone learns, eventually.', { minJob: 5 }),
    ],
  })),
  P(['sharp', 'hard'], motif({
    id: 'persona:skater', keys: [], elements: ['wind', 'none'], archetypes: ['ordinary', 'striker'],
    titles: ['Poser', 'Skater', 'Street Skater', 'Pro Skater', 'Vert Legend', 'Gravity’s Rival'],
    basic: ['Board Swing', 'creates: skateboard; motion: swings, slashes'],
    skills: [
      sig('Kickflip', 'creates: skateboard; motion: kicked, spinning, returns; onHit: may stun', 'Landed it. On them.', { evolve: ['Heelflip', 'Tre Flip', 'Hardflip', 'Laser Flip', '{Name}’s Impossible'] }),
      br('Grind Rail', 'motion: grinds forward along a rail, dashes far; onHit: bleed', 'Sparks fly. So do they.', { minJob: 1, deeds: ['wander'] }),
      br('Ollie Stomp', 'motion: leaps up and stomps down, smash; onHit: knocks them up', 'Pop. Drop.', { minJob: 1, deeds: ['brawl'] }),
      br('Wheel Spin', 'motion: spinning sweeps around, wide; onHit: slow', '360 of pain.', { minJob: 1, deeds: ['violence'] }),
      br('Spray Tag', 'creates: spray paint cloud; motion: sprays in a cone; onHit: blind', 'Signed. Sealed.', { minJob: 2, deeds: ['defiance'], style: { trail: 'ink' } }),
      br('Halfpipe', 'creates: halfpipe ramp platform; motion: raises', 'Up is just another direction.', { minJob: 2, deeds: ['guard'] }),
      ut('Push Off', 'motion: pushes off, dashes forward fast', 'Kick, kick, gone.', { minJob: 1 }),
      pa('Bails Don’t Count', 'behavior: toughness, raising defense and speed', 'Fall seven times. Skate eight.', { minJob: 2 }),
      idn('Skate Crew', 'creates: crew of skaters; motion: summons; behavior: fights beside you', 'The whole park rolls with you.', { minJob: 3 }),
      ult('Mega Ramp', 'motion: launches across the map, striking everything; onHit: stun', 'Fifty feet of air.', { minJob: 4, kind: 'ultimate' }),
      myth('Gravity’s Rival', 'motion: transforms into a giant airborne skater spirit | creates: storm of skateboards; motion: rains down; onHit: stun', 'Gravity asked for a rematch.', { minJob: 5 }),
    ],
  })),
  P(['soft', 'sharp'], motif({
    id: 'persona:dj', keys: [], elements: ['lightning', 'spirit'], archetypes: ['ordinary', 'bard'],
    titles: ['Bedroom DJ', 'DJ', 'Club DJ', 'Headliner', 'Festival Legend', 'The Beat of Fate'],
    basic: ['Record Flick', 'creates: vinyl record; motion: flicked fast'],
    skills: [
      sig('Vinyl Disc', 'creates: vinyl record; motion: thrown spinning, returns; onHit: may confuse', 'Side B: pain.', { evolve: ['Double Disc', 'Gold Record', 'Platinum Record', 'Diamond Record', '{Name}’s Greatest Hit'] }),
      br('Bass Drop', 'creates: bass shockwave; behavior: radiates around you; onHit: stun', 'Wait for it… wait for it…', { minJob: 1, deeds: ['violence', 'brawl'] }),
      br('Scratch', 'creates: sound wave; motion: fired fast, piercing; onHit: confuse', 'Wika-wika.', { minJob: 1, deeds: ['precision'] }),
      br('Strobe Light', 'creates: strobe lights zone; behavior: lingers; onHit: blind', 'Flash. Flash. Flash.', { minJob: 1, deeds: ['guard'] }),
      br('Hype the Crowd', 'behavior: hype, raising speed and attack of the party; target: party', 'Hands up!', { minJob: 2, deeds: ['bond', 'mentor'] }),
      br('Speaker Stack', 'creates: speaker turret; motion: deploys; behavior: shoots sound waves at foes', 'Volume: eleven.', { minJob: 2, deeds: ['guard', 'arcane'] }),
      ut('Crossfade', 'motion: blinks forward, teleports', 'Smooth transition.', { minJob: 1 }),
      pa('In the Pocket', 'behavior: rhythm, raising crit and mana', 'Always on beat.', { minJob: 2 }),
      idn('Backup Dancers', 'creates: two backup dancers; motion: summons; behavior: fights beside you', 'Five, six, seven, eight.', { minJob: 3 }),
      ult('Drop the Beat', 'creates: huge pulsing dance floor; behavior: engulfs everything; onHit: stun and confuse', 'The whole map is dancing.', { minJob: 4 }),
      myth('The Beat of Fate', 'motion: becomes a giant neon conductor | creates: rain of soundwaves; motion: rains down from the sky; onHit: confuse', 'Everything moves to your rhythm.', { minJob: 5 }),
    ],
  })),
  P(['soft'], motif({
    id: 'persona:medic', keys: [], elements: ['light', 'water'], archetypes: ['ordinary', 'sage'],
    titles: ['First Aider', 'Medic', 'Nurse', 'Field Surgeon', 'Chief Physician', 'The Healer Nobody Thanked'],
    basic: ['Clipboard Bonk', 'creates: clipboard; motion: bonk smash'],
    skills: [
      sig('Bandage Lash', 'creates: bandage roll; motion: lashes out, long reach; onHit: may roots them', 'Wrapped. Tight.', { evolve: ['Gauze Whip', 'Splint Lash', 'Surgeon’s Lash', 'Chief’s Lash', '{Name}’s Healing Bind'] }),
      br('First Aid', 'behavior: first aid, heals the party; target: party', 'Hold still.', { minJob: 1, deeds: ['bond', 'mentor'] }),
      br('Pill Toss', 'creates: vitamin pills; motion: thrown in a fan, bouncing', 'Take two. Hard.', { minJob: 1, deeds: ['precision'] }),
      br('Sterile Field', 'creates: healing sanctuary; behavior: lingers; target: party', 'Nothing gets infected here.', { minJob: 1, deeds: ['guard', 'survival'] }),
      br('Defibrillator', 'creates: electric paddles; motion: punch smash, knockback; onHit: shock', 'Clear!', { minJob: 2, deeds: ['violence', 'brawl'] }),
      br('Stretcher Run', 'motion: charges forward with a stretcher, tackle; onHit: stun', 'Coming through!', { minJob: 2, deeds: ['wander'] }),
      ut('Triage', 'behavior: triage, restores health; target: self', 'You’ll live.', { minJob: 1 }),
      pa('Bedside Manner', 'behavior: calm, raising regeneration and defense of the party; target: party', 'Everyone feels safer near you.', { minJob: 2 }),
      idn('Ambulance Crew', 'creates: two paramedics; motion: summons; behavior: heals allies', 'Help is here.', { minJob: 3 }),
      ult('Code Blue', 'creates: huge healing sanctuary; behavior: surrounds you; target: party', 'Every life on this field.', { minJob: 4 }),
      myth('The Healer Nobody Thanked', 'motion: becomes a giant radiant healer | creates: rain of healing light; motion: rains down; onHit: blind', 'Thanks would have been nice. This is better.', { minJob: 5 }),
    ],
  })),
  P(['hard'], motif({
    id: 'persona:builder', keys: [], elements: ['earth', 'metal'], archetypes: ['ordinary', 'artisan'],
    titles: ['Laborer', 'Builder', 'Bricklayer', 'Site Boss', 'Master Builder', 'The Architect of Fate'],
    basic: ['Hammer Tap', 'creates: hammer; motion: smash'],
    skills: [
      sig('Brick Throw', 'creates: brick; motion: thrown heavy, knockback; onHit: may stun', 'Load-bearing. Face-bearing.', { evolve: ['Double Brick', 'Cinderblock', 'Breeze Block', 'Foundation Stone', '{Name}’s Cornerstone'] }),
      br('Nail Gun', 'creates: nails; motion: fired fast in a volley; onHit: bleed', 'Pop-pop-pop.', { minJob: 1, deeds: ['precision', 'violence'] }),
      br('Wrecking Ball', 'creates: wrecking ball; motion: swings in a wide arc, smash, knockback; onHit: stun', 'Demolition day.', { minJob: 1, deeds: ['brawl'] }),
      br('Brick Wall', 'creates: brick wall; motion: raises', 'Built it in a second. Lasts a lifetime.', { minJob: 1, deeds: ['guard'] }),
      br('Wet Cement', 'creates: wet cement floor; behavior: lingers; onHit: slows', 'Don’t step there.', { minJob: 2, deeds: ['guard', 'arcane'] }),
      br('Jackhammer', 'creates: jackhammer; motion: rapid smash strikes, combo; onHit: stun', 'Brrrrrrrrrt.', { minJob: 2, deeds: ['brawl', 'violence'] }),
      ut('Scaffold', 'creates: scaffold platform; motion: raises', 'Up we go.', { minJob: 1 }),
      pa('Hard Hat', 'behavior: safety first, raising defense and regeneration', 'Rule one.', { minJob: 2 }),
      idn('Work Crew', 'creates: crew of builders; motion: summons; behavior: fights beside you', 'Many hands.', { minJob: 3 }),
      ult('Demolition', 'creates: huge collapsing building; behavior: engulfs everything; onHit: stun', 'Stand back. Further.', { minJob: 4 }),
      myth('The Architect of Fate', 'motion: becomes a giant stone architect | creates: rain of girders; motion: rains down from the sky; onHit: stun', 'You build the world you fight in.', { minJob: 5 }),
    ],
  })),
  P(['soft'], motif({
    id: 'persona:librarian', keys: [], elements: ['spirit', 'light'], archetypes: ['ordinary', 'sage'],
    titles: ['Page', 'Librarian', 'Archivist', 'Head Librarian', 'Keeper of Tomes', 'The Last Index'],
    basic: ['Book Bop', 'creates: hardcover book; motion: bonk smash'],
    skills: [
      sig('Bookmark Dart', 'creates: bookmark; motion: flicked fast, piercing; onHit: may silence', 'Lost your place? Found it.', { evolve: ['Silver Bookmark', 'Ribbon Bookmark', 'Ancient Bookmark', 'Index Dart', '{Name}’s Last Page'] }),
      br('Shush', 'creates: silencing hush; behavior: radiates around you; onHit: silence', 'SHHHHH.', { minJob: 1, deeds: ['guard', 'defiance'] }),
      br('Overdue Notice', 'creates: overdue notice; motion: fired, homing; onHit: weaken', 'Forty years late.', { minJob: 1, deeds: ['precision'], style: { impact: 'stamp' } }),
      br('Falling Shelf', 'creates: tall bookshelf; behavior: erupts on the target; onHit: stun', 'Timber! Er, paper!', { minJob: 1, deeds: ['violence'] }),
      br('Speed Reading', 'behavior: speed reading, boosts speed and mana', 'Three books a minute.', { minJob: 2, deeds: ['arcane'] }),
      br('Paper Golems', 'creates: two paper golems; motion: summons; behavior: fights beside you', 'Folded with care.', { minJob: 2, deeds: ['bond'] }),
      ut('Quiet Steps', 'motion: tiptoes forward silently, blinks', 'Not a sound.', { minJob: 1 }),
      pa('Well Read', 'behavior: knowledge, raising crit and mana', 'You read about this fight.', { minJob: 2 }),
      idn('Living Library', 'creates: flying books; motion: summons; behavior: orbits you, striking foes', 'Every story wants a turn.', { minJob: 3 }),
      ult('Restricted Section', 'creates: huge whirlwind of pages; behavior: engulfs everything; onHit: bleed and confuse', 'Some books bite.', { minJob: 4 }),
      myth('The Last Index', 'motion: becomes the giant living index of all books | creates: rain of tomes; motion: rains down from the sky; onHit: stun', 'Every name ever written, filed by you.', { minJob: 5 }),
    ],
  })),
  P(['soft', 'hard'], motif({
    id: 'persona:baker', keys: [], elements: ['fire', 'none'], archetypes: ['ordinary', 'chef'],
    titles: ['Dough Kneader', 'Baker', 'Pastry Chef', 'Master Baker', 'Royal Baker', 'The Eternal Oven'],
    basic: ['Baguette Bonk', 'creates: baguette; motion: bonk smash'],
    skills: [
      sig('Croissant Boomerang', 'creates: croissant; motion: thrown spinning, returns; onHit: may stun', 'Flaky. Returning.', { evolve: ['Golden Croissant', 'Butter Croissant', 'Royal Croissant', 'Eternal Croissant', '{Name}’s Masterpiece'] }),
      br('Flour Cloud', 'creates: flour cloud; behavior: lingers; onHit: blind', 'Poof. White-out.', { minJob: 1, deeds: ['guard'] }),
      br('Rolling Pin', 'creates: rolling pin; motion: swings in a wide arc, smash, knockback; onHit: stun', 'Flat as a crêpe.', { minJob: 1, deeds: ['brawl'] }),
      br('Hot Buns', 'creates: hot buns; motion: lobbed in a high arc, bouncing; onHit: burn', 'Fresh out of the oven.', { minJob: 1, deeds: ['violence', 'precision'] }),
      br('Fresh Bread', 'behavior: warm bread, heals the party; target: party', 'Still warm.', { minJob: 2, deeds: ['bond', 'mentor'] }),
      br('Oven Blast', 'creates: oven heat; motion: blasts in a cone; onHit: burn', 'Preheated to 250.', { minJob: 2, deeds: ['violence'] }),
      ut('Proofing', 'behavior: rising dough, grants defense and regeneration', 'Give it time.', { minJob: 1 }),
      pa('Early Riser', 'behavior: 4 a.m. starts, raising speed and regeneration', 'The ovens wait for no one.', { minJob: 2 }),
      idn('Gingerbread Guard', 'creates: gingerbread soldiers; motion: summons; behavior: fights beside you', 'Run, run, as fast as you can.', { minJob: 3 }),
      ult('Wedding Cake', 'creates: giant tiered cake; motion: falls from the sky, heavy, explodes into frosting; onHit: stun and slow', 'Seven tiers. All on them.', { minJob: 4 }),
      myth('The Eternal Oven', 'motion: becomes a giant golden oven spirit | creates: rain of pastries; motion: rains down; onHit: burn', 'The world smells like fresh bread.', { minJob: 5 }),
    ],
  })),
  P(['soft', 'sharp'], motif({
    id: 'persona:painter', keys: [], elements: ['light', 'water'], archetypes: ['ordinary', 'artisan'],
    titles: ['Doodler', 'Painter', 'Muralist', 'Master Painter', 'Living Legend', 'The Hand That Paints Fate'],
    basic: ['Brush Flick', 'creates: paint drops; motion: flicked fast'],
    skills: [
      sig('Paint Splash', 'creates: paint blob; motion: lobbed, splits into droplets; onHit: may blind', 'A little colour never hurt. Until now.', { evolve: ['Color Burst', 'Prism Splash', 'Masterstroke', 'Gallery Burst', '{Name}’s Masterpiece'], style: { trail: 'ink', impact: 'splash' } }),
      br('Brush Stroke', 'creates: giant paintbrush; motion: sweeps in a wide arc; onHit: slow', 'One bold line.', { minJob: 1, deeds: ['brawl'], style: { trail: 'ink' } }),
      br('Canvas Wall', 'creates: canvas wall; motion: raises', 'A painted door that isn’t.', { minJob: 1, deeds: ['guard'] }),
      br('Color Wheel', 'creates: spinning color wheel; motion: thrown spinning, bouncing; onHit: confuse', 'Every hue at once.', { minJob: 1, deeds: ['arcane', 'precision'] }),
      br('Still Life', 'creates: frozen painted frame; behavior: erupts on the target; onHit: roots them', 'Hold that pose. Forever.', { minJob: 2, deeds: ['guard', 'arcane'] }),
      br('Painted Ally', 'creates: painted knight; motion: summons; behavior: fights beside you', 'Drawn to protect you.', { minJob: 2, deeds: ['bond'] }),
      ut('Wet Paint', 'motion: slides forward on wet paint, dashes', 'Whee.', { minJob: 1 }),
      pa('Inspiration', 'behavior: creative spark, raising crit and mana', 'It comes in flashes.', { minJob: 2 }),
      idn('Living Mural', 'creates: painted beasts; motion: summons; behavior: fights beside you', 'They stepped off the wall.', { minJob: 3 }),
      ult('Abstract Period', 'creates: huge swirling paint storm; behavior: engulfs everything; onHit: confuse and blind', 'Nobody understands it. Everybody feels it.', { minJob: 4 }),
      myth('The Hand That Paints Fate', 'motion: becomes a giant living painting | creates: rain of colours; motion: rains down; onHit: blind', 'You painted the sky. It stayed.', { minJob: 5 }),
    ],
  })),
  P(['hard', 'soft'], motif({
    id: 'persona:angler', keys: [], elements: ['water', 'nature'], archetypes: ['ordinary', 'ranger'],
    titles: ['Bait Boy', 'Angler', 'Fisher', 'Deep Sea Fisher', 'Harbormaster', 'The One That Got Away'],
    basic: ['Net Swipe', 'creates: fishing net; motion: slashes'],
    skills: [
      sig('Hook Cast', 'creates: fishing hook on a line; motion: fired far, piercing, pulls back; onHit: may roots them', 'Cast. Wait. Reel.', { style: { pose: 'throw', motion: 'boomerang' }, evolve: ['Barbed Hook', 'Deep Hook', 'Trophy Hook', 'Leviathan Hook', '{Name}’s Big Catch'] }),
      br('Fish Slap', 'creates: big wet fish; motion: slashes, knockback; onHit: stun', 'A classic.', { minJob: 1, deeds: ['brawl'] }),
      br('Cast Net', 'creates: wide fishing net; motion: thrown in a high arc; onHit: roots them', 'Got one. Got several.', { minJob: 1, deeds: ['guard', 'precision'] }),
      br('Bait Bucket', 'creates: spilled bait; behavior: lingers; onHit: slow', 'Smells like victory. And worms.', { minJob: 1, deeds: ['arcane'] }),
      br('Reel In', 'motion: dashes forward, reeling; onHit: stun', 'Fish on!', { minJob: 2, deeds: ['wander', 'violence'] }),
      br('School of Fish', 'creates: school of piranhas; motion: summons; behavior: fights beside you', 'They swim together. They bite together.', { minJob: 2, deeds: ['bond'] }),
      ut('Low Tide', 'motion: wades forward, dashes', 'The water parts for you.', { minJob: 1 }),
      pa('Patience', 'behavior: patience, raising crit and defense', 'The fish always comes.', { minJob: 2 }),
      idn('Harpoon', 'creates: harpoon; motion: fired fast, piercing; onHit: bleed', 'Not just for whales.', { minJob: 3 }),
      ult('The Big One', 'creates: giant leaping whale; motion: falls from the sky, heavy, explodes into water; onHit: stun', 'It was THIS big.', { minJob: 4 }),
      myth('The One That Got Away', 'motion: transforms into a giant legendary sea serpent | creates: huge whirlpool; behavior: engulfs everything; onHit: slow', 'Everyone has a story about you now.', { minJob: 5 }),
    ],
  })),
  P(['sharp', 'soft'], motif({
    id: 'persona:tailor', keys: [], elements: ['metal', 'spirit'], archetypes: ['ordinary', 'artisan'],
    titles: ['Stitcher', 'Tailor', 'Seamster', 'Couturier', 'Master Tailor', 'The Thread of Fate'],
    basic: ['Pin Prick', 'creates: pin; motion: quick stab'],
    skills: [
      sig('Needle Volley', 'creates: needles; motion: fired fast in a fan, piercing; onHit: may bleed', 'Measure twice. Throw once.', { evolve: ['Silver Needles', 'Golden Needles', 'Couture Needles', 'Fate Needles', '{Name}’s Final Stitch'] }),
      br('Thread Bind', 'creates: spool of thread; motion: lashes out, long reach; onHit: roots them', 'Hemmed in.', { minJob: 1, deeds: ['guard', 'precision'] }),
      br('Snip Snip', 'creates: scissors; motion: double slash combo, fast; onHit: bleed', 'Snip. Snip.', { minJob: 1, deeds: ['brawl', 'violence'] }),
      br('Measuring Tape', 'creates: measuring tape; motion: fired fast, returns; onHit: slow', 'Seventy centimetres of regret.', { minJob: 1, deeds: ['precision'] }),
      br('Mannequin Decoy', 'creates: mannequin decoys; motion: summons; behavior: taunts and distracts', 'Dressed to distract.', { minJob: 2, deeds: ['guard'] }),
      br('Fabric Swirl', 'creates: silk ribbons; motion: spinning sweeps around, wide; onHit: confuse', 'All that fabric, all that motion.', { minJob: 2, deeds: ['arcane'], style: { trail: 'ribbon' } }),
      ut('Quick Change', 'motion: vanishes and reappears in new clothes, teleports', 'Ta-da.', { minJob: 1 }),
      pa('Perfect Fit', 'behavior: tailored comfort, raising defense and speed', 'Moves like a second skin.', { minJob: 2 }),
      idn('Thimble Guard', 'behavior: thimble armor, fortify defense of the party; target: party', 'Small metal. Big protection.', { minJob: 3 }),
      ult('Grand Tapestry', 'creates: huge woven tapestry field; behavior: engulfs everything; onHit: roots them and slow', 'Every thread pulls them down.', { minJob: 4 }),
      myth('The Thread of Fate', 'motion: becomes a giant weaver of destiny | creates: storm of golden threads; behavior: engulfs everything; onHit: roots them', 'You hold the needle now.', { minJob: 5 }),
    ],
  })),
];

export const PERSONA_MOTIFS: Motif[] = PERSONAS.map((p) => p.motif);

/** The "feel" of a name's sound: plosive-heavy names are hard, liquid/vowel names soft, sibilant/rare letters sharp. */
export function nameFeel(word: string): Record<Feel, number> {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  const n = Math.max(1, w.length);
  const count = (re: RegExp) => (w.match(re) ?? []).length;
  const hard = count(/[bdgkpt]/g) / n + (w.length <= 3 ? 0.3 : 0);
  const soft = count(/[lmnrwyh]/g) / n + (/[aeiouy]$/.test(w) ? 0.3 : 0) + count(/[aeiou]/g) / n * 0.4;
  const sharp = count(/[szcfvxjq]/g) / n + (/(?:x|z|q|j)/.test(w) ? 0.3 : 0);
  return { hard, soft, sharp };
}

/** Fate's everyday calling for an ordinary name. Deterministic. */
export function personaFor(g: NameGenome): Motif {
  const feel = nameFeel(g.canonical);
  let best = PERSONAS[0], bestScore = -1;
  for (const p of PERSONAS) {
    const fit = p.feel.reduce((a, f, i) => a + feel[f] * (i === 0 ? 1 : 0.5), 0);
    const fate = (hash32(`${g.seed}:${g.canonical}:${p.motif.id}`) % 1000) / 1000;
    const s = fit * 0.8 + fate;
    if (s > bestScore) { best = p; bestScore = s; }
  }
  return best.motif;
}
