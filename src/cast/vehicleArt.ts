import * as THREE from 'three';
import { terrainUniforms } from '../world/Voxel';

/**
 * The city's cars, blocky and built in code like the
 * gear: each kind is a list of boxes merged into one mesh coloured per
 * vertex, so a car is one draw call. Head and tail lights carry a glow the
 * shader adds as the city's night falls (`terrainUniforms.uNight`). A car
 * points along +x, its wheels on y = 0; one tile is one block.
 */

export type CarKind = 'hatchback' | 'sedan' | 'pickup' | 'van' | 'sports' | 'cab' | 'delivery' | 'fire_truck';
export const CAR_KINDS: readonly CarKind[] = ['hatchback', 'sedan', 'pickup', 'van', 'sports', 'cab', 'delivery', 'fire_truck'];

/** Body paints for the kinds whose colour varies. */
export const CAR_PAINTS = ['#c83a3a', '#2a5ad8', '#e8e8ec', '#2a2a30', '#3a8a4a', '#d8a02a', '#8a3ab8', '#5a6a7a', '#e86a2a', '#7ac8e8'];

export interface Box {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  c: string;
  /** Glows at night (lights, a cab's sign). */
  glow?: boolean;
}

const GLASS = '#22323e';
const TYRE = '#1a1a1e';
const HEAD = '#fff4c8';
const TAIL = '#ff3a2a';

/** Length and the boxes of each kind, in a given paint. */
function parts(kind: CarKind, paint: string): { len: number; boxes: Box[] } {
  const b = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: string, glow = false): Box => ({ x, y, z, sx, sy, sz, c, glow });
  // wheels, lights and the body a car of length l, width w, body height h shares
  const chassis = (l: number, w: number, h: number, body: string): Box[] => [
    b(0, 0.25 + h / 2, 0, l, h, w, body),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => b(sx * (l / 2 - 0.55), 0.25, sz * (w / 2 - 0.05), 0.6, 0.5, 0.25, TYRE))),
    b(l / 2 + 0.02, 0.25 + h * 0.7, -w / 2 + 0.3, 0.06, 0.18, 0.3, HEAD, true),
    b(l / 2 + 0.02, 0.25 + h * 0.7, w / 2 - 0.3, 0.06, 0.18, 0.3, HEAD, true),
    b(-l / 2 - 0.02, 0.25 + h * 0.7, -w / 2 + 0.3, 0.06, 0.16, 0.3, TAIL, true),
    b(-l / 2 - 0.02, 0.25 + h * 0.7, w / 2 - 0.3, 0.06, 0.16, 0.3, TAIL, true),
  ];
  switch (kind) {
    case 'hatchback':
      return { len: 3.2, boxes: [...chassis(3.2, 1.7, 0.6, paint), b(-0.25, 1.1, 0, 2.2, 0.55, 1.5, GLASS), b(-0.25, 1.4, 0, 2.2, 0.08, 1.5, paint)] };
    case 'sedan':
      return { len: 3.8, boxes: [...chassis(3.8, 1.75, 0.6, paint), b(-0.2, 1.1, 0, 2, 0.55, 1.55, GLASS), b(-0.2, 1.4, 0, 2, 0.08, 1.55, paint)] };
    case 'cab':
      return {
        len: 3.8,
        boxes: [...chassis(3.8, 1.75, 0.6, '#f0c020'), b(-0.2, 1.1, 0, 2, 0.55, 1.55, GLASS), b(-0.2, 1.4, 0, 2, 0.08, 1.55, '#f0c020'), b(-0.2, 1.55, 0, 0.6, 0.22, 0.5, '#fff8d0', true), b(0, 0.6, 0.89, 3.6, 0.12, 0.02, '#1a1a1a'), b(0, 0.6, -0.89, 3.6, 0.12, 0.02, '#1a1a1a')],
      };
    case 'sports':
      return { len: 3.9, boxes: [...chassis(3.9, 1.8, 0.45, paint), b(-0.4, 0.9, 0, 1.6, 0.4, 1.5, GLASS), b(-1.7, 0.85, 0, 0.3, 0.12, 1.7, paint)] };
    case 'pickup':
      return { len: 4.2, boxes: [...chassis(4.2, 1.8, 0.7, paint), b(0.6, 1.25, 0, 1.4, 0.6, 1.6, GLASS), b(0.6, 1.6, 0, 1.4, 0.1, 1.6, paint), b(-1.2, 1.15, -0.85, 1.8, 0.4, 0.1, paint), b(-1.2, 1.15, 0.85, 1.8, 0.4, 0.1, paint), b(-2.05, 1.15, 0, 0.1, 0.4, 1.8, paint)] };
    case 'van':
      return { len: 4.2, boxes: [...chassis(4.2, 1.85, 1.4, paint), b(1.6, 1.35, 0, 0.9, 0.6, 1.7, GLASS), b(1.62, 1.35, 0, 0.9, 0.62, 1.6, GLASS)] };
    case 'delivery':
      return { len: 5, boxes: [...chassis(5, 2, 0.8, '#e8e4dc'), b(1.85, 1.4, 0, 1.2, 0.6, 1.9, GLASS), b(-0.6, 1.6, 0, 3.6, 1.4, 2.04, '#d8d0c0'), b(-0.6, 1.6, 1.03, 3, 0.5, 0.02, '#c84a2a'), b(-0.6, 1.6, -1.03, 3, 0.5, 0.02, '#c84a2a')] };
    case 'fire_truck':
      return {
        len: 6.4,
        boxes: [...chassis(6.4, 2.1, 1.1, '#c8221e'), b(2.3, 1.75, 0, 1.4, 0.6, 2, GLASS), b(-0.8, 1.95, 0, 4.2, 0.18, 1.6, '#c8c8d0'), b(-0.8, 2.15, 0, 4, 0.12, 0.3, '#e8e8ec'), b(2.3, 2.15, -0.5, 0.4, 0.2, 0.4, '#ff3030', true), b(2.3, 2.15, 0.5, 0.4, 0.2, 0.4, '#3a6aff', true), b(0, 0.9, 1.06, 6, 0.14, 0.02, '#f0d040'), b(0, 0.9, -1.06, 6, 0.14, 0.02, '#f0d040')],
      };
  }
}

