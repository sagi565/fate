// Gallery scenes of the court: both sides of the throne, a full house, a fallen lord, nobody.
import type { CourtMember, CourtState, Rank } from '@fate/shared';
import type { ClientState } from '../../contracts';
import type { GameState, Scene } from '../gallery';
import { PERSONAS } from '../mock/data';

const windows = { inventory: false, skills: false, stats: false, quests: false, party: false, clan: false, map: false, settings: false, chatFull: false, court: true, rivals: false, card: false, keys: false, stall: false, visit: false, market: false };

const seat = (id: string, name: string, rank: Rank, level: number, role: string, lord: string, place?: string, mapId = 'elsewhere'): CourtMember =>
  ({ id, name, rank, level, title: `${role} of ${lord}`, online: !!place, ...(place ? { place, mapId } : {}) });

function court(lord: string, extra: Partial<CourtState> = {}): CourtState {
  const p = PERSONAS.Messi;
  return {
    id: 'lord', name: `Court of ${lord}`,
    lord: { id: 'lord', name: lord, online: true, mapId: 'lumen_fields', place: 'Lumen Fields', rankPower: p.rankPower, look: { palette: p.palette, appearance: p.appearance, elements: p.elements, flags: [] } },
    members: [
      seat('p2', 'Banana', 'A', 35, 'Right Hand', lord, 'Lumen Fields', 'lumen_fields'),
      seat('c5', 'Lantern', 'B', 30, 'Magus', lord, 'The Lowlands: Mudfield'),
      seat('p3', 'Tree', 'C', 33, 'First Guard', lord),
      seat('me2', 'Kevin', 'D', 29, 'Page', lord, 'Hearthmere'),
      seat('x9', 'Qzxv', 'E', 12, 'Torchbearer', lord, 'Lumen Fields', 'lumen_fields'),
    ],
    capacity: 12, you: 'lord', shielded: false, shieldPct: 0, musterReadyAt: 0, army: 5, ...extra,
  };
}
const RANKS: Rank[] = ['A', 'A', 'B', 'B', 'C', 'C', 'C', 'D', 'D', 'E', 'E', 'E'];
const WIDE = 'Wwwwwwwwwwwwwwww';
const full = (lord: string): CourtMember[] => RANKS.map((r, i) => seat(`f${i}`, i === 0 ? 'Mmmmmmmmmmmmmmmm' : `Member${'abcdefghijkl'[i]}`, r, 200 - i * 9, i === 0 ? 'Right Hand' : 'First Steward', lord, i % 4 === 3 ? undefined : 'Ravenmoor Manor'));

export function courtScenes(game: GameState): Record<string, Scene> {
  const scene = (title: string, name: string, extra: Partial<ClientState>, run: Scene['run'] = () => {}): Scene => ({ title, group: 'Court', initial: game(name, { windows, ...extra }), run });
  const asMember = (c: CourtState): CourtState => ({ ...c, you: 'member', shielded: true, shieldPct: 0.1, members: c.members.map((m) => (m.name === 'Qzxv' ? { ...m, id: 'me' } : m)) });
  const card = (id: string): Scene['run'] => (st) => {
    const p = PERSONAS.Tree;
    st.set({ targetInfo: { t: 'playerInfo', id, name: 'Tree', genome: { palette: p.palette, appearance: p.appearance, elements: p.elements, archetype: p.archetype, flags: [], display: 'Tree' }, rank: 'C', rankPower: 55, jobTitle: 'Grovewarden', level: 33 } });
  };
  return {
    'court-lord': scene('Court (Sovereign)', 'Messi', { court: court('Messi') }),
    'court-lord-rest': scene('Court (army resting)', 'Messi', { court: court('Messi', { musterReadyAt: Date.now() + 143_000 }) }),
    'court-lord-full': scene('Court (full, long names)', 'Messi', { court: court(WIDE, { members: full(WIDE), army: 8 }) }),
    'court-member': scene('Court (member)', 'Qzxv', { court: asMember(court('Messi')) }),
    'court-member-long': scene('Court (member, long names, lord away)', 'Qzxv', { court: { ...asMember(court(WIDE)), lord: { ...court(WIDE).lord, online: false, mapId: undefined }, shielded: false, shieldPct: 0 } }),
    'court-fallen': scene('Court (lord fell)', 'Qzxv', { court: { ...asMember(court('Messi')), suspended: true, shielded: false, shieldPct: 0, army: 0 } }),
    'court-none-S': scene('No court (S)', 'Messi', { court: null }),
    'court-none': scene('No court (E)', 'Qzxv', { court: null }),
    'court-card': scene('Player card: call to court', 'Messi', { court: null, windows: { ...windows, court: false } }, card('p3x')),
    'court-invite': scene('Called to court', 'Qzxv', { court: null, windows: { ...windows, court: false } }, (st) => st.set({ invites: [{ kind: 'court', id: 'lord', from: 'Messi' }] })),
  };
}
