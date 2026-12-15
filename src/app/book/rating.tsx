import { MAX_RATING } from '@/lib/book/memories';

/** Read-only stars, e.g. ★★★★☆ for a 4. Nothing when unrated. */
export function Stars({ rating, className = '' }: { rating: number | null; className?: string }) {
  if (rating === null) return null;
  return (
    <span className={`text-gold tracking-tight ${className}`} role="img" aria-label={`Rated ${rating} of ${MAX_RATING}`}>
      {'★'.repeat(rating)}
      <span className="text-faint">{'☆'.repeat(MAX_RATING - rating)}</span>
    </span>
  );
}

/** "Sat 14 June 2026" for a YYYY-MM-DD date, without a timezone shift. */
export function fmtMemoryDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-IE', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
