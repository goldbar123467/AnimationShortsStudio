import * as THREE from 'three';
import type { CharModel } from './Model';

/**
 * A monster drawn in one draw call. Builders make a model out of many boxes
 * (a humanoid is about ten, and a head with a face is six more, one per
 * material), and in a fight those boxes were most of the frame's draw calls.
 * `bakeModel` copies every plain box into one skinned mesh: each box keeps
 * its own node in the tree as the bone that moves it, so every animation,
 * pose and `visible` flag still works, and the boxes themselves move to a
 * layer no camera draws. Colors, glows and the face's pixels go into the
 * vertices; the grain and an elf's painted skin are the two textures. Flashes,
 * tints and fades still reach it through the model's material list.
 *
 * Boxes that don't fit stay as they are: see-through ones, the element-colored
 * parts that recolor (`elementParts`) and anything with another texture.
 */

/** The layer the baked boxes move to: the scene's cameras only draw layer 0. */
export const BAKED_LAYER = 31;

/**
 * Every bone's matrix is its node's world matrix. A node hidden anywhere up to
 * the model's root hides its boxes, and so does one taken off the model (a
 * swapped weapon's old pieces, until the model is baked again).
 */
class PartSkeleton extends THREE.Skeleton {
  constructor(
    bones: THREE.Object3D[],
    private readonly chains: THREE.Object3D[][],
    private readonly root: THREE.Object3D,
  ) {
    super(
      bones as THREE.Bone[],
      bones.map(() => new THREE.Matrix4()),
    );
  }

  override update(): void {
    const out = this.boneMatrices!;
    for (let i = 0; i < this.bones.length; i++) {
      let shown = true;
      const chain = this.chains[i];
      for (let j = 0; j < chain.length; j++)
        if (!chain[j].visible || chain[j].parent !== (j + 1 < chain.length ? chain[j + 1] : this.root)) {
          shown = false;
          break;
        }
      if (shown) this.bones[i].matrixWorld.toArray(out, i * 16);
      else out.fill(0, i * 16, i * 16 + 16);
    }
    if (this.boneTexture) this.boneTexture.needsUpdate = true;
  }
}

/** Which texture a vertex samples: the grain, the painted skin, or none (a face's pixels carry their own color). */
const GRAIN = 0;
const SKIN = 1;
const PLAIN = 2;

interface Out {
  pos: number[];
  nrm: number[];
  uv: number[];
  col: number[];
  glow: number[];
  tex: number[];
  bone: number[];
}

/** The 8×8 face textures' pixels, read once. */
const pixelCache = new WeakMap<THREE.Texture, Uint8ClampedArray>();
function pixels(t: THREE.Texture): Uint8ClampedArray | null {
  let p = pixelCache.get(t);
  if (p) return p;
  const c = t.image as HTMLCanvasElement | undefined;
  const ctx = c?.getContext?.('2d');
  if (!c || !ctx) return null;
  p = ctx.getImageData(0, 0, c.width, c.height).data;
  pixelCache.set(t, p);
  return p;
}

function texKind(map: THREE.Texture | null, grain: THREE.Texture, skin: THREE.Texture | null): number {
  if (!map) return PLAIN;
  if (map === grain) return GRAIN;
  if (skin && map === skin) return SKIN;
  return -1;
}

function bakeable(mat: THREE.Material, grain: THREE.Texture, skin: THREE.Texture | null, box: boolean): boolean {
  const m = mat as THREE.MeshLambertMaterial;
  if (!m.isMeshLambertMaterial || !m.visible || m.transparent || m.opacity < 1 || m.side !== THREE.FrontSide || m.alphaTest > 0 || m.emissiveMap) return false;
  if (texKind(m.map, grain, skin) >= 0) return true;
  // a face: drawn pixel by pixel on its box side
  return box && !!m.map?.userData.pixels && !!pixels(m.map);
}

