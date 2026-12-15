/**
 * The public "courses played" link (issue #44). A player can share `/played/<token>`; anyone with the
 * link sees their played map read-only. Off by default.
 *
 * Rules:
 * - The token is the only identifier in the URL. Nothing here returns the user id or email to the
 *   public page: `resolveShare` hands back the owner's id for the server to load their courses and a
 *   display name (first name only), and the page renders neither the id nor the email.
 * - An unknown, malformed or stopped token resolves to null, and the page answers 404 (as
 *   src/lib/auth/guards.ts does for ids a viewer can't see).
 * - Stopping deletes the row. Sharing again, or "new link", issues a fresh token, so an old link
 *   never comes back.
 */
import { eq } from 'drizzle-orm';
import { db } from '../../db/client';
import { playedShares, user } from '../../db/schema';
import { isShareToken, newShareToken, publicDisplayName } from './share-token';

export { isShareToken, newShareToken, parseShareAction, publicDisplayName, type ShareAction } from './share-token';

/** The player's current share token, or null when they aren't sharing. */
export async function getShareToken(userId: string): Promise<string | null> {
  const [row] = await db.select({ token: playedShares.token }).from(playedShares).where(eq(playedShares.userId, userId));
  return row?.token ?? null;
}

/** Start sharing (idempotent: an existing link is kept). Returns the token. */
export async function startSharing(userId: string): Promise<string> {
  const existing = await getShareToken(userId);
  if (existing) return existing;
  const token = newShareToken();
  await db.insert(playedShares).values({ userId, token }).onConflictDoNothing();
  // A concurrent request may have won the insert; whatever is stored is the link.
  return (await getShareToken(userId))!;
}

/** Replace the link: the old one stops working at once. Starts sharing if it wasn't on. */
export async function rotateShareToken(userId: string): Promise<string> {
  const token = newShareToken();
  await db
    .insert(playedShares)
    .values({ userId, token })
    .onConflictDoUpdate({ target: playedShares.userId, set: { token, createdAt: new Date() } });
  return token;
}

/** Stop sharing. The link 404s from now on; sharing again gives a new one. */
export async function stopSharing(userId: string): Promise<void> {
  await db.delete(playedShares).where(eq(playedShares.userId, userId));
}

/** Who a public token belongs to, for the server only. Null for anything that isn't a live link. */
export async function resolveShare(token: string): Promise<{ ownerId: string; displayName: string | null } | null> {
  if (!isShareToken(token)) return null;
  const [row] = await db
    .select({ ownerId: playedShares.userId, name: user.name })
    .from(playedShares)
    .innerJoin(user, eq(user.id, playedShares.userId))
    .where(eq(playedShares.token, token));
  if (!row) return null;
  return { ownerId: row.ownerId, displayName: publicDisplayName(row.name) };
}
