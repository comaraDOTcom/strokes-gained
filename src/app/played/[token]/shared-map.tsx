'use client';

import { useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import type { DirectoryCourse } from '@/lib/directory/build';
import { buildPlayedProfile } from '@/lib/directory/profile';
import type { MapCourse } from '@/app/profile/course-map';
import { RankBadge, Stat } from '@/app/profile/played-explorer';

const CourseMap = dynamic(() => import('@/app/profile/course-map').then((m) => m.CourseMap), {
  ssr: false,
  loading: () => <div className="h-[22rem] sm:h-[28rem] w-full rounded-lg border bg-paper-2 animate-pulse" />,
});

/**
 * The read-only half of the Played page, for the public share link: counts, the map (no toggles)
 * and the played list by county. It only ever receives the played keys, so it can't show rounds.
 */
export function SharedMap({
  directory,
  playedKeys,
  top100,
}: {
  directory: DirectoryCourse[];
  playedKeys: string[];
  top100: { ranks: [string, number][]; label: string };
}) {
  const rankOf = useMemo(() => new Map(top100.ranks), [top100.ranks]);
  const hasTop100 = rankOf.size > 0;
  const profile = useMemo(() => buildPlayedProfile(directory, playedKeys, [], rankOf), [directory, playedKeys, rankOf]);
  const played = useMemo(() => new Set(profile.played.map((p) => p.course.key)), [profile]);
  const mapCourses: MapCourse[] = useMemo(
    () => directory.map((c) => ({ ...c, played: played.has(c.key), ticked: false, rounds: 0, memories: 0, rank: rankOf.get(c.key) ?? null })),
    [directory, played, rankOf],
  );
  const [focus, setFocus] = useState<{ key: string; n: number } | null>(null);
  const mapSection = useRef<HTMLElement>(null);
  const focusOn = (key: string) => {
    setFocus((f) => ({ key, n: (f?.n ?? 0) + 1 }));
    mapSection.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const { stats } = profile;
  const groups = new Map<string, typeof profile.played>();
  for (const p of profile.played) {
    const k = p.course.county ?? 'Unknown county';
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(p);
  }
  const ordered = [...groups].sort(([a], [b]) => (a === 'Unknown county' ? 1 : b === 'Unknown county' ? -1 : a.localeCompare(b)));

  return (
    <div className="space-y-6">
      <div className={`grid grid-cols-2 gap-3 ${hasTop100 ? 'sm:grid-cols-5' : 'sm:grid-cols-4'}`}>
        <Stat label="Courses played" value={stats.played} of={stats.total} />
        {hasTop100 && <Stat label="Top 100" value={stats.top100} of={stats.totalTop100} title={top100.label} />}
        <Stat label="Counties" value={stats.counties} of={stats.totalCounties} />
        <Stat label="18-hole" value={stats.eighteen} />
        <Stat label="9-hole" value={stats.nine} />
      </div>

      <section ref={mapSection} className="border rounded-xl bg-card p-4 space-y-3 scroll-mt-28">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold text-lg">Map</h2>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span className="inline-block size-3 rounded-full bg-pos" /> played
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block size-3 rounded-full border-[1.5px] border-muted bg-card" /> not yet
            </span>
            {hasTop100 && (
              <span className="flex items-center gap-1.5">
                <span className="inline-block size-3 rounded-full border-2 border-eagle bg-card" /> top 100
              </span>
            )}
          </p>
        </div>
        <CourseMap courses={mapCourses} focus={focus} top100Label={top100.label} />
        <p className="text-xs text-muted">Zoom in (or tap a group) to see each course. The green number on a group is how many are played.</p>
      </section>

      <section className="border rounded-xl bg-card p-4 space-y-3">
        <h2 className="font-semibold text-lg">Courses</h2>
        {ordered.length === 0 ? (
          <p className="text-sm text-muted">No courses ticked off yet.</p>
        ) : (
          <div className="sm:columns-2 gap-x-6">
            {ordered.map(([county, list]) => (
              <div key={county} className="break-inside-avoid mb-3">
                <p className="font-mono text-xs text-muted uppercase tracking-wide">
                  {county} · {list.length}
                </p>
                <ul>
                  {list.map((p) => (
                    <li key={p.course.key} className="py-0.5">
                      <button type="button" onClick={() => focusOn(p.course.key)} className="text-sm text-left hover:underline">
                        <RankBadge rank={rankOf.get(p.course.key)} />
                        {p.course.name}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
