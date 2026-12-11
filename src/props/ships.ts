import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Rng } from '../util/rng';

/**
 * The Star Siege's ships and machines' looks for its scenes: the burning ship, the
 * Mothership far off, a drop pod, a column of fire and a drone's scanning light. Box models like every model, each
 * hull merged into one mesh of vertex colors; what glows is a second mesh, or light. The Dropship is the boss's own
 * model (`dropship`).
 */

type Box = [w: number, h: number, d: number, x: number, y: number, z: number, color: string, rx?: number, rz?: number];

/** Boxes merged into one geometry, each its own vertex color. */
function merged(boxes: Box[]): THREE.BufferGeometry {
  const parts = boxes.map(([w, h, d, x, y, z, color, rx = 0, rz = 0]) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      // a face toward the sky lighter, one toward the ground darker: blocks' own shading without lights
      const ny = g.attributes.normal.getY(i);
      const k = ny > 0.5 ? 1.1 : ny < -0.5 ? 0.6 : 0.85;
      col[i * 3] = c.r * k;
      col[i * 3 + 1] = c.g * k;
      col[i * 3 + 2] = c.b * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  });
  return mergeGeometries(parts)!;
}

const HULL = '#8a929e';
const DARK = '#3a3f4a';
const SEAM = '#5a6070';

/**
 * The burning ship (S4–S9): a wedge-nosed hull, its back half torn open, one engine burning; nose toward +z. Its
 * trail (`userData.trail`) is a ring of puffs laid along where it has been, fire when laid and smoke as they age, so
 * it reads against the night: `emit(world)` lays the next, `tick(dt)` grows and colors them; `burn(v)` sets the
 * engine's fire, `flare(v)` the fire it falls in (its tail and the glow on its nose).
 */
