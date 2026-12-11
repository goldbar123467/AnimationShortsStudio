import * as THREE from 'three';

/**
 * A blade's trail: a ribbon between a base and a tip
 * point sampled each frame while it is on, fading out over `life` s. One
 * additive mesh; drawn only while a sample is alive.
 */
export class Ribbon {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly base: THREE.Vector3[] = [];
  private readonly tip: THREE.Vector3[] = [];
  private readonly age: number[] = [];
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  on = false;

  constructor(
    color: THREE.ColorRepresentation,
    private readonly max = 18,
    private readonly life = 0.16,
  ) {
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 2 * 3);
    this.col = new Float32Array(max * 2 * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const idx: number[] = [];
    for (let i = 0; i < max - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 5;
  }

  /** A sample this frame (world space), while `on`. */
  push(base: THREE.Vector3, tip: THREE.Vector3): void {
    if (!this.on) return;
    this.base.unshift(base.clone());
    this.tip.unshift(tip.clone());
    this.age.unshift(0);
    if (this.base.length > this.max) {
      this.base.pop();
      this.tip.pop();
      this.age.pop();
    }
  }

  update(dt: number): void {
    for (let i = 0; i < this.age.length; i++) this.age[i] += dt;
    while (this.age.length && this.age[this.age.length - 1] > this.life) {
      this.base.pop();
      this.tip.pop();
      this.age.pop();
    }
    const n = this.base.length;
    this.mesh.visible = n >= 2;
    if (n < 2) return;
    for (let i = 0; i < this.max; i++) {
      const j = Math.min(i, n - 1);
      const b = this.base[j];
      const t = this.tip[j];
      const f = Math.max(0, 1 - this.age[j] / this.life) * (1 - j / n);
      this.pos.set([b.x, b.y, b.z, t.x, t.y, t.z], i * 6);
      // the edge glows, the base fades
      this.col.set([f * 0.15, f * 0.15, f * 0.15, f, f, f], i * 6);
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.color.needsUpdate = true;
    this.mesh.geometry.setDrawRange(0, (n - 1) * 6);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
