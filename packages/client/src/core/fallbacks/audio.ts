// Placeholder AudioApi — silent. Used only when src/audio (T9) is missing.
import type { AudioApi } from '../../contracts';

export const fallbackAudio: Required<AudioApi> = {
  unlock() {},
  sfx() {},
  music() {},
  leitmotif() {},
  setVolume() {},
  setListener() {},
  creature() {},
  spell() {},
  ambience() {},
};
