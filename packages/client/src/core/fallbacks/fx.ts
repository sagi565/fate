// ============================================================================
// Placeholder FxApi — used only when src/fx (T9) is missing or throws.
// Keeps combat readable: projectile/summon/zone sprites, damage numbers,
// a death puff, level-up text, camera shake. No hit-stop.
// ============================================================================
import Phaser from 'phaser';
import type { DamageEvent, Facing, ProjectileSnap, SummonSnap, ZoneSnap } from '@fate/shared';
import type { FxApi } from '../../contracts';
import { screenAnchor } from '../world/camera';

type Resolve = (id: string) => { x: number; y: number; facing: Facing } | undefined;

export function createFallbackFx(): FxApi {
  let scene: Phaser.Scene | null = null;
  const projectiles = new Map<string, Phaser.GameObjects.Arc>();
  const summons = new Map<string, Phaser.GameObjects.Rectangle>();
  const zones = new Map<string, Phaser.GameObjects.Arc>();
  let tint: Phaser.GameObjects.Rectangle | null = null;

  const color = (hex: string) => Phaser.Display.Color.HexStringToColor(hex || '#ffffff').color;

  function sync<S extends { id: string }, O extends Phaser.GameObjects.GameObject>(
    map: Map<string, O>, list: S[], make: (s: S) => O, update: (o: O, s: S) => void,
  ): void {
    if (!scene) return;
    const seen = new Set<string>();
    for (const s of list) {
      seen.add(s.id);
      let o = map.get(s.id);
      if (!o) { o = make(s); map.set(s.id, o); }
      update(o, s);
    }
    for (const [id, o] of map) if (!seen.has(id)) { o.destroy(); map.delete(id); }
  }

  function floatText(x: number, y: number, text: string, fill: string, size: number): void {
    if (!scene) return;
    const t = scene.add.text(x, y, text, {
      fontFamily: '"Fredoka", "Nunito", sans-serif', fontStyle: '700', fontSize: `${size}px`, color: fill, stroke: '#140e1c', strokeThickness: 3,
    }).setOrigin(0.5, 1).setDepth(900).setResolution(scene.cameras.main.zoom);
    scene.tweens.add({ targets: t, y: y - 26, alpha: { from: 1, to: 0 }, ease: 'Cubic.easeOut', duration: 900, onComplete: () => t.destroy() });
  }

  const fx: FxApi = {
    attach(s: Phaser.Scene, _resolve: Resolve) {
      scene = s;
      projectiles.clear(); summons.clear(); zones.clear(); tint = null;
      s.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { scene = null; });
    },
    playSkill() {},
    syncProjectiles(list: ProjectileSnap[]) {
      sync(projectiles, list,
        (p) => scene!.add.circle(p.x, p.y, 3 * Math.max(0.6, p.size), color(p.color)).setDepth(400),
        (o, p) => o.setPosition(p.x, p.y));
    },
    syncSummons(list: SummonSnap[]) {
      sync(summons, list,
        (p) => scene!.add.rectangle(p.x, p.y, 14, 18, color(p.color)).setOrigin(0.5, 1).setDepth(300).setAlpha(0.9),
        (o, p) => o.setPosition(p.x, p.y));
    },
    syncZones(list: ZoneSnap[]) {
      sync(zones, list,
        (z) => scene!.add.circle(z.x, z.y, z.radius, color(z.color), 0.18).setDepth(50).setStrokeStyle(1, color(z.color), 0.6),
        (o, z) => o.setPosition(z.x, z.y).setRadius(z.radius));
    },
    damage(events: DamageEvent[]) {
      for (const e of events) {
        floatText(e.x, e.y - 40, `${e.heal ? '+' : ''}${Math.round(e.amount)}`, e.heal ? '#7cf08a' : e.crit ? '#ffd84a' : '#ffffff', e.crit ? 16 : 10);
      }
    },
    death(x: number, y: number, c: string) {
      if (!scene) return;
      for (let i = 0; i < 8; i++) {
        const p = scene.add.rectangle(x, y - 12, 3, 3, color(c)).setDepth(450);
        const a = (i / 8) * Math.PI * 2;
        scene.tweens.add({ targets: p, x: x + Math.cos(a) * 22, y: y - 12 + Math.sin(a) * 22, alpha: 0, duration: 500, onComplete: () => p.destroy() });
      }
    },
    levelUp(x: number, y: number) { floatText(x, y - 56, 'LEVEL UP', '#ffd84a', 16); },
    rankAura() { return () => {}; },
    worldEvent(evt, phase) {
      if (!scene) return;
      tint?.destroy(); tint = null;
      if (phase !== 'end' && evt?.skyTint) {
        const a = screenAnchor(scene.cameras.main);
        tint = scene.add.rectangle(a.x, a.y, 640 * a.scale, 360 * a.scale, color(evt.skyTint), 0.14)
          .setOrigin(0, 0).setScrollFactor(0).setDepth(800);
      }
    },
    hitStop() {},
    shake(intensity: number, ms: number) { scene?.cameras.main.shake(ms, Math.min(0.02, intensity * 0.004)); },
    update() {},
  };
  return fx;
}
