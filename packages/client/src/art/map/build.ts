// ---------------------------------------------------------------------------
// Phaser map builder. Depth layout (entities should live in 0..899):
//   sky -1000, clouds -960, parallax -940..-900, terrain -100,
//   lights -90 (additive), portals -80, ambient particles 950.
// ---------------------------------------------------------------------------
import type Phaser from 'phaser';
import type { MapDef } from '@fate/shared';
import { planMapCached } from './plan';
import { renderSky, renderClouds, renderLayer, renderRays, LAYER_W } from './background';
import { renderPortalSheet, PORTAL_W, PORTAL_H, PORTAL_FRAMES } from './portal';
import { addSheet, addImage, addAnim, softLight } from '../phaser';
import { ambientTextures, AmbientSystem } from './ambient';
import { RANK_HEX } from '../core/color';

export interface BuiltMap {
  destroy(): void;
  update(camX: number, camY: number, time: number): void;
  /** current ambient particle kind (fx/weather teams may toggle with setAmbient) */
  ambient: string;
  setAmbient(on: boolean): void;
}

const LAYER_FACTORS = [0.1, 0.25, 0.5];

/** A horizontally repeating, screen-fixed strip made of two images (smooth, any size). */
class Strip {
  readonly a: Phaser.GameObjects.Image;
  readonly b: Phaser.GameObjects.Image;
  constructor(scene: Phaser.Scene, key: string, depth: number, readonly w: number) {
    this.a = scene.add.image(0, 0, key).setOrigin(0, 0).setScrollFactor(0).setDepth(depth);
    this.b = scene.add.image(0, 0, key).setOrigin(0, 0).setScrollFactor(0).setDepth(depth);
  }
  place(x: number, y: number, scroll: number): void {
    const off = ((scroll % this.w) + this.w) % this.w;
    this.a.setPosition(x - off, y);
    this.b.setPosition(x - off + this.w, y);
  }
  objs(): Phaser.GameObjects.GameObject[] { return [this.a, this.b]; }
}

