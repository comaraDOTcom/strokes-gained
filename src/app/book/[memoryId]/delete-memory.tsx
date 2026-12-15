'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

/** Two taps: the first arms it, the second deletes the memory and returns to the book. */
export function DeleteMemoryButton({ memoryId }: { memoryId: number }) {
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/book/memories/${memoryId}`, { method: 'DELETE' });
      if (!res.ok) {
        setError((await res.json().catch(() => ({}))).error ?? 'Could not delete the memory');
        setBusy(false);
        return;
      }
      router.push('/book');
      router.refresh();
    } catch {
      setError('Could not reach the server. Try again.');
      setBusy(false);
    }
  }

  if (!armed) {
    return (
      <button type="button" onClick={() => setArmed(true)} className="text-sm text-neg underline underline-offset-2">
        Delete this memory
      </button>
    );
  }
  return (
    <div className="rounded-xl border border-neg p-4 space-y-3" role="alertdialog" aria-labelledby="delete-memory-q">
      <p id="delete-memory-q" className="text-sm">
        Delete this memory? This can&apos;t be undone. The course stays on your Played list.
      </p>
      {error && <p className="text-neg text-sm">{error}</p>}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => void remove()}
          disabled={busy}
          className="bg-neg text-paper rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-40"
        >
          {busy ? 'Deleting…' : 'Delete memory'}
        </button>
        <button type="button" onClick={() => setArmed(false)} disabled={busy} className="text-sm underline underline-offset-2">
          Keep it
        </button>
      </div>
    </div>
  );
}
