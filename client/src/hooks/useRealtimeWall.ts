import { useEffect } from 'react';
import type { TileMetadata } from '../types/collage.types';
import { socket } from '../services/socketClient';

export function useRealtimeWall(onTile: (tile: TileMetadata) => void, onDelete: (id: string) => void) {
  useEffect(() => {
    const handleDelete = (payload: { id: string }) => onDelete(payload.id);
    socket.connect();
    socket.on('tile:created', onTile);
    socket.on('tile:deleted', handleDelete);
    return () => {
      socket.off('tile:created', onTile);
      socket.off('tile:deleted', handleDelete);
      socket.disconnect();
    };
  }, [onDelete, onTile]);
}
