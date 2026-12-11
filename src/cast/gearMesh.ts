import * as THREE from 'three';
import type { CharModel } from './Model';

/**
 * Gear boxes merged per body part. Builders add boxes
 * to the pivot they hang on, each with a color and an optional glow; `merge`
 * turns each pivot's boxes into one mesh drawn with one Lambert material whose
 * shader adds the per-vertex glow to the emissive light. So a hero's gear
 * costs one draw call per body part that wears any, and flashes, tints and
 * fades (`CharModel.setFlash`, `setTint`, `setOpacity`) keep working on it.
 */

interface Box {
  w: number;
  h: number;
  d: number;
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  color: THREE.Color;
  /** Linear glow color times its strength, and how much of it pulses (Supers, 0–1). */
  glow: [number, number, number, number];
}

export interface BoxOpts {
  /** A glow color: added to the lit color, so the box reads in the dark. */
  glow?: string | null;
  /** The glow's strength (default 1). */
  k?: number;
  /** The glow follows the model's pulse (Supers). */
  pulse?: boolean;
  rx?: number;
  ry?: number;
  rz?: number;
}

let unit: { pos: ArrayLike<number>; nrm: ArrayLike<number>; uv: ArrayLike<number> } | null = null;
function unitBox() {
  if (!unit) {
    const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
    unit = { pos: g.attributes.position.array, nrm: g.attributes.normal.array, uv: g.attributes.uv.array };
  }
  return unit;
}

const COLORS = new Map<string, THREE.Color>();
function color(hex: string): THREE.Color {
  let c = COLORS.get(hex);
  if (!c) COLORS.set(hex, (c = new THREE.Color(hex)));
  return c;
}

/** The glow shader: one program for every gear material (`customProgramCacheKey`). */
function glowShader(mat: THREE.MeshLambertMaterial, pulse: { value: number }): void {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uPulse = pulse;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 glow;\nvarying vec4 vGlow;')
      .replace('#include <color_vertex>', '#include <color_vertex>\n\tvGlow = glow;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vGlow;\nuniform float uPulse;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += vGlow.rgb * mix(1.0, uPulse, vGlow.a);');
  };
  mat.customProgramCacheKey = () => 'gear-glow';
}

export class GearKit {
  private parts = new Map<THREE.Object3D, Box[]>();

  constructor(readonly m: CharModel) {}

  box(p: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, col: string, o: BoxOpts = {}): void {
    const g = o.glow ? color(o.glow) : null;
    const k = o.k ?? 1;
    let list = this.parts.get(p);
    if (!list) this.parts.set(p, (list = []));
    list.push({ w, h, d, x, y, z, rx: o.rx ?? 0, ry: o.ry ?? 0, rz: o.rz ?? 0, color: color(col), glow: g ? [g.r * k, g.g * k, g.b * k, o.pulse ? 1 : 0] : [0, 0, 0, 0] });
  }

  /** Boxes added so far (the gallery and tests count them). */
  get count(): number {
    let n = 0;
    for (const l of this.parts.values()) n += l.length;
    return n;
  }

  /** One mesh per pivot. A model with Super pieces gets their pulse moved by `CharModel.update`. */
  merge(): void {
    const u = unitBox();
    const e = new THREE.Euler();
    const q = new THREE.Quaternion();
    const mtx = new THREE.Matrix4();
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();
    for (const [pivot, boxes] of this.parts) {
      const count = boxes.length * 36;
      const pos = new Float32Array(count * 3);
      const nrm = new Float32Array(count * 3);
      const uv = new Float32Array(count * 2);
      const col = new Float32Array(count * 3);
      const glow = new Float32Array(count * 4);
      let i = 0;
      let pulsing = false;
      for (const b of boxes) {
        q.setFromEuler(e.set(b.rx, b.ry, b.rz));
        mtx.compose(v.set(b.x, b.y, b.z), q, n.set(1, 1, 1));
        if (b.glow[3]) pulsing = true;
        for (let j = 0; j < 36; j++, i++) {
          v.set(u.pos[j * 3] * b.w, u.pos[j * 3 + 1] * b.h, u.pos[j * 3 + 2] * b.d).applyMatrix4(mtx);
          pos.set([v.x, v.y, v.z], i * 3);
          n.set(u.nrm[j * 3], u.nrm[j * 3 + 1], u.nrm[j * 3 + 2]).applyQuaternion(q);
          nrm.set([n.x, n.y, n.z], i * 3);
          uv.set([u.uv[j * 2], u.uv[j * 2 + 1]], i * 2);
          col.set([b.color.r, b.color.g, b.color.b], i * 3);
          glow.set(b.glow, i * 4);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.setAttribute('glow', new THREE.BufferAttribute(glow, 4));
      geo.computeBoundingSphere();
      const mat = this.m.mat('#ffffff');
      mat.vertexColors = true;
      glowShader(mat, pulsing ? this.m.pulse : STEADY);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.userData.gear = true;
      pivot.add(mesh);
    }
    this.parts.clear();
  }
}

/** The pulse of a mesh with no Super piece: its glow never moves. */
const STEADY = { value: 1 };
