// Boot: wait for the game fonts (Phaser text and the damage-number atlas need
// them loaded before first draw, or they render in a fallback face), then hand
// over to the world.
import Phaser from 'phaser';
import { fontsReady } from '../fonts';

export const UI_FONTS = ['Nunito', 'Fredoka', 'Cinzel'] as const;
export { fontsReady };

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