let material: THREE.MeshLambertMaterial | null = null;

/** The cars' one material: vertex colours, and the lights' glow at night (the horses share it). */
export function carMaterial(): THREE.MeshLambertMaterial {
  if (material) return material;
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = terrainUniforms.uNight;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;\nuniform float uNight;')
      .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vGlow * (0.35 + 1.4 * uNight);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'car';
  return (material = m);
}

/** A car's geometry (one per kind and paint; shared between cars that look alike). */
const geometries = new Map<string, { geo: THREE.BufferGeometry; len: number }>();

export function carGeometry(kind: CarKind, paint: string): { geo: THREE.BufferGeometry; len: number } {
  const key = `${kind}|${paint}`;
  const hit = geometries.get(key);
  if (hit) return hit;
  const { len, boxes } = parts(kind, paint);
  const out = { geo: mergeBoxes(boxes), len };
  geometries.set(key, out);
  return out;
}

/** Boxes merged into one geometry, coloured per vertex, with the lights' glow (the horses' too, horseArt.ts). */
export function mergeBoxes(boxes: Box[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nrm: number[] = [];
  const col: number[] = [];
  const glow: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color();
  const box = new THREE.BoxGeometry(1, 1, 1);
  const bp = box.getAttribute('position');
  const bn = box.getAttribute('normal');
  const bi = box.getIndex()!;
  for (const p of boxes) {
    c.set(p.c);
    const base = pos.length / 3;
    for (let i = 0; i < bp.count; i++) {
      pos.push(p.x + bp.getX(i) * p.sx, p.y + bp.getY(i) * p.sy, p.z + bp.getZ(i) * p.sz);
      nrm.push(bn.getX(i), bn.getY(i), bn.getZ(i));
      // the top faces a shade lighter, so the shapes read from above
      const k = bn.getY(i) > 0.5 ? 1.12 : 1;
      col.push(Math.min(1, c.r * k), Math.min(1, c.g * k), Math.min(1, c.b * k));
      glow.push(p.glow ? 1 : 0);
    }
    for (let i = 0; i < bi.count; i++) idx.push(base + bi.getX(i));
  }
  box.dispose();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('aGlow', new THREE.Float32BufferAttribute(glow, 1));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

/** Street food: a food truck or a cart. */
export type StallKind = 'food_truck' | 'food_cart';

/**
 * A food truck (a box van with its serving hatch open on its right, +z, an
 * awning over it and a lit menu board) or a cart (a counter on wheels under
 * an umbrella), in the car kit: one merged mesh, one draw call. Points along
 * +x like a car.
 */
export function buildStall(kind: StallKind, paint: string): THREE.Mesh {
  const key = `${kind}|${paint}`;
  let geo = geometries.get(key)?.geo;
  if (!geo) {
    const b = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: string, glow = false): Box => ({ x, y, z, sx, sy, sz, c, glow });
    const boxes: Box[] =
      kind === 'food_truck'
        ? [
            // the van: cab and box, wheels, the hatch's opening (dark) and its counter, the awning, a menu board, lights
            b(1.55, 0.95, 0, 0.9, 1.2, 1.8, paint),
            b(1.85, 1.25, 0, 0.32, 0.5, 1.7, GLASS),
            b(-0.35, 1.35, 0, 2.9, 2, 1.9, '#f0ece0'),
            ...[-1.25, 1.35].flatMap((x) => [-0.9, 0.9].map((z) => b(x, 0.3, z, 0.6, 0.6, 0.22, TYRE))),
            b(-0.35, 1.5, 0.955, 1.9, 0.75, 0.02, '#1a1a20'),
            b(-0.35, 1.1, 1.05, 1.9, 0.08, 0.2, '#c8c8d0'),
            b(-0.35, 2.15, 1.25, 2.1, 0.06, 0.65, paint),
            b(-0.35, 0.65, 0.96, 2.6, 0.18, 0.02, paint),
            b(0.75, 1.55, 0.96, 0.32, 0.5, 0.02, '#fff4c8', true),
            b(2.02, 0.75, -0.6, 0.05, 0.16, 0.26, HEAD, true),
            b(2.02, 0.75, 0.6, 0.05, 0.16, 0.26, HEAD, true),
          ]
        : [
            // the cart: a counter box on two wheels, a pole and an umbrella in two colours
            b(0, 0.6, 0, 1.05, 0.7, 0.75, '#e8e4dc'),
            b(0, 0.97, 0, 1.1, 0.06, 0.8, paint),
            b(-0.45, 0.22, 0.4, 0.4, 0.4, 0.1, TYRE),
            b(-0.45, 0.22, -0.4, 0.4, 0.4, 0.1, TYRE),
            b(0, 1.6, 0, 0.07, 1.2, 0.07, '#c8c8d0'),
            b(0, 2.2, 0, 1.7, 0.08, 1.7, paint),
            b(0, 2.26, 0, 1.1, 0.08, 1.1, '#f4f0e0'),
            b(0.4, 1.12, 0, 0.18, 0.24, 0.5, '#fff4c8', true),
          ];
    geo = mergeBoxes(boxes);
    geometries.set(key, { geo, len: kind === 'food_truck' ? 4 : 1 });
  }
  const mesh = new THREE.Mesh(geo, carMaterial());
  mesh.castShadow = true;
  return mesh;
}

/** A car's mesh: one draw call. */
export function buildCar(kind: CarKind, paint: string): { mesh: THREE.Mesh; len: number } {
  const { geo, len } = carGeometry(kind, paint);
  const mesh = new THREE.Mesh(geo, carMaterial());
  mesh.castShadow = true;
  return { mesh, len };
}

/** A kind's half width in tiles, wheels included (a driven car's body, P145a). */
export function carHalfWidth(kind: CarKind): number {
  return Math.max(...parts(kind, '#ffffff').boxes.map((b) => Math.abs(b.z) + b.sz / 2));
}

/** A kind's length in tiles (the traffic needs it without building a mesh). */
export function carLength(kind: CarKind): number {
  return parts(kind, '#ffffff').len;
}
