import * as THREE from 'three';
import { BLOCK_FACES, EMISSIVE_BLOCKS, nightGlow } from './blocks';
import { tileUV } from './textures';

export const Y_MIN = -4;
export const Y_LAYERS = 22;

export class VoxelGrid {
  readonly w: number;
  readonly d: number;
  readonly data: Uint8Array;
  /** Layers from `Y_MIN` up: `Y_LAYERS` except the city's taller grid. */
  readonly layers: number;

  constructor(w: number, d: number, layers = Y_LAYERS) {
    this.w = w;
    this.d = d;
    this.layers = layers;
    this.data = new Uint8Array(w * d * layers);
  }

  private index(x: number, y: number, z: number): number {
    return ((y - Y_MIN) * this.d + z) * this.w + x;
  }

  get(x: number, y: number, z: number): number {
    if (x < 0 || z < 0 || x >= this.w || z >= this.d || y < Y_MIN || y >= Y_MIN + this.layers) return 0;
    return this.data[this.index(x, y, z)];
  }

  set(x: number, y: number, z: number, b: number): void {
    if (x < 0 || z < 0 || x >= this.w || z >= this.d || y < Y_MIN || y >= Y_MIN + this.layers) return;
    this.data[this.index(x, y, z)] = b;
  }

  setIfEmpty(x: number, y: number, z: number, b: number): void {
    if (this.get(x, y, z) === 0) this.set(x, y, z, b);
  }
}

export interface LightSource {
  x: number;
  y: number;
  z: number;
  r: number;
  color: [number, number, number];
  intensity: number;
}

/** Spatial hash of light sources for fast per-vertex light baking. */
export class LightField {
  private cells = new Map<number, LightSource[]>();
  private readonly cell = 8;

  add(l: LightSource): void {
    const c = this.cell;
    const x0 = Math.floor((l.x - l.r) / c);
    const x1 = Math.floor((l.x + l.r) / c);
    const z0 = Math.floor((l.z - l.r) / c);
    const z1 = Math.floor((l.z + l.r) / c);
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++) {
        const k = z * 4096 + x;
        let arr = this.cells.get(k);
        if (!arr) this.cells.set(k, (arr = []));
        arr.push(l);
      }
  }

  sample(x: number, y: number, z: number, out: [number, number, number]): void {
    out[0] = out[1] = out[2] = 0;
    const arr = this.cells.get(Math.floor(z / this.cell) * 4096 + Math.floor(x / this.cell));
    if (!arr) return;
    for (const l of arr) {
      const dx = x - l.x;
      const dy = y - l.y;
      const dz = z - l.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= l.r * l.r) continue;
      const f = 1 - Math.sqrt(d2) / l.r;
      const k = f * f * l.intensity;
      out[0] += l.color[0] * k;
      out[1] += l.color[1] * k;
      out[2] += l.color[2] * k;
    }
  }
}

interface FaceDef {
  n: [number, number, number];
  u: [number, number, number];
  v: [number, number, number];
  o: [number, number, number];
  kind: 'top' | 'side' | 'bottom';
}

const FACES: FaceDef[] = [
  { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1], o: [1, 0, 0], kind: 'side' },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], o: [0, 0, 0], kind: 'side' },
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0], o: [0, 1, 0], kind: 'top' },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], o: [0, 0, 0], kind: 'bottom' },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], o: [0, 0, 1], kind: 'side' },
  { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0], o: [0, 0, 0], kind: 'side' },
];

const AO_LEVELS = [0.42, 0.62, 0.8, 1.0];

class GeoBuilder {
  pos: number[] = [];
  nrm: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  light: number[] = [];
  idx: number[] = [];

  get vertexCount(): number {
    return this.pos.length / 3;
  }