export function crashingShip(): THREE.Object3D {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(
    merged([
      [3.2, 1.5, 8, 0, 0, 0, HULL],
      [2.4, 1.1, 2.4, 0, -0.1, 4.8, HULL],
      [1.4, 0.7, 1.4, 0, -0.2, 6.4, SEAM],
      [5.8, 0.25, 2.4, 0, -0.2, -0.6, DARK],
      [1.8, 0.7, 2.2, 0, 1.05, 1.4, SEAM],
      [0.9, 0.35, 0.9, 0, 1.6, 1.4, '#9ad8ff'],
      // the torn back: ragged plates bent out, a black hole where its middle was
      [1.1, 1.4, 2.6, -1.3, 0.2, -3.6, DARK, 0.35],
      [0.9, 1.1, 2.1, 1.45, -0.1, -3.9, SEAM, -0.4],
      [2.2, 1.0, 0.4, 0, 0.1, -4.9, '#14161c'],
      [1.2, 1.2, 1.6, 1.0, 0, -4.6, DARK],
    ]),
    new THREE.MeshLambertMaterial({ vertexColors: true }),
  );
  const engineMat = new THREE.MeshBasicMaterial({ color: '#ff8a30' });
  const engine = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 0.5), engineMat);
  engine.position.set(-1.0, 0, -4.4);
  const fire = new THREE.PointLight('#ff7a30', 4, 14, 1.4);
  fire.position.set(-1.0, 0.4, -5.2);
  // a panel on its flank that wakes under a hand (S9): `panel(v)`
  const panelMat = new THREE.MeshBasicMaterial({ color: '#16301a' });
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.9), panelMat);
  panel.position.set(-1.62, 0.5, 1.2);
  // the fire it falls in: a tail of see-through boxes streaming back, and the heat on its nose
  const hot = (c: string, o: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false });
  const flare = new THREE.Group();
  for (const [w, h, d, z, c, o] of [
    [3.6, 2.0, 3.2, -5.4, '#ffe0a0', 0.75],
    [2.8, 1.6, 6.5, -8.6, '#ff9a40', 0.6],
    [1.8, 1.1, 9, -14, '#ff5a20', 0.45],
    [3.8, 2.1, 2.6, 6.2, '#ffb060', 0.45],
  ] as const) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hot(c, o));
    m.position.z = z;
    flare.add(m);
  }
  g.add(hull, engine, fire, panel, flare);
  g.userData.flare = (v: number) => {
    flare.visible = v > 0.01;
    flare.scale.set(1, 1, Math.max(0.01, v));
  };
  g.userData.panel = (v: number) => panelMat.color.set(v > 0.5 ? '#8ad84a' : '#16301a');
  // the smoke: puffs in one instanced mesh, dark and growing as they age
  const N = 90;
  const puffs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }), N);
  const FIRE = new THREE.Color('#ffc060');
  const EMBER = new THREE.Color('#ff5a20');
  const SMOKE = new THREE.Color('#3c3a46');
  const col = new THREE.Color();
  // colors from the first frame, so the material is built with them
  for (let i = 0; i < N; i++) puffs.setColorAt(i, SMOKE);
  puffs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  puffs.frustumCulled = false;
  const ages = new Float32Array(N).fill(99);
  const at: THREE.Vector3[] = Array.from({ length: N }, () => new THREE.Vector3());
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  let next = 0;
  const trail = new THREE.Group();
  trail.add(puffs);
  g.userData.trail = trail;
  g.userData.emit = (p: THREE.Vector3) => {
    at[next].copy(p).add(new THREE.Vector3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8));
    ages[next] = 0;
    next = (next + 1) % N;
  };
  g.userData.tick = (dt: number) => {
    for (let i = 0; i < N; i++) {
      ages[i] += dt;
      const a = ages[i];
      // growing, then thinning away
      const s = a > 6 ? 0.001 : (0.8 + a * 1.1) * (a > 4 ? (6 - a) / 2 : 1);
      sc.setScalar(s);
      q.setFromEuler(new THREE.Euler(a * 0.3, a * 0.5, 0));
      at[i].y += dt * 0.6;
      m.compose(at[i], q, sc);
      puffs.setMatrixAt(i, m);
      // fire as it is laid, embers, then smoke
      if (a < 0.35) col.copy(FIRE).lerp(EMBER, a / 0.35);
      else col.copy(EMBER).lerp(SMOKE, Math.min(1, (a - 0.35) / 0.9));
      puffs.setColorAt(i, col);
    }
    puffs.instanceMatrix.needsUpdate = true;
    if (puffs.instanceColor) puffs.instanceColor.needsUpdate = true;
  };
  g.userData.burn = (v: number) => {
    fire.intensity = 4 * v;
    engine.scale.setScalar(Math.max(0.001, 0.6 + 0.6 * v));
  };
  return g;
}

/**
 * The Mothership, only ever far off: a long dark hull of a few hundred boxes in one instanced mesh, rows
 * of lit windows, and a glow under it. Nose toward +z, a hundred tiles long at scale 1. Dark until `lights(k)` (0 to
 * 1) switches its windows on in sequence from the nose back, and its underside glow with them.
 */
