'use client';

import { useEffect, useState } from 'react';

/**
 * "Share my map" (issue #44): off by default. On, it shows a read-only link anyone can open without
 * signing in. "New link" replaces it (the old one stops working); "Stop sharing" turns it off.
 */
export function ShareCard({ initialToken }: { initialToken: string | null }) {
  const [token, setToken] = useState(initialToken);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // The origin is only known in the browser; set after mount so server and client render alike.
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(window.location.origin), []);
  const url = token ? `${origin}/played/${token}` : null;

  async function call(method: 'POST' | 'DELETE', action?: 'start' | 'rotate') {
    setBusy(true);
    setError(null);
    setCopied(false);
    try {
      const res = await fetch('/api/played-share', {
        method,
        headers: action ? { 'Content-Type': 'application/json' } : undefined,
        body: action ? JSON.stringify({ action }) : undefined,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? 'Could not save');
      setToken(json.token ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    if (!url) return;
    // Phones get the native share sheet (WhatsApp and friends); elsewhere, copy the link.
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Courses I’ve played', url });
        return;
      } catch {
        // Cancelled or refused: fall through to copying.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setError('Could not copy. Select the link and copy it yourself.');
    }
  }

  return (
    <section className="border rounded-xl bg-card p-4 space-y-3">
      <div className="space-y-1">
        <h2 className="font-semibold text-lg">Share my map</h2>
        <p className="text-sm text-ink-2">
          {token
            ? 'Anyone with this link can see your map and the courses you’ve played, without signing in. They can’t see your rounds, scores or email.'
            : 'Get a read-only link to your map that friends can open without an account. Your rounds, scores and email stay private.'}
        </p>
      </div>

      {token && url ? (
        <div className="space-y-2">
          <input
            readOnly
            value={url}
            aria-label="Your share link"
            onFocus={(e) => e.currentTarget.select()}
            className="w-full border border-line-strong bg-paper rounded-lg px-3 py-2 font-mono text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={share} disabled={busy} className="bg-green text-on-fill rounded-lg px-3 py-1.5 text-sm font-semibold hover:bg-green-deep">
              {copied ? 'Copied ✓' : 'Share link'}
            </button>
            <a href={url} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-line-strong px-3 py-1.5 text-sm">
              Preview
            </a>
            <button type="button" onClick={() => call('POST', 'rotate')} disabled={busy} className="rounded-lg border border-line-strong px-3 py-1.5 text-sm" title="The old link stops working">
              New link
            </button>
            <button type="button" onClick={() => call('DELETE')} disabled={busy} className="rounded-lg border border-line-strong px-3 py-1.5 text-sm text-neg">
              Stop sharing
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => call('POST', 'start')} disabled={busy} className="bg-green text-on-fill rounded-lg px-3 py-1.5 text-sm font-semibold hover:bg-green-deep">
          {busy ? 'Making a link…' : 'Get a share link'}
        </button>
      )}
      {error && <p className="text-neg text-sm">{error}</p>}
    </section>
  );
}
