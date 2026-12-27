// ============================================================================
// Players' shops in the world. Every plot of a town shows either a free pitch
// or a stall in its owner's colours: striped awning, the owner behind the
// counter (also while they are away), and the first goods on top of it.
// ============================================================================
import Phaser from 'phaser';
import { RANK_COLORS, type ItemDef, type PlotDef, type StallSign } from '@fate/shared';
import type { ArtApi } from '../../contracts';
import { addImage } from '../../art/phaser';
import { artRes, tagRes } from '../../art/core/res';
import { snap, textResolution } from '../display';
import { FEET_MARGIN } from './entities';
import { FONT_LABEL, dataTexture } from './nameplate';

/** Behind people of every kind; the counter covers the keeper's legs. */
const DEPTH = { back: 172, keeper: 173, counter: 174, goods: 175, text: 176 } as const;
const W = 104, H = 84;
const COUNTER_H = 19, AWNING_Y = 13, AWNING_H = 15;
const WARE = 11;
/** The awning seen from far away should not shout: paint it a little darker than cloth. */
const shade = (c: string, k: number): string => {
  const v = Phaser.Display.Color.HexStringToColor(c || '#888888');
  const f = (x: number) => Math.round(Math.max(0, Math.min(255, k < 0 ? x * (1 + k) : x + (255 - x) * k)));
  return `rgb(${f(v.red)},${f(v.green)},${f(v.blue)})`;
};

function canvas(paint: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const r = artRes();
  const c = document.createElement('canvas');
  c.width = W * r; c.height = H * r;
  const g = c.getContext('2d')!;
  g.scale(r, r);
  g.lineJoin = 'round';
  paint(g);
  return tagRes(c, r);
}

const LINE = '#241722';

/** Posts, back wall and the striped awning. Feet line at y = H. */
function paintBack(primary: string, secondary: string): HTMLCanvasElement {
  return canvas((g) => {
    // back cloth: dim, so the keeper stands out
    const cloth = g.createLinearGradient(0, AWNING_Y, 0, H - 4);
    cloth.addColorStop(0, shade(primary, -0.72)); cloth.addColorStop(1, shade(primary, -0.52));
    g.fillStyle = cloth; g.fillRect(12, AWNING_Y + 6, W - 24, H - AWNING_Y - 8);
    g.fillStyle = 'rgba(0,0,0,0.16)';
    for (let x = 18; x < W - 14; x += 11) g.fillRect(x, AWNING_Y + 8, 2, H - AWNING_Y - 12);
    for (const x of [8, W - 12]) {
      const wood = g.createLinearGradient(x, 0, x + 4, 0);
      wood.addColorStop(0, '#b98552'); wood.addColorStop(1, '#6e4527');
      g.fillStyle = LINE; g.fillRect(x - 0.7, AWNING_Y, 5.4, H - AWNING_Y);
      g.fillStyle = wood; g.fillRect(x, AWNING_Y, 4, H - AWNING_Y - 0.7);
    }
    // awning: a slanted roof of stripes with a scalloped edge
    const n = 9, sw = (W - 4) / n, top = 7;
    const drop = AWNING_Y + AWNING_H - 5;
    const outline = () => {
      g.beginPath(); g.moveTo(top + 2, AWNING_Y - 7); g.lineTo(W - top - 2, AWNING_Y - 7); g.lineTo(W - 2, drop);
      for (let i = n - 1; i >= 0; i--) g.arc(2 + sw * (i + 0.5), drop, sw / 2, 0, Math.PI);
      g.closePath();
    };
    g.save(); outline(); g.clip();
    for (let i = 0; i < n; i++) {
      const c = i % 2 ? secondary : primary;
      const f = g.createLinearGradient(0, AWNING_Y - 7, 0, drop + sw / 2);
      f.addColorStop(0, shade(c, 0.24)); f.addColorStop(0.62, shade(c, -0.04)); f.addColorStop(0.68, shade(c, -0.24)); f.addColorStop(1, shade(c, -0.12));
      g.fillStyle = f;
      const x0 = top + 2 + ((W - 2 * top - 4) / n) * i, x1 = x0 + (W - 2 * top - 4) / n;
      g.beginPath(); g.moveTo(x0, AWNING_Y - 8); g.lineTo(x1 + 0.3, AWNING_Y - 8); g.lineTo(2 + sw * (i + 1) + 0.3, drop); g.lineTo(2 + sw * (i + 1) + 0.3, H); g.lineTo(2 + sw * i, H); g.lineTo(2 + sw * i, drop); g.closePath(); g.fill();
    }
    g.restore();
    outline(); g.strokeStyle = LINE; g.lineWidth = 1.1; g.stroke();
    // shadow the awning throws on the back cloth
    const sh = g.createLinearGradient(0, drop + 4, 0, drop + 16);
    sh.addColorStop(0, 'rgba(10,4,14,0.45)'); sh.addColorStop(1, 'rgba(10,4,14,0)');
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = sh; g.fillRect(12, drop + sw / 2 - 1, W - 24, 14);
  });
}

