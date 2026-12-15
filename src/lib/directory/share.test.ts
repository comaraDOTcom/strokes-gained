import { afterEach, describe, expect, it } from 'vitest';
import { freshDb, makeUser } from '../../db/test-helpers';
import { newShareToken } from './share-token';

let closers: (() => Promise<void>)[] = [];
afterEach(async () => {
  await Promise.all(closers.map((c) => c()));
  closers = [];
});

async function arrange() {
  const ctx = await freshDb();
  closers.push(ctx.closeDb);
  const s = await import('./share');
  const alice = await makeUser(ctx, 'alice', { name: 'Alice Byrne', email: 'alice@example.com' });
  const bob = await makeUser(ctx, 'bob', { name: 'bob@example.com' });
  return { ctx, s, alice, bob };
}

describe('share links (database)', () => {
  it('is off by default', async () => {
    const { s, alice } = await arrange();
    expect(await s.getShareToken(alice.id)).toBeNull();
  });

  it('starts sharing idempotently and resolves the token to the owner, first name only', async () => {
    const { s, alice } = await arrange();
    const t1 = await s.startSharing(alice.id);
    const t2 = await s.startSharing(alice.id);
    expect(t2).toBe(t1);
    const resolved = await s.resolveShare(t1);
    expect(resolved).toEqual({ ownerId: alice.id, displayName: 'Alice' });
    // Nothing about the owner beyond what the page needs: no email.
    expect(JSON.stringify(resolved)).not.toContain('alice@example.com');
  });

  it('keeps each player on their own link', async () => {
    const { s, alice, bob } = await arrange();
    const ta = await s.startSharing(alice.id);
    const tb = await s.startSharing(bob.id);
    expect(ta).not.toBe(tb);
    expect((await s.resolveShare(tb))?.ownerId).toBe(bob.id);
    // An email-shaped name is never shown.
    expect((await s.resolveShare(tb))?.displayName).toBeNull();
  });

  it('rotating kills the old link at once', async () => {
    const { s, alice } = await arrange();
    const old = await s.startSharing(alice.id);
    const fresh = await s.rotateShareToken(alice.id);
    expect(fresh).not.toBe(old);
    expect(await s.resolveShare(old)).toBeNull();
    expect((await s.resolveShare(fresh))?.ownerId).toBe(alice.id);
    expect(await s.getShareToken(alice.id)).toBe(fresh);
  });

  it('stopping 404s the link, and sharing again issues a new one', async () => {
    const { s, alice } = await arrange();
    const old = await s.startSharing(alice.id);
    await s.stopSharing(alice.id);
    expect(await s.resolveShare(old)).toBeNull();
    expect(await s.getShareToken(alice.id)).toBeNull();
    const again = await s.startSharing(alice.id);
    expect(again).not.toBe(old);
    expect(await s.resolveShare(old)).toBeNull();
  });

  it('resolves unknown and malformed tokens to null', async () => {
    const { s } = await arrange();
    expect(await s.resolveShare(newShareToken())).toBeNull();
    expect(await s.resolveShare('alice')).toBeNull();
  });

  it('goes when the account is deleted', async () => {
    const { ctx, s, alice } = await arrange();
    const t = await s.startSharing(alice.id);
    const { eq } = await import('drizzle-orm');
    await ctx.db.delete(ctx.schema.user).where(eq(ctx.schema.user.id, alice.id));
    expect(await s.resolveShare(t)).toBeNull();
  });
});
