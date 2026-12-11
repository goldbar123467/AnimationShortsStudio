import * as THREE from 'three';

/**
 * The mission scenes' own props, each a few boxes in one or two meshes, its change a call the
 * scene's `animate` makes.
 */

/** A clutch of spider eggs in the mud (Fenwood): pale, spotted; `hatch(k)` splits the front one open (0 shut, 1 open). */
export function eggs(): THREE.Object3D {
  const g = new THREE.Group();
  const shell = new THREE.MeshLambertMaterial({ color: '#e8e2cc', emissive: '#3a3428', emissiveIntensity: 0.4 });
  const spot = new THREE.MeshLambertMaterial({ color: '#6a5a4a' });
  for (const [x, z, s] of [[-0.5, 0.2, 0.55], [0.3, -0.3, 0.6], [0.6, 0.5, 0.45], [-0.2, -0.7, 0.5], [0.9, -0.4, 0.4]] as const) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(s, s * 1.2, s), shell);
    e.position.set(x, s * 0.6, z);
    const d = new THREE.Mesh(new THREE.BoxGeometry(s * 0.2, s * 0.2, 0.02), spot);
    d.position.set(x + s * 0.1, s * 0.8, z + s / 2 + 0.01);
    g.add(e, d);
  }
  // the front egg, in two halves that part as it hatches
  const low = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.6), shell);
  low.position.set(0, 0.2, 0.9);
  const lid = new THREE.Group();
  lid.position.set(0, 0.4, 0.6);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 0.6), shell);
  top.position.set(0, 0.17, 0.3);
  lid.add(top);
  g.add(low, lid);
  g.userData.hatch = (k: number) => {
    const u = Math.max(0, Math.min(1, k));
    lid.rotation.x = -1.6 * u;
  };
  return g;
}

/** Sheets of web strung between two points (Fenwood's trunks), a few strands across them; `sway(t)` breathes them. */
export function webBetween(a: { x: number; z: number }, b: { x: number; z: number }, low: number, high: number): THREE.Object3D {
  const g = new THREE.Group();
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(len, high - low), new THREE.MeshBasicMaterial({ color: '#f0f0f4', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
  sheet.position.y = (low + high) / 2;
  g.add(sheet);
  const strand = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 });
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(len * 1.02, 0.03, 0.03), strand);
    s.position.y = low + ((i + 0.5) / 5) * (high - low);
    s.rotation.z = (i % 2 ? 1 : -1) * Math.atan2(high - low, len) * 0.8;
    g.add(s);
  }
  g.position.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
  g.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
  return g;
}

/** An ore cart (Emberdeep, the Sun Court's mines): planks on iron wheels, heaped with ore that glows in `glow`; its wheels knock as it rolls. */
export function oreCart(glow = '#ff6a18', rock = '#4a2a1a'): THREE.Object3D {
  const g = new THREE.Group();
  g.userData.sounds = { roll: 'knock' };
  const plank = new THREE.MeshLambertMaterial({ color: '#5a3e26' });
  const iron = new THREE.MeshLambertMaterial({ color: '#2e3036' });
  const ore = new THREE.MeshLambertMaterial({ color: rock, emissive: glow, emissiveIntensity: 0.9 });
  const add = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    g.add(b);
  };
  add(1.3, 0.6, 0.95, plank, 0, 0.6, 0);
  for (const [x, z, s] of [[-0.3, -0.15, 0.4], [0.2, 0.1, 0.45], [0.35, -0.2, 0.3], [-0.1, 0.2, 0.32]] as const) add(s, s * 0.7, s, ore, x, 0.95 + s * 0.2, z);
  for (const [x, z] of [[-0.42, -0.5], [0.42, -0.5], [-0.42, 0.5], [0.42, 0.5]] as const) add(0.36, 0.36, 0.1, iron, x, 0.2, z);
  return g;
}


