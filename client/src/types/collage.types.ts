export interface TileMetadata {
  id: string;
  imageUrl: string;
  width: number;
  height: number;
  createdAt: number;
  userId?: string | null;
  colSpan?: number;
  rowSpan?: number;
}

export interface TilePage {
  tiles: TileMetadata[];
  nextCursor: string | null;
}

export interface UploadReservation {
  tileId: string;
  objectKey: string;
  uploadUrl: string;
  expiresIn: number;
}

export interface TileRect {
  top: number;
  left: number;
  width: number;
  height: number;
}
