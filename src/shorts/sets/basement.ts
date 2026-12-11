import * as THREE from 'three';
import { Boxes, disposeSet } from '../../sets/kit';
import type { CutSet } from '../../engine/set';
import { levelAt, type Key } from '../director';
import { BASEMENT } from './schoolPlaces';

/**
 * A basement: concrete walls, one bare bulb (it flickers), boxes and an old washer, the stairs up to the
 * door. Its cue `door` (0 shut, 1 open) opens the door at the top of the stairs: a block of daylight, and the room
 * goes bright.
 */

const c = (x: string) => new THREE.Color(x);

/** The stairs' foot and the door at their top (the basement's own space). */
export const STAIRS = { x: 2.4, foot: 0.6, top: -2.6, h: 2.4 };

export function basementSet(quality: 'low' | 'high', cues: Record<string, Key<number>[]>): CutSet {
  const group = new THREE.Group();
  group.position.set(BASEMENT.x, 0, BASEMENT.z);
  const b = new Boxes();
  for (let x = -4; x < 4; x += 1) for (let z = -3; z < 3; z += 1) b.add(x + 0.5, -0.05, z + 0.5, 1, 0.1, 1, c((x + z) % 2 ? '#7d8188' : '#73777e'));
  b.add(0, 2.3, -3.1, 8, 4.6, 0.2, c('#8a8f96'));
  for (const x of [-4, 4]) b.add(x, 2.3, 0, 0.2, 4.6, 6.2, c('#80858c'));
  b.add(0, 4.65, 0, 8, 0.1, 6.2, c('#5c6066'));
  // boxes, a washer, a shelf
  for (const [x, z, w, h] of [
    [-3.0, -2.4, 0.9, 0.7],
    [-2.9, -2.4, 0.7, 0.5],
    [-2.0, -2.5, 0.8, 0.8],
    [-3.2, -1.2, 0.8, 0.6],
  ] as const)
    b.add(x, h / 2 + (w < 0.75 ? 0.7 : 0), z, w, h, w, c('#b8844e'));
  b.add(-0.6, 0.5, -2.65, 0.8, 1.0, 0.7, c('#e8eaee'));
  b.add(-1.6, 1.2, -2.95, 1.6, 0.06, 0.35, c('#6b4a2e'));
  // the stairs up along the right wall to the door
  const steps = 8;
  for (let i = 0; i < steps; i++) {
    const k = (i + 1) / steps;
    b.add(STAIRS.x + 0.6, (STAIRS.h * k) / 2, STAIRS.foot - (STAIRS.foot - STAIRS.top) * k, 1.1, STAIRS.h * k, (STAIRS.foot - STAIRS.top) / steps, c('#6b4a2e'));
  }
  b.add(STAIRS.x + 0.6, STAIRS.h + 1.92, STAIRS.top - 0.38, 1.15, 0.1, 0.06, c('#4a3a2a'));
  const solid = b.build(new THREE.MeshLambertMaterial(), quality === 'high');
  solid.receiveShadow = true;
  group.add(solid);
  // the doorway's daylight (hidden while the door is shut) and the flashlight's glare
  const day = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.85), new THREE.MeshBasicMaterial({ color: '#fff8dc' }));
  day.position.set(STAIRS.x + 0.6, STAIRS.h + 0.95, STAIRS.top - 0.37);
  const shut = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.85, 0.06), new THREE.MeshLambertMaterial({ color: '#5c3a20' }));
  shut.position.set(STAIRS.x + 0.6, STAIRS.h + 0.95, STAIRS.top - 0.36);
  group.add(day, shut);
  // the bare bulb
  const bulb = new THREE.PointLight('#ffd890', 16, 9, 1.4);
  bulb.position.set(-0.2, 2.6, 1.4);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff2c0' }));
  glass.position.copy(bulb.position);
  // the room's light, brighter once the door is open (the door's glare)
  const room = new THREE.HemisphereLight('#8a90a8', '#4a4438', 1.0);
  // a faint light from the front as well (every set here has a directional light; without one the room drew black)
  const fill = new THREE.DirectionalLight('#c8d0e8', 0.35);
  fill.position.set(1, 4, 6);
  group.add(bulb, glass, room, fill, fill.target);
  return {
    group,
    fog: null,
    background: '#1a1c22',
    heightAt: () => 0,
    update(_dt: number, t: number) {
      const open = levelAt(cues.door, t, 0.05);
      day.visible = open > 0.5;
      shut.visible = open <= 0.5;
      room.intensity = 1.0 + open * 1.2;
      bulb.intensity = 16 * (1 - 0.15 * Math.max(0, Math.sin(t * 23) * Math.sin(t * 7.3)));
    },
    dispose: () => disposeSet(group),
  };
}
