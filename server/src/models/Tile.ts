export interface Tile {
  id: string;
  objectKey: string;
  width: number;
  height: number;
  createdAt: number;
  userId: string | null;
}

export interface CreateTileInput {
  id: string;
  objectKey: string;
  width: number;
  height: number;
  createdAt: number;
  userId: string | null;
}

export interface TilePage {
  tiles: Tile[];
  nextCursor: string | null;
}

export interface TileCursor {
  createdAt: number;
  id: string;
}
