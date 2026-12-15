import { requirePageUser } from '@/lib/auth/session';
import { todayInIreland } from '@/lib/book/memories';
import { DIRECTORY, directoryCourse } from '@/lib/directory';
import { MemoryForm } from '../memory-form';

export const dynamic = 'force-dynamic';

/** Write a memory. `?course=<key>` starts on that course (the Played map's popup links here). */
export default async function NewMemoryPage({ searchParams }: { searchParams: Promise<{ course?: string }> }) {
  await requirePageUser();
  const { course } = await searchParams;
  const start = course ? directoryCourse(course) : undefined;
  const today = todayInIreland();
  return (
    <main className="max-w-3xl mx-auto p-4 sm:p-6 space-y-4">
      <h1 className="text-2xl font-semibold">Write a memory</h1>
      <MemoryForm
        today={today}
        directory={DIRECTORY.map(({ key, name, county }) => ({ key, name, county }))}
        initial={{ courseKey: start?.key ?? '', playedOn: today, title: '', body: '', rating: null }}
      />
    </main>
  );
}
