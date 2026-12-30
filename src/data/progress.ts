import { CREATURES, LANDMARKS, MAX_OCEAN_DEPTH, OCEAN_ZONES } from './oceanData';

export const STORAGE_KEY = 'abisal-kesif-progress-v1';

export interface StoredProgress {
  visitedZones: string[];
  discoveredIds: string[];
  maxDepthReached: number;
}

const zones = new Set<string>(OCEAN_ZONES.filter(z => z.id !== 'surface').map(z => z.id));
const items = new Set([...CREATURES, ...LANDMARKS].map(item => item.id));

function validIds(value: unknown, allowed: Set<string>): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id): id is string => typeof id === 'string' && allowed.has(id)))];
}

export function parseProgress(raw: string | null): StoredProgress {
  let data: Partial<StoredProgress> = {};
  try {
    const parsed: unknown = raw && JSON.parse(raw);
    if (parsed && typeof parsed === 'object') data = parsed;
  } catch {
    // Invalid JSON is treated as an empty record.
  }
  const depth = data.maxDepthReached;
  return {
    visitedZones: validIds(data.visitedZones, zones),
    discoveredIds: validIds(data.discoveredIds, items),
    maxDepthReached: typeof depth === 'number' && Number.isFinite(depth)
      ? Math.round(Math.max(0, Math.min(MAX_OCEAN_DEPTH, depth)))
      : 0,
  };
}

export function loadStoredProgress(): StoredProgress {
  try {
    return parseProgress(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return parseProgress(null);
  }
}