export function mothership(seed = 9): THREE.Object3D {
  const g = new THREE.Group();
  const rng = new Rng(seed);
  const n = 320;
  const hull = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#2a2e38' }), n);
  const win = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffd890' }), n);
  const m = new THREE.Matrix4();
  const lit: { z: number; m: THREE.Matrix4 }[] = [];
  for (let i = 0; i < n; i++) {
    const z = (rng.next() - 0.5) * 100;
    const taper = 1 - Math.abs(z) / 60;
    const w = (6 + rng.next() * 10) * taper;
    m.compose(new THREE.Vector3((rng.next() - 0.5) * 18 * taper, (rng.next() - 0.5) * 5 * taper, z), new THREE.Quaternion(), new THREE.Vector3(w, 1 + rng.next() * 3, 2 + rng.next() * 8));
    hull.setMatrixAt(i, m);
    if (rng.chance(0.5)) lit.push({ z, m: new THREE.Matrix4().compose(new THREE.Vector3((rng.next() - 0.5) * 16 * taper, -2.6 * taper, z), new THREE.Quaternion(), new THREE.Vector3(0.5, 0.25, 0.5)) });
  }
  // the windows in order from the nose back, so they light in a wave
  lit.sort((a, b) => b.z - a.z);
  lit.forEach((x, i) => win.setMatrixAt(i, x.m));
  win.count = lit.length;
  const glowMat = new THREE.MeshBasicMaterial({ color: '#6a8aff', transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(22, 90).rotateX(Math.PI / 2), glowMat);
  glow.position.y = -3.4;
  g.add(hull, win, glow);
  g.userData.lights = (k: number) => {
    const u = Math.max(0, Math.min(1, k));
    win.count = Math.round(lit.length * u);
    win.visible = win.count > 0;
    glowMat.opacity = 0.25 * u;
    glow.visible = u > 0.01;
  };
  return g;
}

/**
 * A drop pod (S14–S17): a capsule with the fleet's accent band and fins, its streak of light behind it as it falls
 * (`streak(v)`), and four petals that open when it lands (`open(k)`, 0 shut to 1 open); `empty(k)` sinks its capsule
 * into the ground, so what it brought (a turret, L9) stands up in the open petals.
 */
export function dropPod(accent = '#8ad84a'): THREE.Object3D {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    merged([
      [1.1, 1.8, 1.1, 0, 1.2, 0, HULL],
      [0.8, 0.6, 0.8, 0, 2.4, 0, SEAM],
      [1.2, 0.18, 1.2, 0, 1.55, 0, accent],
      [0.15, 0.7, 0.6, 0.62, 0.6, 0, DARK],
      [0.15, 0.7, 0.6, -0.62, 0.6, 0, DARK],
    ]),
    new THREE.MeshLambertMaterial({ vertexColors: true }),
  );
  g.add(body);
  g.userData.empty = (k: number) => {
    const u = Math.max(0, Math.min(1, k));
    body.position.y = -2.6 * u;
    body.visible = u < 0.99;
  };
  const petals: THREE.Object3D[] = [];
  const pmat = new THREE.MeshLambertMaterial({ color: SEAM });
  for (let i = 0; i < 4; i++) {
    const hinge = new THREE.Group();
    hinge.rotation.y = (i * Math.PI) / 2;
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.9, 0.14), pmat);
    p.position.set(0, 0.95, 0.62);
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.25, 0);
    pivot.add(p);
    hinge.add(pivot);
    g.add(hinge);
    petals.push(pivot);
  }
  const streakMat = new THREE.MeshBasicMaterial({ color: '#ffd8a0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const streak = new THREE.Mesh(new THREE.BoxGeometry(0.8, 16, 0.8), streakMat);
  streak.position.y = 10.5;
  // the heat it falls in, round its shell
  const shellMat = new THREE.MeshBasicMaterial({ color: '#ffb060', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const shell = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.0, 1.6), shellMat);
  shell.position.y = 1.4;
  g.add(streak, shell);
  g.userData.open = (k: number) => {
    for (const p of petals) p.rotation.x = 1.3 * Math.max(0, Math.min(1, k));
  };
  g.userData.streak = (v: number) => {
    streakMat.opacity = 0.85 * v;
    shellMat.opacity = 0.55 * v;
    streak.visible = shell.visible = v > 0.01;
  };
  return g;
}

/** A Star Court fighter (S4): a dart of boxes and its engine's glow, nose toward +z. */
export function fighter(): THREE.Object3D {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(merged([[0.5, 0.25, 1.6, 0, 0, 0, HULL], [1.6, 0.08, 0.6, 0, 0, -0.2, DARK], [0.3, 0.2, 0.3, 0, 0.18, 0.2, '#9ad8ff']]), new THREE.MeshLambertMaterial({ vertexColors: true })));
  const glow = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.3), new THREE.MeshBasicMaterial({ color: '#ff5a5a' }));
  glow.position.z = -0.9;
  g.add(glow);
  return g;
}

/**
 * The projector the wreck puts up (S10–S13): a disc that unfolds from the hull and a short beam widening up from it,
 * the pedestal of light the projection stands on; `open(k)` unfolds it, `glow(v)` lights the beam.
 */
