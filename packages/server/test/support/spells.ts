// What the AI answers when it invents attacks, small and playable.
const move = (name: string, extra: object = {}): object => ({
  name, see: 'A ball flies at the foe and bursts.', line: 'Catch.', element: 'none', color: '#c03030', glow: '#ffe0c0',
  art: [{ id: 'ball', layers: ['circle 0 0 48|#ff8040>#c03030', 'circle -14 -14 10|#ffffff'] }, { id: 'bit', layers: ['poly 0,-50 40,40 -40,40|#ffd080'] }],
  pieces: [
    { id: 'throw', art: 'ball', n: 1, at: '0', life: '0.3', x: 'mix(20,tx+20,u)', y: '22', w: '60', h: '60', rot: '-360*u', alpha: '1', hits: true },
    { id: 'burst', art: 'bit', n: 5, at: '0', life: '0.4', x: 'px+cos(i*1.25)*80*u', y: 'py+sin(i*1.25)*80*u', w: '30', h: '30', rot: '200*u', alpha: '1-u', after: 'throw' },
  ],
  body: { pose: 'throw' }, sound: [{ at: 0, from: 400, to: 100, len: 0.2 }], status: '', push: 50, ...extra,
});
const WORDS = ['Alpha', 'Bravo', 'Cedar', 'Delta', 'Ember', 'Fable'];

export const rawBirth = (who = 'Round'): object => ({
  idea: 'Somebody who throws balls.', element: 'none', color: '#c03030', glow: '#ffe0c0',
  plan: WORDS.map((w) => ({ title: `${w} Thrower`, brings: `Two more ${w} balls.` })),
  basic: move(`${who} Toss`), first: move(`${who} Burst`), traits: [{ name: 'Good Arm', stats: ['atk'], line: 'Years of practice.' }, { name: 'Quick Feet', stats: ['speed'], line: 'Always first.' }],
});
/** `jobs`: numbers as the AI is told them, 1 to 6. */
export const rawJobs = (jobs: number[], who = 'Round'): object => ({ moves: jobs.flatMap((job) => ['Lob', 'Drop', ...(job === 2 ? ['Spin'] : [])].map((w) => ({ ...move(`${who} ${WORDS[job - 1]} ${w}`), job }))) });
