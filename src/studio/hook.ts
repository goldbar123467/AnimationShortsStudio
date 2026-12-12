/**
 * `window.__studio`: what `npm run record` and `npm run review` drive in headless Chromium. A frame on, drawn with
 * its overlay, as a JPEG; a seek; a frame's cost; the camera and an actor as they stand; and the sound pass, which
 * plays a second copy of the film in real time with its sound on and nothing drawn, recording what it plays.
 *
 * In a render every step reseeds Math.random from its number, so frame n is the same whether a page drew the n - 1
 * frames before it or skipped them: the recorder's workers each skip to their stretch and meet without a seam.
 */
import * as THREE from 'three';
import type { Body, Box, Part, V3 } from '../engine/clips';
import type { Film } from '../engine/Film';
import { audio } from '../fx/Audio';

export interface HookCtx {
  film(): Film;
  seek(t: number): void;
  draw(): void;
  composite(): HTMLCanvasElement;
  /** A fresh copy of the film on its own sets (the sound pass's). */
  make(sound: boolean): Film;
  gl: THREE.WebGLRenderer;
  /** A render's seed: restarts Math.random for step `i` (see `seedRandom`). */
  reseed?: (i: number) => void;
}

export function installHook(c: HookCtx): void {
  // steps taken since the page opened: the n-th step is reseeded from n
  let steps = 0;
  const step = (dt: number) => {
    c.reseed?.(++steps);
    c.film().step(dt);
  };
  /** Step `dt` and draw the frame with its overlay; a JPEG data URL. */
  const frame = (dt: number, quality = 0.92): string => {
    if (c.film().t > 0 || dt > 0) step(dt);
    c.draw();
    return c.composite().toDataURL('image/jpeg', quality);
  };
  // what the film plays, by name, and the beds it starts (a sound pass's review)
  const heard: Record<string, number> = {};
  const bedsStarted: string[] = [];
  const playSound = audio.play.bind(audio);
  audio.play = (name, vol) => {
    heard[name] = (heard[name] ?? 0) + 1;
    playSound(name, vol);
  };
  const startBed = audio.bed.bind(audio);
  audio.bed = (kind, vol, fade) => {
    bedsStarted.push(kind);
    return startBed(kind, vol, fade);
  };

  (window as unknown as { __studio: unknown }).__studio = {
    get dur() {
      return c.film().def.script.dur;
    },
    get t() {
      return c.film().t;
    },
    get done() {
      return c.film().done;
    },
    get id() {
      return c.film().def.id;
    },
    get aspect() {
      return c.film().def.aspect ?? '16:9';
    },
    seek: c.seek,
    /** Step `dt` and draw the frame with its overlay; a JPEG data URL. */
    frame,
    /** `frame`, with the story time it reached: the recorder's one call a frame. */
    next(dt: number, quality = 0.92): { jpeg: string; t: number } {
      const jpeg = frame(dt, quality);
      return { jpeg, t: c.film().t };
    },
    /** `n` steps of `dt` with nothing drawn: a resumed render, or a worker's stretch, reaches its frame exactly. */
    skip(n: number, dt: number): void {
      for (let i = 0; i < n; i++) step(dt);
    },
    /** The sounds played and the beds started since the page opened. */
    heard(): { sounds: Record<string, number>; beds: string[] } {
      return { sounds: { ...heard }, beds: [...bedsStarted] };
    },
    /** The cost of a frame at `t`: draw calls, triangles, and ms a frame over `n` frames rendered and finished. */
    bench(t: number, n = 10): { calls: number; triangles: number; ms: number } {
      c.seek(t);
      const r = c.gl;
      r.info.autoReset = true;
      c.film().render(r);
      const calls = r.info.render.calls;
      const triangles = r.info.render.triangles;
      const g = r.getContext();
      const t0 = performance.now();
      for (let i = 0; i < n; i++) {
        c.film().render(r);
        g.finish();
      }
      return { calls, triangles, ms: (performance.now() - t0) / n };
    },
    /** The shot camera as it stands: where, where it looks along, its lens. */
    camera(): { x: number; y: number; z: number; dir: [number, number, number]; fov: number } {
      const cam = c.film().camera;
      const d = cam.getWorldDirection(new THREE.Vector3());
      return { x: cam.position.x, y: cam.position.y, z: cam.position.z, dir: [d.x, d.y, d.z], fov: cam.fov };
    },
    /** An actor as it stands. */
    actor(id: string): { x: number; y: number; z: number; ry: number; visible: boolean } | null {
      const o = c.film().prop(id);
      if (!o) return null;
      let v = o.visible;
      for (let p = o.parent; p; p = p.parent) v &&= p.visible;
      return { x: o.position.x, y: o.position.y, z: o.position.z, ry: o.rotation.y, visible: v };
    },
    /**
     * Every actor the shot's camera sees, as boxes: a person (a jointed rig) part by part (`head`, `armR`, `legL`,
     * `body`), a prop mesh by mesh, each with the ground's height under it. What `npm run review -- clips` judges.
     */
    bodies(): Body[] {
      const film = c.film();
      const cam = film.camera;
      cam.updateMatrixWorld();
      const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      const out: Body[] = [];
      const m = new THREE.Matrix4();
      const aabb = new THREE.Box3();
      for (const id of film.def.script.actors.map((a) => a.id)) {
        const root = film.prop(id);
        if (!root || !shown(root)) continue;
        root.updateMatrixWorld(true);
        const rig = root.userData.rig as Record<string, THREE.Object3D> | undefined;
        const parts: Part[] = [];
        root.traverse((o) => {
          // a model's glowing part (a gem's light, a beam) is not there to bump into
          if (!(o instanceof THREE.Mesh) || o.userData.glow || !shown(o) || !solid(o.material)) return;
          const g = o.geometry as THREE.BufferGeometry;
          if (!g.boundingBox) g.computeBoundingBox();
          const b = g.boundingBox!;
          aabb.copy(b).applyMatrix4(o.matrixWorld);
          if (!frustum.intersectsBox(aabb)) return;
          m.copy(o.matrixWorld);
          const e = m.elements;
          const cols: V3[] = [
            [e[0], e[1], e[2]],
            [e[4], e[5], e[6]],
            [e[8], e[9], e[10]],
          ];
          const size = b.getSize(new THREE.Vector3());
          const mid = b.getCenter(new THREE.Vector3()).applyMatrix4(m);
          const len = cols.map((v) => Math.hypot(...v) || 1);
          const box: Box = {
            c: [mid.x, mid.y, mid.z],
            u: cols.map((v, i) => [v[0] / len[i], v[1] / len[i], v[2] / len[i]]) as Box['u'],
            h: [(size.x / 2) * len[0], (size.y / 2) * len[1], (size.z / 2) * len[2]],
          };
          // a prop's mesh by its size in centimetres (`bars 70x5x5`), so a report says which piece
          const cm = box.h.map((v) => Math.round(v * 200)).join('x');
          parts.push({ name: rig ? partOf(o, rig) : `${id} ${cm}`, box, ground: film.stage.heightAt(mid.x, mid.z) });
        });
        if (parts.length) out.push({ id, kind: rig ? 'person' : 'prop', parts });
      }
      return out;
    },
    /**
     * The sound track: a second copy of the film run in real time with its sounds on and nothing drawn, everything it
     * plays recorded; the WebM's bytes as base64 (the recorder lays it under the frames).
     */
    async audioPass(): Promise<{ sound: string; real: number; story: number }> {
      const stream = audio.capture();
      if (!stream || !audio.running) throw new Error('no audio clock (the page needs --autoplay-policy=no-user-gesture-required)');
      const live = c.make(true);
      // uncompressed where the browser can: Opus drops a quiet score under talk as silence
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=pcm') ? 'audio/webm;codecs=pcm' : 'audio/webm';
      const rec = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 256000 });
      const parts: Blob[] = [];
      rec.ondataavailable = (e) => parts.push(e.data);
      rec.start(500);
      // story time is the real time gone by, so every sound lands where its frame is
      let last = performance.now();
      const began = last;
      await new Promise<void>((done) => {
        const tick = () => {
          const now = performance.now();
          live.step((now - last) / 1000);
          last = now;
          if (live.done) done();
          else setTimeout(tick, 1000 / 120);
        };
        tick();
      });
      const real = (performance.now() - began) / 1000;
      const story = live.t;
      await new Promise((r) => setTimeout(r, 400));
      rec.stop();
      await new Promise((r) => (rec.onstop = r));
      live.dispose();
      const buf = new Uint8Array(await new Blob(parts, { type: 'audio/webm' }).arrayBuffer());
      let bin = '';
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return { sound: btoa(bin), real, story };
    },
  };
}

/** Drawn: it and everything it hangs from visible. */
function shown(o: THREE.Object3D): boolean {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}

/** A surface that is there to bump into: not a glow, a faded cloud or an outline. */
function solid(mat: THREE.Material | THREE.Material[]): boolean {
  const m = Array.isArray(mat) ? mat[0] : mat;
  if (m.blending === THREE.AdditiveBlending) return false;
  return !m.transparent || m.opacity > 0.5;
}

/** Which part of a person a mesh belongs to: the first of the rig's limbs it hangs under, else the body. */
function partOf(o: THREE.Object3D, rig: Record<string, THREE.Object3D>): string {
  for (let p: THREE.Object3D | null = o; p; p = p.parent)
    for (const k of ['neck', 'armL', 'armR', 'legL', 'legR'] as const) if (rig[k] === p) return k === 'neck' ? 'head' : k;
  return 'body';
}