/** Bake the model's plain boxes into one skinned mesh on its root. Returns it, or null when nothing was worth baking. */
export function bakeModel(m: CharModel, grain: THREE.Texture): THREE.SkinnedMesh | null {
  m.root.updateMatrixWorld(true);
  const skin = m.skin;
  const parts = new Set<THREE.Object3D>(m.elementParts);
  const meshes: THREE.Mesh[] = [];
  m.root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh || (mesh as THREE.InstancedMesh).isInstancedMesh) return;
    // only what the game's camera draws (layer 0); the hero's see-through pass adds layer 1
    if (parts.has(mesh) || !(mesh.layers.mask & 1) || mesh.layers.mask >>> BAKED_LAYER) return;
    const g = mesh.geometry;
    if (!g.attributes.position || !g.attributes.normal || !g.attributes.uv) return;
    const box = (g as THREE.BoxGeometry).type === 'BoxGeometry';
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (mats.every((x) => bakeable(x, grain, skin, box))) meshes.push(mesh);
  });
  // one box saves nothing
  if (meshes.length < 2) return null;

  const out: Out = { pos: [], nrm: [], uv: [], col: [], glow: [], tex: [], bone: [] };
  const rootInv = m.root.matrixWorld.clone().invert();
  const bounds = new THREE.Box3();
  const v = new THREE.Vector3();
  const chains: THREE.Object3D[][] = [];
  const used = new Set<THREE.Material>();
  meshes.forEach((mesh, bone) => {
    const chain: THREE.Object3D[] = [];
    for (let o: THREE.Object3D | null = mesh; o && o !== m.root; o = o.parent) chain.push(o);
    chains.push(chain);
    const before = out.pos.length;
    emitMesh(out, mesh, bone, grain, skin);
    const toRoot = new THREE.Matrix4().multiplyMatrices(rootInv, mesh.matrixWorld);
    for (let i = before; i < out.pos.length; i += 3) bounds.expandByPoint(v.set(out.pos[i], out.pos[i + 1], out.pos[i + 2]).applyMatrix4(toRoot));
    for (const x of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) used.add(x);
    mesh.userData.layers = mesh.layers.mask;
    mesh.layers.set(BAKED_LAYER);
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(out.nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3));
  geo.setAttribute('glow', new THREE.Float32BufferAttribute(out.glow, 4));
  geo.setAttribute('bakeTex', new THREE.Float32BufferAttribute(out.tex, 1));
  const n = out.bone.length;
  const index = new Uint16Array(n * 4);
  const weight = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    index[i * 4] = out.bone[i];
    weight[i * 4] = 1;
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));

  // the baked boxes' own materials leave the list that flashes, tints and fades walk
  const keep = new Set<THREE.Material>();
  m.root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && mesh.layers.mask & 1) for (const x of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) keep.add(x);
  });
  m.mats = m.mats.filter((x) => !used.has(x) || keep.has(x));
  const mat = m.mat('#ffffff', { map: grain });
  mat.vertexColors = true;
  bakedShader(mat, m.pulse, skin ?? grain);

  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.castShadow = true;
  mesh.userData.gear = true;
  mesh.bind(new PartSkeleton(meshes, chains, m.root), new THREE.Matrix4());
  // drawn by whatever draws the model (the hero's see-through pass sets layer 1 on its root)
  mesh.layers.mask = m.root.layers.mask | 1;
  // bounds in the root's space, with room for the swings and slams that reach past the rest pose
  const sphere = bounds.getBoundingSphere(new THREE.Sphere());
  sphere.radius = sphere.radius * 1.25 + 0.3;
  mesh.boundingSphere = sphere;
  geo.boundingSphere = sphere.clone();
  m.root.add(mesh);
  return mesh;
}

function emitMesh(out: Out, mesh: THREE.Mesh, bone: number, grain: THREE.Texture, skin: THREE.Texture | null): void {
  const g = mesh.geometry;
  const pos = g.attributes.position;
  const nrm = g.attributes.normal;
  const uv = g.attributes.uv;
  const col = g.attributes.color;
  const glow = g.attributes.glow;
  const idx = g.index;
  const count = idx ? idx.count : pos.count;
  const multi = Array.isArray(mesh.material);
  const groups = multi && g.groups.length ? g.groups : [{ start: 0, count, materialIndex: 0 }];
  for (const gr of groups) {
    const mat = (multi ? (mesh.material as THREE.Material[])[gr.materialIndex ?? 0] : mesh.material) as THREE.MeshLambertMaterial;
    const end = Math.min(count, gr.start + gr.count);
    const base = (mat.userData.baseEmissive as THREE.Color | undefined) ?? mat.emissive;
    const kind = texKind(mat.map, grain, skin);
    if (kind < 0) {
      facePixels(out, mesh, gr.start, end, mat, base, bone);
      continue;
    }
    const vc = mat.vertexColors && col;
    for (let k = gr.start; k < end; k++) {
      const i = idx ? idx.getX(k) : k;
      out.pos.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      out.nrm.push(nrm.getX(i), nrm.getY(i), nrm.getZ(i));
      out.uv.push(uv.getX(i), uv.getY(i));
      if (vc) out.col.push(col.getX(i) * mat.color.r, col.getY(i) * mat.color.g, col.getZ(i) * mat.color.b);
      else out.col.push(mat.color.r, mat.color.g, mat.color.b);
      if (glow) out.glow.push(glow.getX(i) + base.r, glow.getY(i) + base.g, glow.getZ(i) + base.b, glow.getW(i));
      else out.glow.push(base.r, base.g, base.b, 0);
      out.tex.push(kind);
      out.bone.push(bone);
    }
  }
}

