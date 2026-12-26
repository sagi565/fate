// ============================================================================
// Placeholder UiApi — a minimal, honest DOM overlay used only when src/ui (T8)
// is missing or fails. It covers the critical path: connection status, name
// creation, the rank reveal, a tiny HUD, toasts and respawn.
// ============================================================================
import { GAME_NAME, RANK_CLASS_NAME, RANK_COLORS } from '@fate/shared';
import type { ArtApi, AudioApi, ClientState, Store, UiApi } from '../../contracts';

const CSS = `
.fb-ui { position: fixed; inset: 0; font-family: 'Nunito', system-ui, sans-serif; color: #efe6c8; pointer-events: none; }
.fb-ui * { box-sizing: border-box; }
.fb-panel { pointer-events: auto; position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
  min-width: 340px; padding: 28px 32px; background: rgba(12,10,20,.86); border: 2px solid #3a3350;
  box-shadow: 0 0 0 2px #0a0810, 0 18px 60px rgba(0,0,0,.6); text-align: center; }
.fb-title { font-family: 'Fredoka', 'Nunito', sans-serif; font-size: 44px; letter-spacing: .2em; color: #ffd84a; margin: 0 0 6px; }
.fb-sub { opacity: .7; margin: 0 0 20px; font-size: 15px; }
.fb-row { display: flex; gap: 8px; }
.fb-input { flex: 1; font: 20px 'Nunito', system-ui, sans-serif; padding: 8px 10px; color: #fff; background: #07060c;
  border: 2px solid #3a3350; outline: none; }
.fb-input:focus { border-color: #ffd84a; }
.fb-btn { pointer-events: auto; font: 16px 'Fredoka', 'Nunito', sans-serif; padding: 8px 14px; color: #100c18; background: #ffd84a;
  border: 0; box-shadow: inset 0 -3px 0 #b08a20; cursor: pointer; }
.fb-btn:disabled { opacity: .4; cursor: default; }
.fb-hint { min-height: 20px; margin-top: 10px; font-size: 14px; opacity: .8; }
.fb-rank { font-family: 'Fredoka', 'Nunito', sans-serif; font-size: 96px; line-height: 1; margin: 10px 0; }
.fb-status { position: absolute; right: 12px; top: 10px; font: 12px 'Fredoka', 'Nunito', sans-serif; opacity: .75; }
.fb-hud { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); display: flex; gap: 10px;
  font: 12px 'Fredoka', 'Nunito', sans-serif; padding: 6px 10px; background: rgba(12,10,20,.7); border: 1px solid #3a3350; }
.fb-bar { width: 140px; height: 10px; background: #1a1626; position: relative; }
.fb-bar i { position: absolute; inset: 0 auto 0 0; }
.fb-toasts { position: absolute; left: 50%; top: 16px; transform: translateX(-50%); display: grid; gap: 6px; }
.fb-toast { padding: 6px 12px; background: rgba(12,10,20,.85); border-left: 3px solid #ffd84a; font-size: 14px; }
`;

let typing = false;

export const fallbackUi: UiApi = {
  mount(root: HTMLElement, store: Store, _art: ArtApi, audio: AudioApi) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    const el = document.createElement('div');
    el.className = 'fb-ui';
    root.appendChild(el);

    el.addEventListener('focusin', (e) => { typing = (e.target as HTMLElement).tagName === 'INPUT'; });
    el.addEventListener('focusout', () => { typing = false; });

    let renderedScreen = '';
    const render = (s: ClientState) => {
      const status = s.connected ? `ONLINE · ${s.ping}ms` : 'CONNECTING…';
      const toasts = `<div class="fb-toasts">${s.toasts.map((t) => `<div class="fb-toast">${esc(t.text)}</div>`).join('')}</div>`;
      const key = `${s.screen}|${s.connected}|${s.reveal?.rank ?? ''}`;
      if (key !== renderedScreen) {
        renderedScreen = key;
        el.innerHTML = screenHtml(s) + `<div class="fb-status"></div><div class="fb-dyn"></div>`;
        wire(el, store, audio);
      }
      el.querySelector('.fb-status')!.textContent = status;
      const dyn = el.querySelector('.fb-dyn')!;
      dyn.innerHTML = toasts + (s.screen === 'game' ? hudHtml(s) : '') + nameHint(s);
      dyn.querySelector('[data-respawn]')?.addEventListener('click', () => store.send({ t: 'respawn' }));
    };
    store.subscribe(render);
    render(store.get());
  },
  isTyping: () => typing,
};

