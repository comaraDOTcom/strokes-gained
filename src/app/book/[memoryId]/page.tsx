import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePageUser } from '@/lib/auth/session';
import { HttpError, requireMemoryOwner } from '@/lib/auth/guards';
import { todayInIreland } from '@/lib/book/memories';
import { DIRECTORY, directoryCourse } from '@/lib/directory';
import { MemoryForm } from '../memory-form';
import { DeleteMemoryButton } from './delete-memory';
import { Stars, fmtMemoryDate } from '../rating';

export const dynamic = 'force-dynamic';

/** One memory: read it, or (`?edit=1`) change it. Only the player who wrote it can open it. */
export default async function MemoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ memoryId: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const me = await requirePageUser();
  const { memoryId } = await params;
  const { edit } = await searchParams;
  let memory;
  try {
    memory = await requireMemoryOwner(Number(memoryId), me);
  } catch (e) {
    if (e instanceof HttpError) notFound();
    throw e;
  }
  const course = directoryCourse(memory.courseKey);

  if (edit) {
    return (
      <main className="max-w-3xl mx-auto p-4 sm:p-6 space-y-4">
        <h1 className="text-2xl font-semibold">Edit memory</h1>
        <MemoryForm
          memoryId={memory.id}
          today={todayInIreland()}
          directory={DIRECTORY.map(({ key, name, county }) => ({ key, name, county }))}
          initial={{
            courseKey: memory.courseKey,
            playedOn: memory.playedOn,
            title: memory.title ?? '',
            body: memory.body ?? '',
            rating: memory.rating,
          }}
        />
        <DeleteMemoryButton memoryId={memory.id} />
      </main>
    );
  }

  return (
    <main className="max-w-3xl mx-auto p-4 sm:p-6 space-y-4">
      <Link href="/book" className="text-sm text-ink-2 underline underline-offset-2">
        ← Your book
      </Link>
      <article className="border rounded-xl bg-card p-5 sm:p-8 space-y-4">
        <header className="space-y-1">
          <p className="font-mono text-xs text-muted uppercase tracking-wide">{fmtMemoryDate(memory.playedOn)}</p>
          <h1 className="text-2xl font-semibold">{memory.title ?? course?.name ?? 'A day out'}</h1>
          <p className="text-sm text-ink-2">
            {course ? (
              <Link href={`/book?course=${encodeURIComponent(course.key)}`} className="underline underline-offset-2">
                {course.name}
              </Link>
            ) : (
              'Course no longer listed'
            )}
            {course?.county ? ` · Co. ${course.county}` : ''}
          </p>
          <Stars rating={memory.rating} className="text-xl" />
        </header>
        {memory.body && <div className="font-serif text-base leading-relaxed whitespace-pre-line">{memory.body}</div>}
      </article>
      <div className="flex gap-4 text-sm">
        <Link href={`/book/${memory.id}?edit=1`} className="underline underline-offset-2">
          Edit
        </Link>
        {course && (
          <Link href={`/book/new?course=${encodeURIComponent(course.key)}`} className="underline underline-offset-2">
            Another memory of {course.name}
          </Link>
        )}
      </div>
    </main>
  );
}
