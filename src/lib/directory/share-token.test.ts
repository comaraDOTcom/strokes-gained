import { describe, expect, it } from 'vitest';
import { isShareToken, newShareToken, parseShareAction, publicDisplayName } from './share-token';

describe('share tokens (pure)', () => {
  it('makes 24-character url-safe tokens that pass the shape check, and differ each time', () => {
    const a = newShareToken();
    const b = newShareToken();
    expect(a).toHaveLength(24);
    expect(isShareToken(a)).toBe(true);
    expect(a).not.toBe(b);
  });

  it('rejects anything that is not a token before the database sees it', () => {
    for (const bad of ['', 'alice', 'a'.repeat(23), 'a'.repeat(25), `${'a'.repeat(23)}/`, `${'a'.repeat(23)}=`, "' OR 1=1 --"]) {
      expect(isShareToken(bad)).toBe(false);
    }
  });

  it('shows a first name only, and never an email', () => {
    expect(publicDisplayName('Conor O Mara')).toBe('Conor');
    expect(publicDisplayName('  Aoife  ')).toBe('Aoife');
    expect(publicDisplayName('conor@example.com')).toBeNull();
    expect(publicDisplayName('')).toBeNull();
    expect(publicDisplayName(null)).toBeNull();
  });

  it('accepts only start and rotate', () => {
    expect(parseShareAction({ action: 'start' })).toEqual({ ok: true, action: 'start' });
    expect(parseShareAction({ action: 'rotate' })).toEqual({ ok: true, action: 'rotate' });
    expect(parseShareAction({ action: 'stop' }).ok).toBe(false);
    expect(parseShareAction(null).ok).toBe(false);
    expect(parseShareAction([]).ok).toBe(false);
  });
});
