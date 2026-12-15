import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { middleware } from './middleware';

const signedOut = (path: string) => middleware(new NextRequest(new URL(path, 'https://example.test')));

describe('middleware (signed out)', () => {
  it('lets a shared played map through without a session (issue #44)', () => {
    const res = signedOut('/played/abcdefghijklmnopqrstuvwx');
    expect(res.headers.get('location')).toBeNull();
    expect(res.status).toBe(200);
  });

  it('opens exactly one segment under /played, nothing deeper and not the bare path', () => {
    for (const path of ['/played', '/played/', '/played/abc/def', '/profile']) {
      expect(new URL(signedOut(path).headers.get('location') ?? 'https://x/none').pathname, path).toMatch(/^\/login\/?$/);
    }
  });

  it('keeps the share API behind sign-in', async () => {
    const res = signedOut('/api/played-share');
    expect(res.status).toBe(401);
  });
});
