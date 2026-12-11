import * as THREE from 'three';
import { gfx } from '../fx/gfx';

/**
 * The menu backdrop's day: a gradient sky with a sun's
 * glow at the horizon (in the dome's vertices, so no pixel costs more), a sea of block clouds under the floating islands and a
 * few drifting past them, a flock of birds circling, and waterfalls pouring
 * off the islands. Each group is one draw call (instanced), and every motion is
 * a sine or a drift: nothing here is game state.
 */

/** The sky's colors: overhead, the warm haze at the horizon, and the open sky below the islands. */
export const SKY = { top: '#3a8cf0', horizon: '#ffe0b8', below: '#6cb8ff', deep: '#3f9bf0', sun: '#fff0c8', fog: '#c4e2ff' } as const;

/** Where the sun's glow sits: low over the islands behind the hero, so Orbit's camera sees it. */
const SUN_DIR = new THREE.Vector3(-0.55, 0.06, -0.83).normalize();

/** What lies under the horizon: the menu's open sky, or a scene's haze over land far below (the welcome's islands). */
export interface SkyBelow {
  below: string;
  deep: string;
  /** The sea of clouds under the islands (the menu's); a scene with land below keeps only those at the islands' height. */
  lowClouds?: boolean;
}

/** The dome's color in a direction: overhead blue to a warm haze at the horizon and open sky below, with the sun's halo. */
function skyColor(d: THREE.Vector3, out: THREE.Color, under: SkyBelow = SKY): THREE.Color {
  const top = new THREE.Color(SKY.top);
  const hz = new THREE.Color(SKY.horizon);
  const below = new THREE.Color(under.below);
  const deep = new THREE.Color(under.deep);
  const h = d.y;
  const smooth = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  if (h >= 0) out.copy(hz).lerp(top, Math.pow(Math.min(1, h), 0.55));
  else out.copy(hz).lerp(below, smooth(0, 0.18, -h)).lerp(deep, smooth(0.18, 0.9, -h));
  const s = Math.max(0, d.dot(SUN_DIR));
  const sun = new THREE.Color(SKY.sun);
  return out.add(sun.multiplyScalar(Math.pow(s, 24) * 0.5 + Math.pow(s, 5) * 0.24));
}

interface Cloud {
  x: number;
  y: number;
  z: number;
  speed: number;
  /** A cloud draws while the preset's share is above this (Performance keeps fewer). */
  rank: number;
  /** Its boxes: offset and size from the cloud's middle. */
  parts: { dx: number; dy: number; dz: number; sx: number; sy: number; sz: number }[];
}

interface Bird {
  r: number;
  h: number;
  speed: number;
  phase: number;
  flap: number;
}

const CLOUD_RANGE = 95;
const MAX_FALLS = 14;

export class DaySky {
  readonly group = new THREE.Group();
  private clouds: Cloud[] = [];
  private cloudMesh: THREE.InstancedMesh;
  private birds: Bird[] = [];
  private birdMesh: THREE.InstancedMesh;
  private fallMesh: THREE.InstancedMesh;
  private fallTex: THREE.CanvasTexture;
  private dummy = new THREE.Object3D();
  private t = 0;

  constructor(seed = 11, under: SkyBelow = SKY) {
    let s = seed;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);

