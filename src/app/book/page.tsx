import Link from 'next/link';
import { requirePageUser } from '@/lib/auth/session';
import { bookByYear, bookStats } from '@/lib/book/memories';
import { listMemories } from '@/lib/book/queries';
import { directoryCourse } from '@/lib/directory';
import { Stars, fmtMemoryDate } from './rating';

export const dynamic = 'force-dynamic';

/**
 * Your golf book: a dated memory for each time you played somewhere worth remembering, newest
 * first, by year. Private to you. `?course=<key>` narrows it to one course (the map's popup links
 * here). Photos come later.
 */
export default async function BookPage({ searchParams }: { searchParams: Promise<{ course?: string }> }) {
  const me = await requirePageUser();
  const { course: courseParam } = await searchParams;
  const onlyCourse = courseParam ? directoryCourse(courseParam) : undefined;
  const memories = await listMemories(me.id, onlyCourse?.key);
  const years = bookByYear(memories);
  const stats = bookStats(memories);

  return (
    <main className="max-w-3xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{onlyCourse ? onlyCourse.name : 'Your golf book'}</h1>
          <p className="text-sm text-ink-2">
            {onlyCourse ? (
              <>
                Your memories of this course.{' '}
                <Link href="/book" className="underline underline-offset-2">
                  See the whole book
                </Link>
              </>
            ) : (
              <>
                The courses you&apos;ve played and the days worth remembering. Open a course on the{' '}
                <Link href="/profile" className="underline underline-offset-2">
                  Played map
                </Link>{' '}
                to add one from there.
              </>
            )}
          </p>
        </div>
        <Link
          href={onlyCourse ? `/book/new?course=${encodeURIComponent(onlyCourse.key)}` : '/book/new'}
          className="bg-green text-on-fill rounded-lg px-4 py-2 text-sm font-semibold hover:bg-green-deep whitespace-nowrap"
        >
          Write a memory
        </Link>
      </div>

      {stats.memories > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Memories" value={String(stats.memories)} />
          <Stat label="Courses" value={String(stats.courses)} />
          <Stat label="Avg rating" value={stats.averageRating === null ? '—' : stats.averageRating.toFixed(1)} />
        </div>
      )}

      {years.length === 0 ? (
        <section className="border rounded-xl bg-card p-6 text-sm text-ink-2 space-y-2">
          <p>{onlyCourse ? 'No memories of this course yet.' : 'Your book is empty.'}</p>
          <p>
            Pick a course, the date you played it, and write down what you want to remember: who you played with, the
            weather, the shot you still talk about. Rate it out of five if you like.
          </p>
        </section>
      ) : (
        years.map(({ year, entries }) => (
          <section key={year} className="space-y-3">
            <h2 className="font-display text-xl">{year}</h2>
            <ol className="space-y-3">
              {entries.map((m) => (
                <li key={m.id}>
                  <Link href={`/book/${m.id}`} className="block border rounded-xl bg-card p-4 hover:border-line-strong space-y-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <p className="font-mono text-xs text-muted uppercase tracking-wide">
                        {fmtMemoryDate(m.playedOn)} · {m.course?.name ?? 'Course no longer listed'}
                        {m.course?.county ? ` · ${m.course.county}` : ''}
                      </p>
                      <Stars rating={m.rating} />
                    </div>
                    {m.title && <p className="font-semibold">{m.title}</p>}
                    {m.body && <p className="text-sm text-ink-2 line-clamp-3 whitespace-pre-line">{m.body}</p>}
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        ))
      )}
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border rounded-xl bg-card px-4 py-3">
      <p className="font-mono text-xs text-muted uppercase tracking-wide">{label}</p>
      <p className="font-mono text-2xl">{value}</p>
    </div>
  );
}
