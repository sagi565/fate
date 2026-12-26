// ============================================================================
// Camera director: smooth follow with look-ahead in the facing/moving
// direction, a MapleStory-style vertical "platform lock" (the camera only
// re-centres vertically when you land or leave a comfort band), map bounds,
// a small dip when the player lands hard, a glance down during long falls,
// and short zoom punches for big moments. Scroll is snapped to the zoomed
// pixel grid so the pixel art never shimmers.
// ============================================================================
import Phaser from 'phaser';
import { VIEW_H, VIEW_W } from '@fate/shared';
import { display } from '../display';

const LOOK_AHEAD = 44;
const FOLLOW_X = 7.5;   // 1/s responsiveness
const FOLLOW_Y = 5;
const LOOK_EASE = 2.2;
const BAND_UP = 70;     // px above the focus before we chase
const BAND_DOWN = 40;
/** Player sits a bit below centre: more sky/platforms above, like MapleStory. */
const VERTICAL_BIAS = 36;

/**
 * The camera keeps Phaser's default centred origin (other teams' parallax code
 * relies on it). Screen-fixed objects (scrollFactor 0) are therefore scaled
 * about the view centre by the zoom; `screenAnchor` gives the transform that
 * maps plain 640×360 view coordinates onto the screen at the current zoom:
 *   world = anchor + view * scale
 */
export function screenAnchor(cam: Phaser.Cameras.Scene2D.Camera): { x: number; y: number; scale: number } {
  const Z = cam.zoom || 1;
  const z = display().zoom;
  return { x: (cam.width / 2) * (1 - 1 / Z), y: (cam.height / 2) * (1 - 1 / Z), scale: z / Z };
}

/** Places a scrollFactor-0 container so its children can use 640×360 view coordinates. */
export function pinToScreen(cam: Phaser.Cameras.Scene2D.Camera, obj: Phaser.GameObjects.Container): void {
  const a = screenAnchor(cam);
  obj.setPosition(a.x, a.y).setScale(a.scale);
}

export class CameraDirector {
  private x = 0;
  private y = 0;
  private look = 0;
  private focusY = 0;
  private punch = 0;
  private punchVel = 0;
  private bounds = { w: VIEW_W, h: VIEW_H };
  private initialized = false;
  private dip = 0;
  private dipVel = 0;
  private glance = 0;

  constructor(private cam: Phaser.Cameras.Scene2D.Camera) {}

  setBounds(w: number, h: number): void {
    this.bounds = { w, h };
  }

  /** Jump straight to the target (map enter / respawn). */
  cut(x: number, y: number, facing: number): void {
    this.look = facing * LOOK_AHEAD;
    this.focusY = y;
    this.x = x + this.look;
    this.y = y - VERTICAL_BIAS;
    this.dip = this.dipVel = this.glance = 0;
    this.initialized = true;
    this.apply();
  }

  /** Short zoom-in pulse (level up, world event, boss). strength ~0.04..0.12 */
  zoomPunch(strength: number): void {
    this.punchVel += strength * 14;
  }

  /** The view sinks a little with a hard landing. An ordinary hop leaves the camera still. */
  land(fallSpeed: number): void {
    this.dipVel += Math.min(1, Math.max(0, (fallSpeed - 480) / 420)) * 105;
  }

  update(dtMs: number, tx: number, ty: number, facing: number, vx: number, vy: number, grounded: boolean): void {
    if (!this.initialized) { this.cut(tx, ty, facing); return; }
    const dt = Math.min(dtMs, 100) / 1000;
    // Look-ahead follows facing, stronger while actually moving.
    const moving = Math.min(1.5, Math.abs(vx) / 120);
    const lookTarget = facing * LOOK_AHEAD * (0.55 + 0.45 * moving);
    this.look += (lookTarget - this.look) * (1 - Math.exp(-LOOK_EASE * dt));

    // Vertical: re-anchor on landing, chase only when leaving the comfort band.
    if (grounded) this.focusY += (ty - this.focusY) * (1 - Math.exp(-6 * dt));
    else if (ty < this.focusY - BAND_UP) this.focusY = ty + BAND_UP;
    else if (ty > this.focusY + BAND_DOWN) this.focusY = ty - BAND_DOWN;

    // Long falls: look toward where we are going to land.
    const glanceTarget = grounded ? 0 : Math.min(1, Math.max(0, (vy - 420) / 480)) * 34;
    this.glance += (glanceTarget - this.glance) * (1 - Math.exp(-(glanceTarget > this.glance ? 5 : 3.5) * dt));

    const goalX = tx + this.look;
    const goalY = this.focusY - VERTICAL_BIAS;
    this.x += (goalX - this.x) * (1 - Math.exp(-FOLLOW_X * dt));
    this.y += (goalY - this.y) * (1 - Math.exp(-FOLLOW_Y * dt));

    // Landing dip: critically damped, solved exactly so it is the same at any frame rate.
    const w = 13, e = Math.exp(-w * dt), j = (this.dipVel + w * this.dip) * dt;
    this.dipVel = (this.dipVel - w * j) * e;
    this.dip = (this.dip + j) * e;
    if (this.dip < 0.02 && Math.abs(this.dipVel) < 0.5) { this.dip = 0; this.dipVel = 0; }

    // Zoom punch: damped spring back to 0.
    this.punchVel += (-this.punch * 90 - this.punchVel * 14) * dt;
    this.punch += this.punchVel * dt;
    if (Math.abs(this.punch) < 1e-4 && Math.abs(this.punchVel) < 1e-3) { this.punch = 0; this.punchVel = 0; }
    this.apply();
  }

  private apply(): void {
    const z = display().zoom;
    const zoom = z * (1 + Math.max(0, this.punch));
    this.cam.setZoom(zoom);
    const viewW = VIEW_W * (z / zoom);
    const viewH = VIEW_H * (z / zoom);
    let sx = this.x - viewW / 2;
    let sy = this.y + this.glance + this.dip - viewH / 2;
    const { w, h } = this.bounds;
    sx = w <= viewW ? (w - viewW) / 2 : Phaser.Math.Clamp(sx, 0, w - viewW);
    sy = h <= viewH ? (h - viewH) : Phaser.Math.Clamp(sy, 0, h - viewH);
    // Centred origin: scroll = view top-left + half the view − half the camera size.
    const scrollX = sx + viewW / 2 - this.cam.width / 2;
    const scrollY = sy + viewH / 2 - this.cam.height / 2;
    this.cam.setScroll(Math.round(scrollX * z) / z, Math.round(scrollY * z) / z);
  }

  /** World-space top-left of what is visible (for parallax). */
  get viewX(): number { return this.cam.worldView.x; }
  get viewY(): number { return this.cam.worldView.y; }
}
