import type { TileMetadata } from '../types/collage.types';

export function computeTileSpans(
  tile: Pick<TileMetadata, 'width' | 'height'>,
  isFeatured = false,
): { colSpan: number; rowSpan: number } {
  if (tile.width <= 0 || tile.height <= 0) {
    return { colSpan: 1, rowSpan: 1 };
  }

  const aspectRatio = tile.width / tile.height;
  if (isFeatured) {
    if (aspectRatio > 1.2) return { colSpan: 3, rowSpan: 2 };
    if (aspectRatio < 0.8) return { colSpan: 2, rowSpan: 3 };
    return { colSpan: 2, rowSpan: 2 };
  }
  if (aspectRatio >= 1.35) return { colSpan: 2, rowSpan: 1 };
  if (aspectRatio <= 0.75) return { colSpan: 1, rowSpan: 2 };
  return { colSpan: 1, rowSpan: 1 };
}

export function packCollageTiles(tiles: TileMetadata[]): TileMetadata[] {
  return tiles.map((tile, index) => ({
    ...tile,
    ...computeTileSpans(tile, index < 3),
  }));
}
