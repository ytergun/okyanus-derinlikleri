import * as THREE from 'three';
import { createWoodenDeckTexture } from './textures';
import { sampleWaveHeight } from './waves';

export interface Floater {
  group: THREE.Group;
  hitbox: THREE.Mesh;
  update: (time: number, dt: number) => void;
  applyImpulse: (strength: number) => void;
}

function makeBuoyantObject(
  group: THREE.Group,
  hitbox: THREE.Mesh,
  baseX: number,
  baseZ: number,
  baseOffsetY: number,
  spinSpeed: number
): Floater {
  let heave = sampleWaveHeight(baseX, baseZ, 0) + baseOffsetY;
  let heaveVel = 0;
  let pitch = 0;
  let pitchVel = 0;
  let roll = 0;
  let rollVel = 0;
  let spin = Math.random() * Math.PI * 2;

  group.position.set(baseX, heave, baseZ);

  return {
    group,
    hitbox,
    applyImpulse: (strength: number) => {
      heaveVel -= strength * 2.8;
      rollVel += strength * 2.4 * (Math.random() > 0.5 ? 1 : -1);
      pitchVel += strength * 1.8 * (Math.random() > 0.5 ? 1 : -1);
    },
    update: (time: number, rawDt: number) => {
      const dt = Math.min(Math.max(rawDt, 0.001), 1 / 30);
      const h0 = sampleWaveHeight(baseX, baseZ, time);
      const hx = sampleWaveHeight(baseX + 0.7, baseZ, time);
      const hz = sampleWaveHeight(baseX, baseZ + 0.7, time);

      const heaveTarget = h0 + baseOffsetY;
      const pitchTarget = Math.atan2(hx - h0, 0.7) * 0.72;
      const rollTarget = -Math.atan2(hz - h0, 0.7) * 0.72;

      heaveVel += (14.0 * (heaveTarget - heave) - 3.0 * heaveVel) * dt;
      heave += heaveVel * dt;

      pitchVel += (14.0 * (pitchTarget - pitch) - 3.0 * pitchVel) * dt;
      pitch += pitchVel * dt;

      rollVel += (14.0 * (rollTarget - roll) - 3.0 * rollVel) * dt;
      roll += rollVel * dt;

      spin += spinSpeed * dt;
      group.position.set(baseX, heave, baseZ);
      group.rotation.set(roll, spin, pitch, 'YXZ');
    },
  };
}

export function createFloaters(): Floater[] {
  const floaters: Floater[] = [];
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  const orangeMat = new THREE.MeshStandardMaterial({
    color: '#ff5c26',
    roughness: 0.34,
    metalness: 0.12,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: '#eef4fa',
    roughness: 0.38,
    metalness: 0.1,
  });
  const redFlagMat = new THREE.MeshStandardMaterial({
    color: '#e63946',
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: '#2c394a',
    roughness: 0.5,
    metalness: 0.65,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: createWoodenDeckTexture(),
    roughness: 0.82,
    metalness: 0.04,
  });

  // 1. Tall orange/red marker buoy with flagpole + flag at (-3.5, -2.0)
  {
    const g = new THREE.Group();
    const baseDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, 0.55, 16), orangeMat);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.16, 16), whiteMat);
    band.position.y = 0.08;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.06, 8, 16), darkMetalMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.28;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 1.5, 8), whiteMat);
    pole.position.y = 0.95;
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.34), redFlagMat);
    flag.position.set(0.28, 1.48, 0);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 10, 8),
      new THREE.MeshStandardMaterial({
        color: '#ffe082',
        emissive: '#ffaa2b',
        emissiveIntensity: 2.0,
      })
    );
    beacon.position.y = 1.72;
    g.add(baseDrum, band, collar, pole, flag, beacon);

    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.2, 8), hitMat);
    hit.position.y = 0.7;
    g.add(hit);
    floaters.push(makeBuoyantObject(g, hit, -3.5, -2.0, 0.02, 0.08));
  }

  // 2. Six orange net-float balls trailing behind fishing boat stern
  const ballGeo = new THREE.SphereGeometry(0.24, 14, 12);
  const ropeCollarGeo = new THREE.TorusGeometry(0.22, 0.03, 6, 12);
  const ballHitGeo = new THREE.SphereGeometry(0.55, 8, 8);
  for (let i = 0; i < 6; i++) {
    const bx = 12.2 + i * 1.15;
    const bz = -5.7 + Math.sin(i * 0.7) * 1.15;
    const g = new THREE.Group();
    const ball = new THREE.Mesh(ballGeo, orangeMat);
    const collar = new THREE.Mesh(ropeCollarGeo, whiteMat);
    collar.rotation.x = Math.PI / 2;
    const hit = new THREE.Mesh(ballHitGeo, hitMat);
    g.add(ball, collar, hit);
    floaters.push(makeBuoyantObject(g, hit, bx, bz, -0.02, 0.22 * (i % 2 === 0 ? 1 : -1)));
  }

  // 3. Two floating weathered wooden cargo crates
  const cratePositions: Array<[number, number]> = [
    [-8.0, -7.0],
    [2.0, 1.5],
  ];
  const crateGeo = new THREE.BoxGeometry(0.95, 0.56, 0.72);
  const crateHitGeo = new THREE.BoxGeometry(1.35, 0.95, 1.1);
  for (const [cx, cz] of cratePositions) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(crateGeo, woodMat);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 0.76), orangeMat);
    trim.position.y = 0.2;
    const hit = new THREE.Mesh(crateHitGeo, hitMat);
    g.add(body, trim, hit);
    floaters.push(makeBuoyantObject(g, hit, cx, cz, 0.04, 0.06));
  }

  return floaters;
}