export function projector(): THREE.Object3D {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.12, 12), new THREE.MeshLambertMaterial({ color: SEAM }));
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.04, 12), new THREE.MeshBasicMaterial({ color: '#8af0ff' }));
  ring.position.y = 0.08;
  const mat = new THREE.MeshBasicMaterial({ color: '#8af0ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.3, 16, 1, true), mat);
  cone.rotation.x = Math.PI;
  cone.position.y = 0.75;
  g.add(disc, ring, cone);
  g.userData.open = (k: number) => {
    const u = Math.max(0.001, Math.min(1, k));
    disc.scale.set(u, 1, u);
    ring.scale.set(u, 1, u);
  };
  g.userData.glow = (v: number) => {
    mat.opacity = 0.35 * v;
    cone.visible = v > 0.01;
  };
  return g;
}

/**
 * A column of fire over the wreck (S6 on): additive boxes rising and flickering above the woods' tops, so the ridge
 * sees it over the trees, and a plume of smoke over it; `glow(v)` its size.
 */
export function fireColumn(): THREE.Object3D {
  const g = new THREE.Group();
  const mats = ['#ffd070', '#ff9a40', '#ff6020'].map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  const puff = new THREE.BoxGeometry(1, 1, 1);
  const flames: THREE.Mesh[] = [];
  for (let i = 0; i < 14; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mats[i % 3]);
    flames.push(f);
    g.add(f);
  }
  // the smoke: puffs of their own, so each thins as it climbs and the plume fades out at its top
  const smoke: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const s = new THREE.Mesh(puff, new THREE.MeshBasicMaterial({ color: '#2c2a32', transparent: true, opacity: 0.5, depthWrite: false }));
    smoke.push(s);
    g.add(s);
  }
  let size = 0;
  g.userData.glow = (v: number) => {
    size = v;
  };
  g.userData.flicker = (t: number) => {
    flames.forEach((f, i) => {
      const k = (t * 0.8 + i / flames.length) % 1;
      f.position.set(Math.sin(i * 2.1 + t) * 0.7 * size, k * 13 * size, Math.cos(i * 1.7 + t) * 0.7 * size);
      f.scale.setScalar(Math.max(0.001, (1.9 - k * 1.5) * size));
      f.rotation.set(i * 0.7 + t * 0.3, i * 1.3, 0);
      f.visible = size > 0.01;
    });
    smoke.forEach((s, i) => {
      const k = (t * 0.12 + i / smoke.length) % 1;
      s.position.set(Math.sin(i * 1.3) * 1.0 + k * 3, (11 + k * 14) * size, Math.cos(i * 2.2) * 1.0);
      s.scale.setScalar(Math.max(0.001, (1.4 + k * 2.4) * size));
      (s.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - k) * Math.min(1, k * 6);
      s.rotation.set(i, k * 2, i * 0.5);
      s.visible = size > 0.01;
    });
  };
  return g;
}

/**
 * The ship's touchdown (S6): a fireball swelling and rising over the treetops, white at its heart, and its light;
 * `boom(k)` with k the seconds since the touch.
 */
export function blast(): THREE.Object3D {
  const g = new THREE.Group();
  const shells = (['#ffd890', '#ff8a30'] as const).map((c, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.set(i * 0.6, i * 0.9, i * 0.3);
    g.add(m);
    return m;
  });
  const light = new THREE.PointLight('#ffb060', 0, 90, 1);
  light.position.y = 6;
  g.add(light);
  g.userData.boom = (k: number) => {
    const on = k > 0 && k < 1.6;
    shells.forEach((m, i) => {
      m.visible = on;
      if (!on) return;
      // a hot heart inside wider, thinner shells, turning as they swell so they never read as one cube
      const grow = 1 - Math.pow(1 - Math.min(1, k / 0.9), 2);
      m.scale.setScalar(3 + grow * (5 + i * 5));
      m.rotation.set(i * 0.6 + k * 0.8, i * 0.9 + k * 1.1, i * 0.3 - k * 0.5);
      m.position.y = 3 + k * 6 + i * 1.5;
      (m.material as THREE.MeshBasicMaterial).opacity = (0.85 - i * 0.3) * Math.max(0, 1 - k / 1.1);
    });
    light.intensity = on ? 80 * Math.max(0, 1 - k / 0.8) : 0;
  };
  return g;
}

