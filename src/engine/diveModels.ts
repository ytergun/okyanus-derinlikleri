import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { ProceduralCreature } from './procedural/species';
import { retainResources } from './resources';

type Pose = {
  angles: [number, number, number];
  length: number;
  animation?: RegExp;
  school?: number;
};

const poses: Partial<Record<string, Pose>> = {
  viperfish: { angles: [0, 0.18, 0], length: 3.05 },
  'dolphin-pod': { angles: [0, Math.PI / 2.4, 0], length: 2.8, animation: /swim/i, school: 3 },
  'tuna-school': { angles: [0, 0.15, 0], length: 1.35, school: 5 },
  'manta-ray': { angles: [0, 0.32, 0], length: 4.4, animation: /swim/i },
  'moon-jellyfish': { angles: [0, 0, 0], length: 2.6, animation: /loop/i },
  lanternfish: { angles: [0, Math.PI / 2, 0], length: 1.0, animation: /object/i, school: 4 },
  'gulper-eel': { angles: [0, Math.PI / 2.25, 0], length: 3.9 },
  'mariana-snailfish': { angles: [0, Math.PI / 2.1, 0], length: 2.5 },
  'tube-worms': { angles: [0, 0.3, 0], length: 3.2 },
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
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(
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
  const companions: { specimen: THREE.Object3D; y: number; mixer?: THREE.AnimationMixer }[] = [];
  for (let index = 1; index < (pose.school ?? 1); index++) {
    const specimen = clone(pivot);
    const side = index % 2 === 0 ? 1 : -1;
    specimen.scale.multiplyScalar(0.72 + (index % 3) * 0.07);
    specimen.position.x += pose.length * index * 0.43 * side;
    specimen.position.z -= pose.length * index * 0.24;
    specimen.position.y += side * (0.16 + index * 0.12);
    group.add(specimen);
    const companionScene = specimen.children[0];
    const companionMixer = clip ? new THREE.AnimationMixer(companionScene) : undefined;
    if (clip && companionMixer) {
      const action = companionMixer.clipAction(clip).play();
      action.time = (0.21 * index * clip.duration) % clip.duration;
      companionMixer.update(0);
    }
    companions.push({ specimen, y: specimen.position.y, mixer: companionMixer });
  }
  const model: ProceduralCreature = {
    group,
    swim: [],
    update(time, dt) {
      companions.forEach(({ specimen, y, mixer: companionMixer }, index) => {
        companionMixer?.update(dt);
        specimen.position.y = y + Math.sin(time * 1.5 + index) * 0.12;
      });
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
      companions.forEach(({ mixer: companionMixer }) => companionMixer?.stopAllAction());
      mixer?.stopAllAction();
      mixer?.uncacheRoot(gltf.scene);
      release();
    },
  };
}
