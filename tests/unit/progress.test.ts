import { expect, it } from 'vitest';
import { parseProgress } from '../../src/data/progress';
import { depthToScroll, scrollToDepth, MAX_OCEAN_DEPTH } from '../../src/data/oceanData';

it.each([null, '{', 'null', '[]', '{"maxDepthReached":-5}', '{"maxDepthReached":1e400}'])(
  'handles malformed or empty progress %s', raw => {
    expect(parseProgress(raw)).toEqual({ visitedZones: [], discoveredIds: [], maxDepthReached: 0 });
  }
);

it('keeps known unique discoveries and clamps depth', () => {
  expect(parseProgress(JSON.stringify({
    visitedZones: ['surface', 'hadal', 'hadal', null, 'missing'],
    discoveredIds: ['sea-turtle', 42, 'missing', 'sea-turtle', 'titanic'],
    maxDepthReached: 20000,
  }))).toEqual({
    visitedZones: ['hadal'], discoveredIds: ['sea-turtle', 'titanic'], maxDepthReached: MAX_OCEAN_DEPTH,
  });
});

it('round-trips all whole-meter depths', () => {
  let error = 0;
  for (let depth = 0; depth <= MAX_OCEAN_DEPTH; depth++) {
    error = Math.max(error, Math.abs(scrollToDepth(depthToScroll(depth)) - depth));
  }
  expect(error).toBeLessThan(1e-8);
});
