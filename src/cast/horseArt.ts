import * as THREE from 'three';
import { carMaterial, mergeBoxes, type Box } from './vehicleArt';

/**
 * Horses, in the cars' kit: blocky, built in
 * code, coloured per vertex. A horse is its body (barrel, neck, head, mane,
 * tail and saddle merged into one mesh) and four legs that swing in a gallop
 * (one mesh each, sharing one geometry): five draw calls, for the few horses
 * heroes ride. Points along +x like a car; hooves on y = 0.
 */

/** A horse's length and half width in tiles (its body for riding, drive.ts), and the saddle's height. */
export const HORSE_LEN = 2.2;
export const HORSE_HALF = 0.45;
export const SADDLE_Y = 1.05;

const MANE = '#2a1e16';
const SADDLE = '#3a2416';
const HOOF = '#1a1a1a';

const bodies = new Map<string, THREE.BufferGeometry>();
let legGeo: THREE.BufferGeometry | null = null;

/** The body in a coat: barrel, chest, neck, head, ears, mane, tail, saddle and blanket. */
function bodyGeometry(coat: string): THREE.BufferGeometry {
  const hit = bodies.get(coat);
  if (hit) return hit;
  const b = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: string): Box => ({ x, y, z, sx, sy, sz, c });
  const boxes: Box[] = [
    b(0, 1.25, 0, 1.7, 0.62, 0.62, coat),
    b(0.78, 1.38, 0, 0.36, 0.56, 0.56, coat),
    b(0.98, 1.72, 0, 0.32, 0.72, 0.36, coat),
    b(1.24, 1.96, 0, 0.56, 0.3, 0.3, coat),
    b(1.5, 1.9, 0, 0.18, 0.22, 0.26, MANE),
    b(1.0, 2.18, -0.1, 0.08, 0.14, 0.06, coat),
    b(1.0, 2.18, 0.1, 0.08, 0.14, 0.06, coat),
    b(0.9, 1.86, 0, 0.42, 0.62, 0.1, MANE),
    b(-0.92, 1.18, 0, 0.12, 0.62, 0.14, MANE),
    b(0.05, 1.6, 0, 0.62, 0.12, 0.66, SADDLE),
    b(0.05, 1.42, 0, 0.7, 0.32, 0.64, '#8a2a2a'),
  ];
  const geo = mergeBoxes(boxes);
  bodies.set(coat, geo);
  return geo;
}

/** A leg from its top (the hip or shoulder, at its origin) down, the hoof at its foot. */
function legGeometry(): THREE.BufferGeometry {
  if (legGeo) return legGeo;
  const b = (y: number, sy: number, c: string): Box => ({ x: 0, y, z: 0, sx: 0.18, sy, sz: 0.18, c });
  // a neutral coat: the legs take the horse's coat through the mesh's colour, the hooves stay dark
  legGeo = mergeBoxes([b(-0.42, 0.84, '#ffffff'), b(-0.92, 0.16, HOOF)]);
  return legGeo;
}

/** A horse to ride: its group (placed and turned like a car's mesh) and the gallop. */
export class HorseRig {
  readonly root = new THREE.Group();
  private readonly legs: THREE.Mesh[] = [];
  private phase = 0;

  constructor(coat: string) {
    const body = new THREE.Mesh(bodyGeometry(coat), carMaterial());
    body.castShadow = true;
    this.root.add(body);
    // the legs: a copy of the material tinted to the coat (the hooves' dark stays dark)
    const mat = carMaterial().clone();
    mat.color = new THREE.Color(coat);
    for (const [x, z] of [
      [0.62, -0.2],
      [0.62, 0.2],
      [-0.62, -0.2],
      [-0.62, 0.2],
    ]) {
      const leg = new THREE.Mesh(legGeometry(), mat);
      leg.position.set(x, 1.0, z);
      leg.castShadow = true;
      this.root.add(leg);
      this.legs.push(leg);
    }
  }

  /** A frame of the gait: the legs swing by speed (tiles a second), front and back pairs opposed; still at a standstill. */
  update(dt: number, speed: number): void {
    const s = Math.min(1, Math.abs(speed) / 6);
    this.phase += dt * (3 + Math.abs(speed) * 1.3);
    const a = Math.sin(this.phase) * 0.7 * s;
    this.legs.forEach((leg, i) => {
      const front = i < 2;
      const left = i % 2 === 0;
      // a gallop: each pair swings together, the back half a beat behind, a little lag left to right
      leg.rotation.z = (front ? a : -a) * (left ? 1 : 0.85);
    });
  }
}
