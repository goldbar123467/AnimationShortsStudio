/**
 * `window.__studio`: what `npm run record` and `npm run review` drive in headless Chromium. A frame on, drawn with
 * its overlay, as a JPEG; a seek; a frame's cost; the camera and an actor as they stand; and the sound pass, which
 * plays a second copy of the film in real time with its sound on and nothing drawn, recording what it plays.
 */
import * as THREE from 'three';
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
}

export function installHook(c: HookCtx): void {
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
    frame(dt: number, quality = 0.92): string {
      const f = c.film();
      if (f.t > 0 || dt > 0) f.step(dt);
      c.draw();
      return c.composite().toDataURL('image/jpeg', quality);
    },
    /** `n` steps of `dt` with nothing drawn: a resumed render reaches its frame's time exactly. */
    skip(n: number, dt: number): void {
      for (let i = 0; i < n; i++) c.film().step(dt);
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
