// One outgoing message for many players: encoded once, compressed at most once.
import { deflateSync } from 'node:zlib';

/** Below this, compression saves nothing worth its header. */
const MIN_COMPRESS_BYTES = 400;

export class Frame {
  private zip: Buffer | null = null;
  constructor(readonly raw: string) {}

  /** What to put on the wire for a client that understands compressed (binary) frames. */
  packed(): string | Buffer {
    if (this.raw.length < MIN_COMPRESS_BYTES) return this.raw;
    return (this.zip ??= deflateSync(this.raw, { level: 3 }));
  }
}
