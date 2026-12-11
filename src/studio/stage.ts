import * as THREE from 'three';

/** A plain lit room for the pose editors: a gridded floor, a pale sky, a key light with shadows. */
export function plainRoom(): { scene: THREE.Scene; camera: THREE.PerspectiveCamera } {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#9fb6c8');
  scene.add(new THREE.HemisphereLight('#dfefff', '#4a5260', 1.3));
  const sun = new THREE.DirectionalLight('#ffffff', 1.6);
  sun.position.set(6, 12, 8);
  sun.castShadow = true;
  sun.shadow.camera.left = sun.shadow.camera.bottom = -8;
  sun.shadow.camera.right = sun.shadow.camera.top = 8;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshLambertMaterial({ color: '#c8d2dc' }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const grid = new THREE.GridHelper(40, 40, '#7a8898', '#9aa8b8');
  (grid.material as THREE.Material).opacity = 0.5;
  (grid.material as THREE.Material).transparent = true;
  grid.position.y = 0.002;
  scene.add(grid);
  return { scene, camera: new THREE.PerspectiveCamera(30, 1, 0.1, 200) };
}