export function buildMap(scene: Phaser.Scene, map: MapDef): BuiltMap {
  const plan = planMapCached(map);
  const t = plan.theme;
  const k = `map_${map.id}_${plan.seed}`;
  const objs: Phaser.GameObjects.GameObject[] = [];
  const cam = scene.cameras.main;

  // --- sky + parallax
  addImage(scene, `${k}_sky`, renderSky(t, plan.seed), true);
  const sky = scene.add.image(0, 0, `${k}_sky`).setOrigin(0, 0).setScrollFactor(0).setDepth(-1000);
  objs.push(sky);
  const clouds = renderClouds(t, plan.seed);
  let cloudStrip: Strip | null = null;
  if (clouds) {
    addImage(scene, `${k}_clouds`, clouds);
    cloudStrip = new Strip(scene, `${k}_clouds`, -960, LAYER_W);
    objs.push(...cloudStrip.objs());
  }
  const layers = t.layers.map((L, i) => {
    const cv = renderLayer(t, i, plan.seed);
    addImage(scene, `${k}_L${i}`, cv);
    const strip = new Strip(scene, `${k}_L${i}`, -940 + i * 10, LAYER_W);
    objs.push(...strip.objs());
    return { strip, f: L.factor ?? LAYER_FACTORS[i] ?? 0.3, h: 360 };
  });

  // --- light shafts over the parallax (screen-fixed, additive, slowly breathing)
  const raysCv = renderRays(t, plan.seed);
  let rays: Phaser.GameObjects.Image | null = null;
  if (raysCv) {
    addImage(scene, `${k}_rays`, raysCv, true);
    rays = scene.add.image(0, 0, `${k}_rays`).setOrigin(0, 0).setScrollFactor(0).setDepth(-905).setBlendMode(1);
    objs.push(rays);
  }

  // --- terrain pieces + props (world space)
  plan.ground.forEach((g, i) => {
    addImage(scene, `${k}_G${i}`, g.canvas);
    objs.push(scene.add.image(g.x, g.y, `${k}_G${i}`).setOrigin(0, 0).setDepth(-100));
  });
  plan.platforms.forEach((g, i) => {
    addImage(scene, `${k}_Pf${i}`, g.canvas);
    objs.push(scene.add.image(g.x, g.y, `${k}_Pf${i}`).setOrigin(0, 0).setDepth(-100));
  });
  plan.ropes.forEach((g, i) => {
    addImage(scene, `${k}_R${i}`, g.canvas);
    objs.push(scene.add.image(g.x, g.y, `${k}_R${i}`).setOrigin(0, 0).setDepth(-99.5));
  });
  for (const pp of plan.props) {
    const key = `${k}_prop_${pp.variant}`;
    addImage(scene, key, pp.art.canvas);
    objs.push(scene.add.image(pp.x, pp.y + 2, key).setOrigin(0.5, 1).setDepth(pp.front ? -99 : -101));
  }

  // --- lights (additive, flickering)
  const lightKey = softLight(scene);
  const lights = plan.lights.map((l) => {
    const img = scene.add.image(l.wx, l.wy, lightKey).setDepth(-90).setBlendMode(1 /* ADD */).setTint(parseInt(l.color.slice(1), 16));
    img.setDisplaySize(l.r * 2.4, l.r * 2.4).setAlpha(0.55);
    objs.push(img);
    return { img, l, base: l.r * 2.4, seed: Math.random() * 10 };
  });

  // --- portals
  const portals = map.portals.map((p) => {
    const color = p.rankReq ? RANK_HEX[p.rankReq] : '#7ad8ff';
    const pk = `fate_portal_${color.slice(1)}`;
    addSheet(scene, pk, renderPortalSheet(color), PORTAL_W, PORTAL_H, PORTAL_FRAMES);
    addAnim(scene, `${pk}:loop`, pk, 0, PORTAL_FRAMES, 10, true);
    const glow = scene.add.image(p.x, p.y - 26, lightKey).setDepth(-81).setBlendMode(1).setTint(parseInt(color.slice(1), 16)).setDisplaySize(90, 110).setAlpha(0.5);
    const spr = scene.add.sprite(p.x, p.y + 2, pk, 0).setOrigin(0.5, 1).setDepth(-80).setBlendMode(1);
    spr.play(`${pk}:loop`);
    objs.push(glow, spr);
    return { glow };
  });

  // --- ambient particles
  ambientTextures(scene);
  const amb = new AmbientSystem(scene, t.ambient, plan.seed);
  let ambOn = true;

  let lastTime = 0;
  const built: BuiltMap = {
    ambient: t.ambient,
    setAmbient(on: boolean) { ambOn = on; amb.setVisible(on); },
    update(camX: number, camY: number, time: number) {
      const zoom = cam.zoom || 1;
      const vw = cam.width / zoom, vh = cam.height / zoom;
      const ox = (cam.width / 2) * (1 - 1 / zoom), oy = (cam.height / 2) * (1 - 1 / zoom);
      const viewL = camX + ox, viewT = camY + oy;
      sky.setPosition(ox, oy).setDisplaySize(vw, vh);
      if (rays) rays.setPosition(ox, oy).setDisplaySize(vw, vh).setAlpha(0.82 + Math.sin(time * 0.00045) * 0.12 + Math.sin(time * 0.0011 + 1.3) * 0.06);
      const groundV = map.groundY - viewT; // ground line in view units
      if (cloudStrip) {
        const cy = oy + vh * 0.0 - (viewT - (map.groundY - vh * 0.8)) * 0.03;
        cloudStrip.place(ox, cy, viewL * 0.05 + time * 0.004);
      }
      for (const L of layers) {
        const bottomV = L.f * groundV + (1 - L.f) * vh * 0.8;
        L.strip.place(ox, oy + bottomV - L.h, viewL * L.f);
      }
      // light flicker
      for (const L of lights) {
        const fl = 1 + Math.sin(time * 0.008 + L.seed) * L.l.flicker * 0.5 + Math.sin(time * 0.021 + L.seed * 3) * L.l.flicker * 0.3;
        L.img.setDisplaySize(L.base * fl, L.base * fl).setAlpha(0.42 + 0.12 * fl);
      }
      for (const p of portals) p.glow.setAlpha(0.42 + Math.sin(time * 0.004) * 0.1);
      const dt = lastTime ? Math.min(100, time - lastTime) : 16;
      lastTime = time;
      if (ambOn) amb.update(viewL, viewT, vw, vh, dt, time);
    },
    destroy() {
      for (const o of objs) o.destroy();
      amb.destroy();
      // terrain/sky textures are per-map: free GPU memory
      for (const key of scene.textures.getTextureKeys()) if (key.startsWith(k)) scene.textures.remove(key);
    },
  };
  built.update(cam.scrollX, cam.scrollY, 0);
  return built;
}