/** A drone's scanning light (S17, S20): a see-through cone hanging from it, `sweep(a)` swings it, `glow(v)` lights it. */
export function scanCone(color = '#8ad84a'): THREE.Object3D {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 7, 18, 1, true), mat);
  cone.position.y = -3.5;
  const arm = new THREE.Group();
  arm.add(cone);
  g.add(arm);
  g.userData.sweep = (a: number) => {
    arm.rotation.z = a;
  };
  g.userData.glow = (v: number) => {
    mat.opacity = 0.22 * v;
    cone.visible = v > 0.01;
  };
  return g;
}

const WHITE = '#e8ecf2';
const GOLD = '#ffd24a';

/**
 * The Dropship: a long white hull with the Sun Court's gold, four thrusters at its wings and
 * tail, four clamps under its belly that hold an Assault Walker (an actor of its own, hung `DROPSHIP_HANG` under it),
 * and a searchlight under its nose; nose toward +z. `thrust(v)` sets the thrusters' heat, `clamps(k)` opens them (0
 * shut to 1 open), `beam(v)` lights the searchlight and `sweep(a)` swings it. With `cargo`, a far ship's walker is a
 * plain silhouette in its clamps (the fleet in the glare). The boss the mission fights keeps its own model.
 */
export function dropship(cargo = false): THREE.Object3D {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    merged([
      [6, 2.2, 15, 0, 0, 0, WHITE],
      [4.4, 1.4, 4, 0, -0.2, 9, WHITE],
      [2.6, 0.9, 2.2, 0, 0.1, 11.6, SEAM],
      [3, 1, 4, 0, 1.4, 4.5, SEAM],
      [2.2, 0.5, 2.6, 0, 1.95, 4.5, '#4ad8ff'],
      [14, 0.4, 5, 0, 0.3, -2, WHITE],
      [1, 2.6, 3, 6.5, 1.3, -3.5, WHITE],
      [1, 2.6, 3, -6.5, 1.3, -3.5, WHITE],
      [5, 1.6, 3, 0, 0.2, -8.5, DARK],
      [6.2, 0.3, 15.2, 0, -1.15, 0, DARK],
      [6.1, 0.25, 0.6, 0, 0.6, 6, GOLD],
      [6.1, 0.25, 0.6, 0, 0.6, -6, GOLD],
      [14.1, 0.1, 0.5, 0, 0.55, -0.2, GOLD],
      // the thrusters' housings: two under the wings, two at the tail
      [1.8, 1.4, 2.2, 5, -0.6, -2, DARK],
      [1.8, 1.4, 2.2, -5, -0.6, -2, DARK],
      [1.6, 1.4, 1.8, 2, -0.9, -8.2, DARK],
      [1.6, 1.4, 1.8, -2, -0.9, -8.2, DARK],
    ]),
    new THREE.MeshLambertMaterial({ vertexColors: true }),
  );
  body.castShadow = true;
  g.add(body);
  // the thrusters' heat: a hot core and a wider shimmer under each housing, both pointing down
  const heat = new THREE.Group();
  const hot = (c: string, o: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false });
  const core = hot('#ffb060', 0.8);
  const haze = hot('#fff0c0', 0.1);
  for (const [x, z] of [[5, -2], [-5, -2], [2, -8.2], [-2, -8.2]]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3, 1.1), core);
    c.position.set(x, -2.8, z);
    const h = new THREE.Mesh(new THREE.BoxGeometry(1.8, 4, 1.8), haze);
    h.position.set(x, -3.8, z);
    heat.add(c, h);
  }
  g.add(heat);
  // the clamps: four arms hinged under the belly, their claws turned in round the walker's body
  const clamps: THREE.Object3D[] = [];
  const armMat = new THREE.MeshLambertMaterial({ color: MACHINE_ARM });
  for (const [x, z] of [[1.7, 2.0], [-1.7, 2.0], [1.7, -2.0], [-1.7, -2.0]]) {
    const hinge = new THREE.Group();
    hinge.position.set(x, -1.3, z);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.2, 0.5), armMat);
    arm.position.y = -1.6;
    const claw = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.4, 0.5), armMat);
    claw.position.set(-Math.sign(x) * 0.3, -3.2, 0);
    hinge.add(arm, claw);
    hinge.userData.side = Math.sign(x);
    g.add(hinge);
    clamps.push(hinge);
  }
  if (cargo) {
    const walker = new THREE.Mesh(merged([[2.4, 1.4, 2.6, 0, -3.6, 0, '#3a3f4a'], [0.5, 2.2, 0.5, 1.1, -5.2, 1, '#3a3f4a'], [0.5, 2.2, 0.5, -1.1, -5.2, 1, '#3a3f4a'], [0.5, 2.2, 0.5, 1.1, -5.2, -1, '#3a3f4a'], [0.5, 2.2, 0.5, -1.1, -5.2, -1, '#3a3f4a']]), new THREE.MeshLambertMaterial({ vertexColors: true }));
    g.add(walker);
  }
  // the searchlight under the nose: a long see-through cone pitched down and forward
  const lamp = new THREE.Group();
  lamp.position.set(0, -1.1, 10.5);
  const tilt = new THREE.Group();
  tilt.rotation.x = 0.95;
  const beamMat = new THREE.MeshBasicMaterial({ color: '#fff6d0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(3.6, 22, 20, 1, true), beamMat);
  beam.position.y = -11;
  tilt.add(beam);
  lamp.add(tilt);
  g.add(lamp);
  g.userData.thrust = (v: number) => {
    heat.visible = v > 0.01;
    heat.scale.set(1, Math.max(0.01, 0.4 + 0.6 * v), 1);
    core.opacity = 0.8 * v;
    haze.opacity = 0.1 * v;
  };
  g.userData.clamps = (k: number) => {
    for (const c of clamps) c.rotation.z = (c.userData.side as number) * 0.9 * Math.max(0, Math.min(1, k));
  };
  g.userData.beam = (v: number) => {
    beamMat.opacity = 0.14 * v;
    beam.visible = v > 0.01;
  };
  g.userData.sweep = (a: number) => {
    lamp.rotation.y = a;
  };
  return g;
}
/** How far under the Dropship's origin the walker it carries stands (its feet), the clamps round its body. */
export const DROPSHIP_HANG = 5.4;
const MACHINE_ARM = '#5a6070';

/**
 * The sand its thrusters blast off a pad (L4–L6): grains in a ring streaming outward from under it and thinning;
 * `blow(t, v)` with story time and the blast's strength (0 still to 1 full).
 */
export function sandRing(): THREE.Object3D {
  const g = new THREE.Group();
  const N = 140;
  const mat = new THREE.MeshBasicMaterial({ color: '#ecd29a', transparent: true, opacity: 0, depthWrite: false });
  const grains = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, N);
  grains.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  grains.frustumCulled = false;
  g.add(grains);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  g.userData.blow = (t: number, v: number) => {
    grains.visible = v > 0.01;
    mat.opacity = 0.6 * v;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 + Math.sin(i * 7.3) * 0.2;
      const k = (t * 0.9 + ((i * 0.618) % 1)) % 1;
      const r = 3 + k * 13;
      p.set(Math.cos(a) * r, 0.2 + Math.abs(Math.sin(i * 3.1 + t * 4)) * 0.5 + k * 1.2, Math.sin(a) * r);
      s.setScalar(Math.max(0.01, (1.1 - k) * (0.22 + 0.12 * Math.sin(i * 1.7))));
      q.setFromEuler(new THREE.Euler(i, t * 2 + i, 0));
      m.compose(p, q, s);
      grains.setMatrixAt(i, m);
    }
    grains.instanceMatrix.needsUpdate = true;
  };
  return g;
}

