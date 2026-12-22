import * as THREE from 'three';
import { createUnderwaterPhotoMaterial } from './shaders';

const textureLoader = new THREE.TextureLoader();
const photoTextureCache = new Map<string, THREE.Texture>();

function loadPhotoTexture(imageUrl: string, onAspect?: (aspect: number) => void): THREE.Texture {
  const existing = photoTextureCache.get(imageUrl);
  if (existing) {
    if (onAspect && existing.image && existing.image.width && existing.image.height) {
      onAspect(existing.image.width / existing.image.height);
    }
    return existing;
  }

  const tex = textureLoader.load(imageUrl, (loaded) => {
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.minFilter = THREE.LinearMipmapLinearFilter;
    loaded.magFilter = THREE.LinearFilter;
    loaded.needsUpdate = true;
    if (onAspect && loaded.image && loaded.image.width && loaded.image.height) {
      onAspect(loaded.image.width / loaded.image.height);
    }
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  photoTextureCache.set(imageUrl, tex);
  return tex;
}

export interface PhotoSpecimen {
  group: THREE.Group;
  material: THREE.ShaderMaterial;
  animate: (
    time: number,
    dt: number,
    isHovered: boolean,
    shallowFactor: number,
    opacity: number
  ) => void;
}

export function createPhotoSpecimen(
  imageUrl: string,
  baseWidth: number,
  isAbyssal: boolean,
  glowHex = '#FF6B4A'
): PhotoSpecimen {
  const group = new THREE.Group();

  const geo = new THREE.PlaneGeometry(1, 1, 16, 12);
  let targetAspect = 1.45;

  const tex = loadPhotoTexture(imageUrl, (aspect) => {
    targetAspect = Math.max(0.65, Math.min(2.15, aspect));
    mesh.scale.set(baseWidth, baseWidth / targetAspect, 1);
  });

  const material = createUnderwaterPhotoMaterial(tex, isAbyssal, glowHex);
  const mesh = new THREE.Mesh(geo, material);
  mesh.scale.set(baseWidth, baseWidth / targetAspect, 1);
  group.add(mesh);

  let hoverSmooth = 0;
  let scaleSmooth = 1;

  return {
    group,
    material,
    animate: (time, dt, isHovered, shallowFactor, opacity) => {
      const safeDt = Math.min(dt, 0.05);
      const targetHover = isHovered ? 1 : 0;
      hoverSmooth += (targetHover - hoverSmooth) * Math.min(1, safeDt * 10);

      const targetScale = isHovered ? 1.065 : 1.0;
      scaleSmooth += (targetScale - scaleSmooth) * Math.min(1, safeDt * 10);
      group.scale.setScalar(scaleSmooth);

      material.uniforms.uTime.value = time;
      material.uniforms.uHover.value = hoverSmooth;
      material.uniforms.uShallowFactor.value = shallowFactor;
      material.uniforms.uOpacity.value = opacity;
    },
  };
}
