import * as THREE from 'three';
import type { HeightSampler } from './waves';

export interface Floater {
  group: THREE.Group;
  hitbox: THREE.Mesh;
  update: (time: number, dt: number) => void;
  applyImpulse: (strength: number) => void;
}

function makeBuoyantObject(
  sampleWaveHeight: HeightSampler,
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

      heaveVel += (85.0 * (heaveTarget - heave) - 11.0 * heaveVel) * dt;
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

export function createFloaters(sampleWaveHeight: HeightSampler): Floater[] {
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

  // Single navigation buoy, clear of the ferry.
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
    g.scale.setScalar(0.5);
    floaters.push(makeBuoyantObject(sampleWaveHeight, g, hit, -2.8, 2.4, 0.09, 0.08));
  }

  return floaters;
}
