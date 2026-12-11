import * as THREE from 'three';
import { B } from '../world/blocks';
import { getAtlas } from '../world/textures';
import { LightField, VoxelGrid, Y_MIN, makeTerrainMaterial, meshRegion, type LightSource } from '../world/Voxel';
import { Rng } from '../util/rng';

/**
 * The story scenes' set kit: ground and cliffs in the
 * game's own blocks and atlas, voxel trees, sky domes, stars, a cloud sea,
 * lights, and instanced boxes for everything else. Every set is built from
 * these, so the scenes look like the game they introduce.
 */

/** One instanced mesh of unit boxes, added box by box, then built. */
export class Boxes {
  private readonly m: THREE.Matrix4[] = [];
  private readonly c: THREE.Color[] = [];
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  get count(): number {
    return this.m.length;
  }
  add(x: number, y: number, z: number, w: number, h: number, d: number, c: THREE.Color, ry = 0, rx = 0, rz = 0): void {
    this.q.setFromEuler(this.e.set(rx, ry, rz));
    this.m.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), this.q.clone(), new THREE.Vector3(w, h, d)));
    this.c.push(c);
  }
  build(mat: THREE.Material, shadows: boolean): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, Math.max(1, this.m.length));
    this.m.forEach((m, i) => mesh.setMatrixAt(i, m));
    this.c.forEach((c, i) => mesh.setColorAt(i, c));
    mesh.count = this.m.length;
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    return mesh;
  }
}

/** A Court's color (the elves' death bursts' and banners'): Thorn green, else its element's. */
export function courtColor(court: 'thorn' | 'mire' | 'ember' | 'sun' | 'high'): string {
  return { thorn: '#8ad84a', mire: '#8ad8ff', ember: '#ff8a3a', sun: '#ffe84a', high: '#c080ff' }[court];
}

let terrainMat: THREE.MeshLambertMaterial | null = null;
/** The block material over the texture atlas, shared by every set (never disposed: the atlas is shared too). */
export function blockMaterial(): THREE.MeshLambertMaterial {
  terrainMat ??= makeTerrainMaterial(getAtlas(), { cutaway: false });
  return terrainMat;
}

/**
 * A block world `w` × `d` columns, centered on the origin: fill it, then
 * `mesh()` builds its geometry and `heightAt` is the top of the highest block
 * at a world (x, z), where an actor stands.
 */
export class BlockWorld {
  readonly grid: VoxelGrid;
  readonly lights = new LightField();
  constructor(
    readonly w: number,
    readonly d: number,
    layers = 40,
  ) {
    this.grid = new VoxelGrid(w, d, layers);
  }
  /** World (x, z) to a column. */
  col(x: number, z: number): [number, number] {
    return [Math.floor(x + this.w / 2), Math.floor(z + this.d / 2)];
  }
  set(x: number, y: number, z: number, b: number): void {
    this.grid.set(x, y, z, b);
  }
  /** A column from `Y_MIN` (or `from`) up to `top`, the top block `block`, then `under`, then `deep`. */
  column(cx: number, cz: number, top: number, block: number, under: number = B.DIRT, deep: number = B.STONE, from = Y_MIN): void {
    for (let y = from; y <= top; y++) this.grid.set(cx, y, cz, y === top ? block : y >= top - 2 ? under : deep);
  }
  light(l: LightSource): void {
    this.lights.add(l);
  }
  /** The ground under (x, z): the first open block up from the bottom, so a tree's crown or an arch overhead never lifts an actor onto it. */
  heightAt(x: number, z: number): number {
    const [cx, cz] = this.col(x, z);
    if (!this.grid.get(cx, Y_MIN, cz)) return 0;
    for (let y = Y_MIN + 1; y < Y_MIN + this.grid.layers; y++) if (!this.grid.get(cx, y, cz)) return y;
    return Y_MIN + this.grid.layers;
  }
  mesh(): THREE.Mesh {
    const geo = meshRegion(this.grid, 0, 0, this.w, this.d, this.lights) ?? new THREE.BufferGeometry();
    const m = new THREE.Mesh(geo, blockMaterial());
    m.position.set(-this.w / 2, 0, -this.d / 2);
    m.receiveShadow = true;
    m.castShadow = true;
    return m;
  }
}

