// Remembers the latest map entry so a scene that starts (or restarts) after
// the message arrived can still build the map. Installed before connecting.
import type { S2C } from '@fate/shared';
import type { Store } from '../contracts';

export type MapEnter = Extract<S2C, { t: 'mapEnter' }>;

let lastEnter: MapEnter | null = null;

export function trackSession(store: Store): void {
  store.on('mapEnter', (m) => { lastEnter = m; });
}

export function lastMapEnter(): MapEnter | null { return lastEnter; }
