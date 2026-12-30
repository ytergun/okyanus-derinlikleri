import { readFileSync } from 'node:fs';
import { Ray, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { SWELL, intersectSurface, sampleSwell, sampleWaveHeight } from '../../src/engine/waves';

const field = readFileSync('public/surface/ocean.bin');

it('samples the wave animation continuously across negative coordinates and the loop seam', () => {
  expect(field.byteLength).toBe(SWELL.size ** 2 * SWELL.frames);
  const sample = sampleSwell(field, -3.45, 2.6, 0.1);
  expect(sampleSwell(field, SWELL.span - 3.45, 2.6 - SWELL.span, 0.1 + SWELL.seconds))
    .toBeCloseTo(sample, 6);
  expect(sampleSwell(field, -3.45, 2.6, 1.5)).not.toBeCloseTo(sample, 3);
});

it('places a splash on a moving wave and rejects sky and out-of-range rays', () => {
  const hit = new Vector3();
  const ray = new Ray(new Vector3(1, 5, 12), new Vector3(0, -0.42, -1).normalize());
  const heightAt = (x: number, z: number, t: number) =>
    sampleWaveHeight(x, z, t) + sampleSwell(field, x, z, t);
  for (const time of [0, 0.8, 3.2, 5.8]) {
    expect(intersectSurface(ray, time, 55, hit, heightAt)).toBe(true);
    expect(Math.abs(hit.y - heightAt(hit.x, hit.z, time))).toBeLessThan(0.01);
  }
  expect(intersectSurface(ray, 0, 3, hit, heightAt)).toBe(false);
  ray.direction.set(0, 1, 0);
  expect(intersectSurface(ray, 0, 55, hit, heightAt)).toBe(false);
});
