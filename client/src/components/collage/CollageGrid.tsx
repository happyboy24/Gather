import type { TileMetadata } from '../../types/collage.types';
import { packCollageTiles } from '../../engine/layoutPacker';
import { CollageTile } from './CollageTile';

interface CollageGridProps {
  tiles: TileMetadata[];
  onOpen: (tile: TileMetadata, element: HTMLElement) => void;
  registerElement: (id: string, element: HTMLElement | null) => void;
  ownerId?: string;
  onDelete?: (id: string) => void;
}

export function CollageGrid({ tiles, onOpen, registerElement, ownerId, onDelete }: CollageGridProps) {
  const packedTiles = packCollageTiles(tiles);
  if (!packedTiles.length) {
    return (
      <div className="empty-wall">
        <div className="empty-sparkle">✳</div>
        <p className="eyebrow">THE WALL IS YOURS</p>
        <h2>Every gathering<br />starts somewhere.</h2>
        <p>Be the first to add a moment worth remembering.</p>
      </div>
    );
  }

  return (
    <div className="collage-grid">
      {packedTiles.map((tile, index) => (
        <CollageTile
          key={tile.id}
          tile={tile}
          index={index}
          onOpen={onOpen}
          registerElement={registerElement}
          isOwner={ownerId !== undefined && tile.userId === ownerId}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