    // the dome: its colors baked into its vertices (no per-pixel work: the Chromebook budget), drawn first behind everything
    const domeGeo = new THREE.SphereGeometry(100, 48, 32);
    const pos = domeGeo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const v = new THREE.Vector3();
    const c = new THREE.Color();
    for (let k = 0; k < pos.count; k++) {
      skyColor(v.fromBufferAttribute(pos, k).normalize(), c, under);
      cols.set([c.r, c.g, c.b], k * 3);
    }
    domeGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const dome = new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false }));
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    this.group.add(dome);

    // clouds: a sea of them under the islands, a few drifting at the islands' height
    // few boxes, spread wide: their overlap is what a low-end GPU pays for
    const cloudCount = 24;
    for (let i = 0; i < cloudCount; i++) {
      const low = i < 17;
      const a = rnd() * Math.PI * 2;
      const r = 18 + rnd() * (CLOUD_RANGE - 18);
      const big = low ? 1.6 + rnd() * 1.6 : 0.8 + rnd() * 0.8;
      const parts: Cloud['parts'] = [];
      const n = 2 + Math.floor(rnd() * 3);
      for (let k = 0; k < n; k++) parts.push({ dx: (rnd() - 0.5) * 6 * big, dy: (rnd() - 0.3) * 0.8 * big, dz: (rnd() - 0.5) * 3 * big, sx: (2.5 + rnd() * 3) * big, sy: (0.8 + rnd() * 0.9) * big, sz: (2 + rnd() * 2.5) * big });
      const cloud = { x: Math.cos(a) * r, y: low ? -9 - rnd() * 8 : 7 + rnd() * 7, z: Math.sin(a) * r, speed: 0.6 + rnd() * 0.9, rank: rnd(), parts };
      // a scene with land below keeps only those at the islands' height (built either way, so they stay where they are)
      if (!low || under.lowClouds !== false) this.clouds.push(cloud);
    }
    const parts = this.clouds.reduce((n, c) => n + c.parts.length, 0);
    // unlit: each face's shade is in its vertices, white on top to a pale blue underneath
    const cloudGeo = new THREE.BoxGeometry(1, 1, 1);
    const nrm = cloudGeo.attributes.normal;
    const shade = new Float32Array(nrm.count * 3);
    for (let k = 0; k < nrm.count; k++) {
      const ny = nrm.getY(k);
      const t = ny > 0.5 ? [1, 1, 1] : ny < -0.5 ? [0.78, 0.86, 0.98] : [0.92, 0.95, 1];
      shade.set(t, k * 3);
    }
    cloudGeo.setAttribute('color', new THREE.BufferAttribute(shade, 3));
    this.cloudMesh = new THREE.InstancedMesh(cloudGeo, new THREE.MeshBasicMaterial({ vertexColors: true }), parts);
    this.cloudMesh.frustumCulled = false;
    this.group.add(this.cloudMesh);

    // birds: three small flocks circling the islands, a body and two wings each
    for (let f = 0; f < 3; f++) {
      const r = 22 + f * 6;
      const h = 2 + f * 1.6;
      const speed = (0.11 + f * 0.03) * (f === 1 ? -1 : 1);
      const phase = rnd() * Math.PI * 2;
      for (let k = 0; k < 4; k++) this.birds.push({ r: r + (rnd() - 0.5) * 2.5, h: h + (rnd() - 0.5) * 1.2, speed, phase: phase + k * 0.07 + rnd() * 0.04, flap: rnd() * 6 });
    }
    this.birdMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#2e3448' }), this.birds.length * 3);
    this.birdMesh.frustumCulled = false;
    this.group.add(this.birdMesh);

    // waterfalls: streaks of white and pale blue running down, fading out below
    const cv = document.createElement('canvas');
    cv.width = 16;
    cv.height = 64;
    const ctx = cv.getContext('2d')!;
    for (let x = 0; x < 16; x++)
      for (let y = 0; y < 64; y++) {
        const streak = Math.sin(x * 1.9 + Math.floor(y / 6) * 2.3) > 0.2;
        ctx.fillStyle = streak ? 'rgba(255,255,255,0.95)' : 'rgba(150,205,255,0.8)';
        ctx.fillRect(x, y, 1, 1);
      }
    this.fallTex = new THREE.CanvasTexture(cv);
    this.fallTex.magFilter = THREE.NearestFilter;
    this.fallTex.wrapS = this.fallTex.wrapT = THREE.RepeatWrapping;
    this.fallTex.repeat.set(1, 3);
    const fallGeo = new THREE.PlaneGeometry(1, 1, 1, 4);
    // its top at 0, hanging down; alpha fades toward the bottom
    fallGeo.translate(0, -0.5, 0);
    const alpha = new Float32Array(fallGeo.attributes.position.count);
    for (let i = 0; i < alpha.length; i++) alpha[i] = 1 + fallGeo.attributes.position.getY(i);
    fallGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(alpha.length * 3).map((_, i) => alpha[Math.floor(i / 3)]), 3));
    const fallMat = new THREE.MeshBasicMaterial({ map: this.fallTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true, opacity: 0.9 });
    fallMat.onBeforeCompile = (sh) => {
      // the vertex color is the fade, not a tint
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.a *= vColor.r;');
    };
    this.fallMesh = new THREE.InstancedMesh(fallGeo, fallMat, MAX_FALLS);
    this.fallMesh.count = 0;
    this.fallMesh.frustumCulled = false;
    this.group.add(this.fallMesh);
  }

  /** Shade the clouds toward slate, 0 (white) to 1 (a storm's): the welcome cutscene's sky turning. */
  shade(k: number): void {
    (this.cloudMesh.material as THREE.MeshBasicMaterial).color.setRGB(1 - 0.62 * k, 1 - 0.58 * k, 1 - 0.5 * k);
  }

  /** The fog that matches the haze. */
  static fog(): THREE.Fog {
    return new THREE.Fog(SKY.fog, 34, 130);
  }

  /**
   * One frame: clouds drift and wrap round, birds circle and flap, water runs.
   * `falls`: the islands that pour a waterfall this frame, with the spot under
   * their front edge, its width and its length.
   */
  update(dt: number, falls: { x: number; y: number; z: number; yaw: number; w: number; len: number }[]): void {
    this.t += dt;
    const d = this.dummy;

    let i = 0;
    // the preset's share of clouds: all of them above Performance, about 60% on it
    const share = 0.33 + gfx().particles * 0.67;
    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > CLOUD_RANGE) c.x -= CLOUD_RANGE * 2;
      if (c.rank > share) continue;
      for (const p of c.parts) {
        d.position.set(c.x + p.dx, c.y + p.dy, c.z + p.dz);
        d.rotation.set(0, 0, 0);
        d.scale.set(p.sx, p.sy, p.sz);
        d.updateMatrix();
        this.cloudMesh.setMatrixAt(i++, d.matrix);
      }
    }
    this.cloudMesh.count = i;
    this.cloudMesh.instanceMatrix.needsUpdate = true;

    i = 0;
    for (const b of this.birds) {
      const a = this.t * b.speed + b.phase;
      const x = Math.cos(a) * b.r;
      const z = 1 + Math.sin(a) * b.r;
      const y = b.h + Math.sin(this.t * 0.7 + b.phase * 3) * 0.6;
      const yaw = Math.atan2(-Math.sin(a) * Math.sign(b.speed), Math.cos(a) * Math.sign(b.speed));
      const flap = Math.sin(this.t * 9 + b.flap) * 0.7;
      d.position.set(x, y, z);
      d.rotation.set(0, yaw, 0);
      d.scale.set(0.26, 0.2, 0.8);
      d.updateMatrix();
      this.birdMesh.setMatrixAt(i++, d.matrix);
      for (const side of [-1, 1]) {
        d.position.set(x, y, z);
        d.rotation.set(0, yaw, side * flap);
        d.translateX(side * 0.48);
        d.scale.set(0.8, 0.06, 0.38);
        d.updateMatrix();
        this.birdMesh.setMatrixAt(i++, d.matrix);
      }
    }
    this.birdMesh.instanceMatrix.needsUpdate = true;

    this.fallTex.offset.y += dt * 1.4;
    const n = Math.min(MAX_FALLS, falls.length);
    for (let k = 0; k < n; k++) {
      const f = falls[k];
      d.position.set(f.x, f.y, f.z);
      d.rotation.set(0, f.yaw, 0);
      d.scale.set(f.w, f.len, 1);
      d.updateMatrix();
      this.fallMesh.setMatrixAt(k, d.matrix);
    }
    this.fallMesh.count = n;
    this.fallMesh.instanceMatrix.needsUpdate = true;
  }
}
