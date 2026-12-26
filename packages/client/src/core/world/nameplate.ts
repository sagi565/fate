// ============================================================================
// Nameplates & HP bars drawn in-world (Phaser objects, crisp at any zoom).
//   below the feet (MapleStory style):  [rank badge] Name      ← plate, rank-framed
//                                        Job Title · ‹Clan›
//   above the head:                      HP bar (mobs when hurt / boss; players when hurt)
// ============================================================================
import Phaser from 'phaser';
import type { Rank } from '@fate/shared';
import { RANK_COLORS } from '@fate/shared';
import type { ArtApi } from '../../contracts';
import { snap, textResolution } from '../display';
import { FONT_LABEL as LABEL, FONT_UI as UI } from '../fonts';

export const FONT_UI = UI;
export const FONT_LABEL = LABEL;

const DEPTH_PLATE = 700;
const PLATE_H = 10.5;
/** Gap between the feet and the top of the plate (world units). */
const FEET_GAP = 1.5;
/** Height of the title line under the plate. */
const SUB_H = 8;

/** Data-URL textures (rank badges) are async in Phaser; cache + notify. */
const pendingTex = new Map<string, Array<() => void>>();
export function dataTexture(scene: Phaser.Scene, key: string, url: () => string, ready: () => void): void {
  if (scene.textures.exists(key)) { ready(); return; }
  const waiting = pendingTex.get(key);
  if (waiting) { waiting.push(ready); return; }
  let src = '';
  try { src = url(); } catch { /* art failed: no badge */ }
  if (!src) return;
  pendingTex.set(key, [ready]);
  const onAdd = (added: string) => {
    if (added !== key) return;
    scene.textures.off(Phaser.Textures.Events.ADD, onAdd);
    const fns = pendingTex.get(key) ?? [];
    pendingTex.delete(key);
    for (const fn of fns) fn();
  };
  scene.textures.on(Phaser.Textures.Events.ADD, onAdd);
  scene.textures.addBase64(key, src);
}

