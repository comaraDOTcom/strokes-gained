'use client';

import { useMemo, useState } from 'react';
import type { DirectoryCourse } from '@/lib/directory/build';
import type { PlayedProfile } from '@/lib/directory/profile';
import { buildAchievements, buildCountyCompletion, type Achievement } from '@/lib/directory/achievements';

const GROUPS: { id: Achievement['group']; label: string }[] = [
  { id: 'counties', label: 'Counties' },
  { id: 'provinces', label: 'Provinces' },
  { id: 'cleared', label: 'Cleared' },
];

/**
 * The Ireland challenge on /profile: achievements for counties and provinces, then all 32 counties
 * with how much of each the player has played. Recomputed from the live profile, so ticking a
 * course updates it at once.
 */
export function IrelandChallenge({
  profile,
  directory,
  onFocus,
}: {
  profile: PlayedProfile;
  directory: DirectoryCourse[];
  onFocus: (key: string) => void;
}) {
  const counties = useMemo(() => buildCountyCompletion(profile, directory), [profile, directory]);
  const achievements = useMemo(() => buildAchievements(counties), [counties]);
  const [showAll, setShowAll] = useState(false);
  const earned = achievements.filter((a) => a.earned).length;
  const shown = showAll ? counties : counties.slice(0, 8);

  return (
    <section className="border rounded-xl bg-card p-4 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold text-lg">Ireland challenge</h2>
        <p className="font-mono text-xs text-muted">
          {earned} of {achievements.length} achievements
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {GROUPS.map((g) => (
          <div key={g.id} className="space-y-2">
            <p className="font-mono text-xs text-muted uppercase tracking-wide">{g.label}</p>
            <ul className="space-y-2">
              {achievements
                .filter((a) => a.group === g.id)
                .map((a) => (
                  <AchievementRow key={a.id} a={a} />
                ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <p className="font-mono text-xs text-muted uppercase tracking-wide">By county</p>
        <ul className="divide-y">
          {shown.map((r) => (
            <li key={r.county} className="py-2 space-y-1">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm font-medium">
                  {r.county} <span className="font-mono text-xs text-muted">{r.province}</span>
                  {r.cleared && <span className="ml-2 rounded bg-pos-soft text-pos px-1.5 font-mono text-[11px]">cleared</span>}
                </p>
                <p className="shrink-0 font-mono text-xs text-ink-2">
                  {r.played} / {r.total} · {r.percent}%
                </p>
              </div>
              <Bar value={r.played} of={r.total} />
              {(r.nearestUnplayed || r.lastPlayed) && (
                <p className="font-mono text-xs text-muted">
                  {r.lastPlayed && <>last round {r.lastPlayed}</>}
                  {r.lastPlayed && r.nearestUnplayed && ' · '}
                  {r.nearestUnplayed && (
                    <>
                      next nearest:{' '}
                      <button type="button" className="underline hover:text-ink" onClick={() => onFocus(r.nearestUnplayed!.course.key)}>
                        {r.nearestUnplayed.course.name}
                      </button>{' '}
                      ({r.nearestUnplayed.km} km)
                    </>
                  )}
                </p>
              )}
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setShowAll((s) => !s)} className="text-sm underline text-ink-2">
          {showAll ? 'Show fewer' : 'Show all 32 counties'}
        </button>
      </div>

      <p className="text-xs text-muted">
        A county is cleared when you&apos;ve played every course in our list for it. The list comes from OpenStreetMap and is
        still missing some clubs, so a few counties are easier to clear than they should be.
      </p>
    </section>
  );
}

function AchievementRow({ a }: { a: Achievement }) {
  return (
    <li className={`rounded-lg border px-3 py-2 ${a.earned ? 'border-pos bg-pos-soft' : ''}`} title={a.description}>
      <div className="flex items-baseline justify-between gap-2">
        <p className={`text-sm font-medium ${a.earned ? 'text-pos' : ''}`}>
          {a.earned ? '✓ ' : ''}
          {a.title}
        </p>
        <p className="shrink-0 font-mono text-xs text-muted">
          {a.progress} / {a.target}
        </p>
      </div>
      <p className="text-xs text-ink-2">{a.description}</p>
      {!a.earned && <Bar value={a.progress} of={a.target} />}
    </li>
  );
}

function Bar({ value, of }: { value: number; of: number }) {
  const pct = of === 0 ? 0 : Math.min(100, (value / of) * 100);
  return (
    <div className="h-1.5 rounded-full bg-paper-2 overflow-hidden" role="presentation">
      <div className="h-full rounded-full bg-pos" style={{ width: `${pct}%` }} />
    </div>
  );
}
