import * as THREE from 'three';
import {
  createGodRayMaterial,
  createOceanSurfaceMaterial,
  createSkyDomeMaterial,
} from './shaders';
import { createSoftGlowSprite, createWaterNormalMap } from './textures';
import { createShoals } from './shoals';
import { buildBathymetry, chimneys } from './bathymetry';
import { createEuropa, createRealisticSeabirds, RealisticVessel } from './vessel';
import { HULL, loadEuropa } from './europa';
import { createFloaters, Floater } from './floaters';
import { HeightSampler, loadSwell, sampleSwell, sampleWaveHeight } from './waves';

export interface OceanEnvironment {
  godRayMaterial: THREE.ShaderMaterial;
  ready: Promise<void>;
  heightAt: HeightSampler;
  reflectShip: (renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) => void;
  dispose: () => void;
  boat: RealisticVessel;
  floaters: Floater[];
  surfaceInteractives: THREE.Mesh[];
  addRipple: (x: number, z: number, strength: number) => void;
  splashAt: (x: number, z: number) => void;
  update: (time: number, dt: number, camPos: THREE.Vector3, depthMeters: number) => void;
}

export function createOceanEnvironment(scene: THREE.Scene): OceanEnvironment {
  // Surface scene and interactive water
  const skyMaterial = createSkyDomeMaterial();
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(260, 48, 28), skyMaterial);
  scene.add(skyDome);

  const surfaceGroup = new THREE.Group();
  const oceanMaterial = createOceanSurfaceMaterial(createWaterNormalMap());
  // Concentrate vertices between the camera and the ship, then stretch out to the horizon.
  const oceanGeo = new THREE.PlaneGeometry(2, 2, 256, 224);
  const spread = (u: number) => u * (19 + 151 * u ** 4);
  oceanGeo.rotateX(-Math.PI / 2);
  const oPos = oceanGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < oPos.count; i++) {
    const ox = oPos.getX(i);
    const oz = oPos.getZ(i);
    oPos.setX(i, spread(ox));
    oPos.setZ(i, spread(oz));
  }
  oPos.needsUpdate = true;
  oceanGeo.computeBoundingBox();
  oceanGeo.computeBoundingSphere();

  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMaterial);
  oceanMesh.position.set(0, 0, 5);
  surfaceGroup.add(oceanMesh);

  const controller = new AbortController();
  let swell: Awaited<ReturnType<typeof loadSwell>> | undefined;
  let ferry: Awaited<ReturnType<typeof loadEuropa>> | undefined;
  const heightAt: HeightSampler = (x, z, t) => {
    const swellHeight = swell ? sampleSwell(swell.data, x, z, t) : 0;
    return sampleWaveHeight(x, z, t) + swellHeight;
  };
  const deckNormal = new THREE.Vector3();
  const boat = createEuropa(heightAt);
  oceanMaterial.uniforms.uShipPos.value = boat.group.position;
  oceanMaterial.uniforms.uShipYaw.value = HULL.yaw;
  oceanMaterial.uniforms.uHull.value.set(HULL.length / 2, HULL.beam / 2);
  surfaceGroup.add(boat.group, boat.spray);

  // A low-resolution reflection of only the ferry, distorted by the wave normals.
  const mirror = new THREE.PerspectiveCamera();
  mirror.layers.set(1);
  scene.traverse(node => {
    if (node instanceof THREE.Light) node.layers.enable(1);
  });
  const reflection = new THREE.WebGLRenderTarget(1, 1);
  oceanMaterial.uniforms.uReflection.value = reflection.texture;
  const look = new THREE.Vector3();
  const reflectShip = (renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) => {
    if (!ferry || !surfaceGroup.visible || camera.position.y <= 0) return;
    const height = camera.aspect < 1 ? 384 : 288;
    reflection.setSize(Math.min(768, Math.ceil(height * camera.aspect)), height);
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    mirror.position.copy(camera.position);
    mirror.position.y *= -1;
    camera.getWorldDirection(look);
    look.y *= -1;
    mirror.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    mirror.up.y *= -1;
    mirror.lookAt(look.add(mirror.position));
    mirror.updateMatrixWorld();
    oceanMaterial.uniforms.uReflectView.value.multiplyMatrices(
      mirror.projectionMatrix, mirror.matrixWorldInverse
    );
    const previous = renderer.getRenderTarget();
    const clearAlpha = renderer.getClearAlpha();
    const shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    try {
      renderer.setClearAlpha(0);
      renderer.setRenderTarget(reflection);
      renderer.render(scene, mirror);
    } finally {
      renderer.setRenderTarget(previous);
      renderer.setClearAlpha(clearAlpha);
      renderer.shadowMap.autoUpdate = shadows;
    }
  };

  const floaters = createFloaters(heightAt);
  for (const f of floaters) {
    surfaceGroup.add(f.group);
  }

  const wakeTrail = oceanMaterial.uniforms.uWakeTrail.value as THREE.Vector4[];
  let nextWake = 0;
  let wakeTime = 0;
  const stern = new THREE.Vector3();
  let currentTime = 0;
  let nextRippleIdx = 0;
  const addRipple = (x: number, z: number, strength: number) => {
    const ripples = oceanMaterial.uniforms.uRipples.value as THREE.Vector4[];
    ripples[nextRippleIdx].set(x, z, currentTime, strength);
    nextRippleIdx = (nextRippleIdx + 1) % ripples.length;
  };

  const splashAt = (x: number, z: number) => {
    addRipple(x, z, 0.38);
    const wy = heightAt(x, z, currentTime);
    boat.burstSpray(new THREE.Vector3(x, wy + 0.12, z), 24);
  };

  boat.hitbox.userData.onInteract = () => {
    boat.applyImpulse(1);
    const bow = boat.group.localToWorld(new THREE.Vector3(HULL.length * 0.46, 0, 0));
    addRipple(bow.x, bow.z, 0.54);
    addRipple(boat.group.position.x, boat.group.position.z, 0.32);
  };

  const surfaceInteractives: THREE.Mesh[] = [];
  // Start only once the React mount survives its first microtask. A late asset
  // must never enter an already disposed WebGL scene.
  const ready = Promise.resolve().then(async () => {
    if (controller.signal.aborted) return;
    const results = await Promise.allSettled([
      loadEuropa().then(model => {
        if (controller.signal.aborted) return model.dispose();
        ferry = model;
        boat.group.add(model.scene);
        surfaceInteractives.push(boat.hitbox);
        oceanMaterial.uniforms.uFerryReady.value = true;
      }),
      loadSwell(controller.signal).then(field => {
        if (controller.signal.aborted) return field.texture.dispose();
        swell = field;
        oceanMaterial.uniforms.uSwell.value = field.texture;
        oceanMaterial.uniforms.uSwellReady.value = true;
      }),
    ]);
    for (const result of results) {
      if (!controller.signal.aborted && result.status === 'rejected') {
        console.warn('Yüzey modeli yüklenemedi', result.reason);
      }
    }
  });
  for (const f of floaters) {
    f.hitbox.userData.onInteract = () => {
      f.applyImpulse(1);
      addRipple(f.group.position.x, f.group.position.z, 0.35);
    };
    surfaceInteractives.push(f.hitbox);
  }

  const seabirds = createRealisticSeabirds();
  seabirds.group.position.set(HULL.x, 1.8, HULL.z);
  surfaceGroup.add(seabirds.group);
  scene.add(surfaceGroup);

  // 1. Persistent Central Vertical Research Tether Cable (y = +4 down to y = -420)
  const cableLength = 424;
  const cableMat = new THREE.MeshStandardMaterial({
    color: '#5f7794',
    metalness: 0.72,
    roughness: 0.35,
  });
  const cable = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.048, cableLength, 10),
    cableMat
  );
  cable.position.set(-8, -cableLength / 2 + 4, 0);
  scene.add(cable);

  // Subtle glowing coral & cyan depth telemetry rings along the cable
  const collarGeo = new THREE.TorusGeometry(0.13, 0.026, 8, 16);
  const coralCollarMat = new THREE.MeshBasicMaterial({ color: '#ff6b4a' });
  const cyanCollarMat = new THREE.MeshBasicMaterial({ color: '#38e8ff' });
  for (let y = -20; y >= -405; y -= 38) {
    const ring = new THREE.Mesh(
      collarGeo,
      Math.abs(y) % 76 === 20 ? coralCollarMat : cyanCollarMat
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(-8, y, 0);
    scene.add(ring);
  }

  // 2. Volumetric Diagonal Sun God Rays (0 m to 340 m)
  const godRayMaterial = createGodRayMaterial();
  const rayGroup = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(14 + (i % 3) * 6, 120),
      godRayMaterial
    );
    const angle = (i / 14) * Math.PI * 2;
    const rad = 7 + (i % 4) * 6.5;
    plane.position.set(Math.cos(angle) * rad, -58, Math.sin(angle) * rad - 8);
    plane.rotation.y = angle + 0.4;
    plane.rotation.z = -0.18;
    rayGroup.add(plane);
  }
  scene.add(rayGroup);

  const shoals = createShoals();
  scene.add(shoals.group);
  const terrain = buildBathymetry();
  scene.add(terrain);
  const plumeCount = 820;
  const plumePos = new Float32Array(plumeCount * 3);
  const plumeData = new Float32Array(plumeCount * 3);
  const ventOrigins = chimneys;
  for (let i = 0; i < plumeCount; i++) {
    const oIdx = i % ventOrigins.length;
    const [vx, vz] = ventOrigins[oIdx];
    const life = (i / plumeCount) % 1;
    plumePos[i * 3] = vx + (Math.random() - 0.5) * 1.1;
    plumePos[i * 3 + 1] = -421 + life * 13;
    plumePos[i * 3 + 2] = vz + (Math.random() - 0.5) * 1.1;
    plumeData[i * 3] = oIdx;
    plumeData[i * 3 + 1] = life;
    plumeData[i * 3 + 2] = 0.25 + Math.random() * 0.25;
  }

  const plumeGeo = new THREE.BufferGeometry();
  plumeGeo.setAttribute('position', new THREE.BufferAttribute(plumePos, 3));
  const ventPlumes = new THREE.Points(
    plumeGeo,
    new THREE.PointsMaterial({
      map: createSoftGlowSprite(),
      color: '#53768a',
      size: 1.45,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      blending: THREE.NormalBlending,
    })
  );
  scene.add(ventPlumes);

  return {
    godRayMaterial,
    reflectShip,
    ready,
    heightAt,
    dispose: () => {
      controller.abort();
      reflection.dispose();
      ferry?.dispose();
      swell?.texture.dispose();
    },
    boat,
    floaters,
    surfaceInteractives,
    addRipple,
    splashAt,
    update: (time, dt, camPos, depthMeters) => {
      currentTime = time;
      const showSky = depthMeters < 48;
      skyDome.visible = showSky;
      if (showSky) {
        skyDome.position.set(camPos.x, 0, camPos.z);
        skyMaterial.uniforms.uTime.value = time;
        skyMaterial.uniforms.uUnderwaterBlend.value = THREE.MathUtils.clamp(
          (depthMeters + 2) / 28,
          0,
          1
        );
      }

      const showSurface = depthMeters < 75;
      surfaceGroup.visible = showSurface;
      if (showSurface) {
        oceanMaterial.uniforms.uTime.value = time;
        oceanMaterial.uniforms.uCamPos.value.copy(camPos);
        boat.update(time, dt);
        oceanMaterial.uniforms.uShipYaw.value = boat.heading;
        oceanMaterial.uniforms.uShipSpeed.value = Math.abs(boat.speed);
        const surfaceBlend = THREE.MathUtils.clamp(-depthMeters / 40, 0, 1);
        oceanMesh.position.set(
          (boat.group.position.x - HULL.x) * surfaceBlend,
          0,
          (boat.group.position.z - HULL.z) * surfaceBlend + 5
        );
        if (ferry && boat.speed > 0.5 && time - wakeTime > 0.24) {
          wakeTime = time;
          stern.set(-HULL.length * 0.52, 0, 0).applyAxisAngle(THREE.Object3D.DEFAULT_UP, boat.heading);
          stern.add(boat.group.position);
          wakeTrail[nextWake].set(stern.x, stern.z, time, boat.speed / 4.2);
          nextWake = (nextWake + 1) % wakeTrail.length;
        }
        deckNormal.set(0, 1, 0).applyQuaternion(boat.group.quaternion);
        oceanMaterial.uniforms.uHullSlope.value.set(
          -deckNormal.x / deckNormal.y, -deckNormal.z / deckNormal.y
        );
        for (const f of floaters) {
          f.update(time, dt);
        }
        seabirds.update(time, dt);
      }

      godRayMaterial.uniforms.uTime.value = time;

      // Fade god rays smoothly from 0 m to 340 m; hidden above surface
      const rayVis =
        depthMeters <= 0
          ? Math.max(0, (depthMeters + 5) / 5) * 0.65
          : Math.max(0, 1 - depthMeters / 340);
      godRayMaterial.uniforms.uOpacity.value = rayVis;
      rayGroup.visible = rayVis > 0.01;
      cable.visible = depthMeters > -6;

      // Update hydrothermal vent plumes when near Challenger Deep
      const nearBottom = depthMeters > 7200;
      shoals.update(time,camPos);
      terrain.visible = depthMeters > 8;
      ventPlumes.visible = nearBottom;
      if (nearBottom) {
        ventPlumes.frustumCulled = false;

        const pAttr = ventPlumes.geometry.attributes.position as THREE.BufferAttribute;
        const arr = pAttr.array as Float32Array;
        for (let i = 0; i < plumeCount; i++) {
          const oIdx = plumeData[i * 3] | 0;
          let life = plumeData[i * 3 + 1] + dt * plumeData[i * 3 + 2] * .34;
          if (life > 1) life -= 1;
          plumeData[i * 3 + 1] = life;

          const [vx, vz] = ventOrigins[oIdx];
          const spread = .18 + life * 3.1;
          arr[i * 3] = vx + Math.sin(time * 1.5 + i) * spread * 0.5 + life * (1.6 + Math.sin(time + life*8));
          arr[i * 3 + 1] = -423.6 + ventOrigins[oIdx][2] + life * 13.0;
          arr[i * 3 + 2] = vz + Math.cos(time * 1.3 + i) * spread * 0.5;
        }
        pAttr.needsUpdate = true;
      }
    },
  };
}