/**
 * A heap of bones (Cinder Pass): pale bones every way in a mound; `stir(t, k)` sets them shivering (k 0–1), `glow(v)`
 * lights their marrow ember-red, `sink(k)` takes the heap down as the Colossus stands up out of it (0 whole, 1 gone).
 */
export function bonePile(): THREE.Object3D {
  const g = new THREE.Group();
  const n = 96;
  const mat = new THREE.MeshLambertMaterial({ color: '#ece6d8', emissive: '#ff3a00', emissiveIntensity: 0 });
  const bones = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.14, 1), mat, n);
  // each bone's two knuckled ends, so the heap reads as bones and not sticks
  const knobs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.24, 0.2), mat, n * 2);
  const rest: { p: THREE.Vector3; r: THREE.Euler; s: number }[] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 2.6;
    const h = Math.max(0.1, (1 - r / 2.8) * 2.2 * (0.6 + rnd() * 0.4));
    rest.push({ p: new THREE.Vector3(Math.cos(a) * r, h * rnd(), Math.sin(a) * r), r: new THREE.Euler(rnd() * 3, rnd() * 3, rnd() * 3), s: 0.6 + rnd() * 0.8 });
  }
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const place = (t: number, k: number) => {
    rest.forEach((b, i) => {
      const e = new THREE.Euler(b.r.x + Math.sin(t * 13 + i) * 0.12 * k, b.r.y, b.r.z + Math.cos(t * 11 + i * 1.7) * 0.12 * k);
      q.setFromEuler(e);
      const at = new THREE.Vector3(b.p.x, b.p.y + Math.abs(Math.sin(t * 9 + i * 2.1)) * 0.08 * k, b.p.z);
      m.compose(at, q, new THREE.Vector3(1, 1, b.s));
      bones.setMatrixAt(i, m);
      for (const end of [-1, 1]) {
        m.compose(at.clone().add(new THREE.Vector3(0, 0, end * 0.5 * b.s).applyQuaternion(q)), q, one);
        knobs.setMatrixAt(i * 2 + (end > 0 ? 1 : 0), m);
      }
    });
    bones.instanceMatrix.needsUpdate = true;
    knobs.instanceMatrix.needsUpdate = true;
  };
  place(0, 0);
  g.add(bones, knobs);
  g.userData.stir = (t: number, k: number) => place(t, Math.max(0, Math.min(1, k)));
  g.userData.glow = (v: number) => (mat.emissiveIntensity = Math.max(0, v) * 1.3);
  g.userData.sink = (k: number) => {
    const u = Math.max(0, Math.min(1, k));
    g.scale.set(1 + u * 0.3, Math.max(0.05, 1 - u * 0.9), 1 + u * 0.3);
  };
  return g;
}

/**
 * A strike from orbit (the Star Siege's scenes): a column of light from far overhead to the ground and a ring running
 * out at its foot; `fire(k)` with k the seconds since it struck (dark before and after).
 */
export function orbitalStrike(color = '#ff5a3a'): THREE.Object3D {
  const g = new THREE.Group();
  const add = (c: string, o: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const coreMat = add('#fff4e8', 0.8);
  const haloMat = add(color, 0.45);
  const column = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 120, 8, 1, true), coreMat);
  const halo = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 120, 10, 1, true), haloMat);
  core.position.y = halo.position.y = 60;
  column.add(core, halo);
  const ringMat = add(color, 0.7);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 6, 40), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.3;
  g.add(column, ring);
  g.userData.fire = (k: number) => {
    column.visible = k > 0 && k < 0.7;
    const w = k < 0.1 ? k / 0.1 : Math.max(0, 1 - (k - 0.1) / 0.6);
    column.scale.set(Math.max(0.01, w), 1, Math.max(0.01, w));
    ring.visible = k > 0 && k < 1.4;
    ring.scale.setScalar(1 + Math.min(1, k / 1.2) * 9);
    ringMat.opacity = 0.7 * Math.max(0, 1 - k / 1.4);
  };
  return g;
}
