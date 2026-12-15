import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { DIRECTORY, DIRECTORY_FETCHED_AT, TOP100, TOP100_RANK } from '@/lib/directory';
import { sharedPlayedKeys } from '@/lib/directory/profile';
import { loadPlayedInputs } from '@/lib/directory/queries';
import { resolveShare } from '@/lib/directory/share';
import { BRAND_NAME } from '@/lib/brand';
import { SharedMap } from './shared-map';

export const dynamic = 'force-dynamic';

// One lookup per request, shared by the metadata and the page.
const lookup = cache(async (token: string) => {
  const share = await resolveShare(token);
  if (!share) return null;
  const { tickedKeys, roundCourses } = await loadPlayedInputs(share.ownerId);
  // From here on, only the display name and the played keys: never the owner's id, email or rounds.
  return { displayName: share.displayName, playedKeys: sharedPlayedKeys(tickedKeys, roundCourses) };
});

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shared = await lookup((await params).token);
  return {
    title: shared ? `${shared.displayName ? `${shared.displayName}’s` : 'Courses'} played` : 'Not found',
    // Private by obscurity: keep shared maps out of search engines, and keep the token out of the
    // Referer sent to map tiles and club websites.
    robots: { index: false, follow: false },
    referrer: 'no-referrer',
  };
}

/**
 * A player's "courses played" map, read-only, for anyone with the link (issue #44). Public: the
 * middleware lets /played/<token> through without a session. An unknown, malformed or stopped
 * token is a 404. Shows the map, the counts and the county list; no rounds, scores or notes.
 */
export default async function SharedPlayedPage({ params }: Props) {
  const shared = await lookup((await params).token);
  if (!shared || DIRECTORY.length === 0) notFound();
  const who = shared.displayName;

  return (
    <main className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{who ? `${who}’s courses played` : 'Courses played'}</h1>
        <p className="text-sm text-ink-2">
          {who ?? 'This golfer'} has played {shared.playedKeys.length} of the {DIRECTORY.length} golf courses on the island of
          Ireland, North and South.
        </p>
      </div>

      <SharedMap
        directory={[...DIRECTORY]}
        playedKeys={shared.playedKeys}
        top100={{ ranks: [...TOP100_RANK], label: `${TOP100.title}${TOP100.year ? ` (${TOP100.year})` : ''}` }}
      />

      <p className="text-xs text-muted">
        Shared from {BRAND_NAME}. Course list from{' '}
        <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
          © OpenStreetMap contributors
        </a>{' '}
        (ODbL){DIRECTORY_FETCHED_AT ? `, updated ${DIRECTORY_FETCHED_AT.slice(0, 10)}` : ''}.
      </p>
    </main>
  );
}
