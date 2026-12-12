import * as THREE from 'three';
import type { CharModel } from '../cast/Model';

export interface Fx {
  obj: THREE.Object3D;
  /** Return false when finished. */
  update(dt: number): boolean;
  dispose?(): void;
}

const DISC = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
const RING = new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2);
const THIN_RING = new THREE.RingGeometry(0.96, 1, 48).rotateX(-Math.PI / 2);
const PLANE = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
const CUBE = new THREE.BoxGeometry(1, 1, 1);
const HALF_SPHERE = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
const PUFF = new THREE.IcosahedronGeometry(1, 2);

function addMat(color: THREE.ColorRepresentation, opacity = 1): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function decalMat(color: THREE.ColorRepresentation, opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

export class Effects {
  readonly group = new THREE.Group();
  private list: Fx[] = [];

  add(fx: Fx): Fx {
    this.list.push(fx);
    this.group.add(fx.obj);
    return fx;
  }

  update(dt: number): void {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const fx = this.list[i];
      if (!fx.update(dt)) {
        this.group.remove(fx.obj);
        fx.dispose?.();
        this.list.splice(i, 1);
      }
    }
  }

  clear(): void {
    for (const fx of this.list) {
      this.group.remove(fx.obj);
      fx.dispose?.();
    }
    this.list = [];
  }

  // ---- factories -----------------------------------------------------------

  /**
   * A cartoon poof: soft round puffs of smoke that swell, drift up and fade, for someone appearing or vanishing (a
   * teleport, a disappearance). Lit like the set, so it reads as smoke and not as light; `r` its size, `color` its tint.
   */
  poof(x: number, y: number, z: number, r: number, color: THREE.ColorRepresentation = '#f4f4f8', dur = 0.7): void {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    // white smoke with a touch of the color: a red cue makes a pinkish poof, not a red ball
    const smoke = new THREE.Color('#f6f6fa').lerp(new THREE.Color(color), 0.3);
    const puffs = Array.from({ length: 11 }, (_, i) => {
      const mat = new THREE.MeshLambertMaterial({ color: smoke, emissive: smoke.clone().multiplyScalar(0.3), transparent: true, opacity: 0.95, depthWrite: false });
      const m = new THREE.Mesh(PUFF, mat);
      const a = (i / 11) * Math.PI * 2 + Math.random() * 0.5;
      const out = (0.18 + Math.random() * 0.3) * r;
      m.userData.dir = new THREE.Vector3(Math.cos(a) * out, (Math.random() - 0.1) * 0.9 * r, Math.sin(a) * out);
      m.userData.size = (0.16 + Math.random() * 0.14) * r;
      g.add(m);
      return { m, mat };
    });
    let t = 0;
    this.add({
      obj: g,
      update: (dt) => {
        t += dt;
        const k = Math.min(1, t / dur);
        // out fast and slowing, swelling, rising a little, then gone
        const e = 1 - (1 - k) * (1 - k);
        for (const { m, mat } of puffs) {
          m.position.copy(m.userData.dir).multiplyScalar(e);
          m.position.y += 0.4 * r * k;
          m.scale.setScalar(m.userData.size * (0.4 + 0.9 * e));
          mat.opacity = 0.95 * (1 - k * k * k);
        }
        return t < dur;
      },
      dispose: () => puffs.forEach(({ mat }) => mat.dispose()),
    });
  }

  /** Sweeping weapon arc in front of the attacker. */
  slash(x: number, y: number, z: number, facing: number, radius: number, arc: number, color: THREE.ColorRepresentation = 0xffffff, dur = 0.2): void {
    const geo = new THREE.RingGeometry(radius * 0.35, radius, 24, 1, -arc / 2, arc).rotateX(-Math.PI / 2);
    const mat = addMat(color, 0.75);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = facing - Math.PI / 2;
    let t = 0;
    this.add({
      obj: mesh,
      update: (dt) => {
        t += dt;
        const k = t / dur;
        mat.opacity = 0.75 * (1 - k);
        mesh.scale.setScalar(0.85 + k * 0.25);
        return k < 1;
      },
      dispose: () => {
        geo.dispose();
        mat.dispose();
      },
    });
  }

  /** Expanding ring on the ground. */
  shockwave(x: number, z: number, radius: number, color: THREE.ColorRepresentation, dur = 0.4, y = 0.1): void {
    const mat = addMat(color, 0.9);
    const mesh = new THREE.Mesh(RING, mat);
    mesh.position.set(x, y, z);
    let t = 0;
    this.add({
      obj: mesh,
      update: (dt) => {
        t += dt;
        const k = Math.min(1, t / dur);
        mesh.scale.setScalar(0.2 + radius * k);
        mat.opacity = 0.9 * (1 - k);
        return t < dur;
      },
      dispose: () => mat.dispose(),
    });
  }

  /** Flash disc on the ground (explosions, heals). */
  /** A see-through dome over (x, z) for `dur` seconds, fading in its last half second (Sun Ward). */
  dome(x: number, z: number, radius: number, color: THREE.ColorRepresentation, dur: number): void {
    const mat = addMat(color, 0.16);
    const mesh = new THREE.Mesh(HALF_SPHERE, mat);
    mesh.position.set(x, 0, z);
    mesh.scale.setScalar(radius);
    let t = 0;
    this.add({
      obj: mesh,
      update: (dt) => {
        t += dt;
        mat.opacity = 0.16 * Math.min(1, (dur - t) / 0.5);
        return t < dur;
      },
      dispose: () => mat.dispose(),
    });
  }

  flashDisc(x: number, z: number, radius: number, color: THREE.ColorRepresentation, dur = 0.3): void {
    const mat = addMat(color, 0.6);
    const mesh = new THREE.Mesh(DISC, mat);
    mesh.position.set(x, 0.06, z);
    mesh.scale.setScalar(radius);
    let t = 0;
    this.add({
      obj: mesh,
      update: (dt) => {
        t += dt;
        mat.opacity = 0.6 * (1 - t / dur);
        return t < dur;
      },
      dispose: () => mat.dispose(),
    });
  }

  /** The last enemy telegraph (the red ones) and how many there have been: the tutorial's first-danger tip. */
  lastTelegraph: { x: number; z: number; n: number } = { x: 0, z: 0, n: 0 };

  private noteTelegraph(x: number, z: number, color: THREE.ColorRepresentation): void {
    if (color === 0xff2a2a) this.lastTelegraph = { x, z, n: this.lastTelegraph.n + 1 };
  }

  /** Warning circle that fills up, then fires `onDone`. */
  telegraphCircle(x: number, z: number, radius: number, dur: number, onDone: () => void, color: THREE.ColorRepresentation = 0xff2a2a): Fx {
    this.noteTelegraph(x, z, color);
    const g = new THREE.Group();
    g.position.set(x, 0.04, z);
    const edgeMat = decalMat(color, 0.85);
    const fillMat = decalMat(color, 0.28);
    const edge = new THREE.Mesh(THIN_RING, edgeMat);
    edge.scale.setScalar(radius);
    const fill = new THREE.Mesh(DISC, fillMat);
    g.add(edge, fill);
    let t = 0;
    let cancelled = false;
    const fx: Fx & { cancel: () => void } = {
      obj: g,
      cancel: () => (cancelled = true),
      update: (dt) => {
        if (cancelled) return false;
        t += dt;
        const k = Math.min(1, t / dur);
        fill.scale.setScalar(Math.max(0.01, radius * k));
        edgeMat.opacity = 0.5 + 0.4 * Math.sin(t * 20);
        if (t >= dur) {
          onDone();
          return false;
        }
        return true;
      },
      dispose: () => {
        edgeMat.dispose();
        fillMat.dispose();
      },
    };
    return this.add(fx);
  }

  /**
   * A closing safe circle (a boss's Fire Ring, ): `color`
   * at low opacity covers the ground from the circle out to `outer`, and the
   * circle's edge is green. It shrinks from `r0` to `r1` in `shrink` s, holds
   * `hold` s, and ends early when `alive` says so. One mesh, one draw call.
   */
  closingRing(x: number, z: number, r0: number, r1: number, outer: number, shrink: number, hold: number, color: THREE.ColorRepresentation, alive: () => boolean = () => true): void {
    const u = {
      uIn: { value: r0 / outer },
      uEdge: { value: 0.35 / outer },
      uT: { value: 0 },
      uFade: { value: 1 },
      uColor: { value: new THREE.Color(color) },
      uSafe: { value: new THREE.Color(0x3aff6a) },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uIn; uniform float uEdge; uniform float uT; uniform float uFade; uniform vec3 uColor; uniform vec3 uSafe; varying vec2 vP;
        void main() {
          float d = length(vP);
          if (d < uIn - uEdge) discard;
          if (d < uIn) gl_FragColor = vec4(uSafe, 0.85 * uFade);
          else gl_FragColor = vec4(uColor, (0.24 + 0.1 * sin(uT * 7.0 + d * 40.0)) * uFade);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const mesh = new THREE.Mesh(DISC, mat);
    mesh.position.set(x, 0.05, z);
    mesh.scale.setScalar(outer);
    const end = shrink + hold;
    let t = 0;
    this.add({
      obj: mesh,
      update: (dt) => {
        t += dt;
        u.uT.value = t;
        u.uIn.value = (r0 + (r1 - r0) * Math.min(1, t / shrink)) / outer;
        u.uFade.value = Math.min(1, t / 0.4, (end - t) / 0.5);
        return t < end && alive();
      },
      dispose: () => mat.dispose(),
    });
  }

  /** A red lane from (x, z) that turns from `a0` at `turn` rad/s for `dur` seconds (a boss's Breath, ). One mesh. */
  sweepLane(x: number, z: number, a0: number, turn: number, len: number, w: number, dur: number, color: THREE.ColorRepresentation): void {
    const mat = decalMat(color, 0.5);
    const mesh = new THREE.Mesh(PLANE, mat);
    mesh.position.set(x, 0.06, z);
    mesh.scale.set(w, 1, len);
    let t = 0;
    this.add({
      obj: mesh,
      update: (dt) => {
        t += dt;
        mesh.rotation.y = a0 + turn * t + Math.PI;
        mat.opacity = 0.45 + 0.15 * Math.sin(t * 24);
        return t < dur;
      },
      dispose: () => mat.dispose(),
    });
  }

  /** Rectangular warning strip from (x,z) along `angle`, then fires `onDone`. */
  telegraphRect(x: number, z: number, angle: number, length: number, width: number, dur: number, onDone: () => void, color: THREE.ColorRepresentation = 0xff2a2a): Fx {
    this.noteTelegraph(x, z, color);
    const g = new THREE.Group();
    g.position.set(x, 0.05, z);
    g.rotation.y = angle + Math.PI;
    const edgeMat = decalMat(color, 0.35);
    const fillMat = decalMat(color, 0.35);
    const edge = new THREE.Mesh(PLANE, edgeMat);
    edge.scale.set(width, 1, length);
    const fill = new THREE.Mesh(PLANE, fillMat);
    fill.scale.set(width, 1, 0.01);
    g.add(edge, fill);
    let t = 0;
    return this.add({
      obj: g,
      update: (dt) => {
        t += dt;
        const k = Math.min(1, t / dur);
        fill.scale.set(width, 1, Math.max(0.01, length * k));
        if (t >= dur) {
          onDone();
          return false;
        }
        return true;
      },
      dispose: () => {
        edgeMat.dispose();
        fillMat.dispose();
      },
    });
  }

  /** Persistent ground circle controlled by caller; returns handle with set/remove. */
  groundCircle(x: number, z: number, radius: number, color: THREE.ColorRepresentation, opacity = 0.35): { obj: THREE.Group; set: (x: number, z: number) => void; done: () => void; mat: THREE.MeshBasicMaterial } {
    const g = new THREE.Group();
    g.position.set(x, 0.045, z);
    const mat = decalMat(color, opacity);
    const ringMat = decalMat(color, Math.min(1, opacity * 2.4));
    const disc = new THREE.Mesh(DISC, mat);
    disc.scale.setScalar(radius);
    const ring = new THREE.Mesh(RING, ringMat);
    ring.scale.setScalar(radius);
    g.add(disc, ring);
    let alive = true;
    let t = 0;
    this.add({
      obj: g,
      update: (dt) => {
        t += dt;
        ring.rotation.y += dt;
        return alive;
      },
      dispose: () => {
        mat.dispose();
        ringMat.dispose();
      },
    });
    return {
      obj: g,
      mat,
      set: (nx, nz) => g.position.set(nx, 0.045, nz),
      done: () => (alive = false),
    };
  }

  /** Glowing beam between two points. */
  beam(ax: number, ay: number, az: number, bx: number, by: number, bz: number, color: THREE.ColorRepresentation, width = 0.25, dur = 0.12): void {
    const mat = addMat(color, 0.9);
    const mesh = new THREE.Mesh(CUBE, mat);
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    mesh.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    mesh.scale.set(width, width, len);
    mesh.lookAt(bx, by, bz);
    let t = 0;
    this.add({
      obj: mesh,
      update: (dt) => {
        t += dt;
        const k = t / dur;
        mat.opacity = 0.9 * (1 - k);
        mesh.scale.x = mesh.scale.y = width * (1 - k * 0.5);
        return t < dur;
      },
      dispose: () => mat.dispose(),
    });
  }

  /** Jagged lightning bolt from sky (or a point) down to a target. */
  lightning(x: number, z: number, color: THREE.ColorRepresentation = 0xbfe8ff, fromX?: number, fromY?: number, fromZ?: number): void {
    const g = new THREE.Group();
    const mat = addMat(color, 1);
    let px = fromX ?? x + (Math.random() - 0.5) * 2;
    let py = fromY ?? 14;
    let pz = fromZ ?? z + (Math.random() - 0.5) * 2;
    const segs = 7;
    for (let i = 1; i <= segs; i++) {
      const t = i / segs;
      const nx = (fromX ?? x) + (x - (fromX ?? x)) * t + (i < segs ? (Math.random() - 0.5) * 1.2 : 0);
      const ny = py + (0.6 - py) * (1 / (segs - i + 1));
      const nz = (fromZ ?? z) + (z - (fromZ ?? z)) * t + (i < segs ? (Math.random() - 0.5) * 1.2 : 0);
      const seg = new THREE.Mesh(CUBE, mat);
      const len = Math.hypot(nx - px, ny - py, nz - pz);
      seg.position.set((px + nx) / 2, (py + ny) / 2, (pz + nz) / 2);
      seg.scale.set(0.16, 0.16, len);
      seg.lookAt(nx, ny, nz);
      g.add(seg);
      px = nx;
      py = ny;
      pz = nz;
    }
    let t = 0;
    this.add({
      obj: g,
      update: (dt) => {
        t += dt;
        mat.opacity = t < 0.08 ? 1 : Math.max(0, 1 - (t - 0.08) / 0.2);
        return t < 0.28;
      },
      dispose: () => mat.dispose(),
    });
  }

  /** A falling cube (meteor, hammer, rock) that lands after `dur` and calls `onLand`. */
  fallingBlock(x: number, z: number, size: number, color: THREE.ColorRepresentation, dur: number, onLand: () => void, emissive = true): void {
    const mat = emissive
      ? new THREE.MeshBasicMaterial({ color })
      : new THREE.MeshLambertMaterial({ color });
    const mesh = new THREE.Mesh(CUBE, mat);
    mesh.scale.setScalar(size);
    mesh.castShadow = true;
    const startY = 18;
    let t = 0;
    this.add({
      obj: mesh,
      update: (dt) => {
        t += dt;
        const k = Math.min(1, t / dur);
        mesh.position.set(x + (1 - k) * 4, startY * (1 - k * k) + size / 2, z - (1 - k) * 3);
        mesh.rotation.x += dt * 4;
        mesh.rotation.z += dt * 3;
        if (t >= dur) {
          onLand();
          return false;
        }
        return true;
      },
      dispose: () => mat.dispose(),
    });
  }

  /** Floating light column (loot beams, portals). */
  pillar(x: number, z: number, color: THREE.ColorRepresentation, height = 6, width = 0.3): { obj: THREE.Mesh; done: () => void } {
    const mat = addMat(color, 0.35);
    const mesh = new THREE.Mesh(CUBE, mat);
    mesh.scale.set(width, height, width);
    mesh.position.set(x, height / 2, z);
    let alive = true;
    let t = 0;
    this.add({
      obj: mesh,
      update: (dt) => {
        t += dt;
        mat.opacity = 0.25 + Math.sin(t * 3) * 0.1;
        mesh.rotation.y += dt;
        return alive;
      },
      dispose: () => mat.dispose(),
    });
    return { obj: mesh, done: () => (alive = false) };
  }

  // ---- weapon trails ---------------------------------

  private trails: Trail[] = [];

  /**
   * A ribbon behind a hand's weapon while `m`'s current move is between `from`
   * and `to` (0–1), each point fading over 0.2 s. One draw call; the ribbons
   * are pooled, at most `TRAIL_POOL`, the oldest reused.
   */
  moveTrail(m: CharModel, hand: THREE.Object3D, reach: number, color: THREE.ColorRepresentation, from: number, to: number): void {
    let tr = this.trails.find((x) => !x.live);
    if (!tr) {
      if (this.trails.length < TRAIL_POOL) this.trails.push((tr = new Trail()));
      else tr = this.trails.reduce((a, b) => (a.started < b.started ? a : b));
    }
    const fresh = !tr.live;
    tr.start(m, hand, reach, color, from, to);
    if (fresh) this.add({ obj: tr.mesh, update: (dt) => tr.update(dt), dispose: () => tr.stop() });
  }
}

/** Points a trail keeps, how long each lasts, s, and how many trails can draw at once. */
const TRAIL_N = 28;
const TRAIL_LIFE = 0.2;
const TRAIL_POOL = 6;
const TV = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d0: new THREE.Vector3(), d1: new THREE.Vector3(), e0: new THREE.Vector3(), e1: new THREE.Vector3(), sh: new THREE.Vector3(), tip: new THREE.Vector3(), mid: new THREE.Vector3() };
let trailClock = 0;

/** One weapon trail: the last points of the weapon's tip and middle, as a strip of quads. */
class Trail {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly pos = new Float32Array(TRAIL_N * 2 * 3);
  private readonly col = new Float32Array(TRAIL_N * 2 * 3);
  /** Each point: tip, middle, shoulder (x, y, z each) and age. */
  private readonly pts: Float32Array = new Float32Array(TRAIL_N * 10);
  private n = 0;
  private m: CharModel | null = null;
  private hand: THREE.Object3D | null = null;
  private action: CharModel['action'] = null;
  private reach = 1;
  private from = 0;
  private to = 1;
  private readonly color = new THREE.Color();
  live = false;
  started = 0;

  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    for (let i = 0; i < TRAIL_N - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    g.setIndex(idx);
    g.setDrawRange(0, 0);
    // the ribbon moves with its weapon: never culled by a stale bounding sphere
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
  }

  start(m: CharModel, hand: THREE.Object3D, reach: number, color: THREE.ColorRepresentation, from: number, to: number): void {
    this.m = m;
    this.hand = hand;
    this.action = m.action;
    this.reach = reach;
    this.from = from;
    this.to = to;
    this.color.set(color);
    this.n = 0;
    this.live = true;
    this.started = ++trailClock;
  }

  /** Off the screen (its effect ended or the effects were cleared): free for the next trail. */
  stop(): void {
    this.live = false;
    this.n = 0;
    this.m = null;
    this.hand = null;
    this.mesh.geometry.setDrawRange(0, 0);
  }

  /** The weapon's tip, middle and the arm's shoulder now, in world space. */
  private sample(): boolean {
    const h = this.hand;
    if (!h || !h.parent || !this.m?.root.parent) return false;
    h.updateWorldMatrix(true, false);
    TV.a.set(0, 0, this.reach).applyMatrix4(h.matrixWorld);
    TV.b.set(0, 0, this.reach * 0.5).applyMatrix4(h.matrixWorld);
    TV.c.setFromMatrixPosition(h.parent.matrixWorld);
    return true;
  }

  private push(tip: THREE.Vector3, mid: THREE.Vector3, sh: THREE.Vector3, age: number): void {
    if (this.n >= TRAIL_N) {
      this.pts.copyWithin(0, 10);
      this.n--;
    }
    const o = this.n * 10;
    this.pts[o] = tip.x;
    this.pts[o + 1] = tip.y;
    this.pts[o + 2] = tip.z;
    this.pts[o + 3] = mid.x;
    this.pts[o + 4] = mid.y;
    this.pts[o + 5] = mid.z;
    this.pts[o + 6] = sh.x;
    this.pts[o + 7] = sh.y;
    this.pts[o + 8] = sh.z;
    this.pts[o + 9] = age;
    this.n++;
  }

  update(dt: number): boolean {
    const P = this.pts;
    for (let i = 0; i < this.n; i++) P[i * 10 + 9] += dt;
    // drop the faded points from the old end
    let drop = 0;
    while (drop < this.n && P[drop * 10 + 9] > TRAIL_LIFE) drop++;
    if (drop) {
      P.copyWithin(0, drop * 10, this.n * 10);
      this.n -= drop;
    }
    const m = this.m;
    const same = !!m && m.action === this.action;
    const u = same ? m.moveAt() : -1;
    const sampling = u >= this.from && u <= this.to;
    // before the window opens the trail waits for it (the move has only just begun)
    const waiting = same && u < this.from;
    if (sampling && this.sample()) {
      if (this.n) {
        // fill a fast swing's gap with points round the shoulder, so the ribbon curves as the blade did
        const o = (this.n - 1) * 10;
        TV.d0.set(P[o] - P[o + 6], P[o + 1] - P[o + 7], P[o + 2] - P[o + 8]);
        TV.d1.subVectors(TV.a, TV.c);
        TV.e0.set(P[o + 3] - P[o + 6], P[o + 4] - P[o + 7], P[o + 5] - P[o + 8]);
        TV.e1.subVectors(TV.b, TV.c);
        const ang = TV.d0.angleTo(TV.d1);
        const steps = Math.min(8, Math.ceil(ang / 0.18));
        const sx = P[o + 6];
        const sy = P[o + 7];
        const sz = P[o + 8];
        const age0 = P[o + 9];
        for (let j = 1; j < steps; j++) {
          const t = j / steps;
          const sh = TV.sh.set(sx + (TV.c.x - sx) * t, sy + (TV.c.y - sy) * t, sz + (TV.c.z - sz) * t);
          const tip = slerpDir(TV.d0, TV.d1, t, TV.tip).add(sh);
          const mid = slerpDir(TV.e0, TV.e1, t, TV.mid).add(sh);
          this.push(tip, mid, sh, age0 * (1 - t));
        }
      }
      this.push(TV.a, TV.b, TV.c, 0);
    }
    if (!sampling && !waiting && this.n === 0) return false;
    // the strip: tip and middle per point, brightest at the newest
    for (let i = 0; i < this.n; i++) {
      const o = i * 10;
      const k = Math.max(0, 1 - P[o + 9] / TRAIL_LIFE) * 0.75;
      const v = i * 6;
      for (let j = 0; j < 6; j++) this.pos[v + j] = P[o + j];
      const c = this.color;
      // the tip bright, the middle a quarter as bright: the blade's edge leads
      this.col[v] = c.r * k;
      this.col[v + 1] = c.g * k;
      this.col[v + 2] = c.b * k;
      this.col[v + 3] = c.r * k * 0.25;
      this.col[v + 4] = c.g * k * 0.25;
      this.col[v + 5] = c.b * k * 0.25;
    }
    const g = this.mesh.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.color.needsUpdate = true;
    g.setDrawRange(0, Math.max(0, this.n - 1) * 6);
    return true;
  }
}

/** The direction turned from `a` to `b` by `t`, its length eased between theirs, into `out`. */
function slerpDir(a: THREE.Vector3, b: THREE.Vector3, t: number, out: THREE.Vector3): THREE.Vector3 {
  const la = a.length();
  const lb = b.length();
  const ang = a.angleTo(b);
  if (ang < 1e-3 || la < 1e-6 || lb < 1e-6) return out.copy(a).lerp(b, t);
  const s = Math.sin(ang);
  const wa = Math.sin((1 - t) * ang) / s / la;
  const wb = Math.sin(t * ang) / s / lb;
  return out.set(a.x * wa + b.x * wb, a.y * wa + b.y * wb, a.z * wa + b.z * wb).multiplyScalar(la + (lb - la) * t);
}
