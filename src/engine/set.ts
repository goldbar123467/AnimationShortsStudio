import type * as THREE from 'three';
import type { BedKind } from '../fx/Audio';
import type { Grade } from '../fx/gradeMath';
import type { Ground } from './sound';

/**
 * A set a film is shot on: its ground, sky, fog and lights in one group. A
 * film may hold several, built at once like a backlot; only the set of the
 * shot in play is drawn, so they can all stand at the origin.
 */
export interface CutSet {
  group: THREE.Object3D;
  /** Exponential (`density`) or linear (`near`, `far`, the menu sky's haze). */
  fog: { color: THREE.ColorRepresentation; density: number } | { color: THREE.ColorRepresentation; near: number; far: number } | null;
  background: THREE.ColorRepresentation;
  /** The ground's height at (x, z): actors stand on it. */
  heightAt(x: number, z: number): number;
  /** Advance its weather and its timed pieces; `t` is story time, `focus` the camera's target. */
  update(dt: number, t: number, focus: THREE.Vector3): void;
  /** A light the frost and flash effects flare (Rimeheart Pass's frost light). */
  flare?: THREE.PointLight;
  /** Its air: the beds that play while it is in shot, and their levels. */
  air?: { kind: BedKind; vol: number }[];
  /** Its own color grade (a biome set's), used when the film's look says `set`. */
  grade?: Grade;
  /** What a foot lands on at (x, z); grass if it does not say. */
  groundAt?(x: number, z: number): Ground;
  dispose(): void;
}