function liftHex(c: string, t: number): string {
  const v = hex(c);
  const ch = (sh: number) => { const x = (v >> sh) & 255; return Math.round(x + (255 - x) * t); };
  return '#' + ((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0');
}

export function hex(c: string): number {
  return Phaser.Display.Color.HexStringToColor(c || '#ffffff').color;
}

export interface PlateInfo {
  name: string;
  rank?: Rank;
  title?: string;
  clan?: string;
  level?: number;
  /** Seat at a Sovereign's court ("Blade of Zeus"), shown on its own line. */
  court?: string;
  staff?: boolean;
  outlaw?: boolean;
  /** Overrides the rank color (NPCs, mobs). */
  color?: string;
  kind: 'player' | 'self' | 'npc' | 'mob';
}

export class Nameplate {
  private plate: Phaser.GameObjects.Graphics;
  private name: Phaser.GameObjects.Text;
  private sub: Phaser.GameObjects.Text | null = null;
  private badge: Phaser.GameObjects.Image | null = null;
  private info: PlateInfo | null = null;
  private width = 0;
  private glintT = Math.random() * 4000;
  visible = true;

  constructor(private scene: Phaser.Scene, private art: ArtApi) {
    this.plate = scene.add.graphics().setDepth(DEPTH_PLATE);
    this.name = scene.add.text(0, 0, '', {
      fontFamily: FONT_LABEL, fontStyle: '600', fontSize: '7.5px', color: '#ffffff',
      padding: { top: 1, bottom: 1 },
      shadow: { offsetX: 0, offsetY: 0.5, color: 'rgba(6,2,12,0.8)', blur: 1, fill: true },
    }).setOrigin(0, 0.5).setDepth(DEPTH_PLATE + 1).setResolution(textResolution());
  }

  set(info: PlateInfo): void {
    const prev = this.info;
    this.info = info;
    if (prev && prev.name === info.name && prev.rank === info.rank && prev.title === info.title && prev.clan === info.clan
      && prev.level === info.level && prev.staff === info.staff && prev.outlaw === info.outlaw && prev.court === info.court && prev.color === info.color) return;

    // rank hues are tuned for badges/frames; on the dark capsule the text needs a lifted tint
    const lift = info.rank === 'S' ? 0 : info.rank === 'A' ? 0.15 : 0.42;
    const color = info.color ?? (info.rank ? liftHex(RANK_COLORS[info.rank], lift) : '#ffffff');
    const label = info.kind === 'mob' && info.level ? `Lv.${info.level} ${info.name}` : info.name;
    this.name.setText(label).setColor(info.outlaw ? '#ff6a5a' : color);

    if (info.rank && (info.kind === 'player' || info.kind === 'self')) {
      const rank = info.rank;
      const key = `rank-badge-${rank}`;
      dataTexture(this.scene, key, () => this.art.rankBadge(rank, 9), () => {
        if (this.info?.rank !== rank || !this.name.active) return;
        if (!this.badge) this.badge = this.scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(DEPTH_PLATE + 1);
        else this.badge.setTexture(key);
        const src = this.badge.texture.getSourceImage();
        // Badges are authored at their own resolution: fit them into the plate height.
        this.badge.setScale(9 / Math.max(1, src.height));
        this.layout();
      });
    } else if (this.badge) {
      this.badge.destroy(); this.badge = null;
    }

    const subText = (info.court ? `♛ ${info.court}\n` : '') + ([info.title, info.clan ? `‹${info.clan}›` : ''].filter(Boolean).join(' · ') + (info.staff ? ' ✦ STAFF' : '')).trim();
    if (subText) {
      if (!this.sub) {
        this.sub = this.scene.add.text(0, 0, '', {
          fontFamily: FONT_UI, fontStyle: '800', fontSize: '6px', color: '#d8d0ea',
          stroke: '#120c1c', strokeThickness: 1.8,
          shadow: { offsetX: 0, offsetY: 0.4, color: 'rgba(6,2,12,0.6)', blur: 0.8, stroke: true, fill: false },
        })
          .setOrigin(0.5, 0.5).setDepth(DEPTH_PLATE + 1).setResolution(textResolution()).setAlpha(0.92);
      }
      this.sub.setAlign('center').setText(subText).setColor(info.staff ? '#7fe0ff' : '#d8d0ea');
    } else if (this.sub) {
      this.sub.destroy(); this.sub = null;
    }
    this.layout();
  }

  /** The sub line, twice as tall when a court seat sits above the title. */
  private get subH(): number { return !this.sub ? 0 : this.info?.court && (this.info.title || this.info.clan || this.info.staff) ? SUB_H * 2 : SUB_H; }

  private layout(): void {
    if (!this.info) return;
    const badgeW = this.badge ? this.badge.displayWidth + 1.5 : 0;
    // even width keeps the capsule centred exactly on the feet
    this.width = Math.ceil((this.name.width + badgeW + 9) / 2) * 2;
    this.redraw();
  }

  private redraw(): void {
    const info = this.info;
    if (!info) return;
    const g = this.plate;
    g.clear();
    const w = this.width;
    const x = -w / 2;
    const rank = info.rank;
    const frame = info.kind === 'npc' ? '#e8d48a' : rank ? RANK_COLORS[rank] : '#ffffff';
    const r = PLATE_H / 2;
    g.fillStyle(0x0e0b18, info.kind === 'mob' ? 0.58 : 0.78);
    g.fillRoundedRect(x, 0, w, PLATE_H, r);
    // soft top sheen: reads as a glassy capsule rather than a flat box
    g.fillStyle(0xffffff, info.kind === 'self' ? 0.14 : 0.07);
    g.fillRoundedRect(x + 1.5, 0.8, w - 3, PLATE_H * 0.42, { tl: r - 1, tr: r - 1, bl: 1.5, br: 1.5 });
    // Rank framing: B thin frame, A ornate, S animated gold (spec: Visual Flair).
    if (rank === 'B' || rank === 'A' || rank === 'S' || info.kind === 'npc') {
      g.lineStyle(rank === 'S' ? 1.1 : 0.8, hex(frame), rank === 'B' || info.kind === 'npc' ? 0.6 : 0.9);
      g.strokeRoundedRect(x - 0.4, -0.4, w + 0.8, PLATE_H + 0.8, r + 0.4);
      if (rank === 'A' || rank === 'S') {
        g.fillStyle(hex(frame), 1);
        const gem = (cx: number) => g.fillPoints([
          { x: cx, y: PLATE_H / 2 - 2 }, { x: cx + 1.6, y: PLATE_H / 2 }, { x: cx, y: PLATE_H / 2 + 2 }, { x: cx - 1.6, y: PLATE_H / 2 },
        ], true);
        gem(x - 1.6); gem(x + w + 1.6);
      }
    }
  }

  /** Footprint (px) for de-overlapping: full width incl. the sub line, and total height. */
  get footprint(): { w: number; h: number } {
    if (!this.info || !this.visible) return { w: 0, h: 0 };
    const subW = this.sub ? Math.ceil(this.sub.width) : 0;
    return { w: Math.max(this.width, subW) + 4, h: FEET_GAP + PLATE_H + this.subH + 1 };
  }

  /** Position under the feet (plus a stacking offset). Call every frame. */
  update(feetX: number, feetY: number, dtMs: number): void {
    if (!this.info) return;
    const vis = this.visible;
    this.plate.setVisible(vis); this.name.setVisible(vis);
    this.badge?.setVisible(vis); this.sub?.setVisible(vis);
    if (!vis) return;
    // Everything is laid out on the backbuffer pixel grid (not whole world units) so the plate
    // hugs the feet at any zoom and the text stays razor sharp while walking.
    const x = snap(feetX);
    const y = snap(feetY + FEET_GAP);
    const left = x - this.width / 2;
    this.plate.setPosition(x, y);
    let cx = left + 4.5;
    if (this.badge) { this.badge.setPosition(snap(cx - 1), snap(y + (PLATE_H - this.badge.displayHeight) / 2)); cx += this.badge.displayWidth + 1.5; }
    this.name.setPosition(snap(cx), snap(y + PLATE_H / 2 + 0.2));
    this.sub?.setPosition(x, snap(y + PLATE_H + this.subH / 2 + 0.3));

    if (this.info.rank === 'S') {
      // Slow glint sweeping the gold name.
      this.glintT += dtMs;
      const k = (this.glintT % 3200) / 3200;
      const glow = k < 0.25 ? Math.sin((k / 0.25) * Math.PI) : 0;
      this.name.setTint(0xffffff, 0xffffff, hex(RANK_COLORS.S), hex(RANK_COLORS.S));
      this.name.setAlpha(0.88 + glow * 0.12);
      this.plate.setAlpha(0.85 + glow * 0.15);
    }
  }

  setResolution(z: number): void {
    const r = textResolution(z);
    this.name.setResolution(r);
    this.sub?.setResolution(r);
    this.layout();
  }

  destroy(): void {
    this.plate.destroy(); this.name.destroy(); this.sub?.destroy(); this.badge?.destroy();
    this.info = null;
  }
}

// ---------------------------------------------------------------------------

export class HpBar {
  private g: Phaser.GameObjects.Graphics;
  private shown = 1;      // displayed ratio (eases toward actual)
  private trail = 1;      // white "damage taken" trail
  private ratio = 1;
  private lastHurt = -1e9;
  private alpha = 0;

  constructor(scene: Phaser.Scene, private width = 26, private always = false, private color = 0xe8484a) {
    this.g = scene.add.graphics().setDepth(DEPTH_PLATE - 1);
    this.g.setAlpha(0);
  }

  private initialized = false;

  set(hp: number, maxHp: number, now: number): void {
    const r = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
    if (!this.initialized) {
      // First reading is not "damage": start settled.
      this.initialized = true;
      this.ratio = this.shown = this.trail = r;
      return;
    }
    if (r < this.ratio - 1e-4) this.lastHurt = now;
    this.ratio = r;
  }

  update(x: number, topY: number, now: number, dtMs: number, dead = false): void {
    const visibleTarget = !dead && (this.always || (this.ratio < 1 && now - this.lastHurt < 4500) || (this.ratio < 0.35 && this.ratio > 0));
    this.alpha += ((visibleTarget ? 1 : 0) - this.alpha) * (1 - Math.exp(-dtMs / 90));
    this.g.setAlpha(this.alpha);
    if (this.alpha < 0.02) return;
    this.shown += (this.ratio - this.shown) * (1 - Math.exp(-dtMs / 60));
    if (this.trail < this.shown) this.trail = this.shown;
    else if (now - this.lastHurt > 280) this.trail += (this.shown - this.trail) * (1 - Math.exp(-dtMs / 160));

    const w = this.width;
    const g = this.g;
    g.clear();
    g.setPosition(snap(x) - Math.round(w / 2), Math.round(topY));
    g.fillStyle(0x0c0a14, 0.85).fillRoundedRect(-1, -1, w + 2, 5, 2.5);
    g.fillStyle(0x2a2236, 1).fillRoundedRect(0, 0, w, 3, 1.5);
    const tw = w * this.trail, sw = Math.max(this.shown > 0 ? 1 : 0, w * this.shown);
    if (tw > 0.5) g.fillStyle(0xfff4e0, 0.9).fillRoundedRect(0, 0, tw, 3, Math.min(1.5, tw / 2));
    const fill = this.ratio < 0.3 ? 0xff5a3a : this.color;
    if (sw > 0.5) {
      g.fillStyle(fill, 1).fillRoundedRect(0, 0, sw, 3, Math.min(1.5, sw / 2));
      g.fillStyle(0xffffff, 0.35).fillRoundedRect(0.5, 0.3, Math.max(0, sw - 1), 1, Math.min(0.5, sw / 2));
    }
  }

  destroy(): void { this.g.destroy(); }
}