function paintCounter(primary: string, accent: string): HTMLCanvasElement {
  return canvas((g) => {
    const y = H - COUNTER_H;
    g.fillStyle = LINE; g.beginPath(); g.roundRect(4, y - 1, W - 8, COUNTER_H + 1, 1.5); g.fill();
    const wood = g.createLinearGradient(0, y + 4, 0, H);
    wood.addColorStop(0, '#a06a3c'); wood.addColorStop(1, '#5e3a22');
    g.fillStyle = wood; g.fillRect(6, y + 4, W - 12, COUNTER_H - 5);
    g.fillStyle = 'rgba(30,14,10,0.35)';
    for (let x = 18; x < W - 8; x += 12) g.fillRect(x, y + 4, 0.8, COUNTER_H - 5);
    // cloth over the front, in the owner's colours
    g.fillStyle = shade(primary, -0.12);
    g.beginPath(); g.moveTo(W / 2 - 20, y + 3); g.lineTo(W / 2 + 20, y + 3); g.lineTo(W / 2 + 20, y + 11); g.lineTo(W / 2, y + 16.5); g.lineTo(W / 2 - 20, y + 11); g.closePath(); g.fill();
    g.strokeStyle = shade(accent, 0.1); g.lineWidth = 0.9; g.beginPath(); g.moveTo(W / 2 - 20, y + 10); g.lineTo(W / 2, y + 15.4); g.lineTo(W / 2 + 20, y + 10); g.stroke();
    // table top
    const topc = g.createLinearGradient(0, y, 0, y + 4);
    topc.addColorStop(0, '#dca672'); topc.addColorStop(1, '#9c6538');
    g.fillStyle = topc; g.beginPath(); g.roundRect(3, y, W - 6, 4, 1.2); g.fill();
  });
}

/** A free pitch: a rug, four pegs with rope, and a small sign. */
function paintFree(): HTMLCanvasElement {
  return canvas((g) => {
    g.fillStyle = 'rgba(20,10,20,0.35)'; g.beginPath(); g.ellipse(W / 2, H - 1.5, 44, 3, 0, 0, Math.PI * 2); g.fill();
    const rug = g.createLinearGradient(0, H - 5, 0, H);
    rug.addColorStop(0, '#b0774c'); rug.addColorStop(1, '#7d4c33');
    g.fillStyle = rug; g.beginPath(); g.moveTo(16, H - 4.5); g.lineTo(W - 16, H - 4.5); g.lineTo(W - 9, H - 0.6); g.lineTo(9, H - 0.6); g.closePath(); g.fill();
    g.strokeStyle = '#e9c58a'; g.lineWidth = 0.7; g.stroke();
    const peg = (x: number) => { g.fillStyle = LINE; g.fillRect(x - 1.8, H - 15, 3.6, 15); g.fillStyle = '#a87446'; g.fillRect(x - 1.1, H - 14.4, 2.2, 14); };
    peg(12); peg(W - 12);
    g.strokeStyle = '#d9c39a'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(12, H - 12); g.quadraticCurveTo(25, H - 5.5, 38, H - 14); g.moveTo(W - 12, H - 12); g.quadraticCurveTo(W - 25, H - 5.5, W - 38, H - 14); g.stroke();
    g.fillStyle = LINE; g.fillRect(W / 2 - 1.8, H - 16, 3.6, 16); g.fillStyle = '#8e5e38'; g.fillRect(W / 2 - 1.1, H - 16, 2.2, 15.5);
    g.fillStyle = LINE; g.beginPath(); g.roundRect(W / 2 - 17, H - 28, 34, 14, 2); g.fill();
    const board = g.createLinearGradient(0, H - 27, 0, H - 15);
    board.addColorStop(0, '#e3b67e'); board.addColorStop(1, '#b17c4a');
    g.fillStyle = board; g.beginPath(); g.roundRect(W / 2 - 16, H - 27, 32, 12, 1.4); g.fill();
  });
}

export class StallEntity {
  readonly x: number;
  readonly y: number;
  sign: StallSign | null = null;
  private parts: (Phaser.GameObjects.Image | Phaser.GameObjects.Text)[] = [];
  private keeper: Phaser.GameObjects.Sprite | null = null;
  private zone: Phaser.GameObjects.Zone;
  private prompt: Phaser.GameObjects.Text;
  private sig = '';
  private dead = false;

