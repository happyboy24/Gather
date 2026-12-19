import { useCallback, useEffect, useRef, useState } from 'react';
import { CameraModal } from './components/camera/CameraModal';
import { CollageGrid } from './components/collage/CollageGrid';
import { ExpandedOverlay } from './components/collage/ExpandedOverlay';
import { ShareModal } from './components/share/ShareModal';
import { Toast } from './components/ui/Toast';
import { useAuth } from './context/AuthContext';
import { captureElementRect } from './engine/flipTransition';
import { useHistorySync } from './hooks/useHistorySync';
import { useRealtimeWall } from './hooks/useRealtimeWall';
import { deleteTile, fetchTiles, uploadTile } from './services/apiClient';
import type { TileMetadata, TileRect } from './types/collage.types';

type WallTab = 'global' | 'mine';

export default function App() {
  const { user, loading: authLoading, signOut } = useAuth();

  const [activeTab, setActiveTab] = useState<WallTab>('global');
  const [globalTiles, setGlobalTiles] = useState<TileMetadata[]>([]);
  const [myTiles, setMyTiles] = useState<TileMetadata[]>([]);
  const [activeTile, setActiveTile] = useState<TileMetadata | null>(null);
  const [originRect, setOriginRect] = useState<TileRect | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const tileElements = useRef(new Map<string, HTMLElement>());
  const expandedCloseRef = useRef<(() => void) | null>(null);
  const dismissTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const tiles = activeTab === 'mine' ? myTiles : globalTiles;

  // Load global wall
  useEffect(() => {
    if (authLoading) return;
    let mounted = true;
    fetchTiles()
      .then((t) => { if (mounted) setGlobalTiles(t); })
      .catch((err: unknown) => {
        if (mounted) announce(err instanceof Error ? err.message : 'Could not load the photo wall.');
      })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [authLoading]);

  // Load personal wall when user logs in
  useEffect(() => {
    if (!user) { setMyTiles([]); return; }
    let mounted = true;
    fetchTiles({ userId: user.id })
      .then((t) => { if (mounted) setMyTiles(t); })
      .catch(() => { /* silent — personal wall is bonus */ });
    return () => { mounted = false; };
  }, [user]);

  const addRealtimeTile = useCallback((tile: TileMetadata) => {
    const merge = (current: TileMetadata[]) =>
      current.some((t) => t.id === tile.id) ? current : [tile, ...current].sort((a, b) => b.createdAt - a.createdAt);
    setGlobalTiles(merge);
    // Use a separate updater so each call gets its own independent `current` snapshot.
    if (user && tile.userId === user.id) setMyTiles((current) => merge(current));
  }, [user]);

  const removeRealtimeTile = useCallback((id: string) => {
    const filter = (current: TileMetadata[]) => current.filter((t) => t.id !== id);
    setGlobalTiles(filter);
    setMyTiles(filter);
  }, []);

  useRealtimeWall(addRealtimeTile, removeRealtimeTile);

  const closeOverlay = useCallback(() => { setActiveTile(null); setOriginRect(null); }, []);
  const closeExpanded = useCallback(() => {
    if (expandedCloseRef.current) expandedCloseRef.current();
    else closeOverlay();
  }, [closeOverlay]);
  const { openTileWithHistory, closeTileWithHistory } = useHistorySync(activeTile?.id ?? null, closeExpanded);

  const openTile = (tile: TileMetadata, element: HTMLElement) => {
    const rect = captureElementRect(element);
    if (!rect) return;
    setOriginRect(rect);
    setActiveTile(tile);
    openTileWithHistory(tile.id);
  };

  const announce = (message: string) => {
    setToast(message);
    if (dismissTimer.current) clearTimeout(dismissTimer.current);
    dismissTimer.current = setTimeout(() => setToast(null), 4200);
  };

  const upload = async (blob: Blob, width: number, height: number) => {
    setIsUploading(true);
    try {
      const tile = await uploadTile(blob, width, height);
      const merge = (current: TileMetadata[]) =>
        current.some((t) => t.id === tile.id) ? current : [tile, ...current].sort((a, b) => b.createdAt - a.createdAt);
      setGlobalTiles(merge);
      if (user) setMyTiles(merge);
      setCameraOpen(false);
      announce('Your moment is on the wall.');
    } catch (error) {
      announce(error instanceof Error ? error.message : 'Photo upload failed.');
      throw error;
    } finally {
      setIsUploading(false);
    }
  };

  const removeMyTile = async (tileId: string) => {
    try {
      await deleteTile(tileId);
      removeRealtimeTile(tileId);
      if (activeTile?.id === tileId) closeOverlay();
      announce('Photo removed.');
    } catch (err) {
      announce(err instanceof Error ? err.message : 'Could not remove photo.');
    }
  };

  const uploadFile = async (file: File) => {
    if (!file.type.startsWith('image/')) { announce('Choose an image file to add to the wall.'); return; }
    let objectUrl: string | null = null;
    try {
      const image = new Image();
      objectUrl = URL.createObjectURL(file);
      const localUrl = objectUrl;
      const dimensions = await new Promise<{ width: number; height: number }>((resolve, reject) => {
        image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
        image.onerror = () => reject(new Error('Could not read this image.'));
        image.src = localUrl;
      });
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1080 / Math.max(dimensions.width, dimensions.height));
      const width = Math.max(1, Math.round(dimensions.width * scale));
      const height = Math.max(1, Math.round(dimensions.height * scale));
      canvas.width = width; canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas 2D context is unavailable.');
      context.drawImage(image, 0, 0, width, height);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
        (result) => result ? resolve(result) : reject(new Error('Image compression failed.')),
        'image/webp', 0.82,
      ));
      if (blob.type !== 'image/webp') throw new Error('This browser cannot encode WebP images.');
      await upload(blob, width, height);
    } catch (error) {
      announce(error instanceof Error ? error.message : 'Could not add that image.');
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }
  };

  const captureAndUpload = async (blob: Blob, width: number, height: number) => {
    try { await upload(blob, width, height); } catch { /* upload handler announces error */ }
  };

  useEffect(() => {
    if (!cameraOpen) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape' && !isUploading) setCameraOpen(false); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cameraOpen, isUploading]);

  useEffect(() => {
    return () => { if (dismissTimer.current) clearTimeout(dismissTimer.current); };
  }, []);

  const updateTileElement = useCallback((id: string, element: HTMLElement | null) => {
    if (element) tileElements.current.set(id, element);
    else tileElements.current.delete(id);
  }, []);

  const handleAddPhoto = () => {
    if (!user) { window.location.href = '/login'; return; }
    setCameraOpen(true);
  };

  if (authLoading) return null;

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="wordmark" href="/" aria-label="Gather home"><span className="wordmark-mark">g.</span>gather</a>
        <div className="wall-status"><span className="live-dot" /> LIVE PHOTO WALL</div>
        <div className="topbar-right">
          {user ? (
            <>
              <span className="topbar-user">{user.displayName}</span>
              <button className="button button-outline topbar-action" onClick={signOut}>Sign out</button>
            </>
          ) : (
            <a className="button button-outline topbar-action" href="/login">Sign in</a>
          )}
          <button className="button button-dark topbar-action" onClick={handleAddPhoto}>
            <span className="plus">+</span> Add a photo
          </button>
        </div>
      </header>

      <section className="intro">
        <div className="intro-copy">
          <p className="eyebrow">A LITTLE PIECE OF RIGHT NOW</p>
          <h1>Good times,<br /><em>together.</em></h1>
          <p className="intro-description">
            Every angle, every laugh, every little in-between.<br className="desktop-break" />
            This is our day, seen through all of us.
          </p>
        </div>
        <div className="intro-aside">
          <div className="avatar-stack" aria-hidden="true"><span>J</span><span>M</span><span>A</span><span>+</span></div>
          <p><strong>{globalTiles.length} {globalTiles.length === 1 ? 'moment' : 'moments'}</strong><br />shared so far</p>
        </div>
      </section>

      {/* Wall tabs */}
      <div className="wall-tabs">
        <button
          className={`wall-tab${activeTab === 'global' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('global')}
        >
          Everyone's wall
        </button>
        {user && (
          <button
            className={`wall-tab${activeTab === 'mine' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('mine')}
          >
            My photos
          </button>
        )}
        {user && activeTab === 'mine' && (
          <button className="button button-accent wall-share-btn" onClick={() => setShareOpen(true)}>
            Share my day ↗
          </button>
        )}
      </div>

      <section className="wall-section" aria-label="Shared photos">
        <div className="wall-heading">
          <div>
            <p className="eyebrow">THE COLLECTION</p>
            <h2>{activeTab === 'mine' ? 'Your snapshots' : 'Today, in snapshots'}</h2>
          </div>
          <span className="photo-count">{tiles.length.toString().padStart(2, '0')} PHOTOS</span>
        </div>
        {loading ? (
          <div className="loading-grid" aria-label="Loading photos">
            {Array.from({ length: 6 }, (_, i) => <div key={i} className="loading-tile" />)}
          </div>
        ) : (
          <CollageGrid
            tiles={tiles}
            onOpen={openTile}
            registerElement={updateTileElement}
            ownerId={user?.id}
            onDelete={activeTab === 'mine' ? removeMyTile : undefined}
          />
        )}
      </section>

      <footer className="page-footer"><span>MADE OF MOMENTS</span><span>ONE GOOD DAY AT A TIME</span></footer>

      {cameraOpen && (
        <CameraModal
          isUploading={isUploading}
          onClose={() => { if (!isUploading) setCameraOpen(false); }}
          onCapture={captureAndUpload}
          onChooseFile={uploadFile}
        />
      )}
      {shareOpen && <ShareModal onClose={() => setShareOpen(false)} />}
      {activeTile && originRect && (
        <ExpandedOverlay
          tile={activeTile}
          originRect={originRect}
          findTileElement={(id) => tileElements.current.get(id) ?? null}
          onClose={closeOverlay}
          onRequestClose={closeTileWithHistory}
          registerClose={(close) => { expandedCloseRef.current = close; }}
          isOwner={user?.id === activeTile.userId}
          onDelete={user?.id === activeTile.userId ? removeMyTile : undefined}
        />
      )}
      {toast && <Toast message={toast} onDismiss={() => setToast(null)} />}
    </main>
  );
}
