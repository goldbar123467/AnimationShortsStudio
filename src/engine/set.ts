import type * as THREE from 'three';
import type { BedKind, MusicSpec } from '../fx/Audio';
import type { Ground } from './sound';

/**
 * A set a cutscene is shot on: its ground, sky, fog and
 * lights in one group. A scene may hold several, built at once like a
 * backlot; only the set of the shot in play is drawn, so they can all stand
 * at the origin.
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
  /** What a foot lands on at (x, z); grass if it does not say. */
  groundAt?(x: number, z: number): Ground;
  dispose(): void;
}

/** A line ready to show: who says it (the name over it), its text with its beats, its voice's pitch. */
export interface SceneLine {
  id: string;
  who: string;
  /** The player's hero speaking (their name in gold). */
  hero: boolean;
  text: string;
  /** The voice blip's pitch, Hz. */
  voice: number;
}

/** What a scene brings beside its script: its sets, its lines, its score, its props and their timed motion. */
export interface SceneParts {
  sets: Record<string, CutSet>;
  lines: SceneLine[];
  /** Its music; `null` for none (the sound board). */
  score?: MusicSpec | null;
  /** Props by name, built once (`ActorDef.prop`). */
  props?: Record<string, () => THREE.Object3D>;
  /** Moves the scene's own pieces each step (a gate's doors, a banner rising): story time, and the props by actor id. */
  animate?(t: number, dt: number, prop: (actor: string) => THREE.Object3D | null): void;
}
