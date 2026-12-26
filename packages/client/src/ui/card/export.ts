// Getting the card out of the game: the phone's own share sheet, a saved file, or the clipboard.
import type { CardData } from './data';
import { fileName, shareText, shareUrl } from './data';
import { renderCard, toPng } from './render';

const pngs = new WeakMap<HTMLCanvasElement, Promise<Blob>>();
/** Encoded once per card, ahead of the click: browsers only allow sharing right after a tap. */
export async function pngOf(d: CardData): Promise<Blob> {
  const c = await renderCard(d);
  let p = pngs.get(c);
  if (!p) { p = toPng(c); pngs.set(c, p); }
  return p;
}

const asFile = (d: CardData, b: Blob) => new File([b], fileName(d), { type: 'image/png' });

/** Can this device send a picture through its share sheet? */
export function canSharePicture(): boolean {
  try { return typeof navigator.share === 'function' && !!navigator.canShare?.({ files: [new File([new Uint8Array(1)], 'a.png', { type: 'image/png' })] }); } catch { return false; }
}
export const canCopyPicture = (): boolean => typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write;

export async function sharePicture(d: CardData): Promise<'shared' | 'closed'> {
  const files = [asFile(d, await pngOf(d))];
  try { await navigator.share({ files, text: `${shareText(d)} ${shareUrl}` }); return 'shared'; } catch (e) {
    if ((e as DOMException)?.name === 'AbortError') return 'closed'; // the player closed the sheet
    throw e;
  }
}

export async function savePicture(d: CardData): Promise<void> {
  const url = URL.createObjectURL(await pngOf(d));
  const a = document.createElement('a');
  a.href = url; a.download = fileName(d); a.style.display = 'none';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function copyPicture(d: CardData): Promise<void> {
  // the promise goes in as it is: Safari insists that write() runs inside the tap
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngOf(d) })]);
}

export async function copyText(d: CardData): Promise<void> {
  await navigator.clipboard.writeText(`${shareText(d)} ${shareUrl}`);
}
