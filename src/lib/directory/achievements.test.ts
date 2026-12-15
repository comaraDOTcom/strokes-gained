import { describe, expect, it } from 'vitest';
import { COUNTIES, type DirectoryCourse } from './build';
import { buildPlayedProfile } from './profile';
import { NORTHERN_IRELAND, PROVINCES, buildAchievements, buildCountyCompletion, provinceOf } from './achievements';
import { DIRECTORY } from './index';

const c = (key: string, county: string, lat = 53, lng = -6): DirectoryCourse => ({
  key, name: key, county, country: 'IE', lat, lng, holes: 18, website: null,
});
// Two in Dublin, one in Longford, one in Kerry, one in Antrim.
const DIR = [
  c('d1', 'Dublin', 53.35, -6.26),
  c('d2', 'Dublin', 53.45, -6.15),
  c('lf', 'Longford', 53.73, -7.8),
  c('ky', 'Kerry', 52.06, -9.5),
  c('an', 'Antrim', 54.6, -5.93),
];
const completion = (ticked: string[], rounds: { directoryKey: string; playedOn: string }[] = []) =>
  buildCountyCompletion(buildPlayedProfile(DIR, ticked, rounds), DIR);
const achievement = (list: ReturnType<typeof buildAchievements>, id: string) => list.find((a) => a.id === id)!;

describe('PROVINCES', () => {
  it('puts each of the 32 counties in exactly one province (12/6/5/9)', () => {
    const all = Object.values(PROVINCES).flat();
    expect([...all].sort()).toEqual([...COUNTIES].sort());
    expect(Object.fromEntries(Object.entries(PROVINCES).map(([p, l]) => [p, l.length]))).toEqual({ Leinster: 12, Munster: 6, Connacht: 5, Ulster: 9 });
    expect(NORTHERN_IRELAND.every((n) => provinceOf(n) === 'Ulster')).toBe(true);
    expect(provinceOf('Cavan')).toBe('Ulster');
    expect(provinceOf('Atlantis')).toBeNull();
  });
});

describe('buildCountyCompletion', () => {
  it('lists all 32 counties, most complete first', () => {
    const rows = completion(['lf', 'd1']);
    expect(rows).toHaveLength(32);
    expect(rows.slice(0, 3).map((r) => [r.county, r.played, r.total, r.percent, r.cleared])).toEqual([
      ['Longford', 1, 1, 100, true],
      ['Dublin', 1, 2, 50, false],
      ['Antrim', 0, 1, 0, false],
    ]);
    const empty = rows.find((r) => r.county === 'Cork')!;
    expect([empty.total, empty.percent, empty.cleared, empty.nearestUnplayed]).toEqual([0, 0, false, null]);
  });

  it('rounds percent down so a nearly-cleared county never reads 100', () => {
    const dir = Array.from({ length: 300 }, (_, i) => c(`x${i}`, 'Dublin'));
    const ticked = dir.slice(0, 299).map((d) => d.key);
    const dub = buildCountyCompletion(buildPlayedProfile(dir, ticked, []), dir).find((r) => r.county === 'Dublin')!;
    expect([dub.percent, dub.cleared]).toEqual([99, false]);
  });

  it('takes the last round date in the county, ignoring ticks (which carry no date)', () => {
    const dub = completion(['d1'], [
      { directoryKey: 'd2', playedOn: '2026-04-01' },
      { directoryKey: 'd2', playedOn: '2026-08-09' },
    ]).find((r) => r.county === 'Dublin')!;
    expect(dub.lastPlayed).toBe('2026-08-09');
    expect(completion(['d1']).find((r) => r.county === 'Dublin')!.lastPlayed).toBeNull();
  });

  it('finds the nearest unplayed course to anything played, and none for a new player', () => {
    const rows = completion(['d1']);
    const dub = rows.find((r) => r.county === 'Dublin')!;
    expect(dub.nearestUnplayed?.course.key).toBe('d2');
    expect(dub.nearestUnplayed!.km).toBeGreaterThan(10);
    expect(dub.nearestUnplayed!.km).toBeLessThan(15);
    expect(rows.find((r) => r.county === 'Longford')!.nearestUnplayed?.course.key).toBe('lf');
    expect(completion([]).every((r) => r.nearestUnplayed === null)).toBe(true);
    expect(completion(['d1', 'd2']).find((r) => r.county === 'Dublin')!.nearestUnplayed).toBeNull();
  });
});

describe('buildAchievements', () => {
  it('has nothing earned for a new player, but lists every achievement', () => {
    const list = buildAchievements(completion([]));
    expect(list.some((a) => a.earned)).toBe(false);
    expect(list.map((a) => a.id)).toEqual([
      'counties-1', 'counties-8', 'counties-16', 'counties-32', 'republic-26', 'north-6',
      'provinces-4', 'province-leinster', 'province-munster', 'province-connacht', 'province-ulster',
      'cleared-1', 'cleared-4',
    ]);
  });

  it('counts counties, provinces and cleared counties', () => {
    const list = buildAchievements(completion(['d1', 'lf', 'ky', 'an']));
    expect(achievement(list, 'counties-1')).toMatchObject({ earned: true, progress: 1, target: 1 });
    expect(achievement(list, 'counties-8')).toMatchObject({ earned: false, progress: 4, target: 8 });
    expect(achievement(list, 'provinces-4')).toMatchObject({ earned: false, progress: 3 }); // no Connacht
    expect(achievement(list, 'province-leinster')).toMatchObject({ progress: 2, target: 12 });
    expect(achievement(list, 'north-6')).toMatchObject({ progress: 1, target: 6 });
    expect(achievement(list, 'republic-26')).toMatchObject({ progress: 3, target: 26 });
    // Longford, Kerry and Antrim each have one course listed here, all played; Dublin is half done.
    expect(achievement(list, 'cleared-1')).toMatchObject({ earned: true, progress: 1, target: 1 });
    expect(achievement(list, 'cleared-4')).toMatchObject({ earned: false, progress: 3 });
  });

  it('earns a province and the full set when every county is visited', () => {
    const dir = COUNTIES.map((county, i) => c(`k${i}`, county));
    const rows = buildCountyCompletion(buildPlayedProfile(dir, dir.map((d) => d.key), []), dir);
    const list = buildAchievements(rows);
    expect(list.every((a) => a.earned)).toBe(true);
    expect(achievement(list, 'counties-32').progress).toBe(32);
  });
});

describe('against the committed directory', () => {
  it('every county has at least one course, so every achievement is reachable', () => {
    const rows = buildCountyCompletion(buildPlayedProfile(DIRECTORY, [], []), DIRECTORY);
    expect(rows.filter((r) => r.total === 0).map((r) => r.county)).toEqual([]);
  });
});
