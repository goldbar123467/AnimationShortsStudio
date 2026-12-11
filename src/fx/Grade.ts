/**
 * A film's color grade and grain: the scene draws to the screen
 * as ever (its antialiasing and the silhouette's stencil untouched), the
 * finished frame is copied into a texture, and one full-screen triangle
 * grades it back. The copy holds the screen's own sRGB bytes, so the shader
 * needs no gamma math: one texture read, one color matrix and offset
 * (`gradeMatrix`) and the vignette a pixel, cheap on the Performance preset.
 * `gradeColor` (`gradeMath.ts`), which the tests hold to the readability
 * bounds, runs the same map.
 */
import * as THREE from 'three';
import { MONO_RED, MONO_RED_FROM, VIGNETTE_RAMP, VIGNETTE_START, filterMap, type ColorFilter, type Grade } from './gradeMath';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FRAG = /* glsl */ `
uniform sampler2D tScene;
uniform mat3 uM;
uniform vec3 uB;
uniform float uVignette;
uniform float uMono;
uniform float uAspect;
uniform float uGrain;
uniform float uTime;
varying vec2 vUv;

void main() {
  // the screen's own sRGB bytes, graded (the biome's, then the player's filter) and written back as sRGB
  vec3 c = uM * texture2D(tScene, vUv).rgb + uB;
  // Black and white: the color goes, but danger red's
  float y = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = y + (c - y) * max(1.0 - uMono, clamp((c.r - max(c.g, c.b) - ${MONO_RED_FROM.toFixed(3)}) * ${MONO_RED.toFixed(1)}, 0.0, 1.0));
  vec2 d = (vUv - 0.5) * vec2(uAspect, 1.0);
  c *= 1.0 - uVignette * clamp((dot(d, d) - ${VIGNETTE_START.toFixed(4)}) * ${VIGNETTE_RAMP.toFixed(4)}, 0.0, 1.0);
  // grain: a new speckle each frame, strongest in the mids
  float n = fract(sin(dot(vUv * vec2(1873.1, 4219.7) + uTime * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
  c += (n - 0.5) * uGrain * 0.16 * (1.0 - abs(y - 0.5));
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

export class GradePass {
  private frame: THREE.FramebufferTexture | null = null;
  private readonly mat: THREE.ShaderMaterial;
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly size = new THREE.Vector2();

  constructor() {
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: null },
        uM: { value: new THREE.Matrix3() },
        uB: { value: new THREE.Vector3() },
        uVignette: { value: 0 },
        uMono: { value: 0 },
        uAspect: { value: 1 },
        uGrain: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      depthTest: false,
      depthWrite: false,
    });
    // one triangle over the whole screen
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const tri = new THREE.Mesh(geo, this.mat);
    tri.frustumCulled = false;
    this.scene.add(tri);
  }

  /** Draw the frame (`draw`, to the screen), then grade it in place: the grade, then the filter, then grain. */
  render(renderer: THREE.WebGLRenderer, g: Grade, filter: ColorFilter, draw: () => void, grain = 0, time = 0): void {
    draw();
    renderer.getDrawingBufferSize(this.size);
    const w = Math.max(1, Math.floor(this.size.x));
    const h = Math.max(1, Math.floor(this.size.y));
    if (!this.frame || this.frame.image.width !== w || this.frame.image.height !== h) {
      this.frame?.dispose();
      this.frame = new THREE.FramebufferTexture(w, h);
    }
    renderer.copyFramebufferToTexture(this.frame);
    const u = this.mat.uniforms;
    u.tScene.value = this.frame;
    const { m, b, vignette, mono } = filterMap(g, filter);
    (u.uM.value as THREE.Matrix3).set(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8]);
    (u.uB.value as THREE.Vector3).set(b[0], b[1], b[2]);
    u.uVignette.value = vignette;
    u.uMono.value = mono;
    u.uAspect.value = w / h;
    u.uGrain.value = grain;
    u.uTime.value = time % 100;
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.render(this.scene, this.cam);
    renderer.autoClear = autoClear;
  }

  dispose(): void {
    this.frame?.dispose();
    this.frame = null;
    this.mat.dispose();
  }
}