/** A box side with a face texture, as one colored quad per pixel. */
function facePixels(out: Out, mesh: THREE.Mesh, start: number, end: number, mat: THREE.MeshLambertMaterial, base: THREE.Color, bone: number): void {
  const g = mesh.geometry;
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  const nrm = g.attributes.normal;
  const idx = g.index;
  const map = mat.map!;
  const data = pixels(map)!;
  const w = (map.image as HTMLCanvasElement).width;
  const h = (map.image as HTMLCanvasElement).height;
  // the side's corners by their uv: [u][v]
  const corner: THREE.Vector3[][] = [
    [new THREE.Vector3(), new THREE.Vector3()],
    [new THREE.Vector3(), new THREE.Vector3()],
  ];
  let first = -1;
  for (let k = start; k < end; k++) {
    const i = idx ? idx.getX(k) : k;
    if (first < 0) first = i;
    corner[Math.round(uv.getX(i))][Math.round(uv.getY(i))].set(pos.getX(i), pos.getY(i), pos.getZ(i));
  }
  if (first < 0) return;
  const n = new THREE.Vector3(nrm.getX(first), nrm.getY(first), nrm.getZ(first));
  const at = (u: number, v: number) => {
    const a = corner[0][0].clone().lerp(corner[1][0], u);
    const b = corner[0][1].clone().lerp(corner[1][1], u);
    return a.lerp(b, v);
  };
  const c = new THREE.Color();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  for (let py = 0; py < h; py++)
    for (let px = 0; px < w; px++) {
      const o = (py * w + px) * 4;
      // canvas rows run down, v up (flipY); a pixel the face left empty draws black, as the texture did
      c.setRGB(data[o] / 255, data[o + 1] / 255, data[o + 2] / 255, THREE.SRGBColorSpace).multiply(mat.color);
      const u0 = px / w;
      const u1 = (px + 1) / w;
      const v0 = map.flipY ? 1 - (py + 1) / h : py / h;
      const v1 = map.flipY ? 1 - py / h : (py + 1) / h;
      let quad = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
      // keep the side's winding, so it faces out
      if (e1.subVectors(quad[1], quad[0]).cross(e2.subVectors(quad[2], quad[0])).dot(n) < 0) quad = quad.reverse();
      for (const k of [0, 1, 2, 0, 2, 3]) {
        out.pos.push(quad[k].x, quad[k].y, quad[k].z);
        out.nrm.push(n.x, n.y, n.z);
        out.uv.push(0.5, 0.5);
        out.col.push(c.r, c.g, c.b);
        out.glow.push(base.r, base.g, base.b, 0);
        out.tex.push(PLAIN);
        out.bone.push(bone);
      }
    }
}

/** Undo `bakeModel`: the boxes draw on their own again and the baked mesh is freed (before baking a changed model again). */
export function unbakeModel(m: CharModel, baked: THREE.SkinnedMesh): void {
  for (const bone of baked.skeleton.bones) {
    const mask = bone.userData.layers as number | undefined;
    if (mask !== undefined) bone.layers.mask = mask;
    delete bone.userData.layers;
  }
  baked.parent?.remove(baked);
  baked.geometry.dispose();
  baked.skeleton.dispose();
  m.mats = m.mats.filter((x) => x !== baked.material);
}

/** One program for every baked model (`customProgramCacheKey`): the gear glow, and a second texture for the painted skin. */
function bakedShader(mat: THREE.MeshLambertMaterial, pulse: { value: number }, skin: THREE.Texture): void {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uPulse = pulse;
    sh.uniforms.skinMap = { value: skin };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 glow;\nattribute float bakeTex;\nvarying vec4 vGlow;\nvarying float vBakeTex;')
      .replace('#include <color_vertex>', '#include <color_vertex>\n\tvGlow = glow;\n\tvBakeTex = bakeTex;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vGlow;\nvarying float vBakeTex;\nuniform float uPulse;\nuniform sampler2D skinMap;')
      .replace(
        '#include <map_fragment>',
        [
          '#ifdef USE_MAP',
          '\tvec4 grainTexel = texture2D( map, vMapUv );',
          '\tvec4 skinTexel = texture2D( skinMap, vMapUv );',
          '\tdiffuseColor *= vBakeTex < 0.5 ? grainTexel : ( vBakeTex < 1.5 ? skinTexel : vec4( 1.0 ) );',
          '#endif',
        ].join('\n'),
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += vGlow.rgb * mix(1.0, uPulse, vGlow.a);');
  };
  mat.customProgramCacheKey = () => 'baked';
}
