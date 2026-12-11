import * as THREE from 'three';
import { gfx } from './gfx';

export interface ParticleOpts {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  life?: number;
  size?: number;
  color: THREE.ColorRepresentation;
  gravity?: number;
  drag?: number;
  glow?: boolean;
  shrink?: boolean;
}

class Pool {
  readonly mesh: THREE.InstancedMesh;
  readonly max: number;
  count = 0;
  px: Float32Array;
  py: Float32Array;
  pz: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  vz: Float32Array;
  life: Float32Array;
  maxLife: Float32Array;
  size: Float32Array;
  grav: Float32Array;
  drag: Float32Array;
  shrink: Uint8Array;
  rot: Float32Array;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();
  private c = new THREE.Color();

  constructor(max: number, material: THREE.Material) {
    this.max = max;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.px = new Float32Array(max);
    this.py = new Float32Array(max);
    this.pz = new Float32Array(max);
    this.vx = new Float32Array(max);
    this.vy = new Float32Array(max);
    this.vz = new Float32Array(max);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.size = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.shrink = new Uint8Array(max);
    this.rot = new Float32Array(max);
  }

  emit(o: ParticleOpts): void {
    let i = this.count;
    if (i >= this.max) i = Math.floor(Math.random() * this.max);
    else this.count++;
    this.px[i] = o.x;
    this.py[i] = o.y;
    this.pz[i] = o.z;
    this.vx[i] = o.vx ?? 0;
    this.vy[i] = o.vy ?? 0;
    this.vz[i] = o.vz ?? 0;
    this.life[i] = this.maxLife[i] = o.life ?? 0.8;
    this.size[i] = o.size ?? 0.15;
    this.grav[i] = o.gravity ?? 0;
    this.drag[i] = o.drag ?? 1;
    this.shrink[i] = o.shrink === false ? 0 : 1;
    this.rot[i] = Math.random() * 6;
    this.c.set(o.color);
    this.mesh.instanceColor!.setXYZ(i, this.c.r, this.c.g, this.c.b);
  }

  update(dt: number): void {
    let i = 0;
    while (i < this.count) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        // swap-remove
        const last = --this.count;
        if (i !== last) this.copy(last, i);
        continue;
      }
      const dragK = Math.exp(-this.drag[i] * dt);
      this.vx[i] *= dragK;
      this.vz[i] *= dragK;
      this.vy[i] = this.vy[i] * dragK - this.grav[i] * dt;
      this.px[i] += this.vx[i] * dt;
      this.py[i] += this.vy[i] * dt;
      this.pz[i] += this.vz[i] * dt;
      if (this.py[i] < 0.02 && this.grav[i] > 0) {
        this.py[i] = 0.02;
        this.vy[i] *= -0.3;
        this.vx[i] *= 0.6;
        this.vz[i] *= 0.6;
      }
      this.rot[i] += dt * 3;
      const t = this.life[i] / this.maxLife[i];
      const sz = this.size[i] * (this.shrink[i] ? Math.min(1, t * 1.6) : 1);
      this.p.set(this.px[i], this.py[i], this.pz[i]);
      this.e.set(this.rot[i], this.rot[i] * 0.7, 0);
      this.q.setFromEuler(this.e);
      this.s.set(sz, sz, sz);
      this.m.compose(this.p, this.q, this.s);
      this.mesh.setMatrixAt(i, this.m);
      i++;
    }
    this.mesh.count = this.count;
    // upload only the live particles, not the whole pool
    this.mesh.instanceMatrix.clearUpdateRanges();
    this.mesh.instanceMatrix.addUpdateRange(0, this.count * 16);
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.clearUpdateRanges();
      this.mesh.instanceColor.addUpdateRange(0, this.count * 3);
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  private copy(from: number, to: number): void {
    this.px[to] = this.px[from];
    this.py[to] = this.py[from];
    this.pz[to] = this.pz[from];
    this.vx[to] = this.vx[from];
    this.vy[to] = this.vy[from];
    this.vz[to] = this.vz[from];
    this.life[to] = this.life[from];
    this.maxLife[to] = this.maxLife[from];
    this.size[to] = this.size[from];
    this.grav[to] = this.grav[from];
    this.drag[to] = this.drag[from];
    this.shrink[to] = this.shrink[from];
    this.rot[to] = this.rot[from];
    const ic = this.mesh.instanceColor!;
    ic.setXYZ(to, ic.getX(from), ic.getY(from), ic.getZ(from));
  }

  clear(): void {
    this.count = 0;
    this.mesh.count = 0;
  }
}

/** A burst's particle count under the active preset (at least one, so effects never vanish). */
function budget(count: number): number {
  const keep = gfx().particles;
  return keep >= 1 || count <= 0 ? count : Math.max(1, Math.round(count * keep));
}

/** Pooled cube particles: one solid pool and one additive "glow" pool. */
export class Particles {
  readonly group = new THREE.Group();
  private solid: Pool;
  private glow: Pool;

  constructor(max = 2500) {
    this.solid = new Pool(max, new THREE.MeshLambertMaterial({ color: 0xffffff }));
    this.glow = new Pool(
      max,
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.group.add(this.solid.mesh, this.glow.mesh);
  }

  /** Single emits are kept at the preset's rate (gfx().particles); bursts and rings shrink instead. `budgeted`: the caller already scaled its rate (ambient effects). */
  emit(o: ParticleOpts, budgeted = false): void {
    const keep = gfx().particles;
    if (!budgeted && keep < 1 && Math.random() > keep) return;
    this.put(o);
  }

  private put(o: ParticleOpts): void {
    (o.glow ? this.glow : this.solid).emit(o);
  }

  burst(
    x: number,
    y: number,
    z: number,
    count: number,
    color: THREE.ColorRepresentation | THREE.ColorRepresentation[],
    opts: { speed?: number; up?: number; life?: number; size?: number; gravity?: number; glow?: boolean; spread?: number; drag?: number } = {},
  ): void {
    count = budget(count);
    const speed = opts.speed ?? 4;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.7);
      const c = Array.isArray(color) ? color[Math.floor(Math.random() * color.length)] : color;
      const sp = opts.spread ?? 0.2;
      this.put({
        x: x + (Math.random() - 0.5) * sp,
        y: y + (Math.random() - 0.5) * sp,
        z: z + (Math.random() - 0.5) * sp,
        vx: Math.cos(a) * s,
        vz: Math.sin(a) * s,
        vy: (opts.up ?? 3) * (0.4 + Math.random() * 0.8),
        life: (opts.life ?? 0.7) * (0.6 + Math.random() * 0.6),
        size: (opts.size ?? 0.14) * (0.6 + Math.random() * 0.8),
        gravity: opts.gravity ?? 12,
        drag: opts.drag ?? 1.5,
        color: c,
        glow: opts.glow,
      });
    }
  }

  ring(x: number, y: number, z: number, radius: number, count: number, color: THREE.ColorRepresentation, glow = true, outward = 2): void {
    count = budget(count);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      this.put({
        x: x + Math.cos(a) * radius,
        y,
        z: z + Math.sin(a) * radius,
        vx: Math.cos(a) * outward,
        vz: Math.sin(a) * outward,
        vy: 0.5 + Math.random(),
        life: 0.5 + Math.random() * 0.3,
        size: 0.14,
        color,
        glow,
        drag: 2,
      });
    }
  }

  update(dt: number): void {
    this.solid.update(dt);
    this.glow.update(dt);
  }

  clear(): void {
    this.solid.clear();
    this.glow.clear();
  }
}
