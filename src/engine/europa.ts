import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { retainResources } from './resources';

// FHA_studios, Viking Line M/S Europa (1993), CC BY 4.0. See README for credits.
// The GLB faces +X. The blue boot stripe runs from -0.140 to -0.116 in asset space.
export const HULL = { length: 17, beam: 2.72, x: 7.45, z: -7.8, yaw: -0.87 };

export async function loadEuropa() {
  const { scene } = await new GLTFLoader().loadAsync(
    `${import.meta.env.BASE_URL}surface/europa.glb`
  );
  const scale = HULL.length / (0.87950 + 1.15767);
  scene.scale.setScalar(scale);
  scene.position.set(0.13908 * scale, 0.135 * scale, 0);
  const bitmaps = new Set<ImageBitmap>();
  scene.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    // Transparent decals and rail textures would otherwise cast solid rectangles.
    node.castShadow = !node.material.transparent;
    node.receiveShadow = true;
    node.layers.enable(1);
    const map = node.material.map as THREE.Texture | undefined;
    if (!map) return;
    map.anisotropy = 4;
    if (typeof ImageBitmap !== 'undefined' && map.image instanceof ImageBitmap) {
      bitmaps.add(map.image);
    }
  });
  const release = retainResources(scene);
  return {
    scene,
    dispose() {
      release();
      for (const bitmap of bitmaps) bitmap.close();
    },
  };
}
