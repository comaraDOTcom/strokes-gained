import { afterEach, describe, expect, it } from 'vitest';
import { freshDb, makeUser } from '../../db/test-helpers';
import type { SessionUser } from '../auth/session';

let closers: (() => Promise<void>)[] = [];
afterEach(async () => {
  await Promise.all(closers.map((c) => c()));
  closers = [];
});

const asSession = (u: { id: string; name: string; email: string }, isAdmin = false): SessionUser => ({
  id: u.id, name: u.name, email: u.email, image: null, isAdmin,
});

async function arrange() {
  const ctx = await freshDb();
  closers.push(ctx.closeDb);
  const q = await import('./queries');
  const played = await import('../directory/queries');
  const guards = await import('../auth/guards');
  const { DIRECTORY } = await import('../directory');
  const alice = await makeUser(ctx, 'alice');
  const bob = await makeUser(ctx, 'bob');
  const root = await makeUser(ctx, 'root', { email: 'root@example.com' });
  const [k1, k2] = [DIRECTORY[0]!.key, DIRECTORY[1]!.key];
  const memory = (courseKey: string, playedOn: string) => ({ courseKey, playedOn, title: 'Day out', body: null, rating: 4 });
  return { ...ctx, q, played, guards, alice, bob, root: asSession(root, true), k1, k2, memory };
}

describe('course memories', () => {
  it('writing a memory ticks the course off, once', async () => {
    const { q, played, alice, k1, memory } = await arrange();
    await q.createMemory(alice.id, memory(k1, '2026-05-01'));
    await q.createMemory(alice.id, memory(k1, '2026-06-01'));
    expect((await played.loadPlayedInputs(alice.id)).tickedKeys).toEqual([k1]);
  });

  it('lists only the player’s own, newest first, optionally for one course', async () => {
    const { q, alice, bob, k1, k2, memory } = await arrange();
    const a = await q.createMemory(alice.id, memory(k1, '2026-05-01'));
    const b = await q.createMemory(alice.id, memory(k2, '2026-07-01'));
    await q.createMemory(bob.id, memory(k1, '2026-08-01'));
    expect((await q.listMemories(alice.id)).map((m) => m.id)).toEqual([b.id, a.id]);
    expect((await q.listMemories(alice.id, k1)).map((m) => m.id)).toEqual([a.id]);
  });

  it('only the owner can update or delete', async () => {
    const { q, alice, bob, k1, k2, memory, played } = await arrange();
    const a = await q.createMemory(alice.id, memory(k1, '2026-05-01'));
    expect(await q.updateMemory(bob.id, a.id, { rating: 1 })).toBeUndefined();
    expect(await q.deleteMemory(bob.id, a.id)).toBe(false);

    const updated = await q.updateMemory(alice.id, a.id, { rating: 5, courseKey: k2 });
    expect(updated).toMatchObject({ rating: 5, courseKey: k2, title: 'Day out' });
    expect(updated!.updatedAt.getTime()).toBeGreaterThanOrEqual(a.updatedAt.getTime());
    // Moving the memory ticks the new course too.
    expect((await played.loadPlayedInputs(alice.id)).tickedKeys.sort()).toEqual([k1, k2].sort());

    expect(await q.deleteMemory(alice.id, a.id)).toBe(true);
    expect(await q.listMemories(alice.id)).toEqual([]);
    // Deleting the memory leaves the course played.
    expect((await played.loadPlayedInputs(alice.id)).tickedKeys.length).toBe(2);
  });

  it('requireMemoryOwner: 404 for anyone else, the admin included, and for missing ids', async () => {
    const { q, guards, alice, bob, root, k1, memory } = await arrange();
    const a = await q.createMemory(alice.id, memory(k1, '2026-05-01'));
    await expect(guards.requireMemoryOwner(a.id, asSession(alice))).resolves.toMatchObject({ id: a.id });
    await expect(guards.requireMemoryOwner(a.id, asSession(bob))).rejects.toMatchObject({ status: 404 });
    await expect(guards.requireMemoryOwner(a.id, root)).rejects.toMatchObject({ status: 404 });
    await expect(guards.requireMemoryOwner(99999, asSession(alice))).rejects.toMatchObject({ status: 404 });
    await expect(guards.requireMemoryOwner(Number('abc'), asSession(alice))).rejects.toMatchObject({ status: 404 });
  });

  it('a deleted player takes their memories with them', async () => {
    const { q, db, schema, alice, k1, memory } = await arrange();
    await q.createMemory(alice.id, memory(k1, '2026-05-01'));
    const { eq } = await import('drizzle-orm');
    await db.delete(schema.user).where(eq(schema.user.id, alice.id));
    expect(await db.select().from(schema.courseMemories)).toEqual([]);
  });
});
