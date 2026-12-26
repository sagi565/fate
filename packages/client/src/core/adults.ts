// ============================================================================
// Adults only: asked once per device before the game even connects. The date of
// birth is judged here and forgotten; only "is an adult" is remembered. Who says
// they are younger is not asked again until the browser (or the app) is reopened.
// Also the place that tells players about the AI and what happens to the names.
// ============================================================================
import { GAME_NAME } from '@fate/shared';
import { h } from '../ui/core/dom';
import './adults.css';

export const MIN_AGE = 18;
const KEY = 'fate.adult';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Certainly of age? Without the day, the birthday month itself still counts as younger. `month` is 1-12. */
export function isAdult(year: number, month: number, now: Date): boolean {
  const months = (now.getFullYear() - year) * 12 + (now.getMonth() + 1 - month);
  return months > MIN_AGE * 12;
}

const read = (s: () => Storage): string | null => { try { return s().getItem(KEY); } catch { return null; } };
const write = (s: () => Storage, v: string): void => { try { s().setItem(KEY, v); } catch { /* private mode: asked again next time */ } };

/** Resolves once an adult is in front of the screen; never for anybody else. */
export function adultsOnly(): Promise<void> {
  if (read(() => localStorage) === 'yes') return Promise.resolve();
  return new Promise((enter) => {
    const now = new Date();
    const month = h('select', { 'aria-label': 'Month of birth' }, h('option', { value: '' }, 'Month'), MONTHS.map((m, i) => h('option', { value: String(i + 1) }, m)));
    const year = h('select', { 'aria-label': 'Year of birth' }, h('option', { value: '' }, 'Year'),
      Array.from({ length: 106 }, (_, i) => String(now.getFullYear() - i)).map((y) => h('option', { value: y }, y)));
    const go = h('button', { type: 'button', disabled: true }, 'Continue');
    const box = h('div', { class: 'adults-box', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Age check' });
    const el = h('div', { class: 'adults' }, box);

    const refuse = () => box.replaceChildren(
      h('div', { class: 'adults-brand' }, GAME_NAME.toUpperCase()),
      h('h1', null, 'Not yet'),
      h('p', null, `${GAME_NAME} is for players aged ${MIN_AGE} and over.`));
    const check = () => { go.disabled = !month.value || !year.value; };
    month.addEventListener('change', check); year.addEventListener('change', check);
    go.addEventListener('click', () => {
      if (!isAdult(Number(year.value), Number(month.value), now)) { write(() => sessionStorage, 'no'); refuse(); return; }
      write(() => localStorage, 'yes');
      el.remove(); enter();
    });

    if (read(() => sessionStorage) === 'no') refuse();
    else box.replaceChildren(
      h('div', { class: 'adults-brand' }, GAME_NAME.toUpperCase()),
      h('h1', null, 'When were you born?'),
      h('div', { class: 'adults-date' }, month, year),
      go,
      h('p', { class: 'adults-note' }, `The date is not saved or sent. Some of what you read in ${GAME_NAME} is written by AI (Google Gemini). `
        + 'The names you type are sent to it and people at Google may read them, so do not use your full real name.'));
    document.body.appendChild(el);
    month.focus();
  });
}
