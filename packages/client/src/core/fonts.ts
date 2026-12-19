// The game's type set: smooth, rounded fantasy-MMO faces (bundled via @fontsource).
//   ui    - body copy, chat, numbers in panels         (Nunito)
//   label - headings, buttons, nameplates, damage      (Fredoka)
//   title - logo / big ceremonial titles               (Cinzel)
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/cinzel/900.css';

export const FONT_UI = '"Nunito", "Segoe UI", system-ui, sans-serif';
export const FONT_LABEL = '"Fredoka", "Nunito", "Segoe UI", system-ui, sans-serif';
export const FONT_TITLE = '"Cinzel", Georgia, "Times New Roman", serif';

const SPECS = [
  '400 12px "Nunito"', '700 12px "Nunito"', '800 12px "Nunito"', '900 12px "Nunito"',
  '500 12px "Fredoka"', '600 12px "Fredoka"', '700 12px "Fredoka"',
  '700 12px "Cinzel"', '900 12px "Cinzel"',
];

/** Resolves once the game faces are usable by canvas text (or after a timeout). */
export async function fontsReady(timeoutMs = 2500): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  const loads = SPECS.map((s) => document.fonts.load(s).catch(() => []));
  await Promise.race([Promise.all(loads), new Promise((r) => setTimeout(r, timeoutMs))]);
}
