import type { Server } from 'socket.io';
import type { Tile } from '../models/Tile.js';

export interface PublicTile extends Omit<Tile, 'objectKey'> {
  imageUrl: string;
}

export function broadcastNewTile(io: Server, tile: PublicTile): void {
  io.emit('tile:created', tile);
}
