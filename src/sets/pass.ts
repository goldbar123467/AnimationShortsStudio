import * as THREE from 'three';
import type { CutSet } from '../engine/set';
import { Rng } from '../util/rng';

/**
 * Rimeheart Pass: a frozen pass in the Tundra at
 * dusk, built in code. The pass runs along z between two cliffs; a ruined
 * arch stands behind the middle (−z). Every kind of block is one instanced
 * mesh, so the whole set is a handful of draw calls: the ground and cliffs,
 * stone, pines, ice, the far peaks, the sky, two aurora ribbons, stars and
 * snow. Lights: a cold sky, a low warm sun from the side, and a frost light
 * the cutscene flashes with Frostquake.
 */
export interface Stage {
  group: THREE.Group;
  frost: THREE.PointLight;
  sun: THREE.DirectionalLight;
  /** Advance the snow and the aurora; `focus` is where the snow falls thickest (the camera's target). */
  update(dt: number, t: number, focus: THREE.Vector3): void;
  /** The ground's height at (x, z): actors stand on it. */
  heightAt(x: number, z: number): number;
  dispose(): void;
}

const COL = {
  snow: new THREE.Color('#e6eef8'),
  snowShade: new THREE.Color('#c8d6ea'),
  packed: new THREE.Color('#b6c6dc'),
  rock: new THREE.Color('#4e5a6c'),
  rockDark: new THREE.Color('#3a4454'),
  stone: new THREE.Color('#7d8796'),
  stoneDark: new THREE.Color('#5f6878'),
  pine: new THREE.Color('#1f3a34'),
  pineSnow: new THREE.Color('#dfe9f4'),
  trunk: new THREE.Color('#3a2a22'),
  ice: new THREE.Color('#8fd4f4'),
  peak: new THREE.Color('#2a3448'),
  peakSnow: new THREE.Color('#8a9ab8'),
};

/** One instanced mesh of unit boxes, added box by box, then built. */
class Boxes {
  private readonly m: THREE.Matrix4[] = [];
  private readonly c: THREE.Color[] = [];
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  add(x: number, y: number, z: number, w: number, h: number, d: number, c: THREE.Color, ry = 0, rx = 0, rz = 0): void {
    this.q.setFromEuler(this.e.set(rx, ry, rz));
    this.m.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), this.q.clone(), new THREE.Vector3(w, h, d)));
    this.c.push(c);
  }
  build(mat: THREE.Material, shadows: boolean): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, this.m.length);
    this.m.forEach((m, i) => mesh.setMatrixAt(i, m));
    this.c.forEach((c, i) => mesh.setColorAt(i, c));
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    return mesh;
  }
}

