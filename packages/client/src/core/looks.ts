// ============================================================================
// Live looks of other players. A remote player's base look is derived from the
// name; the server then tells us what they actually wear ('playerLooks'). The
// world scene keeps one genome object per name and re-reads `appearance` and
// `palette` on every snapshot, so serving them through getters makes a changed
// outfit show up at once, without the scene knowing about wardrobes.
// ============================================================================
import type { NameGenome, S2C } from '@fate/shared';

type Look = Pick<NameGenome, 'appearance' | 'palette'>;
const live = new Map<string, Look>();

interface LooksSource { on(t: 'playerLooks', fn: (m: Extract<S2C, { t: 'playerLooks' }>) => void): () => void }

/** Follow the server's looks. Call before the first login. */
export function trackLooks(store: LooksSource): () => void {
  return store.on('playerLooks', (m) => {
    for (const l of m.looks) live.set(l.name.toLowerCase(), { appearance: l.appearance, palette: l.palette });
  });
}

/** Wrap a name analyser so its genomes always show the newest look known for that name. */
export function withLiveLooks(analyze: (display: string) => NameGenome): (display: string) => NameGenome {
  return (display) => {
    const born = analyze(display);
    const key = display.toLowerCase();
    return {
      ...born,
      get appearance() { return live.get(key)?.appearance ?? born.appearance; },
      get palette() { return live.get(key)?.palette ?? born.palette; },
    };
  };
}
