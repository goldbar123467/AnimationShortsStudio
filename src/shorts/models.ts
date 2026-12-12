import * as THREE from 'three';

/**
 * A model made in Blender (scripts/model.ts, scripts/blender/studio.py): triangles grouped by color, already in the
 * Studio's axes, imported as JSON and built here at once, so a prop or a set can use it like any box. Glowing parts
 * keep their glow (`emissive`), see-through ones their opacity.
 */
export interface ModelPart {
  color: string;
  /** How much it glows in its own color (0 none). */
  emissive?: number;
  opacity?: number;
  /** Positions and normals, three numbers a corner, three corners a triangle. */
  p: number[];
  n: number[];
}

export interface ModelData {
  parts: ModelPart[];
}

const geometry = new WeakMap<ModelPart, THREE.BufferGeometry>();
const pieceGeometry = new WeakMap<ModelPart, THREE.BufferGeometry[]>();

function build(p: number[], n: number[]): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  geo.computeBoundingSphere();
  return geo;
}

/** A part's triangles split into the pieces that touch nowhere (a chair's seat, its arms, its back), each its own geometry. */
function pieces(part: ModelPart): THREE.BufferGeometry[] {
  const tris = part.p.length / 9;
  const id = new Map<string, number>();
  const up: number[] = [];
  const root = (i: number): number => {
    while (up[i] !== i) i = up[i] = up[up[i]];
    return i;
  };
  const corner = (k: number) => {
    const key = `${part.p[k].toFixed(3)},${part.p[k + 1].toFixed(3)},${part.p[k + 2].toFixed(3)}`;
    let i = id.get(key);
    if (i === undefined) {
      i = up.length;
      up.push(i);
      id.set(key, i);
    }
    return i;
  };
  const first: number[] = [];
  for (let t = 0; t < tris; t++) {
    const [a, b, c] = [0, 3, 6].map((o) => corner(t * 9 + o));
    up[root(b)] = root(a);
    up[root(c)] = root(a);
    first.push(a);
  }
  const groups = new Map<number, { p: number[]; n: number[] }>();
  for (let t = 0; t < tris; t++) {
    const r = root(first[t]);
    let g = groups.get(r);
    if (!g) groups.set(r, (g = { p: [], n: [] }));
    for (let k = t * 9; k < t * 9 + 9; k++) {
      g.p.push(part.p[k]);
      g.n.push(part.n[k]);
    }
  }
  return [...groups.values()].map((g) => build(g.p, g.n));
}

/**
 * The model as a group of meshes, one a color; built once a model, its geometry shared by every copy. With `pieces`,
 * a color's separate pieces are separate meshes: what someone sits in or stands among (a chair, a fence), so the
 * clips check measures each piece and not one box round the lot.
 */
export function model(data: ModelData, o: { shadows?: boolean; glow?: number; pieces?: boolean } = {}): THREE.Group {
  const g = new THREE.Group();
  for (const part of data.parts) {
    let geos: THREE.BufferGeometry[];
    if (o.pieces) {
      geos = pieceGeometry.get(part) ?? pieces(part);
      pieceGeometry.set(part, geos);
    } else {
      const one = geometry.get(part) ?? build(part.p, part.n);
      geometry.set(part, one);
      geos = [one];
    }
    const e = (part.emissive ?? 0) * (o.glow ?? 1);
    const see = (part.opacity ?? 1) < 1;
    const mat = new THREE.MeshLambertMaterial({ color: part.color, emissive: e > 0 ? part.color : '#000000', emissiveIntensity: e, transparent: see, opacity: part.opacity ?? 1, depthWrite: !see });
    for (const geo of geos) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = (o.shadows ?? true) && !see && e < 0.5;
      mesh.receiveShadow = !see;
      // a glowing part is a light, not a surface to bump into (the clips check passes over it)
      if (e >= 0.5) mesh.userData.glow = true;
      g.add(mesh);
    }
  }
  return g;
}
