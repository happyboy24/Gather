import { describe, expect, it } from 'vitest';
import { TileRepository } from '../models/tileRepository.js';
import { UserRepository } from '../models/userRepository.js';

/** Bootstrap a TileRepository whose DB also has the users table. */
function makeRepo(): TileRepository {
  const tileRepo = new TileRepository(':memory:');
  // UserRepository creates the users + magic_links tables on the same connection.
  new UserRepository(tileRepo.getDb());
  return tileRepo;
}

describe('TileRepository', () => {
  it('paginates newest-first across equal timestamps and deletes only the selected tile', () => {
    const repo = makeRepo();

    repo.create({ id: 'one',   objectKey: 'tiles/one.webp',   width: 800, height: 600, createdAt: 200, userId: null });
    repo.create({ id: 'two',   objectKey: 'tiles/two.webp',   width: 600, height: 800, createdAt: 200, userId: null });
    repo.create({ id: 'three', objectKey: 'tiles/three.webp', width: 800, height: 600, createdAt: 100, userId: null });

    // First page — newest tile first (id "two" > "one" lexicographically at same timestamp)
    const page1 = repo.list(1);
    expect(page1).toEqual({
      tiles: [{ id: 'two', objectKey: 'tiles/two.webp', width: 600, height: 800, createdAt: 200, userId: null }],
      nextCursor: Buffer.from('200:two').toString('base64url'),
    });

    // Second page from cursor
    expect(repo.list(1, { createdAt: 200, id: 'two' }).tiles[0]?.id).toBe('one');

    // Delete only "two"
    expect(repo.delete('two')?.id).toBe('two');
    expect(repo.findById('two')).toBeNull();
    expect(repo.findById('one')?.id).toBe('one');

    repo.close();
  });

  it('returns null for a missing tile and handles empty list', () => {
    const repo = makeRepo();
    expect(repo.findById('missing')).toBeNull();
    expect(repo.list(10)).toEqual({ tiles: [], nextCursor: null });
    repo.close();
  });

  it('does not replace an existing tile when create is called concurrently', () => {
    const repo = makeRepo();
    const tile = { id: 'same', objectKey: 'tiles/same.webp', width: 800, height: 600, createdAt: 200, userId: null };

    expect(repo.create(tile)?.id).toBe('same');
    expect(repo.create(tile)).toBeNull();
    expect(repo.findById('same')).toEqual(tile);
    repo.close();
  });

  it('filters by userId', () => {
    const repo = makeRepo();
    const userRepo = new UserRepository(repo.getDb());
    userRepo.upsert({ id: 'user-1', email: 'a@a.com', displayName: 'A', createdAt: 1 });
    userRepo.upsert({ id: 'user-2', email: 'b@b.com', displayName: 'B', createdAt: 1 });

    repo.create({ id: 'a', objectKey: 'tiles/a.webp', width: 800, height: 600, createdAt: 300, userId: 'user-1' });
    repo.create({ id: 'b', objectKey: 'tiles/b.webp', width: 800, height: 600, createdAt: 200, userId: 'user-2' });
    repo.create({ id: 'c', objectKey: 'tiles/c.webp', width: 800, height: 600, createdAt: 100, userId: 'user-1' });

    const page = repo.list(10, undefined, 'user-1');
    expect(page.tiles.map((t) => t.id)).toEqual(['a', 'c']);
    repo.close();
  });
});