  constructor(private scene: Phaser.Scene, private art: ArtApi, readonly plot: PlotDef, onClick: () => void) {
    this.x = plot.x; this.y = plot.y;
    this.zone = scene.add.zone(plot.x, plot.y - 34, 84, 68).setInteractive({ cursor: 'pointer' });
    this.zone.setDepth(DEPTH.back);
    this.zone.on('pointerdown', (p: Phaser.Input.Pointer) => { if (p.leftButtonDown()) onClick(); });
    this.prompt = this.label('', 7.5, '#fff3cf').setOrigin(0.5, 1).setDepth(DEPTH.text + 530).setVisible(false);
  }

  private label(text: string, size: number, color: string): Phaser.GameObjects.Text {
    return this.scene.add.text(0, 0, text, { fontFamily: FONT_LABEL, fontStyle: '700', fontSize: `${size}px`, color, stroke: '#1a0f1c', strokeThickness: 2.2, padding: { top: 1, bottom: 1 } })
      .setResolution(textResolution()).setDepth(DEPTH.text);
  }

  private image(key: string, depth: number, paint: () => HTMLCanvasElement): void {
    if (!this.scene.textures.exists(key)) addImage(this.scene, key, paint());
    this.parts.push(this.scene.add.image(snap(this.x), snap(this.y), key).setOrigin(0.5, 1).setDepth(depth));
  }

  set(sign: StallSign | null, item: (id: string) => ItemDef | undefined): void {
    const sig = sign ? JSON.stringify(sign) : 'free';
    if (sig === this.sig) return;
    this.sig = sig;
    this.sign = sign;
    this.clear();
    if (!sign) {
      this.image(`stall:free:${artRes()}`, DEPTH.back, paintFree);
      this.parts.push(this.label('Free plot', 6, '#fff3cf').setOrigin(0.5).setPosition(snap(this.x), snap(this.y - 21)));
      return;
    }
    const { primary, secondary, accent } = sign.look.palette;
    this.image(`stall:back:${primary}:${secondary}:${artRes()}`, DEPTH.back, () => paintBack(primary, secondary));
    this.image(`stall:front:${primary}:${accent}:${artRes()}`, DEPTH.counter, () => paintCounter(primary, accent));

    const title = this.label(sign.title, 7.5, '#ffffff').setOrigin(0.5, 1).setPosition(snap(this.x), snap(this.y - H + 3));
    if (title.width > 118) title.setScale(118 / title.width);
    const owner = this.label(sign.owner, 6, RANK_COLORS[sign.rank]).setOrigin(0.5).setPosition(snap(this.x), snap(this.y - 5));
    if (owner.width > 84) owner.setScale(84 / owner.width);
    this.parts.push(title, owner);

    const n = sign.wares.length;
    sign.wares.forEach((id, i) => {
      const def = item(id);
      if (!def) return;
      const key = `stall:ware:${id}`;
      const mine = this.sig;
      dataTexture(this.scene, key, () => this.art.itemIcon(def), () => {
        if (this.dead || this.sig !== mine) return;
        // left and right of the keeper, never over their face
        const at = n === 1 ? 26 : [-32, 32, 19][i];
        this.parts.push(this.scene.add.image(snap(this.x + at), snap(this.y - COUNTER_H + 0.8), key).setOrigin(0.5, 1).setDisplaySize(WARE, WARE).setDepth(DEPTH.goods));
      });
    });
  }

  /** The owner behind the counter. Painting a hero is slow, so the scene asks for one stall at a time. */
  get wantsKeeper(): boolean { return !!this.sign && !this.keeper; }
  addKeeper(): void {
    const s = this.sign;
    if (!s) return;
    const key = this.art.ensureCharacter(this.scene, { ...s.look, rank: s.rank });
    const k = this.keeper = this.scene.add.sprite(snap(this.x), snap(this.y - 4), key, 0).setDepth(DEPTH.keeper);
    const h = k.frame.height || 64;
    k.setOrigin(0.5, (h - FEET_MARGIN) / h);
    if (this.scene.anims.exists(`${key}:idle`)) k.play({ key: `${key}:idle`, startFrame: 0 });
  }

  /** `prompt`: what the Up key does here, shown while the player stands at the stall. */
  render(now: number, prompt: string | null, playerX: number | null): void {
    this.prompt.setVisible(!!prompt);
    if (prompt) {
      if (this.prompt.text !== prompt) this.prompt.setText(prompt);
      this.prompt.setPosition(snap(this.x), snap(this.y - (this.sign ? H + 8 : 60) + Math.sin(now / 260) * 1.5));
    }
    if (this.keeper && playerX !== null) this.keeper.setFlipX(playerX < this.x);
  }

  setResolution(z: number): void {
    for (const o of [...this.parts, this.prompt]) if (o instanceof Phaser.GameObjects.Text) o.setResolution(textResolution(z));
  }

  private clear(): void {
    for (const p of this.parts) p.destroy();
    this.parts = [];
    this.keeper?.destroy(); this.keeper = null;
  }
  destroy(): void { this.dead = true; this.clear(); this.zone.destroy(); this.prompt.destroy(); }
}
