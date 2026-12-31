import * as THREE from 'three';
import { createSoftGlowSprite } from './textures';
import { HULL } from './europa';
import type { HeightSampler } from './waves';

export interface RealisticVessel {
  group: THREE.Group;
  spray: THREE.Points;
  speed: number;
  heading: number;
  drive: (throttle: number, steer: number) => void;
  hitbox: THREE.Mesh;
  update: (time: number, dt: number) => void;
  applyImpulse: (strength: number) => void;
  burstSpray: (worldPos: THREE.Vector3, count: number) => void;
}

export interface RealisticSeabirds {
  group: THREE.Group;
  update: (time: number, dt: number) => void;
}

export function createEuropa(sampleWaveHeight: HeightSampler): RealisticVessel {
  const { length, beam } = HULL;
  let { x: boatX, z: boatZ, yaw } = HULL;
  let throttle = 0;
  let steer = 0;
  let speed = 0;
  const group = new THREE.Group();
  const hitbox = new THREE.Mesh(
    new THREE.BoxGeometry(length * 0.96, 3.7, beam),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.set(-0.14, 1.52, 0);
  group.add(hitbox);

  // Reuse a single particle pool for the bow spray and pointer splashes.
  const SPRAY_COUNT = 260;
  const sprayPos = new Float32Array(SPRAY_COUNT * 3);
  const sprayVel = new Float32Array(SPRAY_COUNT * 3);
  const sprayLife = new Float32Array(SPRAY_COUNT);
  const sprayMax = new Float32Array(SPRAY_COUNT);
  for (let i = 0; i < SPRAY_COUNT; i++) {
    sprayPos[i * 3 + 1] = -999;
    sprayLife[i] = 99;
    sprayMax[i] = 1;
  }
  const sprayPosAttr = new THREE.BufferAttribute(sprayPos, 3);
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', sprayPosAttr);

  const sprayMat = new THREE.PointsMaterial({
    map: createSoftGlowSprite(),
    color: '#f2f8ff',
    size: 0.15,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const spray = new THREE.Points(sprayGeo, sprayMat);
  spray.frustumCulled = false;

  let nextSpray = 0;
  const emitParticle = (px: number, py: number, pz: number, outX: number, outZ: number) => {
    const idx = nextSpray;
    nextSpray = (nextSpray + 1) % SPRAY_COUNT;
    sprayPos[idx * 3] = px + (Math.random() - 0.5) * 0.45;
    sprayPos[idx * 3 + 1] = py;
    sprayPos[idx * 3 + 2] = pz + (Math.random() - 0.5) * 0.45;
    const speedOut = 1.0 + Math.random() * 1.5;
    sprayVel[idx * 3] = outX * speedOut + (Math.random() - 0.5) * 1.2;
    sprayVel[idx * 3 + 1] = 2.5 + Math.random() * 2.0;
    sprayVel[idx * 3 + 2] = outZ * speedOut + (Math.random() - 0.5) * 1.2;
    sprayLife[idx] = 0;
    sprayMax[idx] = 0.9 + Math.random() * 0.5;
  };

  const burstSpray = (worldPos: THREE.Vector3, count: number) => {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      emitParticle(worldPos.x, worldPos.y, worldPos.z, Math.cos(ang), Math.sin(ang));
    }
  };

  let cosYaw = Math.cos(yaw);
  let sinYaw = Math.sin(yaw);
  const localToWorldXZ = (lx: number, lz: number) => ({
    wx: boatX + lx * cosYaw + lz * sinYaw,
    wz: boatZ - lx * sinYaw + lz * cosYaw,
  });

  const halfBase = length * 0.435;
  // Physics state (spring-damper per DOF)
  let heave = sampleWaveHeight(boatX, boatZ, 0);
  let heaveVel = 0;
  let pitch = 0;
  let pitchVel = 0;
  let roll = 0;
  let rollVel = 0;
  let prevBowY = 0;
  let bowSprayCooldown = 0;

  group.position.set(boatX, heave, boatZ);
  group.rotation.set(roll, yaw, pitch, 'YXZ');

  return {
    group,
    spray,
    get speed() { return speed; },
    get heading() { return yaw; },
    drive: (power, rudder) => {
      throttle = power;
      steer = rudder;
    },
    hitbox,
    burstSpray,
    applyImpulse: (strength: number) => {
      heaveVel = Math.max(-1.5, heaveVel - strength);
      rollVel = THREE.MathUtils.clamp(rollVel + strength * 0.38, -0.58, 0.58);
      pitchVel = Math.min(0.29, pitchVel + strength * 0.18);
      for (let i = 0; i < 30; i++) {
        const lx = (Math.random() - 0.5) * length * 0.72;
        const side = (i % 2 === 0 ? 1 : -1) * beam * 0.52;
        const pW = localToWorldXZ(lx, side);
        const outDirX = side * sinYaw;
        const outDirZ = side * cosYaw;
        emitParticle(pW.wx, heave + 0.2, pW.wz, outDirX * 0.6, outDirZ * 0.6);
      }
    },
    update: (time: number, rawDt: number) => {
      const dt = Math.min(Math.max(rawDt, 0.001), 1 / 30);

      speed = THREE.MathUtils.damp(speed, throttle >= 0 ? throttle * 4.2 : throttle * 1.9, 1.6, dt);
      yaw -= steer * 0.69 * THREE.MathUtils.clamp(speed / 2.2, -0.65, 1) * dt;
      cosYaw = Math.cos(yaw);
      sinYaw = Math.sin(yaw);
      boatX += cosYaw * speed * dt;
      boatZ -= sinYaw * speed * dt;
      const bowSample = localToWorldXZ(halfBase, 0);
      const sternSample = localToWorldXZ(-halfBase, 0);
      const portSample = localToWorldXZ(0, beam * 0.5);
      const stbdSample = localToWorldXZ(0, -beam * 0.5);
      const hBow = sampleWaveHeight(bowSample.wx, bowSample.wz, time);
      const hStern = sampleWaveHeight(sternSample.wx, sternSample.wz, time);
      const hPlusZ = sampleWaveHeight(portSample.wx, portSample.wz, time);
      const hMinusZ = sampleWaveHeight(stbdSample.wx, stbdSample.wz, time);

      const heaveTarget = (hBow + hStern + hPlusZ + hMinusZ) * 0.25 + 0.02;
      const pitchTarget = Math.atan2(hBow - hStern, 2 * halfBase) * 0.84;
      const rollTarget = -Math.atan2(hPlusZ - hMinusZ, beam) * 0.38;

      heaveVel += (16.0 * (heaveTarget - heave) - 4.5 * heaveVel) * dt;
      heave += heaveVel * dt;

      pitchVel += (12.0 * (pitchTarget - pitch) - 3.6 * pitchVel) * dt;
      pitch += pitchVel * dt;

      rollVel += (8.0 * (rollTarget - roll) - 2.0 * rollVel) * dt;
      roll += rollVel * dt;

      group.position.set(boatX, heave, boatZ);
      group.rotation.set(roll, yaw, pitch, 'YXZ');

      // Bow slam spray detection
      bowSprayCooldown = Math.max(0, bowSprayCooldown - dt);
      const bowY = heave + Math.sin(pitch) * halfBase;
      const bowVel = (bowY - prevBowY) / dt;
      prevBowY = bowY;
      if (bowSprayCooldown <= 0 && (speed > 1.4 || (bowVel < -0.22 && bowY < hBow + 0.15))) {
        bowSprayCooldown = 0.35;
        for (let i = 0; i < 18; i++) {
          const ang = (Math.random() - 0.5) * Math.PI;
          emitParticle(
            bowSample.wx,
            Math.max(bowY, hBow) + 0.18,
            bowSample.wz,
            Math.cos(yaw + ang),
            -Math.sin(yaw + ang)
          );
        }
      }

      // Integrate world-space spray droplets under gravity
      for (let i = 0; i < SPRAY_COUNT; i++) {
        if (sprayLife[i] >= sprayMax[i]) continue;
        sprayLife[i] += dt;
        if (sprayLife[i] >= sprayMax[i]) {
          sprayPos[i * 3 + 1] = -999;
          continue;
        }
        sprayVel[i * 3 + 1] -= 9.8 * dt;
        sprayPos[i * 3] += sprayVel[i * 3] * dt;
        sprayPos[i * 3 + 1] += sprayVel[i * 3 + 1] * dt;
        sprayPos[i * 3 + 2] += sprayVel[i * 3 + 2] * dt;
      }
      sprayPosAttr.needsUpdate = true;
    },
  };
}

export function createRealisticSeabirds(): RealisticSeabirds {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#edf3f8', roughness: 0.55 });
  const tipMat = new THREE.MeshStandardMaterial({ color: '#263242', roughness: 0.65 });

  const birds: {
    pivot: THREE.Group;
    bird: THREE.Group;
    wL: THREE.Group;
    wR: THREE.Group;
    speed: number;
    phase: number;
    baseY: number;
  }[] = [];

  for (let i = 0; i < 7; i++) {
    const pivot = new THREE.Group();
    const bird = new THREE.Group();

    const fuselage = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), bodyMat);
    fuselage.scale.set(0.9, 0.75, 2.3);
    bird.add(fuselage);

    const wL = new THREE.Group();
    const innerL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.024, 0.15), bodyMat);
    innerL.position.x = 0.22;
    const outerL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 0.1), tipMat);
    outerL.position.set(0.58, -0.02, -0.03);
    outerL.rotation.y = -0.18;
    wL.add(innerL, outerL);

    const wR = new THREE.Group();
    const innerR = innerL.clone();
    innerR.position.x = -0.22;
    const outerR = outerL.clone();
    outerR.position.set(-0.58, -0.02, -0.03);
    outerR.rotation.y = 0.18;
    wR.add(innerR, outerR);

    bird.add(wL, wR);

    bird.scale.setScalar(0.49);
    const radius = 5 + i * 1.8;
    const baseY = 4.6 + (i % 4) * 1.45;
    bird.position.set(radius, baseY, 0);
    pivot.add(bird);
    pivot.rotation.y = (i / 7) * Math.PI * 2;
    group.add(pivot);

    birds.push({
      pivot,
      bird,
      wL,
      wR,
      speed: 0.22 + (i % 3) * 0.05,
      phase: i * 1.3,
      baseY,
    });
  }

  return {
    group,
    update: (time: number, dt: number) => {
      for (const b of birds) {
        b.pivot.rotation.y += b.speed * dt;
        const flap = Math.sin(time * 5.2 + b.phase);
        b.wL.rotation.z = flap * 0.42;
        b.wR.rotation.z = -flap * 0.42;
        b.bird.position.y = b.baseY + Math.sin(time * 1.4 + b.phase) * 0.3;
      }
    },
  };
}