function screenHtml(s: ClientState): string {
  if (s.screen === 'reveal' && s.reveal) {
    const c = RANK_COLORS[s.reveal.rank];
    return `<div class="fb-panel"><p class="fb-sub">Fate has read your name</p>
      <div class="fb-rank" style="color:${c};text-shadow:0 0 24px ${c}">${s.reveal.rank}</div>
      <p>${RANK_CLASS_NAME[s.reveal.rank]} · ${esc(s.reveal.concept)}</p><p class="fb-sub">“${esc(s.reveal.omen)}”</p>
      <button class="fb-btn" data-enter>Enter the world</button></div>`;
  }
  if (s.screen === 'game') return '';
  return `<div class="fb-panel"><h1 class="fb-title">${GAME_NAME.toUpperCase()}</h1><p class="fb-sub">Your name is your destiny.</p>
    <form class="fb-row" data-create><input class="fb-input" name="n" maxlength="16" placeholder="Choose your name" autocomplete="off" spellcheck="false" />
    <button class="fb-btn" ${s.connected ? '' : 'disabled'}>Seal</button></form>
    <div class="fb-hint" data-hint>${s.connected ? 'Letters only · 3–16' : 'The realm is unreachable. Retrying…'}</div></div>`;
}

function nameHint(s: ClientState): string {
  if (s.screen === 'game' || s.screen === 'reveal' || !s.nameCheck) return '';
  return `<div style="position:absolute;left:50%;top:calc(50% + 96px);transform:translateX(-50%);opacity:.85">${esc(
    s.nameCheck.available ? (s.nameCheck.omen ?? 'The name is free.') : (s.nameCheck.reason ?? 'That name is taken.'),
  )}</div>`;
}

function hudHtml(s: ClientState): string {
  const me = s.me;
  if (!me) return '';
  const hp = Math.max(0, me.hp / Math.max(1, me.derived.maxHp));
  const mp = Math.max(0, me.mp / Math.max(1, me.derived.maxMp));
  const dead = me.hp <= 0;
  return `<div class="fb-hud" style="pointer-events:auto"><span style="color:${RANK_COLORS[me.rank]}">${me.rank}</span>
    <span>${esc(me.genome.display)} · LV ${me.level}</span>
    <div class="fb-bar"><i style="width:${hp * 100}%;background:#e04848"></i></div>
    <div class="fb-bar"><i style="width:${mp * 100}%;background:#4878e0"></i></div>
    ${dead ? '<button class="fb-btn" data-respawn>Rise again</button>' : ''}</div>`;
}

function wire(el: HTMLElement, store: Store, audio: AudioApi): void {
  const form = el.querySelector<HTMLFormElement>('[data-create]');
  if (form) {
    const input = form.querySelector<HTMLInputElement>('input')!;
    let t: ReturnType<typeof setTimeout> | undefined;
    input.addEventListener('input', () => {
      input.value = input.value.replace(/[^a-zA-Z]/g, '');
      clearTimeout(t);
      if (input.value.length >= 3) t = setTimeout(() => store.send({ t: 'checkName', name: input.value }), 250);
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (input.value.length < 3) return;
      audio.sfx('ui_click');
      store.send({ t: 'createCharacter', name: input.value });
    });
    setTimeout(() => input.focus(), 50);
  }
  el.querySelector('[data-enter]')?.addEventListener('click', () => {
    audio.sfx('ui_click');
    store.set({ screen: 'game', reveal: null });
  });
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