  build(): THREE.BufferGeometry | null {
    if (!this.idx.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Int8BufferAttribute(new Int8Array(this.nrm), 3, true));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Uint8BufferAttribute(new Uint8Array(this.col), 3, true));
    // rgb: baked light; a: the face's night glow
    g.setAttribute('aLight', new THREE.Uint8BufferAttribute(new Uint8Array(this.light), 4, true));
    const vc = this.vertexCount;
    g.setIndex(vc > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

const tmpLight: [number, number, number] = [0, 0, 0];

function pushLight(b: GeoBuilder, lf: LightField | null, x: number, y: number, z: number, emissive: number, glow = 0): void {
  if (lf) lf.sample(x, y, z, tmpLight);
  else tmpLight[0] = tmpLight[1] = tmpLight[2] = 0;
  // stored halved, shader multiplies by 2
  b.light.push(
    Math.min(255, ((tmpLight[0] + emissive) / 2) * 255),
    Math.min(255, ((tmpLight[1] + emissive) / 2) * 255),
    Math.min(255, ((tmpLight[2] + emissive) / 2) * 255),
    glow * 255,
  );
}

/** Build a culled, ambient-occluded mesh for a column range of the grid. */
export function meshRegion(
  grid: VoxelGrid,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  lights: LightField | null,
): THREE.BufferGeometry | null {
  return meshRegionSplit(grid, x0, z0, x1, z1, lights, null).solid;
}

/**
 * Like meshRegion, but faces of `split` blocks go into a separate geometry,
 * and so do all blocks from height `splitFrom` up (the city: its ground keeps
 * a material with no discard, so early depth testing still culls it).
 */
export function meshRegionSplit(
  grid: VoxelGrid,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  lights: LightField | null,
  split: Set<number> | null,
  splitFrom = Infinity,
): { solid: THREE.BufferGeometry | null; split: THREE.BufferGeometry | null } {
  const solidB = new GeoBuilder();
  const splitB = new GeoBuilder();
  const solid = (x: number, y: number, z: number) => (grid.get(x, y, z) !== 0 ? 1 : 0);

  for (let y = Y_MIN; y < Y_MIN + grid.layers; y++)
    for (let z = z0; z < z1; z++)
      for (let x = x0; x < x1; x++) {
        const block = grid.get(x, y, z);
        if (!block) continue;
        const faces = BLOCK_FACES[block];
        if (!faces) continue;
        const emissive = EMISSIVE_BLOCKS.has(block) ? 0.75 : 0;
        const b = y >= splitFrom || (split && split.has(block)) ? splitB : solidB;
        const glow = nightGlow(block, x, y, z);
        for (const f of FACES) {
          if (f.kind === 'bottom') continue; // never visible from the game camera
          const nx = x + f.n[0];
          const ny = y + f.n[1];
          const nz = z + f.n[2];
          if (solid(nx, ny, nz)) continue;
          const tile = f.kind === 'top' ? faces.top : faces.side;
          const [u0, v0, u1, v1] = tileUV(tile);
          const base = b.vertexCount;
          const ao: number[] = [];
          for (let c = 0; c < 4; c++) {
            const cu = c === 1 || c === 2 ? 1 : 0;
            const cv = c >= 2 ? 1 : 0;
            const lx = f.o[0] + f.u[0] * cu + f.v[0] * cv;
            const ly = f.o[1] + f.u[1] * cu + f.v[1] * cv;
            const lz = f.o[2] + f.u[2] * cu + f.v[2] * cv;
            const px = x + lx;
            const py = y + ly;
            const pz = z + lz;
            b.pos.push(px, py, pz);
            b.nrm.push(f.n[0] * 127, f.n[1] * 127, f.n[2] * 127);
            // UVs from world-aligned local coords so textures stay upright
            let tu: number;
            let tv: number;
            if (f.n[0] !== 0) {
              tu = f.n[0] > 0 ? 1 - lz : lz;
              tv = ly;
            } else if (f.n[2] !== 0) {
              tu = f.n[2] > 0 ? lx : 1 - lx;
              tv = ly;
            } else {
              tu = lx;
              tv = 1 - lz;
            }
            b.uv.push(u0 + (u1 - u0) * tu, v0 + (v1 - v0) * tv);
            // Ambient occlusion
            const su = cu ? 1 : -1;
            const sv = cv ? 1 : -1;
            const s1 = solid(nx + f.u[0] * su, ny + f.u[1] * su, nz + f.u[2] * su);
            const s2 = solid(nx + f.v[0] * sv, ny + f.v[1] * sv, nz + f.v[2] * sv);
            const cn = solid(
              nx + f.u[0] * su + f.v[0] * sv,
              ny + f.u[1] * su + f.v[1] * sv,
              nz + f.u[2] * su + f.v[2] * sv,
            );
            const a = s1 && s2 ? 0 : 3 - (s1 + s2 + cn);
            ao.push(a);
            const shadeK = f.kind === 'side' ? (f.n[0] !== 0 ? 0.86 : 0.93) : 1;
            const cval = Math.round(AO_LEVELS[a] * shadeK * 255);
            b.col.push(cval, cval, cval);
            pushLight(b, lights, px + f.n[0] * 0.5, py + f.n[1] * 0.5, pz + f.n[2] * 0.5, emissive, glow);
          }
          if (ao[0] + ao[2] < ao[1] + ao[3]) {
            b.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
          } else {
            b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
          }
        }
      }
  return { solid: solidB.build(), split: splitB.build() };
}

/** Crossed-quad sprite geometry (flowers, grass) plus flat decals. */
export function buildSpriteGeometry(
  sprites: { x: number; z: number; tile: number; flat?: number }[],
  lights: LightField | null,
): THREE.BufferGeometry | null {
  const b = new GeoBuilder();
  for (const s of sprites) {
    const [u0, v0, u1, v1] = tileUV(s.tile);
    if (s.flat !== undefined) {
      const y = s.flat;
      const base = b.vertexCount;
      const corners = [
        [-0.5, -0.5, u0, v0],
        [0.5, -0.5, u1, v0],
        [0.5, 0.5, u1, v1],
        [-0.5, 0.5, u0, v1],
      ];
      for (const [dx, dz, u, v] of corners) {
        b.pos.push(s.x + dx, y, s.z - dz);
        b.nrm.push(0, 127, 0);
        b.uv.push(u, v);
        b.col.push(255, 255, 255);
        pushLight(b, lights, s.x, y + 0.5, s.z, 0);
      }
      b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      continue;
    }
    const sz = 0.42;
    for (const ang of [Math.PI / 4, -Math.PI / 4]) {
      const cx = Math.cos(ang) * sz;
      const cz = Math.sin(ang) * sz;
      const base = b.vertexCount;
      const pts = [
        [-cx, 0, -cz, u0, v0],
        [cx, 0, cz, u1, v0],
        [cx, 0.85, cz, u1, v1],
        [-cx, 0.85, -cz, u0, v1],
      ];
      for (const [dx, dy, dz, u, v] of pts) {
        b.pos.push(s.x + dx, dy, s.z + dz);
        b.nrm.push(0, 127, 0);
        b.uv.push(u, v);
        b.col.push(255, 255, 255);
        pushLight(b, lights, s.x, 0.6, s.z, 0);
      }
      b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  return b.build();
}

export const terrainUniforms = {
  uPlayer: { value: new THREE.Vector3() },
  uCam: { value: new THREE.Vector3() },
  uCutR: { value: 2.8 },
  /**
   * The roof fade: inside this rectangle
   * (x0, z0, x1, z1 in world units; empty when x0 > x1) cut-away terrain
   * above `uRoofY` dithers away by `uRoofFade` (0 shown, 1 gone): the roof and
   * upper floors of the building the hero stands in.
   */
  uRoof: { value: new THREE.Vector4(1, 1, 0, 0) },
  uRoofY: { value: 3 },
  uRoofFade: { value: 0 },
  /** The city's night: glowing faces (`aLight.a`) add this much of their own colour. 0 everywhere else. */
  uNight: { value: 0 },
  /** Wet streets: how wet the ground is (0 dry; never on the Performance preset), and the neon it mirrors. */
  uWet: { value: 0 },
  uSheen: { value: new THREE.Color(0x40a0ff) },
  uTime: { value: 0 },
};

/**
 * Lambert material that adds baked light (aLight attribute) and dithers away
 * terrain between the camera and the hero so they are never hidden.
 */
export function makeTerrainMaterial(
  map: THREE.Texture,
  opts: { alphaTest?: number; side?: THREE.Side; cutaway?: boolean } = {},
): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({
    map,
    vertexColors: true,
    alphaTest: opts.alphaTest ?? 0,
    side: opts.side ?? THREE.FrontSide,
  });
  const cut = opts.cutaway !== false;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPlayer = terrainUniforms.uPlayer;
    shader.uniforms.uCam = terrainUniforms.uCam;
    shader.uniforms.uCutR = terrainUniforms.uCutR;
    shader.uniforms.uRoof = terrainUniforms.uRoof;
    shader.uniforms.uRoofY = terrainUniforms.uRoofY;
    shader.uniforms.uRoofFade = terrainUniforms.uRoofFade;
    shader.uniforms.uNight = terrainUniforms.uNight;
    shader.uniforms.uWet = terrainUniforms.uWet;
    shader.uniforms.uSheen = terrainUniforms.uSheen;
    shader.uniforms.uTime = terrainUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 aLight;\nvarying vec3 vLight;\nvarying float vGlow;\nvarying vec3 vWPos;',
      )
      .replace(
        '#include <fog_vertex>',
        '#include <fog_vertex>\nvLight = aLight.rgb * 2.0;\nvGlow = aLight.a;\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vLight;
varying float vGlow;
varying vec3 vWPos;
uniform float uNight;
uniform float uWet;
uniform vec3 uSheen;
uniform float uTime;
uniform vec3 uPlayer;
uniform vec3 uCam;
uniform float uCutR;
uniform vec4 uRoof;
uniform float uRoofY;
uniform float uRoofFade;
float bayer4(vec2 p) {
  int i = int(p.x) + int(p.y) * 4;
  float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
  return (m[i] + 0.5) / 16.0;
}`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        cut
          ? `#include <clipping_planes_fragment>
if (vWPos.y > 0.3) {
  vec3 seg = uPlayer - uCam;
  float t = clamp(dot(vWPos - uCam, seg) / dot(seg, seg), 0.0, 1.0);
  if (t < 0.985) {
    float d = length(vWPos - (uCam + seg * t));
    float fade = 1.0 - smoothstep(uCutR * 0.5, uCutR, d);
    fade *= smoothstep(0.3, 1.2, vWPos.y);
    if (fade > bayer4(mod(floor(gl_FragCoord.xy), 4.0))) discard;
  }
  if (uRoofFade > 0.0 && vWPos.y > uRoofY && vWPos.x > uRoof.x && vWPos.x < uRoof.z && vWPos.z > uRoof.y && vWPos.z < uRoof.w && uRoofFade > bayer4(mod(floor(gl_FragCoord.xy), 4.0))) discard;
}`
          : '#include <clipping_planes_fragment>',
      )
      .replace(
        '#include <opaque_fragment>',
        `outgoingLight += diffuseColor.rgb * vLight;
// night glow (blocks.ts nightGlow): up to 0.5 in the face's own colour, above it in warm room light
if (vGlow > 0.0) outgoingLight += (vGlow > 0.5 ? mix(diffuseColor.rgb, vec3(1.0, 0.8, 0.5), 0.8) * (vGlow - 0.5) : diffuseColor.rgb * vGlow) * 2.0 * uNight;
if (uWet > 0.0 && abs(vWPos.y) < 0.02) {
  // wet ground: darker, with puddles here and there that catch the neon and shimmer
  float pud = step(0.72, fract(sin(dot(floor(vWPos.xz), vec2(12.9898, 78.233))) * 43758.5453));
  float shim = 0.5 + 0.5 * sin(uTime * 2.0 + vWPos.x * 1.7 + vWPos.z * 2.3);
  outgoingLight = outgoingLight * (1.0 - 0.3 * uWet) + uSheen * uWet * (0.005 + 0.035 * pud * shim);
}
#include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => (cut ? 'terrain-cut' : 'terrain');
  return mat;
}
