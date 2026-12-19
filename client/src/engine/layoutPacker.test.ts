import { describe, expect, it } from 'vitest';
import { computeTileSpans, packCollageTiles } from './layoutPacker';
import type { TileMetadata } from '../types/collage.types';

describe('layoutPacker', () => {
  it('packs landscape, portrait, and square tiles into expected spans', () => {
    expect(computeTileSpans({ width: 1600, height: 900 })).toEqual({ colSpan: 2, rowSpan: 1 });
    expect(computeTileSpans({ width: 600, height: 900 })).toEqual({ colSpan: 1, rowSpan: 2 });
    expect(computeTileSpans({ width: 1000, height: 1000 })).toEqual({ colSpan: 1, rowSpan: 1 });
  });

  it('features only the three newest tiles', () => {
    const tiles: TileMetadata[] = Array.from({ length: 4 }, (_, index) => ({
      id: String(index),
      imageUrl: '',
      width: 1600,
      height: 900,
      createdAt: 4 - index,
    }));
    expect(packCollageTiles(tiles).map(({ colSpan }) => colSpan)).toEqual([3, 3, 3, 2]);
  });
});
