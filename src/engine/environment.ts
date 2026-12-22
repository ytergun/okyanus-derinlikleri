import * as THREE from 'three';
import {
  createGodRayMaterial,
  createOceanSurfaceMaterial,
  createSkyDomeMaterial,
} from './shaders';
import { createSoftGlowSprite, createWaterNormalMap } from './textures';
import { createPhotoSpecimen } from './specimenPlanes';
import { createFishingBoat, createRealisticSeabirds, RealisticVessel } from './vessel';
import { createFloaters, Floater } from './floaters';
import { sampleWaveHeight } from './waves';

export interface OceanEnvironment {
  godRayMaterial: THREE.ShaderMaterial;
  boat: RealisticVessel;
  floaters: Floater[];
  surfaceInteractives: THREE.Mesh[];
  addRipple: (x: number, z: number, strength: number) => void;
  splashAt: (x: number, z: number) => void;
  update: (time: number, dt: number, camPos: THREE.Vector3, depthMeters: number) => void;
}

export function createOceanEnvironment(scene: THREE.Scene): OceanEnvironment {
  // 0. 3D Golden-Hour Sky Dome + Animated Gerstner Ocean Surface + Buoyant Boat + Floaters + Seabirds
  const skyMaterial = createSkyDomeMaterial();
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(260, 48, 28), skyMaterial);
  scene.add(skyDome);

  const surfaceGroup = new THREE.Group();
  const oceanMaterial = createOceanSurfaceMaterial(createWaterNormalMap());
  const oceanGeo = new THREE.PlaneGeometry(2, 2, 160, 160);
  oceanGeo.rotateX(-Math.PI / 2);
  const oPos = oceanGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < oPos.count; i++) {
    const ox = oPos.getX(i);
    const oz = oPos.getZ(i);
    oPos.setX(i, Math.sign(ox) * Math.pow(Math.abs(ox), 2.2) * 170);
    oPos.setZ(i, Math.sign(oz) * Math.pow(Math.abs(oz), 2.2) * 170);
  }
  oPos.needsUpdate = true;
  oceanGeo.computeBoundingBox();
  oceanGeo.computeBoundingSphere();

  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMaterial);
  oceanMesh.position.set(0, 0, -6);
  surfaceGroup.add(oceanMesh);

  const boatYaw = Math.PI + 0.36;
  const boat = createFishingBoat({ x: 7.4, z: -4.4, yaw: boatYaw });
  oceanMaterial.uniforms.uShipPos.value.set(7.4, 0, -4.4);
  oceanMaterial.uniforms.uShipYaw.value = boatYaw;
  surfaceGroup.add(boat.group, boat.spray);

  const floaters = createFloaters();
  for (const f of floaters) {
    surfaceGroup.add(f.group);
  }

  let currentTime = 0;
  let nextRippleIdx = 0;
  const addRipple = (x: number, z: number, strength: number) => {
    const ripples = oceanMaterial.uniforms.uRipples.value as THREE.Vector4[];
    ripples[nextRippleIdx].set(x, z, currentTime, strength);
    nextRippleIdx = (nextRippleIdx + 1) % ripples.length;
  };

  const splashAt = (x: number, z: number) => {
    addRipple(x, z, 0.4);
    const wy = sampleWaveHeight(x, z, currentTime);
    boat.burstSpray(new THREE.Vector3(x, wy + 0.12, z), 24);
  };

  boat.hitbox.userData.onInteract = () => {
    boat.applyImpulse(1);
    addRipple(boat.group.position.x, boat.group.position.z, 0.35);
  };

  const surfaceInteractives: THREE.Mesh[] = [boat.hitbox];
  for (const f of floaters) {
    f.hitbox.userData.onInteract = () => {
      f.applyImpulse(1);
      addRipple(f.group.position.x, f.group.position.z, 0.35);
    };
    surfaceInteractives.push(f.hitbox);
  }

  const seabirds = createRealisticSeabirds();
  seabirds.group.position.set(7.4, 0, -4.4);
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
  cable.position.set(0, -cableLength / 2 + 4, 0);
  scene.add(cable);

  // Subtle glowing coral & cyan depth telemetry rings along the cable
  const collarGeo = new THREE.TorusGeometry(0.13, 0.026, 8, 16);
  const coralCollarMat = new THREE.MeshBasicMaterial({ color: '#ff6b4a' });
  const cyanCollarMat = new THREE.MeshBasicMaterial({ color: '#38e8ff' });
  for (let y = -20; y >= -405; y -= 38) {
    const ring = new THREE.Mesh(
      collarGeo,
      Math.abs(y) % 76 === 0 ? coralCollarMat : cyanCollarMat
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, y, 0);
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

  // 3. Dark Silhouetted Mariana Trench Canyon Walls (deep in the fog, y = -270 to -425)
  const canyonMat = new THREE.MeshStandardMaterial({
    color: '#08101c',
    roughness: 0.96,
    metalness: 0.04,
  });
  const wallGeo = new THREE.PlaneGeometry(46, 175, 16, 40);
  const wPos = wallGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) {
    const x = wPos.getX(i);
    const y = wPos.getY(i);
    const crag = Math.sin(x * 0.45 + y * 0.14) * 2.6 + Math.cos(y * 0.35 - x * 0.2) * 1.4;
    wPos.setZ(i, crag);
  }
  wallGeo.computeVertexNormals();

  const leftWall = new THREE.Mesh(wallGeo, canyonMat);
  leftWall.position.set(-21, -345, -10);
  leftWall.rotation.y = Math.PI * 0.44;

  const rightWall = new THREE.Mesh(wallGeo, canyonMat);
  rightWall.position.set(21, -345, -10);
  rightWall.rotation.y = -Math.PI * 0.44;
  scene.add(leftWall, rightWall);

  // 4. Challenger Deep Real NOAA Hydrothermal Black Smoker Vent Backdrop + Live Smoke Plumes
  const ventPhoto = createPhotoSpecimen(
    `${import.meta.env.BASE_URL}images/hydrothermal-vent.jpg`,
    7.0,
    true,
    '#ff6b4a'
  );
  ventPhoto.group.position.set(6.4, -415.0, -7.2);
  scene.add(ventPhoto.group);

  const plumeCount = 260;
  const plumePos = new Float32Array(plumeCount * 3);
  const plumeData = new Float32Array(plumeCount * 3);
  const ventOrigins: [number, number][] = [
    [5.8, -5.8],
    [6.9, -6.2],
    [4.9, -5.4],
  ];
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
      color: '#ff7a45',
      size: 1.45,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  scene.add(ventPlumes);

  return {
    godRayMaterial,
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

      // Update hydrothermal vent photo & plumes when near Challenger Deep
      const nearBottom = depthMeters > 7200;
      ventPhoto.group.visible = nearBottom;
      ventPlumes.visible = nearBottom;
      if (nearBottom) {
        const bottomAlpha = Math.min(1, Math.max(0, (depthMeters - 7200) / 1400));
        ventPhoto.animate(time, dt, false, 0, bottomAlpha * 0.96);

        const pAttr = ventPlumes.geometry.attributes.position as THREE.BufferAttribute;
        const arr = pAttr.array as Float32Array;
        for (let i = 0; i < plumeCount; i++) {
          const oIdx = plumeData[i * 3] | 0;
          let life = plumeData[i * 3 + 1] + 0.006 * plumeData[i * 3 + 2] * 3.0;
          if (life > 1) life -= 1;
          plumeData[i * 3 + 1] = life;

          const [vx, vz] = ventOrigins[oIdx];
          const spread = 0.35 + life * 2.3;
          arr[i * 3] = vx + Math.sin(time * 1.5 + i) * spread * 0.5;
          arr[i * 3 + 1] = -421 + life * 14.0;
          arr[i * 3 + 2] = vz + Math.cos(time * 1.3 + i) * spread * 0.5;
        }
        pAttr.needsUpdate = true;
      }
    },
  };
}
