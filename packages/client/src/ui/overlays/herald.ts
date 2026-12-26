import type { ClientState } from '../../contracts';
import { h, Scope } from '../core/dom';
import type { Ctx } from '../core/ctx';

export function createHerald(ctx: Ctx): { el: HTMLElement; update(s: ClientState, prev: ClientState): void; destroy(): void } {
  const scope = new Scope();
  const el = h('div', { class: 'f-herald' });
  void ctx;
  return { el, update() { /* owned by the herald feature */ }, destroy: () => scope.dispose() };
}
