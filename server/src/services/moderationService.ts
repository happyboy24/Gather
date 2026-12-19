import type { Tile } from '../models/Tile.js';

/**
 * Integration seam for content moderation.
 * Currently allows all uploads. Wire up a real provider here before exposing
 * the wall to untrusted users.
 */
export async function isTileAllowed(_tile: Tile): Promise<boolean> {
  return true;
}
