import { useEffect, useRef } from 'react';
import type { TileMetadata, TileRect } from '../../types/collage.types';
import { playCollapseAnimation, playExpandAnimation } from '../../engine/flipTransition';

interface ExpandedOverlayProps {
  tile: TileMetadata;
  originRect: TileRect;
  findTileElement: (id: string) => HTMLElement | null;
  onClose: () => void;
  onRequestClose: () => void;
  registerClose: (close: (() => void) | null) => void;
  isOwner?: boolean;
  onDelete?: (id: string) => void;
}

export function ExpandedOverlay({
  tile,
  originRect,
  findTileElement,
  onClose,
  onRequestClose,
  registerClose,
  isOwner,
  onDelete,
}: ExpandedOverlayProps) {
  const overlayRef = useRef<HTMLElement>(null);
  const touchStartY = useRef<number | null>(null);
  const animating = useRef(false);

  const latestRef = useRef({ findTileElement, tile, originRect, onClose });
  latestRef.current = { findTileElement, tile, originRect, onClose };

  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    const animation = playExpandAnimation(overlay, originRect);
    return () => animation.cancel();
  }, [originRect]);

  useEffect(() => {
    const close = async () => {
      if (animating.current) return;
      animating.current = true;
      const { findTileElement: find, tile: t, originRect: rect, onClose: dismiss } = latestRef.current;
      const overlay = overlayRef.current;
      if (overlay) {
        const animation = playCollapseAnimation(overlay, find(t.id), rect);
        try { await animation.finished; } catch { /* cancelled on unmount */ }
      }
      dismiss();
    };
    registerClose(() => { void close(); });
    return () => registerClose(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onRequestClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onRequestClose]);

  return (
    <div className="expanded-backdrop" onClick={onRequestClose}>
      <section
        ref={overlayRef}
        className="expanded-overlay"
        role="dialog"
        aria-modal="true"
        aria-label="Expanded photo"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => { touchStartY.current = e.touches[0]?.clientY ?? null; }}
        onTouchEnd={(e) => {
          const endY = e.changedTouches[0]?.clientY;
          if (touchStartY.current !== null && endY !== undefined && endY - touchStartY.current > 100) onRequestClose();
          touchStartY.current = null;
        }}
      >
        <img src={tile.imageUrl} alt="Expanded moment from the live photo wall" />
        <button className="expanded-back" onClick={onRequestClose} aria-label="Back to photo wall">
          ← <span>Back to wall</span>
        </button>
        {isOwner && onDelete && (
          <button
            className="expanded-delete"
            onClick={() => { onDelete(tile.id); onRequestClose(); }}
            aria-label="Delete this photo"
          >
            🗑 Delete
          </button>
        )}
        <div className="expanded-caption">
          <span className="eyebrow">A MOMENT SHARED</span>
          <time dateTime={new Date(tile.createdAt).toISOString()}>
            {new Intl.DateTimeFormat(undefined, { dateStyle: 'long', timeStyle: 'short' }).format(tile.createdAt)}
          </time>
        </div>
      </section>
    </div>
  );
}
