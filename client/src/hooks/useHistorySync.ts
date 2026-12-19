import { useCallback, useEffect, useRef } from 'react';

const HISTORY_KEY = '__gatherExpandedTileId';

export function useHistorySync(activeTileId: string | null, onCloseTile: () => void) {
  const closeRef = useRef(onCloseTile);
  const closeRequested = useRef(false);
  closeRef.current = onCloseTile;

  const openTileWithHistory = useCallback((tileId: string) => {
    closeRequested.current = false;
    window.history.pushState({ [HISTORY_KEY]: tileId }, '', `#tile=${encodeURIComponent(tileId)}`);
  }, []);

  const closeTileWithHistory = useCallback(() => {
    if (closeRequested.current) return;
    closeRequested.current = true;
    if (window.history.state?.[HISTORY_KEY]) {
      // history.back() will trigger the popstate listener, which calls closeRef.current().
      // We set closeRequested = true above so the popstate handler knows not to call it again.
      window.history.back();
    } else {
      closeRef.current();
    }
  }, []);

  useEffect(() => {
    if (!activeTileId) return;
    const handlePopState = () => {
      // Only call close if closeTileWithHistory did not already initiate this navigation.
      if (!closeRequested.current) {
        closeRef.current();
      }
      // Reset so a subsequent close (e.g. user navigates forward then presses back again) works.
      closeRequested.current = false;
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [activeTileId]);

  return { openTileWithHistory, closeTileWithHistory };
}