/** A pad's plate (The Landing): a flat slab of the fleet's metal with a gold edge, carried and laid; `size` across. */
export function plate(size = 1.2): THREE.Object3D {
  const g = new THREE.Group();
  const slab = new THREE.Mesh(merged([[size, 0.12, size, 0, 0, 0, '#8a909c'], [size + 0.02, 0.05, 0.14, 0, 0.05, size / 2 - 0.1, GOLD]]), new THREE.MeshLambertMaterial({ vertexColors: true }));
  slab.castShadow = true;
  g.add(slab);
  return g;
}

/**
 * The spire's beam (The Signal, G7 on): a column of white light from the dish straight up into the sky, a softer halo
 * round it, and the flash ring that spreads over the cloud sea `drop` below the dish as it fires; `fire(k)` with the
 * seconds since it fired (dark before).
 */
export function spireBeam(drop: number): THREE.Object3D {
  const g = new THREE.Group();
  const add = (c: string, o: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const coreMat = add('#f4eeff', 0.65);
  const haloMat = add('#b48aff', 0.14);
  const column = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 200, 12, 1, true), coreMat);
  const halo = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 200, 16, 1, true), haloMat);
  core.position.y = halo.position.y = 100;
  column.add(core, halo);
  const ringMat = add('#c8a8ff', 0.6);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 6, 64), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -drop + 1.5;
  g.add(column, ring);
  g.userData.fire = (k: number) => {
    const on = k > 0;
    column.visible = on;
    column.scale.set(1, Math.max(0.001, Math.min(1, k / 0.5)), 1);
    coreMat.opacity = 0.65 * (k < 0.25 ? 1.5 : 1);
    const r = Math.min(1, k / 2.2);
    ring.visible = on && k < 2.4;
    ring.scale.setScalar(8 + r * 70);
    ring.scale.z = 1;
    ringMat.opacity = 0.6 * (1 - r);
  };
  return g;
}


