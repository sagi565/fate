// Boot: wait for the pixel fonts (Phaser text needs them loaded before first
// draw, or names render in a fallback face), then hand over to the world.
import Phaser from 'phaser';

export const UI_FONTS = ['Pixelify Sans', 'Silkscreen', 'VT323'] as const;

export async function fontsReady(timeoutMs = 2500): Promise<void> {
  if (!document.fonts) return;
  const loads = UI_FONTS.flatMap((f) => [`400 10px "${f}"`, `700 10px "${f}"`]).map((spec) =>
    document.fonts.load(spec).catch(() => []),
  );
  await Promise.race([Promise.all(loads), new Promise((r) => setTimeout(r, timeoutMs))]);
}

export class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }

  create(): void {
    void fontsReady().then(() => {
      document.getElementById('boot')?.classList.add('gone');
      setTimeout(() => document.getElementById('boot')?.remove(), 700);
      this.scene.start('world');
    });
  }
}
