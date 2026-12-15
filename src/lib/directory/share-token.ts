/**
 * The pure half of the share link (issue #44): token shape, display name, request parsing. No
 * database import, so it's safe in tests without `freshDb()` and in route handlers before auth.
 * The database half is ./share.ts.
 */
import { randomBytes } from 'node:crypto';

/** 18 random bytes, base64url: 24 characters, 144 bits. Not guessable, short enough for WhatsApp. */
export function newShareToken(): string {
  return randomBytes(18).toString('base64url');
}

const TOKEN_RE = /^[A-Za-z0-9_-]{24}$/;

/** Shape check before touching the database, so junk in the URL is a cheap 404. */
export function isShareToken(s: string): boolean {
  return TOKEN_RE.test(s);
}

/**
 * The name shown on someone's shared page: their first name, never an email. Magic-link sign-ups
 * can have an email (or nothing) as their name, so those get a neutral label.
 */
export function publicDisplayName(name: string | null | undefined): string | null {
  const first = (name ?? '').trim().split(/\s+/)[0] ?? '';
  if (!first || first.includes('@')) return null;
  return first.slice(0, 40);
}

export type ShareAction = { ok: true; action: 'start' | 'rotate' } | { ok: false; error: string };

/** Validate `{ action }` from the profile page's share card. */
export function parseShareAction(body: unknown): ShareAction {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return { ok: false, error: 'Body must be a JSON object' };
  const { action } = body as Record<string, unknown>;
  if (action === 'start' || action === 'rotate') return { ok: true, action };
  return { ok: false, error: 'action must be "start" or "rotate"' };
}
