import * as THREE from 'three';
import { createSoftGlowSprite } from './textures';

const SNOW_COUNT = 1500;

export class MarineSnow {
  private snowMat: THREE.PointsMaterial;
  private snowPosAttr: THREE.BufferAttribute;
  private snowSeeds: Float32Array;

  constructor(scene: THREE.Scene) {
    const sGeo = new THREE.BufferGeometry();
    const sPos = new Float32Array(SNOW_COUNT * 3);
    this.snowSeeds = new Float32Array(SNOW_COUNT * 2);
    for (let i = 0; i < SNOW_COUNT; i++) {
      sPos[i * 3] = (Math.random() - 0.5) * 44;
      sPos[i * 3 + 1] = -Math.random() * 44 - 0.5;
      sPos[i * 3 + 2] = (Math.random() - 0.5) * 34 - 4;
      this.snowSeeds[i * 2] = Math.random() * Math.PI * 2;
      this.snowSeeds[i * 2 + 1] = 0.2 + Math.random() * 0.6;
    }
    this.snowPosAttr = new THREE.BufferAttribute(sPos, 3);
    sGeo.setAttribute('position', this.snowPosAttr);

    this.snowMat = new THREE.PointsMaterial({
      map: createSoftGlowSprite(),
      color: '#7eeeff',
      size: 0.34,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const snowPoints = new THREE.Points(sGeo, this.snowMat);
    snowPoints.frustumCulled = false;
    scene.add(snowPoints);
  }

  update(time: number, dt: number, camPos: THREE.Vector3, depthMeters: number) {
    if (depthMeters < 0) {
      this.snowMat.opacity = 0;
      return;
    }
    const safeDt = Math.min(dt, 0.05);
    const snowArr = this.snowPosAttr.array as Float32Array;
    const bandHalf = 24;
    const minY = camPos.y - bandHalf;
    const maxY = Math.min(-0.4, camPos.y + bandHalf);
    const spanY = Math.max(4, maxY - minY);

    for (let i = 0; i < SNOW_COUNT; i++) {
      const phase = this.snowSeeds[i * 2];
      const driftSpeed = this.snowSeeds[i * 2 + 1];

      let sx = snowArr[i * 3] + Math.sin(time * 0.6 + phase) * safeDt * 0.48;
      let sy = snowArr[i * 3 + 1] - driftSpeed * safeDt * 0.45;

      if (sy < minY) sy = maxY - ((minY - sy) % spanY);
      if (sy > maxY) sy = minY + ((sy - minY) % spanY);
      if (sx < -22) sx += 44;
      if (sx > 22) sx -= 44;

      snowArr[i * 3] = sx;
      snowArr[i * 3 + 1] = sy;
    }
    this.snowPosAttr.needsUpdate = true;

    // Color & visibility transition across depth zones
    if (depthMeters < 200) {
      this.snowMat.color.set('#a9c3bc');
      this.snowMat.opacity = 0.38;
      this.snowMat.size = 0.09;
    } else if (depthMeters < 1000) {
      this.snowMat.color.set('#a0abb7');
      this.snowMat.opacity = 0.38;
      this.snowMat.size = 0.10;
    } else {
      // Bioluminescent sparks in Midnight / Abyssal / Hadal zones
      const pulse = 0.31 + 0.04 * Math.sin(time * 1.6);
      this.snowMat.color.set(depthMeters > 6000 ? '#5cf0ff' : '#738eff');
      this.snowMat.opacity = pulse;
      this.snowMat.size = 0.08;
    }
  }

}
