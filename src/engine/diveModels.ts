import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { ProceduralCreature } from './procedural/species';
import { retainResources } from './resources';

type Pose = {
  angles: [number, number, number];
  length: number;
  animation?: RegExp;
};

const poses: Partial<Record<string, Pose>> = {
  'sea-turtle': { angles: [0, Math.PI / 2, 0], length: 3.2 },
  'great-white': { angles: [0, Math.PI / 2.5, 0], length: 5.2, animation: /^swim$/i },
  'sperm-whale': { angles: [0, Math.PI / 2, 0], length: 7.4, animation: /^swim-/i },
  'giant-squid': { angles: [0, 0, Math.PI / 2], length: 5.4 },
  anglerfish: { angles: [0, Math.PI / 2, 0], length: 2.8 },
  'vampire-squid': { angles: [0, 0, 0], length: 2.9, animation: /take/i },
  'dumbo-octopus': { angles: [0, 0, 0], length: 2.9 },
};

export function loadDiveModel(id: string) {
  const pose = poses[id];
  if (!pose) return;
  return loadModel(id, pose);
}

async function loadModel(id: string, pose: Pose) {
  const gltf = await new GLTFLoader().loadAsync(
    `${import.meta.env.BASE_URL}creatures/${id}.glb`
  );
  // The whale's source scene includes a separate surface for its jump clips.
  if (id === 'sperm-whale') {
    const surface = gltf.scene.getObjectByName('spermWhale000_0');
    if (surface) {
      const releaseSurface = retainResources(surface);
      surface.removeFromParent();
      releaseSurface();
    }
  }
  const group = new THREE.Group();
  group.name = `Sketchfab: ${id}`;
  const pivot = new THREE.Group();
  pivot.rotation.set(...pose.angles);
  pivot.add(gltf.scene);
  group.add(pivot);

  const clip = gltf.animations.find(animation => pose.animation?.test(animation.name));
  const mixer = clip ? new THREE.AnimationMixer(gltf.scene) : undefined;
  if (mixer && clip) {
    mixer.clipAction(clip).play();
    mixer.update(0);
  }

  const bounds = new THREE.Box3().setFromObject(pivot, true);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const release = retainResources(group);
  const extent = Math.max(size.x, size.y, size.z);
  if (!Number.isFinite(extent) || extent <= 0) {
    release();
    throw new Error(`Invalid bounds for ${id}`);
  }
  const scale = pose.length / extent;
  pivot.scale.setScalar(scale);
  pivot.position.copy(center.multiplyScalar(-scale));
  const positionY = pivot.position.y;
  const model: ProceduralCreature = {
    group,
    swim: [],
    update(time, dt) {
      if (mixer) {
        mixer.update(dt);
      } else {
        pivot.position.y = positionY + Math.sin(time * 1.4) * 0.07;
        pivot.rotation.z = pose.angles[2] + Math.sin(time * 1.7) * 0.06;
      }
    },
  };
  return {
    model,
    dispose() {
      mixer?.stopAllAction();
      mixer?.uncacheRoot(gltf.scene);
      release();
    },
  };
}
