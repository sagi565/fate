// Is this address in the EU/EEA, the UK or Switzerland? Answered from a list inside the server; nothing is asked online.
import { brotliDecompressSync } from 'node:zlib';
import { isIPv4, isIPv6 } from 'node:net';
import { EUROPE_V4, EUROPE_V6 } from './europeRanges';

/** Sorted [from, to, from, to, …], both ends included. */
function unpack(text: string): Float64Array {
  const bytes = brotliDecompressSync(Buffer.from(text, 'base64'));
  const out: number[] = [];
  let at = 0, n = 0, unit = 1;
  for (const b of bytes) {
    n += (b & 127) * unit;
    if (b & 128) { unit *= 128; continue; }
    out.push(at += n);
    n = 0; unit = 1;
  }
  return Float64Array.from(out);
}

function within(list: Float64Array, n: number): boolean {
  let lo = 0, hi = list.length / 2 - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (n < list[mid * 2]!) hi = mid - 1;
    else if (n > list[mid * 2 + 1]!) lo = mid + 1;
    else return true;
  }
  return false;
}

let v4: Float64Array | undefined, v6: Float64Array | undefined;

export function isEurope(address: string): boolean {
  const ip = address.replace(/^::ffff:(?=\d+\.)/i, '');
  if (isIPv4(ip)) return within(v4 ??= unpack(EUROPE_V4), ip.split('.').reduce((n, p) => n * 256 + Number(p), 0));
  if (!isIPv6(ip)) return false;
  const [head = '', tail] = ip.split('%')[0]!.split('::');
  const left = head ? head.split(':') : [], right = tail ? tail.split(':') : [];
  const all = tail === undefined ? left : [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return within(v6 ??= unpack(EUROPE_V6), all.slice(0, 3).reduce((n, p) => n * 65536 + parseInt(p, 16), 0));
}
