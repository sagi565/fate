// Universal techniques any adventurer can grow into — chosen by deeds, used only
// when the name's own motifs have nothing left for a role.
import { br, motif, pa, ut } from './types';

export const UNIVERSAL = motif({
  id: 'universal', keys: [], elements: ['none'], titles: ['Wanderer', 'Adventurer', 'Veteran', 'Champion', 'Hero', 'Legend'],
  skills: [
    pa('Veteran’s Instinct', 'behavior: battle instinct, raising crit and speed', 'You’ve seen this move before.', { deeds: ['violence', 'boss'] }),
    pa('Iron Will', 'behavior: iron will, raising defense and regeneration', 'Still standing.', { deeds: ['survival', 'guard'] }),
    pa('Second Wind', 'behavior: second wind, raising regeneration and lifesteal', 'Just when they thought you were done.', { deeds: ['survival', 'brawl'] }),
    pa('Battle Rhythm', 'behavior: battle rhythm, raising attack and speed', 'Every fight has a beat.', { deeds: ['brawl', 'violence'] }),
    pa('Deep Well', 'behavior: calm wisdom, raising mana and crit', 'There is always more inside.', { deeds: ['arcane'] }),
    pa('Comrade’s Oath', 'behavior: loyalty, raising defense of the party; target: party', 'No one gets left behind.', { deeds: ['bond', 'mentor'] }),
    pa('Giant Slayer', 'behavior: courage, raising attack and crit', 'The bigger they are.', { deeds: ['boss', 'defiance'] }),
    pa('Fortune’s Favor', 'behavior: luck and fortune, raising crit and speed', 'Things just work out for you.', { deeds: ['greed', 'wander'] }),
    pa('Road-Worn', 'behavior: endurance, raising speed and jump', 'A thousand roads in your boots.', { deeds: ['wander'] }),
    ut('Rally Cry', 'behavior: rallies the party, raising attack; target: party', 'With me!', { deeds: ['bond', 'mentor'] }),
    ut('Quick Recovery', 'behavior: catches breath, restores health; target: self', 'Breathe.', { deeds: ['survival'] }),
    ut('Combat Roll', 'motion: rolls forward, short hop', 'Out of harm’s way.', { deeds: ['wander', 'guard'] }),
    ut('Second Breath', 'behavior: grants speed and mana', 'Find your pace.', {}),
    br('Heavy Blow', 'motion: heavy smash strikes, knockback; onHit: may stun', 'Put your weight into it.', { deeds: ['brawl'] }),
    br('Sweeping Strike', 'motion: sweeps in a wide arc; onHit: may slow', 'Make room.', { deeds: ['violence'] }),
    br('Aimed Shot', 'creates: bolt of force; motion: fired fast, piercing', 'Breathe out. Release.', { deeds: ['precision'] }),
    br('Guardian Stance', 'behavior: guard stance, fortify defense', 'Nothing gets through.', { deeds: ['guard'] }),
  ],
});
