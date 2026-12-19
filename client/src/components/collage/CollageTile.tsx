import type { TileMetadata } from '../../types/collage.types';

interface CollageTileProps {
  tile: TileMetadata;
  index: number;
  onOpen: (tile: TileMetadata, element: HTMLElement) => void;
  registerElement: (id: string, element: HTMLElement | null) => void;
  isOwner?: boolean;
  onDelete?: (id: string) => void;
}

export function CollageTile({ tile, index, onOpen, registerElement, isOwner, onDelete }: CollageTileProps) {
  const date = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(tile.createdAt);
  return (
    <div
      ref={(element) => registerElement(tile.id, element)}
      className={`collage-tile ${index < 3 ? 'is-featured' : ''}`}
      style={{ gridColumn: `span ${tile.colSpan ?? 1}`, gridRow: `span ${tile.rowSpan ?? 1}` }}
    >
      <button
        className="tile-open-btn"
        onClick={(event) => onOpen(tile, event.currentTarget.parentElement as HTMLElement)}
        aria-label={`Open photo added at ${date}`}
      >
        <img src={tile.imageUrl} alt="A moment shared on the photo wall" loading="lazy" />
      </button>
      <span className="tile-gradient" />
      <span className="tile-time">{date}</span>
      {isOwner && onDelete && (
        <button
          className="tile-delete-btn"
          onClick={(e) => { e.stopPropagation(); onDelete(tile.id); }}
          aria-label="Remove this photo"
        >
          ×
        </button>
      )}
    </div>
  );
}