export function buildStage(quality: 'low' | 'high' = 'high'): Stage {
  const group = new THREE.Group();
  const rng = new Rng(4321);
  const lambert = new THREE.MeshLambertMaterial({ color: 0xffffff });

  // ---- the ground and the cliffs: columns of a height field, the pass flat down the middle
  const ground = new Boxes();
  const heights = new Map<string, number>();
  const H = (x: number, z: number): number => {
    const ax = Math.abs(x);
    // the cliffs rise past |x| 8, ragged along z
    const wall = ax > 7.5 ? (ax - 7.5) * 1.6 + Math.sin(z * 0.45 + x) * 0.8 + Math.sin(z * 0.17) * 1.2 : 0;
    const drift = Math.sin(x * 0.7 + z * 0.3) * 0.12 + Math.sin(z * 0.9) * 0.08;
    return Math.max(0, Math.min(9, wall)) + drift * (ax < 7.5 ? 1 : 0);
  };
  for (let x = -20; x <= 20; x++)
    for (let z = -28; z <= 30; z++) {
      const top = Math.round(H(x, z) * 2) / 2;
      heights.set(`${x},${z}`, top);
      const depth = top + 1.5;
      const c = top > 1.5 ? (rng.chance(0.3) ? COL.rockDark : COL.rock) : rng.chance(0.15) ? COL.packed : rng.chance(0.35) ? COL.snowShade : COL.snow;
      ground.add(x, top - depth / 2, z, 1, depth, 1, c);
      // snow caps the cliff steps
      if (top > 1.5) ground.add(x, top + 0.08, z, 1.02, 0.16, 1.02, COL.snow);
    }
  group.add(ground.build(lambert, quality === 'high'));

  // ---- stone: the ruined arch behind the middle, fallen blocks, a few boulders
  const stone = new Boxes();
  const pillar = (x: number, z: number, h: number) => {
    for (let y = 0; y < h; y += 0.8) stone.add(x + (rng.next() - 0.5) * 0.06, y + 0.4, z, 1.1, 0.78, 1.1, rng.chance(0.3) ? COL.stoneDark : COL.stone);
    stone.add(x, h + 0.08, z, 1.16, 0.16, 1.16, COL.snow);
  };
  pillar(-3.4, -4.2, 4.8);
  pillar(3.4, -4.2, 2.4);
  // the arch's span, broken off over the right pillar
  for (let i = 0; i < 4; i++) stone.add(-3.4 + 0.9 + i * 0.95, 5.0 + Math.sin((i + 1) * 0.5) * 0.2, -4.2, 0.95, 0.7, 1.0, i === 3 ? COL.stoneDark : COL.stone);
  stone.add(-0.6, 5.42, -4.2, 3.4, 0.14, 1.04, COL.snow);
  // the fallen pieces of it
  stone.add(2.6, 0.35, -2.6, 1.6, 0.7, 0.9, COL.stoneDark, 0.6);
  stone.add(4.4, 0.3, -1.4, 0.9, 0.6, 0.9, COL.stone, 0.3, 0.2);
  // two more pillar stumps down the pass, and boulders by the walls
  pillar(-5.6, 6.5, 1.6);
  pillar(5.2, 12, 2.4);
  pillar(-4.8, -12, 3.2);
  for (let i = 0; i < 22; i++) {
    const side = rng.chance(0.5) ? -1 : 1;
    const x = side * (5.5 + rng.next() * 2);
    const z = -24 + rng.next() * 50;
    const s = 0.5 + rng.next() * 0.9;
    stone.add(x, s * 0.4, z, s, s * 0.8, s * 1.1, rng.chance(0.5) ? COL.rock : COL.rockDark, rng.next() * 3);
  }
  group.add(stone.build(lambert, true));

  // ---- pines on the cliff tops and along the walls
  const pines = new Boxes();
  const pine = (x: number, z: number, s: number) => {
    const y0 = heights.get(`${Math.round(x)},${Math.round(z)}`) ?? 0;
    pines.add(x, y0 + 0.5 * s, z, 0.3 * s, 1 * s, 0.3 * s, COL.trunk);
    for (let i = 0; i < 4; i++) {
      const w = (2.2 - i * 0.48) * s;
      const y = y0 + (0.9 + i * 0.75) * s;
      pines.add(x, y, z, w, 0.62 * s, w, COL.pine, i * 0.4);
      pines.add(x, y + 0.34 * s, z, w * 0.86, 0.1 * s, w * 0.86, COL.pineSnow, i * 0.4);
    }
  };
  for (let i = 0; i < 46; i++) {
    const side = rng.chance(0.5) ? -1 : 1;
    pine(side * (9 + rng.next() * 10), -26 + rng.next() * 54, 0.8 + rng.next() * 0.7);
  }
  for (const [x, z, s] of [[-6.6, -8, 1], [6.8, -6, 1.2], [-7, 16, 1.1], [6.5, 20, 0.9]] as const) pine(x, z, s);
  group.add(pines.build(lambert, quality === 'high'));

  // ---- ice: spikes along the walls, glowing a little
  const ice = new Boxes();
  for (let i = 0; i < 30; i++) {
    const side = rng.chance(0.5) ? -1 : 1;
    const x = side * (6.4 + rng.next() * 1.6);
    const z = -22 + rng.next() * 46;
    const h = 0.8 + rng.next() * 2.2;
    ice.add(x, h / 2, z, 0.35, h, 0.35, COL.ice, rng.next() * 3, (rng.next() - 0.5) * 0.4, (rng.next() - 0.5) * 0.5);
  }
  const iceMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: new THREE.Color('#1a4a66') });
  group.add(ice.build(iceMat, false));

  // ---- the far peaks
  const peaks = new Boxes();
  for (let i = 0; i < 26; i++) {
    const a = -Math.PI * 0.9 + (i / 25) * Math.PI * 1.8;
    const r = 70 + rng.next() * 30;
    const x = Math.sin(a) * r;
    const z = -Math.cos(a) * r;
    const h = 18 + rng.next() * 26;
    const w = 14 + rng.next() * 16;
    peaks.add(x, h / 2 - 4, z, w, h, w, COL.peak, a + 0.7);
    peaks.add(x, h - 4 - h * 0.12, z, w * 0.62, h * 0.24, w * 0.62, COL.peakSnow, a + 0.7);
  }
  const peakMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true });
  group.add(peaks.build(peakMat, false));

  // ---- the sky: a dome from deep blue overhead to an ember band at the horizon
  const skyGeo = new THREE.SphereGeometry(220, 32, 16);
  const cols: number[] = [];
  const top = new THREE.Color('#0d1430');
  const mid = new THREE.Color('#2c3c6c');
  const low = new THREE.Color('#d0806a');
  const p = skyGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 220;
    const c = y > 0.25 ? mid.clone().lerp(top, Math.min(1, (y - 0.25) / 0.6)) : low.clone().lerp(mid, Math.max(0, y + 0.05) / 0.3);
    cols.push(c.r, c.g, c.b);
  }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.renderOrder = -10;
  group.add(sky);

  // ---- stars
  const starGeo = new THREE.BufferGeometry();
  const stars: number[] = [];
  for (let i = 0; i < 600; i++) {
    const a = rng.next() * Math.PI * 2;
    const y = 0.25 + rng.next() * 0.75;
    const r = Math.sqrt(1 - y * y);
    stars.push(Math.cos(a) * r * 200, y * 200, Math.sin(a) * r * 200);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
  group.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#dfe8ff', size: 1.4, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 })));

  // ---- the aurora: two curtains that ripple
  const auroraMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: `uniform float uT; varying vec2 vUv;
      void main() { vUv = uv; vec3 p = position; p.z += sin(p.x * 0.05 + uT * 0.4) * 10.0 + sin(p.x * 0.13 - uT * 0.7) * 3.0; p.y += sin(p.x * 0.08 + uT * 0.3) * 4.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float uT; varying vec2 vUv;
      void main() {
        // a curtain: bright along its lower hem, fading up into the sky, in fine vertical folds that drift
        float hem = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.12, 1.0, vUv.y));
        float folds = 0.62 + 0.38 * sin(vUv.x * 90.0 + sin(vUv.x * 9.0 + uT * 0.35) * 3.0 + uT * 0.5);
        float ends = smoothstep(0.0, 0.15, vUv.x) * (1.0 - smoothstep(0.85, 1.0, vUv.x));
        vec3 c = mix(vec3(0.2, 1.0, 0.62), vec3(0.5, 0.45, 1.0), smoothstep(0.1, 0.9, vUv.y));
        gl_FragColor = vec4(c * hem * folds * ends * 0.5, 1.0); }`,
  });
  const auroras: THREE.Mesh[] = [];
  for (const [z, y, w] of [[-120, 52, 260], [-90, 70, 200]] as const) {
    const a = new THREE.Mesh(new THREE.PlaneGeometry(w, 34, 80, 4), auroraMat);
    a.position.set(10, y, z);
    a.rotation.x = 0.35;
    a.renderOrder = -5;
    auroras.push(a);
    group.add(a);
  }

  // ---- snow: flakes around the camera's target, drifting
  const FLAKES = quality === 'high' ? 2200 : 1000;
  const snowGeo = new THREE.BufferGeometry();
  const sp = new Float32Array(FLAKES * 3);
  const drift = new Float32Array(FLAKES);
  for (let i = 0; i < FLAKES; i++) {
    sp[i * 3] = (rng.next() - 0.5) * 36;
    sp[i * 3 + 1] = rng.next() * 16;
    sp[i * 3 + 2] = (rng.next() - 0.5) * 36;
    drift[i] = rng.next() * 6.28;
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const flakes = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: '#f4f8ff', size: 0.09, transparent: true, opacity: 0.9, depthWrite: false }));
  flakes.frustumCulled = false;
  group.add(flakes);
  const center = new THREE.Vector3();

  // ---- lights
  const hemi = new THREE.HemisphereLight('#8ea6d8', '#2a3040', 1.05);
  group.add(hemi);
  const sun = new THREE.DirectionalLight('#ffb48c', 1.55);
  sun.position.set(-14, 9, 6);
  sun.target.position.set(0, 0, 2);
  sun.castShadow = quality === 'high';
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -18;
  sc.right = sc.top = 18;
  sc.near = 1;
  sc.far = 60;
  sun.shadow.bias = -0.0008;
  group.add(sun, sun.target);
  const rim = new THREE.DirectionalLight('#7fb8ff', 0.55);
  rim.position.set(10, 6, -12);
  group.add(rim);
  const frost = new THREE.PointLight('#8ff4ff', 0, 14, 1.6);
  frost.position.set(0, 2, 0);
  group.add(frost);

  return {
    group,
    frost,
    sun,
    heightAt: (x, z) => {
      const h = heights.get(`${Math.round(x)},${Math.round(z)}`) ?? 0;
      return Math.abs(x) < 7 ? 0 : h;
    },
    update(dt, t, focus) {
      auroraMat.uniforms.uT.value = t;
      center.lerp(focus, Math.min(1, dt * 2));
      for (let i = 0; i < FLAKES; i++) {
        let y = sp[i * 3 + 1] - dt * (0.9 + (i % 7) * 0.08);
        drift[i] += dt * 0.7;
        let x = sp[i * 3] + Math.sin(drift[i]) * dt * 0.35 + dt * 0.4;
        let z = sp[i * 3 + 2] + Math.cos(drift[i] * 0.8) * dt * 0.25;
        if (y < 0) y += 16;
        // keep the flakes in a box round the focus
        if (x - center.x > 18) x -= 36;
        if (x - center.x < -18) x += 36;
        if (z - center.z > 18) z -= 36;
        if (z - center.z < -18) z += 36;
        sp[i * 3] = x;
        sp[i * 3 + 1] = y;
        sp[i * 3 + 2] = z;
      }
      snowGeo.attributes.position.needsUpdate = true;
    },
    dispose() {
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        for (const x of mats) x.dispose();
      });
    },
  };
}

/** Rimeheart Pass at dusk as a set: Tanek's cutscene's, the first set. */
export function passSet(quality: 'low' | 'high' = 'high'): CutSet {
  const st = buildStage(quality);
  // Rimeheart Pass: wind over snow (its crunch is gravel's)
  return { group: st.group, fog: { color: '#3c4c6e', density: 0.018 }, background: '#1a2440', heightAt: st.heightAt, update: st.update, flare: st.frost, dispose: st.dispose, air: [{ kind: 'wind', vol: 0.9 }], groundAt: () => 'gravel' };
}
