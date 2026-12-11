import * as THREE from 'three';
import { Rng } from '../../util/rng';
import { Boxes, disposeSet, gradientSky, setLights } from '../../sets/kit';
import type { CutSet } from '../../engine/set';
import { levelAt, type Key } from '../director';
import { BEAM, BOARD, BOOTH, BUSH, GATE, SQ } from './townPlaces';

/**
 * Chess Town, the shorts' first set: a giant board (squares 3 m across, in a school's colors: a1 at −x,
 * +z, rank 8 toward −z) in a bright blocky town: a stone road round it, houses and trees on both sides, the King's
 * castle behind rank 8 under a finish arch, rank signs down the a-file side, a bush beyond a8 (somewhere to land), a
 * restroom booth off h6 (the rook's), clouds. Its timed pieces follow the plan's cues: `beam` (a gold column of light
 * on e8, the promotion), `drama` (the light dims and warms for the King) and `booth` (the restroom rattles).
 */

const TOP = 0.12;
const FRAME = 0.9;

const LIGHT = '#dce4f6';
const DARK = '#8399d2';
const NAVY = '#1b2a5e';

/** A canvas-lettered sign (rank numbers, the arch's banner, the booth's). */
function textPlane(text: string, w: number, h: number, o: { bg?: string; fg?: string; px?: number; border?: string } = {}): THREE.Mesh {
  const c = document.createElement('canvas');
  const scale = 128;
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const g = c.getContext('2d')!;
  if (o.bg) {
    g.fillStyle = o.bg;
    g.fillRect(0, 0, c.width, c.height);
  }
  if (o.border) {
    g.strokeStyle = o.border;
    g.lineWidth = c.height * 0.08;
    g.strokeRect(0, 0, c.width, c.height);
  }
  g.fillStyle = o.fg ?? '#ffffff';
  g.font = `900 ${o.px ?? Math.round(c.height * 0.72)}px Inter, "DejaVu Sans", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2 + c.height * 0.04);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex, transparent: !o.bg }));
  return m;
}

export function townSet(quality: 'low' | 'high', cues: Record<string, Key<number>[]>): CutSet {
  const group = new THREE.Group();
  const shadows = quality === 'high';
  const rng = new Rng(4242);
  const col = (c: string) => new THREE.Color(c);
  const b = new Boxes();
  const tiles = new Boxes();
  // the board: 64 squares, a navy frame, a stone road round it
  for (let f = 0; f < 8; f++)
    for (let r = 1; r <= 8; r++) {
      const dark = (f + r) % 2 === 1;
      tiles.add((f - 3.5) * SQ, TOP / 2, (4.5 - r) * SQ, SQ, TOP, SQ, col(dark ? DARK : LIGHT));
    }
  const fr = BOARD + FRAME / 2;
  b.add(0, 0.09, fr, BOARD * 2 + FRAME * 2, 0.18, FRAME, col(NAVY));
  b.add(0, 0.09, -fr, BOARD * 2 + FRAME * 2, 0.18, FRAME, col(NAVY));
  b.add(fr, 0.09, 0, FRAME, 0.18, BOARD * 2, col(NAVY));
  b.add(-fr, 0.09, 0, FRAME, 0.18, BOARD * 2, col(NAVY));
  const road = BOARD + FRAME + 1.8;
  for (const [x, z, w, d] of [
    [0, road, road * 2 + 3.6, 3.6],
    [0, -road, road * 2 + 3.6, 3.6],
    [road, 0, 3.6, road * 2 - 3.6],
    [-road, 0, 3.6, road * 2 - 3.6],
  ])
    b.add(x, 0.03, z, w, 0.06, d, col('#d8d0bd'));
  // the castle behind rank 8: a keep, two towers, battlements, a dark gate, banners
  const stone = col('#a7adb8');
  const stoneD = col('#8c929e');
  b.add(0, 3.6, -24, 18, 7.2, 8, stone);
  for (let i = -8; i <= 8; i += 2) b.add(i, 7.6, -20.3, 1.1, 0.9, 0.9, stoneD);
  for (const x of [-10, 10]) {
    b.add(x, 5, -21, 4.4, 10, 4.4, stone);
    for (const [dx, dz] of [
      [-1.7, -1.7],
      [1.7, -1.7],
      [-1.7, 1.7],
      [1.7, 1.7],
      [0, 1.7],
      [0, -1.7],
      [1.7, 0],
      [-1.7, 0],
    ])
      b.add(x + dx, 10.45, -21 + dz, 1, 0.9, 1, stoneD);
    b.add(x, 12.5, -21, 0.15, 3.2, 0.15, col('#5a4632'));
    b.add(x + 0.8, 13.4, -21, 1.5, 0.9, 0.08, col(x < 0 ? '#ff6c0e' : '#2a4fb8'));
    b.add(x, 6.5, -18.75, 1.6, 4.2, 0.1, col(x < 0 ? '#2a4fb8' : '#ff6c0e'));
  }
  b.add(GATE.x, 1.9, -19.95, 3.4, 3.8, 0.3, col('#3a2a20'));
  b.add(GATE.x, 3.95, -19.9, 4.2, 0.4, 0.4, stoneD);
  // the finish arch over rank 8's far edge
  const archZ = -BOARD - FRAME - 0.6;
  for (const x of [-BOARD - 0.6, BOARD + 0.6]) {
    b.add(x, 3.4, archZ, 0.7, 6.8, 0.7, col('#f0c23c'));
    b.add(x, 0.15, archZ, 1.2, 0.3, 1.2, col('#c99a26'));
  }
  b.add(0, 6.9, archZ, BOARD * 2 + 2.6, 0.5, 0.6, col('#f0c23c'));
  // the rook's booth off h6, its door toward the board: its own group, to rattle (`booth`)
  const boothB = new Boxes();
  boothB.add(0, 1.35, 0, 1.9, 2.7, 1.9, col('#58b4e8'));
  boothB.add(0, 2.8, 0, 2.1, 0.2, 2.1, col('#2d7fb6'));
  boothB.add(-0.96, 1.15, 0, 0.04, 2.0, 1.1, col('#2d7fb6'));
  boothB.add(-0.99, 1.15, 0.38, 0.05, 0.12, 0.12, col('#ffd24a'));
  const booth = new THREE.Group();
  booth.position.set(BOOTH.x, 0, BOOTH.z);
  booth.add(boothB.build(new THREE.MeshLambertMaterial(), shadows));
  group.add(booth);
  // the bush beyond a8 (the bishop lands in it)
  const leaf = [col('#3f9a3a'), col('#4fae44'), col('#378a33')];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    b.add(BUSH.x + Math.cos(a) * 0.7, 0.8 + (i % 3) * 0.25, BUSH.z + Math.sin(a) * 0.7, 1.3, 1.2, 1.3, leaf[i % 3], a);
  }
  b.add(BUSH.x, 1.2, BUSH.z, 1.6, 1.5, 1.6, leaf[1]);
  // houses down both sides and behind rank 1, their fronts toward the board
  const walls = ['#ffd9a8', '#cfe7ff', '#ffe9f2', '#e8f6d8', '#fff1c4', '#e2dcff', '#ffd2c2'];
  const roofs = ['#e0563a', '#2a4fb8', '#ff6c0e', '#3d8a4a', '#8a4fc0', '#c23a52'];
  const house = (x: number, z: number, ry: number) => {
    const w = 5 + rng.next() * 2.5;
    const h = 3.4 + rng.next() * 1.6;
    const d = 5 + rng.next() * 1.5;
    const wall = col(walls[rng.int(0, walls.length - 1)]);
    const roof = col(roofs[rng.int(0, roofs.length - 1)]);
    b.add(x, h / 2, z, w, h, d, wall, ry);
    // a stepped roof, three slabs
    for (let i = 0; i < 3; i++) b.add(x, h + 0.35 + i * 0.6, z, w + 0.5 - i * 1.6, 0.6, d + 0.5 - i * 1.7, roof, ry);
    const fx = Math.sin(ry);
    const fz = Math.cos(ry);
    const front = (along: number, up: number, ww: number, hh: number, c: THREE.Color) =>
      b.add(x + fx * (d / 2 + 0.03) + Math.cos(ry) * along, up, z + fz * (d / 2 + 0.03) - Math.sin(ry) * along, ww, hh, 0.08, c, ry);
    front(0, 1.05, 1.1, 2.1, col('#6b4630'));
    front(-1.6, 2.2, 0.9, 0.9, col('#3d5a80'));
    front(1.6, 2.2, 0.9, 0.9, col('#3d5a80'));
  };
  for (let z = -10; z <= 12; z += 7.5) {
    house(-26 - rng.next() * 2, z, Math.PI / 2);
    house(26 + rng.next() * 2, z, -Math.PI / 2);
  }
  for (let x = -21; x <= 21; x += 8.4) if (Math.abs(x) > 3) house(x, 26 + rng.next() * 2, Math.PI);
  // trees: a trunk and a crown of leaf cubes
  const tree = (x: number, z: number) => {
    const h = 2.2 + rng.next() * 1.6;
    b.add(x, h / 2, z, 0.55, h, 0.55, col('#7a5232'));
    const c = leaf[rng.int(0, 2)];
    b.add(x, h + 0.9, z, 2.4, 1.8, 2.4, c);
    b.add(x, h + 2.1, z, 1.5, 1.1, 1.5, leaf[(rng.int(0, 2) + 1) % 3]);
  };
  for (let i = 0; i < 44; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (19 + rng.next() * 22);
    const z = -40 + rng.next() * 80;
    if (Math.abs(x) > 23.5 && Math.abs(x) < 31 && Math.abs(z) < 16) continue;
    tree(x, z);
  }
  for (let i = 0; i < 14; i++) tree(-36 + rng.next() * 72, 33 + rng.next() * 14);
  for (const x of [-20, -16, 16, 20]) tree(x, -27 - rng.next() * 6);
  // lamps at the board's corners
  // (the a8 corner has the bush)
  for (const [x, z] of [
    [-14.4, 14.4],
    [14.4, 14.4],
    [14.4, -14.4],
  ]) {
    b.add(x, 1.8, z, 0.22, 3.6, 0.22, col('#2c3040'));
    b.add(x, 3.75, z, 0.6, 0.4, 0.6, col('#fff2b0'));
  }
  // clouds
  const cloudB = new Boxes();
  for (let i = 0; i < 16; i++) {
    const x = -90 + rng.next() * 180;
    const z = -150 + rng.next() * 120;
    const y = 32 + rng.next() * 26;
    for (let j = 0; j < 4; j++) cloudB.add(x + (j - 1.5) * 4 + rng.next() * 2, y + rng.next() * 2, z + rng.next() * 3, 6 + rng.next() * 5, 2.4 + rng.next() * 1.5, 5 + rng.next() * 3, col(j % 2 ? '#ffffff' : '#eef5ff'));
  }
  const solid = new THREE.MeshLambertMaterial();
  group.add(tiles.build(new THREE.MeshLambertMaterial(), false), b.build(solid, shadows));
  const tileMesh = group.children[0] as THREE.InstancedMesh;
  tileMesh.receiveShadow = true;
  const clouds = cloudB.build(new THREE.MeshLambertMaterial({ emissive: '#9fb4cc', emissiveIntensity: 0.55 }), false);
  clouds.receiveShadow = false;
  group.add(clouds);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshLambertMaterial({ color: '#7ccb52' }));
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.01;
  grass.receiveShadow = true;
  group.add(grass);
  // words: the arch's banner, the rank signs down the a-file side, the booth's, the frame's numbers and letters
  const banner = textPlane('RANK 8', 7.2, 1.25, { bg: '#ff6c0e', fg: '#ffffff', border: '#ffffff' });
  banner.position.set(0, 5.9, archZ + 0.36);
  group.add(banner);
  const bannerBack = banner.clone();
  bannerBack.rotation.y = Math.PI;
  bannerBack.position.z = archZ - 0.36;
  group.add(bannerBack);
  for (let r = 1; r <= 8; r++) {
    const z = (4.5 - r) * SQ;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.16), new THREE.MeshLambertMaterial({ color: '#5a4632' }));
    post.position.set(-BOARD - FRAME - 0.9, 1.1, z);
    post.castShadow = shadows;
    group.add(post);
    const sign = textPlane(String(r), 1.05, 1.05, { bg: r === 8 ? '#ff6c0e' : '#ffffff', fg: r === 8 ? '#ffffff' : NAVY, border: NAVY });
    sign.position.set(-BOARD - FRAME - 0.8, 2.35, z);
    sign.rotation.y = Math.PI / 2 - 0.45;
    group.add(sign);
    const back = textPlane(String(r), 1.05, 1.05, { bg: r === 8 ? '#ff6c0e' : '#ffffff', fg: r === 8 ? '#ffffff' : NAVY, border: NAVY });
    back.position.set(-BOARD - FRAME - 0.86, 2.35, z - 0.02);
    back.rotation.y = -Math.PI / 2 - 0.45;
    group.add(back);
    const paint = textPlane(String(r), 0.7, 0.7, { fg: '#ffffff' });
    paint.rotation.x = -Math.PI / 2;
    paint.position.set(-BOARD - FRAME / 2, 0.185, z);
    group.add(paint);
  }
  for (let f = 0; f < 8; f++) {
    const paint = textPlane(String.fromCharCode(97 + f), 0.7, 0.7, { fg: '#ffffff' });
    paint.rotation.x = -Math.PI / 2;
    paint.position.set((f - 3.5) * SQ, 0.185, BOARD + FRAME / 2);
    group.add(paint);
  }
  const wc = textPlane('WC', 1.3, 0.6, { bg: '#ffffff', fg: '#2d7fb6' });
  wc.position.set(-0.98, 2.35, 0);
  wc.rotation.y = -Math.PI / 2;
  booth.add(wc);
  // the promotion's column of light, and its glow on the square
  // brightest at the square, gone by the sky (additive: black adds nothing)
  const beamGeo = new THREE.CylinderGeometry(1.35, 1.6, 40, 20, 8, true);
  const bp = beamGeo.attributes.position;
  const bc: number[] = [];
  for (let i = 0; i < bp.count; i++) {
    const k = Math.pow(1 - (bp.getY(i) + 20) / 40, 1.6);
    bc.push(k, k * 0.85, k * 0.3);
  }
  beamGeo.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
  const beamMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.set(BEAM.x, 20, BEAM.z);
  group.add(beam);
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ffe680', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(SQ, SQ), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(BEAM.x, TOP + 0.01, BEAM.z);
  group.add(glow);
  const gold = new THREE.PointLight('#ffcf5a', 0, 14, 1.6);
  gold.position.set(BEAM.x, 3.2, BEAM.z);
  group.add(gold);
  // a bright day; the sky dome; the light the King's moment dims
  group.add(gradientSky('#2f86e6', '#8fd2ff', '#e8f7ff', 320));
  const sun = setLights(group, { sky: '#eef8ff', ground: '#6f9a58', fill: 1.25, sun: '#fff1d6', sunI: 1.55, sunAt: [16, 34, 20], shadows, shadowBox: 30 });
  const hemi = group.children.find((o) => o instanceof THREE.HemisphereLight) as THREE.HemisphereLight;
  const fogColor = new THREE.Color('#d6eeff');
  const set: CutSet = {
    group,
    fog: { color: fogColor, near: 70, far: 300 },
    background: '#9fd6ff',
    heightAt(x, z) {
      if (Math.abs(x) <= BOARD && Math.abs(z) <= BOARD) return TOP;
      if (Math.abs(x) <= BOARD + FRAME && Math.abs(z) <= BOARD + FRAME) return 0.18;
      return 0;
    },
    update(_dt, t) {
      clouds.position.x = (t * 0.6) % 40;
      const k = levelAt(cues.beam, t, 0.5);
      beamMat.opacity = k * (0.5 + 0.08 * Math.sin(t * 9));
      glowMat.opacity = k * 0.22;
      gold.intensity = k * 2.5;
      beam.rotation.y = t * 0.6;
      const rattle = levelAt(cues.booth, t, 0.08);
      booth.rotation.z = rattle * 0.05 * Math.sin(t * 47);
      booth.position.x = BOOTH.x + rattle * 0.06 * Math.sin(t * 61);
      const dr = levelAt(cues.drama, t, 0.8);
      hemi.intensity = 1.25 * (1 - dr * 0.4);
      sun.intensity = 1.55 * (1 - dr * 0.3);
      sun.color.set('#fff1d6').lerp(new THREE.Color('#ffb070'), dr * 0.6);
    },
    dispose() {
      disposeSet(group);
    },
  };
  return set;
}
