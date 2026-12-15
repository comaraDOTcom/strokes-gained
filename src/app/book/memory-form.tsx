'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MAX_BODY_LENGTH, MAX_TITLE_LENGTH, MAX_RATING } from '@/lib/book/memories';
import { matchesQuery } from '@/lib/directory/profile';
import type { DirectoryCourse } from '@/lib/directory/build';

export type MemoryDraft = {
  courseKey: string;
  playedOn: string;
  title: string;
  body: string;
  rating: number | null;
};

const RATING_WORDS = ['', 'Forgettable', 'Fine', 'Good day', 'Great day', 'Unforgettable'];

/**
 * Write or edit one memory. New: POST and go to the memory. Existing: PATCH only what changed.
 * The course picker searches the directory; it starts on the course the player came from.
 */
export function MemoryForm({
  memoryId,
  initial,
  directory,
  today,
}: {
  /** Set when editing an existing memory. */
  memoryId?: number;
  initial: MemoryDraft;
  directory: Pick<DirectoryCourse, 'key' | 'name' | 'county'>[];
  /** Today in Ireland (YYYY-MM-DD): the latest date the picker allows. */
  today: string;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<MemoryDraft>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [picking, setPicking] = useState(!initial.courseKey);
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const course = directory.find((c) => c.key === draft.courseKey);

  // Words are easy to lose: warn before a reload or close drops them.
  useEffect(() => {
    if (!dirty || busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, busy]);

  const hits = useMemo(
    () => (query.trim() ? directory.filter((c) => matchesQuery(c as DirectoryCourse, query)).slice(0, 8) : []),
    [directory, query],
  );

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.courseKey) {
      setError('Pick the course first');
      return;
    }
    setBusy(true);
    setError(null);
    const payload = draft;
    let body: Record<string, unknown> = payload;
    if (memoryId) {
      // Only send what changed, so a PATCH never touches the rest.
      body = Object.fromEntries(Object.entries(payload).filter(([k, v]) => v !== initial[k as keyof MemoryDraft]));
    }
    try {
      const res = await fetch(memoryId ? `/api/book/memories/${memoryId}` : '/api/book/memories', {
        method: memoryId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? 'Could not save the memory');
        setBusy(false);
        return;
      }
      router.push(`/book/${data.memory.id}`);
      router.refresh();
    } catch {
      setError('Could not reach the server. Try again.');
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="border rounded-xl bg-card p-4 sm:p-6 space-y-5">
      <div className="space-y-2">
        <p className="font-mono text-xs text-muted uppercase tracking-wide">Course</p>
        {course && !picking ? (
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-lg font-semibold">
              {course.name}
              {course.county && <span className="ml-2 font-mono text-xs text-muted">Co. {course.county}</span>}
            </p>
            <button type="button" onClick={() => setPicking(true)} className="text-sm underline underline-offset-2 text-ink-2">
              Change
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search for the course"
              aria-label="Search for the course"
              autoFocus
              className="w-full border border-line-strong bg-paper rounded-lg px-3 py-2 text-base placeholder:text-faint"
            />
            {hits.length > 0 && (
              <ul className="divide-y border rounded-lg">
                {hits.map((c) => (
                  <li key={c.key}>
                    <button
                      type="button"
                      onClick={() => {
                        setDraft((d) => ({ ...d, courseKey: c.key }));
                        setPicking(false);
                        setQuery('');
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-paper-2"
                    >
                      <span className="text-sm font-medium">{c.name}</span>
                      {c.county && <span className="ml-2 font-mono text-xs text-muted">{c.county}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <label className="block space-y-1">
        <span className="font-mono text-xs text-muted uppercase tracking-wide">Date played</span>
        <input
          type="date"
          required
          max={today}
          value={draft.playedOn}
          onChange={(e) => setDraft((d) => ({ ...d, playedOn: e.target.value }))}
          className="block border border-line-strong bg-paper rounded-lg px-3 py-2 text-base"
        />
      </label>

      <label className="block space-y-1">
        <span className="font-mono text-xs text-muted uppercase tracking-wide">Title</span>
        <input
          type="text"
          maxLength={MAX_TITLE_LENGTH}
          value={draft.title}
          onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
          placeholder="Dad's 60th, the day the wind dropped…"
          className="w-full border border-line-strong bg-paper rounded-lg px-3 py-2 text-base placeholder:text-faint"
        />
      </label>

      <fieldset className="space-y-1">
        <legend className="font-mono text-xs text-muted uppercase tracking-wide">Your rating</legend>
        <div className="flex flex-wrap items-center gap-1">
          {Array.from({ length: MAX_RATING }, (_, i) => i + 1).map((n) => {
            const on = draft.rating !== null && n <= draft.rating;
            return (
              <button
                key={n}
                type="button"
                aria-label={`${n} of ${MAX_RATING}: ${RATING_WORDS[n]}`}
                aria-pressed={draft.rating === n}
                onClick={() => setDraft((d) => ({ ...d, rating: d.rating === n ? null : n }))}
                className={`text-2xl leading-none px-1 ${on ? 'text-gold' : 'text-faint'}`}
              >
                {on ? '★' : '☆'}
              </button>
            );
          })}
          <span className="ml-2 text-sm text-ink-2">{draft.rating ? RATING_WORDS[draft.rating] : 'Not rated'}</span>
        </div>
      </fieldset>

      <label className="block space-y-1">
        <span className="font-mono text-xs text-muted uppercase tracking-wide">The memory</span>
        <textarea
          rows={8}
          maxLength={MAX_BODY_LENGTH}
          value={draft.body}
          onChange={(e) => setDraft((d) => ({ ...d, body: e.target.value }))}
          placeholder="Who you played with, the weather, the shot you'll still talk about…"
          className="w-full border border-line-strong bg-paper rounded-lg px-3 py-2 text-base placeholder:text-faint font-serif"
        />
      </label>

      {error && <p className="text-neg text-sm">{error}</p>}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={busy || (Boolean(memoryId) && !dirty)}
          className="bg-green text-on-fill rounded-lg px-4 py-2 text-sm font-semibold hover:bg-green-deep disabled:opacity-40"
        >
          {busy ? 'Saving…' : memoryId ? 'Save changes' : 'Add to my book'}
        </button>
        <Link href={memoryId ? `/book/${memoryId}` : '/book'} className="text-sm underline underline-offset-2 text-ink-2">
          Cancel
        </Link>
      </div>
    </form>
  );
}