/** An oak of blocks: a trunk and a rounded crown of leaves (`dark` for the deep woods). */
export function voxTree(world: BlockWorld, cx: number, base: number, cz: number, height: number, leaves: number = B.LEAVES, log: number = B.LOG): void {
  for (let y = base; y < base + height; y++) world.set(cx, y, cz, log);
  const top = base + height;
  for (let dy = -2; dy <= 1; dy++) {
    const r = dy === 1 ? 1 : dy === -2 ? 1.6 : 2.4;
    for (let dx = -3; dx <= 3; dx++)
      for (let dz = -3; dz <= 3; dz++) {
        if (Math.hypot(dx, dz) > r) continue;
        if (dx === 0 && dz === 0 && dy < 1) continue;
        if (!world.grid.get(cx + dx, top + dy, cz + dz)) world.set(cx + dx, top + dy, cz + dz, leaves);
      }
  }
}

/** A sky dome graded from `top` overhead through `mid` to `low` at the horizon (and below it). */
export function gradientSky(top: THREE.ColorRepresentation, mid: THREE.ColorRepresentation, low: THREE.ColorRepresentation, radius = 300): THREE.Mesh {
  const geo = new THREE.SphereGeometry(radius, 32, 16);
  const cols: number[] = [];
  const T = new THREE.Color(top);
  const M = new THREE.Color(mid);
  const L = new THREE.Color(low);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / radius;
    const c = y > 0.25 ? M.clone().lerp(T, Math.min(1, (y - 0.25) / 0.6)) : L.clone().lerp(M, Math.max(0, y + 0.05) / 0.3);
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const sky = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.renderOrder = -10;
  return sky;
}

/** Stars on the upper sky, `n` of them, from a fixed seed (the same sky every playing). */
export function stars(n: number, radius = 280, seed = 77, opacity = 0.85): THREE.Points {
  const rng = new Rng(seed);
  const pts: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = rng.next() * Math.PI * 2;
    const y = 0.12 + rng.next() * 0.88;
    const r = Math.sqrt(1 - y * y);
    pts.push(Math.cos(a) * r * radius, y * radius, Math.sin(a) * r * radius);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ color: '#e6ecff', size: 1.5, sizeAttenuation: false, fog: false, transparent: true, opacity, depthWrite: false }));
}

/** A flat sea of cloud below the islands: puffs of boxes in one mesh; its material tints for a darkening sky. */
export function cloudSea(y: number, extent: number, seed = 5, color: THREE.ColorRepresentation = '#f4f8ff'): THREE.InstancedMesh {
  const rng = new Rng(seed);
  const b = new Boxes();
  const c = new THREE.Color('#ffffff');
  const shade = new THREE.Color('#dde6f2');
  for (let i = 0; i < 260; i++) {
    const x = (rng.next() - 0.5) * extent * 2;
    const z = (rng.next() - 0.5) * extent * 2;
    const s = 8 + rng.next() * 18;
    b.add(x, y + rng.next() * 3, z, s, 2 + rng.next() * 3, s * (0.6 + rng.next() * 0.6), rng.chance(0.4) ? shade : c, rng.next() * Math.PI);
  }
  const mesh = b.build(new THREE.MeshLambertMaterial({ color, emissive: '#5a6a80', emissiveIntensity: 0.35 }), false);
  mesh.receiveShadow = false;
  return mesh;
}

/** A set's light: a sky and ground fill, a sun (casting shadows in high detail) and a rim from behind. */
export function setLights(group: THREE.Object3D, o: { sky: string; ground: string; fill: number; sun: string; sunI: number; sunAt: [number, number, number]; target?: [number, number, number]; rim?: string; rimI?: number; shadows: boolean; shadowBox?: number }): THREE.DirectionalLight {
  group.add(new THREE.HemisphereLight(o.sky, o.ground, o.fill));
  const sun = new THREE.DirectionalLight(o.sun, o.sunI);
  sun.position.set(...o.sunAt);
  sun.target.position.set(...(o.target ?? [0, 0, 0]));
  if (o.shadows) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const s = o.shadowBox ?? 40;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 260 });
    sun.shadow.bias = -0.0006;
  }
  group.add(sun, sun.target);
  if (o.rim) {
    const rim = new THREE.DirectionalLight(o.rim, o.rimI ?? 0.6);
    rim.position.set(-o.sunAt[0], o.sunAt[1] * 0.6, -o.sunAt[2]);
    group.add(rim);
  }
  return sun;
}

/** Free a set's geometry and materials, but never the shared block material. */
export function disposeSet(group: THREE.Object3D): void {
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const x of mats) if (x !== terrainMat) x.dispose();
  });
}

/** A radial glow painted in code, white at its heart and gone at its edge: a sun's glare on a sprite. */
export function glowTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

