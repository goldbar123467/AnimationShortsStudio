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

/** The model as a group of meshes, one a color; built once a model, its geometry shared by every copy. */
export function model(data: ModelData, o: { shadows?: boolean; glow?: number } = {}): THREE.Group {
  const g = new THREE.Group();
  for (const part of data.parts) {
    let geo = geometry.get(part);
    if (!geo) {
      geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(part.p, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(part.n, 3));
      geo.computeBoundingSphere();
      geometry.set(part, geo);
    }
    const e = (part.emissive ?? 0) * (o.glow ?? 1);
    const see = (part.opacity ?? 1) < 1;
    const mat = new THREE.MeshLambertMaterial({ color: part.color, emissive: e > 0 ? part.color : '#000000', emissiveIntensity: e, transparent: see, opacity: part.opacity ?? 1, depthWrite: !see });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = (o.shadows ?? true) && !see && e < 0.5;
    mesh.receiveShadow = !see;
    // a glowing part is a light, not a surface to bump into (the clips check passes over it)
    if (e >= 0.5) mesh.userData.glow = true;
    g.add(mesh);
  }
  return g;
}