/** The Mothership's three sections for The Fall, by where along its length (its z, nose +z) a box sits. */
const SECTIONS = { bow: [22, 60], mid: [-14, 22], stern: [-60, -14] } as const;
export type HullSection = keyof typeof SECTIONS;

/**
 * One section of the Mothership breaking up: the same hull as `mothership` (the same seed, so the
 * pieces fit back together at their places), only the boxes in its length, with its windows guttering, fire along
 * its broken ends and a trail of smoke. Its origin is the section's middle, so it turns about itself as it falls.
 * `burn(v, t)` sets the fire (and flickers the windows), `emit(world)` lays a puff, `tick(dt)` ages them; the trail
 * is `userData.trail`, to be added to the scene beside it.
 */
export function hullSection(part: HullSection, seed = 9): THREE.Object3D {
  const g = new THREE.Group();
  const rng = new Rng(seed);
  const [z0, z1] = SECTIONS[part];
  const mid = (z0 + z1) / 2;
  const boxes: Box[] = [];
  const wins: Box[] = [];
  for (let i = 0; i < 320; i++) {
    const z = (rng.next() - 0.5) * 100;
    const taper = 1 - Math.abs(z) / 60;
    const w = (6 + rng.next() * 10) * taper;
    const x = (rng.next() - 0.5) * 18 * taper;
    const y = (rng.next() - 0.5) * 5 * taper;
    const h = 1 + rng.next() * 3;
    const d = 2 + rng.next() * 8;
    const lit = rng.chance(0.5);
    const wx = lit ? (rng.next() - 0.5) * 16 * taper : 0;
    if (z < z0 || z >= z1) continue;
    boxes.push([w, h, d, x, y, z - mid, '#2a2e38']);
    if (lit) wins.push([0.5, 0.25, 0.5, wx, -2.6 * taper, z - mid, '#ffd890']);
  }
  const hull = new THREE.Mesh(merged(boxes), new THREE.MeshLambertMaterial({ vertexColors: true }));
  const winMat = new THREE.MeshBasicMaterial({ color: '#ffd890' });
  const windows = new THREE.Mesh(merged(wins.length ? wins : [[0.01, 0.01, 0.01, 0, 0, 0, '#000000']]), winMat);
  g.add(hull, windows);
  // fire along the broken ends: see-through boxes on each end that is a break (the middle has two, bow and stern one)
  const ends = part === 'mid' ? [z0 - mid, z1 - mid] : part === 'bow' ? [z0 - mid] : [z1 - mid];
  const flameMats = ['#ffd070', '#ff9a40', '#ff5a20'].map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  const flames: THREE.Mesh[] = [];
  for (const ez of ends)
    for (let i = 0; i < 9; i++) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), flameMats[i % 3]);
      f.position.set((rng.next() - 0.5) * 14, (rng.next() - 0.5) * 4, ez + (rng.next() - 0.5) * 2);
      f.userData.base = f.position.clone();
      flames.push(f);
      g.add(f);
    }
  let fire = 0;
  g.userData.burn = (v: number, t: number) => {
    fire = v;
    flames.forEach((f, i) => {
      f.visible = v > 0.01;
      const k = (t * 1.3 + i * 0.37) % 1;
      f.scale.setScalar(Math.max(0.01, (2.6 - k * 2) * v));
      f.position.copy(f.userData.base as THREE.Vector3).add(new THREE.Vector3(0, k * 3, 0));
    });
    // the windows gutter as the section dies
    winMat.color.set(Math.sin(t * 17 + v * 5) > 0.6 - v ? '#ffd890' : '#4a3a20');
  };
  // its smoke: dark puffs that grow and drift, laid along where it has been
  const N = 120;
  const puffs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#2a2830', transparent: true, opacity: 0.7, depthWrite: false }), N);
  puffs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  puffs.frustumCulled = false;
  const ages = new Float32Array(N).fill(99);
  const at: THREE.Vector3[] = Array.from({ length: N }, () => new THREE.Vector3());
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  let next = 0;
  const trail = new THREE.Group();
  trail.add(puffs);
  g.userData.trail = trail;
  g.userData.emit = (p: THREE.Vector3) => {
    if (fire < 0.05) return;
    at[next].copy(p).add(new THREE.Vector3((Math.sin(next * 7.1) - 0.5) * 6, (Math.sin(next * 3.3) - 0.5) * 3, (Math.sin(next * 5.7) - 0.5) * 6));
    ages[next] = 0;
    next = (next + 1) % N;
  };
  g.userData.tick = (dt: number) => {
    for (let i = 0; i < N; i++) {
      ages[i] += dt;
      const a = ages[i];
      const s = a > 8 ? 0.001 : (2 + a * 1.4) * (a > 6 ? (8 - a) / 2 : 1);
      sc.setScalar(s);
      q.setFromEuler(new THREE.Euler(a * 0.2, a * 0.3, 0));
      at[i].y += dt * 1.2;
      m.compose(at[i], q, sc);
      puffs.setMatrixAt(i, m);
    }
    puffs.instanceMatrix.needsUpdate = true;
  };
  // blasts along its hull: an orange fireball round a hot yellow heart, swelling and gone in half a second, out on
  // the hull's flanks and top where they are seen; drawn over the hull. `pop(t, times)`
  const shellMat = new THREE.MeshBasicMaterial({ color: '#ff6a1a', transparent: true, opacity: 0, depthWrite: false, depthTest: false });
  const heartMat = new THREE.MeshBasicMaterial({ color: '#ffe080', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false });
  const pops = Array.from({ length: 4 }, (_, i) => {
    const p = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), shellMat.clone());
    const heart = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), heartMat.clone());
    shell.renderOrder = 2;
    heart.renderOrder = 3;
    p.add(shell, heart);
    p.position.set(i % 2 ? 9.5 : -9.5, 1.5 + (i % 3) * 1.2, (z0 - mid) + ((i + 0.5) / 4) * (z1 - z0));
    p.visible = false;
    g.add(p);
    return p;
  });
  g.userData.pop = (t: number, times: number[]) => {
    pops.forEach((p, i) => {
      const at = times.find((x, k) => k % pops.length === i && t >= x && t < x + 0.7);
      p.visible = at !== undefined;
      if (at === undefined) return;
      const k = (t - at) / 0.7;
      p.scale.setScalar(4 + k * 10);
      p.rotation.set(k * 1.3, k * 0.8, 0);
      const [shell, heart] = p.children as THREE.Mesh[];
      (shell.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k * k);
      (heart.material as THREE.MeshBasicMaterial).opacity = 1 - k;
    });
  };
  g.userData.section = { z: mid };
  return g;
}
/** Where a section's middle lies along the whole ship (its local z at scale 1), to place the pieces together. */
export const sectionZ = (part: HullSection) => (SECTIONS[part][0] + SECTIONS[part][1]) / 2;
