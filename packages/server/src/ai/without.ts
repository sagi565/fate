// The AI director for a world where some players must be left out of it: nothing about them is
// sent, and they get what the game writes by its own rules. Who that is: core/game.ts (`noAi`).
import type { AiDirector } from '@fate/shared';

/** `out`: lower-case names, read at every call. */
export function leavingOut(ai: AiDirector, out: ReadonlySet<string>): AiDirector {
  const isOut = (name: string): boolean => out.has(name.trim().toLowerCase());
  /** What happened lately, without the lines that tell of somebody left out. */
  const clean = (lines: string[]): string[] => !out.size ? lines : lines.filter((l) => { const t = l.toLowerCase(); return ![...out].some((n) => t.includes(n)); });
  const none = Promise.resolve(null);
  return {
    get online() { return ai.online; },
    state: ai.state && (() => ai.state!()),
    pulse: ai.pulse && (() => ai.pulse!()),
    leavesOut: isOut,
    judgeName: (name) => isOut(name) ? none : ai.judgeName(name),
    designLook: ai.designLook && ((name, hint) => isOut(name) ? none : ai.designLook!(name, hint)),
    designArts: ai.designArts && ((ask) => isOut(ask.genome.display) ? none : ai.designArts!(ask)),
    ideateSkills: (input) => isOut(input.genome.display) ? none : ai.ideateSkills(input),
    writeQuest: (ctx) => isOut(ctx.playerName) ? none : ai.writeQuest(ctx),
    npcLine: (ctx) => isOut(ctx.playerName) ? none : ai.npcLine({ ...ctx, recent: clean(ctx.recent) }),
    // An event is for everybody on the map, so one player left out means the rules decide.
    directEvent: (ctx) => ctx.players.some((p) => isOut(p.name)) ? none : ai.directEvent({ ...ctx, recentEvents: clean(ctx.recentEvents) }),
    relateNames: ai.relateNames && (async (pairs) => {
      const asked = pairs.filter(([a, b]) => !isOut(a.name) && !isOut(b.name));
      const got = asked.length ? await ai.relateNames!(asked) : null;
      return got && pairs.map((p) => got[asked.indexOf(p)] ?? null);
    }),
    pickRivals: ai.pickRivals && (async (names, recent) => {
      const asked = names.filter((n) => !isOut(n.name));
      return asked.length < 2 ? null : ai.pickRivals!(asked, clean(recent));
    }),
  };
}
