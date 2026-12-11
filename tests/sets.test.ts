// Every set and prop builds, stands its actors on its ground and tears down: the voxel sets mesh, the sky sets add
// their domes and lights. Built in Node on the canvas stand-ins, so this checks structure, not pixels.

import { beforeAll, describe, expect, it } from 'vitest';
import type * as THREE from 'three';

let mods: Record<string, any>;
beforeAll(async () => {
  await import('./shims');
  mods = {
    woods: await import('../src/sets/woods'),
    crash: await import('../src/sets/crash'),
    desert: await import('../src/sets/desert'),
    spire: await import('../src/sets/spire'),
    islands: await import('../src/sets/islands'),
    gate: await import('../src/sets/gate'),
    fall: await import('../src/sets/fall'),
    pass: await import('../src/sets/pass'),
    biome: await import('../src/sets/biome'),
    biomes: await import('../src/sets/biomes'),
    props: await import('../src/props/props'),
    ships: await import('../src/props/ships'),
    mission: await import('../src/props/mission'),
  };
});

const meshes = (o: THREE.Object3D) => {
  let n = 0;
  o.traverse((c) => (n += (c as THREE.Mesh).isMesh ? 1 : 0));
  return n;
};

describe('sets', () => {
  it('builds each set with a ground to stand on', () => {
    const { woods, crash, desert, spire, islands, gate, fall, pass } = mods;
    const gateCue = { runesFrom: 1, runesTo: 2, closeFrom: 3, lineAt: 4, closeTo: 5 };
    const sets = [
      woods.woodsSet('low', 'dusk'),
      woods.woodsSet('low', 'morning'),
      woods.darkSet('#8ad84a'),
      crash.crashSet('low', { impact: 2, wind: 3 }),
      desert.landingSet('low', { shade: [1, 2] }),
      spire.spireSet('low'),
      islands.islandsSet('low', null),
      gate.gateSet('low', gateCue, '#8ad84a'),
      gate.vaultSet('low', gateCue),
      fall.fallSet('low', { sunrise: 3, sinks: [{ t: 2, x: 0, z: 0 }] }),
      pass.passSet('low'),
    ];
    for (const [i, s] of sets.entries()) {
      // the dark set is a black void with one light: nothing to mesh
      if (i !== 2) expect(meshes(s.group), `set ${i}`).toBeGreaterThan(0);
      expect(Number.isFinite(s.heightAt(0, 0))).toBe(true);
      s.update(1 / 30, 1, { x: 0, y: 0, z: 0 } as THREE.Vector3);
      s.dispose();
    }
  });

  it('builds a set in every biome on a film’s own ground, water and growth', () => {
    for (const b of mods.biomes.BIOMES_LIST) {
      const s = mods.biome.biomeSet(b, 'low', { size: 40, ground: (x: number) => (x > 8 ? 3 : 1), water: { level: 1, at: (x: number) => x < -10 }, growth: { count: 30, clear: (x: number) => Math.abs(x) < 4 } });
      expect(s.heightAt(10, 0)).toBe(3);
      expect(s.air!.length).toBeGreaterThan(0);
      s.dispose();
    }
  });
});

describe('props', () => {
  it('builds every prop', () => {
    const { props, ships, mission } = mods;
    const made: THREE.Object3D[] = [
      props.lantern(),
      props.banner('#3a5a8a', '#ffd24a'),
      props.pedestal(),
      props.chest('#c8945a'),
      props.disc('#8ad8ff'),
      props.beam('#ffd24a', 8, 0.5),
      props.wedge('#ffd24a', 4, 1),
      ...['coinsProp', 'seat', 'anvil', 'dyeTable', 'boardCards', 'armorStand', 'weaponRack', 'bowRack', 'wallSheet', 'robeRack', 'flame', 'runeLight', 'motes', 'notePost', 'dagger'].map((k) => props[k]()),
      ...['crashingShip', 'mothership', 'dropPod', 'fighter', 'projector', 'fireColumn', 'blast', 'scanCone', 'dropship', 'sandRing', 'plate'].map((k) => ships[k]()),
      ships.spireBeam(10),
      ...['eggs', 'oreCart', 'bonePile', 'orbitalStrike'].map((k) => mission[k]()),
      mission.webBetween({ x: 0, z: 0 }, { x: 3, z: 1 }, 0.5, 2),
    ];
    for (const p of made) expect(meshes(p) + (p.children.length ? 1 : 0)).toBeGreaterThan(0);
  });
});
