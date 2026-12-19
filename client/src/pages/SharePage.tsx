import { useEffect, useRef, useState } from 'react';
import { CollageGrid } from '../components/collage/CollageGrid';
import { ExpandedOverlay } from '../components/collage/ExpandedOverlay';
import { captureElementRect } from '../engine/flipTransition';
import { useHistorySync } from '../hooks/useHistorySync';
import { fetchTiles, resolveShareToken } from '../services/apiClient';
import type { TileMetadata, TileRect } from '../types/collage.types';

export function SharePage() {
  // Extract share token from path: /share/<token>
  const token = window.location.pathname.split('/share/')[1] ?? '';

  const [owner, setOwner] = useState<{ displayName: string; expiresAt: number } | null>(null);
  const [tiles, setTiles] = useState<TileMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTile, setActiveTile] = useState<TileMetadata | null>(null);
  const [originRect, setOriginRect] = useState<TileRect | null>(null);
  const tileElements = useRef(new Map<string, HTMLElement>());
  const expandedCloseRef = useRef<(() => void) | null>(null);

  const closeOverlay = () => { setActiveTile(null); setOriginRect(null); };
  const closeExpanded = () => { if (expandedCloseRef.current) expandedCloseRef.current(); else closeOverlay(); };
  const { openTileWithHistory, closeTileWithHistory } = useHistorySync(activeTile?.id ?? null, closeExpanded);

  const openTile = (tile: TileMetadata, element: HTMLElement) => {
    const rect = captureElementRect(element);
    if (!rect) return;
    setOriginRect(rect);
    setActiveTile(tile);
    openTileWithHistory(tile.id);
  };

  const updateTileElement = (id: string, element: HTMLElement | null) => {
    if (element) tileElements.current.set(id, element);
    else tileElements.current.delete(id);
  };

  useEffect(() => {
    if (!token) { setError('Invalid share link.'); setLoading(false); return; }
    let mounted = true;

    resolveShareToken(token)
      .then((info) => {
        if (!mounted) return;
        if (info.expiresAt < Date.now()) {
          setError('This share link has expired.');
          setLoading(false);
          return;
        }
        setOwner({ displayName: info.displayName, expiresAt: info.expiresAt });
        return fetchTiles({ shareToken: token });
      })
      .then((t) => { if (mounted && t) setTiles(t); })
      .catch((err: unknown) => {
        if (mounted) setError(err instanceof Error ? err.message : 'Could not load this share link.');
      })
      .finally(() => { if (mounted) setLoading(false); });

    return () => { mounted = false; };
  }, [token]);

  if (loading) {
    return (
      <main className="app-shell">
        <header className="topbar">
          <a className="wordmark" href="/" aria-label="Gather home"><span className="wordmark-mark">g.</span>gather</a>
        </header>
        <div className="loading-grid" style={{ marginTop: '48px' }}>
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="loading-tile" />)}
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="app-shell">
        <header className="topbar">
          <a className="wordmark" href="/" aria-label="Gather home"><span className="wordmark-mark">g.</span>gather</a>
        </header>
        <section className="auth-page">
          <div className="auth-card">
            <div className="auth-icon">×</div>
            <h1 className="auth-title">Link expired</h1>
            <p className="auth-subtitle">{error}</p>
            <a className="button button-dark" href="/">Back to the wall</a>
          </div>
        </section>
      </main>
    );
  }

  const expiresIn = owner ? Math.max(0, Math.round((owner.expiresAt - Date.now()) / 3600000)) : 0;

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="Gather home"><span className="wordmark-mark">g.</span>gather</a>
        <div className="wall-status"><span className="live-dot" /> SHARED WALL</div>
        <a className="button button-dark topbar-action" href="/login">Join the wall</a>
      </header>

      <section className="intro">
        <div className="intro-copy">
          <p className="eyebrow">A LITTLE PIECE OF RIGHT NOW</p>
          <h1>{owner?.displayName ?? 'Someone'}'s<br /><em>day.</em></h1>
          <p className="intro-description">
            You've been invited to see this moment in time.<br />
            This link expires in {expiresIn} {expiresIn === 1 ? 'hour' : 'hours'}.
          </p>
        </div>
        <div className="intro-aside">
          <p><strong>{tiles.length} {tiles.length === 1 ? 'moment' : 'moments'}</strong><br />shared so far</p>
        </div>
      </section>

      <section className="wall-section" aria-label="Shared photos">
        <div className="wall-heading">
          <div><p className="eyebrow">THE COLLECTION</p><h2>{owner?.displayName ?? ''}'s snapshots</h2></div>
          <span className="photo-count">{tiles.length.toString().padStart(2, '0')} PHOTOS</span>
        </div>
        <CollageGrid tiles={tiles} onOpen={openTile} registerElement={updateTileElement} />
      </section>

      <footer className="page-footer"><span>MADE OF MOMENTS</span><span>ONE GOOD DAY AT A TIME</span></footer>

      {activeTile && originRect && (
        <ExpandedOverlay
          tile={activeTile}
          originRect={originRect}
          findTileElement={(id) => tileElements.current.get(id) ?? null}
          onClose={closeOverlay}
          onRequestClose={closeTileWithHistory}
          registerClose={(close) => { expandedCloseRef.current = close; }}
        />
      )}
    </main>
  );
}
