/**
 * Ireland achievements: progress across the 32 counties and 4 provinces, from a player's
 * "courses played" profile (`buildPlayedProfile`). Pure, so it's tested without a database.
 *
 * A county counts as visited once the player has played any course in it, and as cleared once they
 * have played every course the directory lists there. Clearing rests on the directory being
 * complete for that county, which it isn't yet everywhere (see docs/quality.md, issue #38), so the
 * page says "every course in our list".
 */
import { COUNTIES, metresBetween, type DirectoryCourse } from './build';
import type { PlayedProfile } from './profile';

export type County = (typeof COUNTIES)[number];
export type Province = 'Leinster' | 'Munster' | 'Connacht' | 'Ulster';

/** The four historic provinces. Ulster's nine counties include Cavan, Donegal and Monaghan. */
export const PROVINCES: Record<Province, readonly County[]> = {
  Leinster: ['Carlow', 'Dublin', 'Kildare', 'Kilkenny', 'Laois', 'Longford', 'Louth', 'Meath', 'Offaly', 'Westmeath', 'Wexford', 'Wicklow'],
  Munster: ['Clare', 'Cork', 'Kerry', 'Limerick', 'Tipperary', 'Waterford'],
  Connacht: ['Galway', 'Leitrim', 'Mayo', 'Roscommon', 'Sligo'],
  Ulster: ['Antrim', 'Armagh', 'Cavan', 'Derry', 'Donegal', 'Down', 'Fermanagh', 'Monaghan', 'Tyrone'],
};

export const NORTHERN_IRELAND: readonly County[] = ['Antrim', 'Armagh', 'Derry', 'Down', 'Fermanagh', 'Tyrone'];

export function provinceOf(county: string): Province | null {
  for (const [p, list] of Object.entries(PROVINCES) as [Province, readonly County[]][]) {
    if ((list as readonly string[]).includes(county)) return p;
  }
  return null;
}

export type CountyCompletion = {
  county: County;
  province: Province;
  played: number;
  total: number;
  /** 0–100, rounded down so 99.6% never shows as cleared; 0 when the county has no courses listed. */
  percent: number;
  cleared: boolean;
  /** Most recent logged round in the county (YYYY-MM-DD), or null. Ticks carry no date. */
  lastPlayed: string | null;
  /**
   * The unplayed course in this county closest to any course the player has played (anywhere),
   * with that distance in km. Null when everything there is played or nothing has been played yet.
   */
  nearestUnplayed: { course: DirectoryCourse; km: number } | null;
};

/** Every county, most complete first (then most played, then by name). */
export function buildCountyCompletion(profile: PlayedProfile, directory: readonly DirectoryCourse[]): CountyCompletion[] {
  const playedKeys = new Set(profile.played.map((p) => p.course.key));
  const playedCourses = profile.played.map((p) => p.course);

  const rows = COUNTIES.map((county): CountyCompletion => {
    const inCounty = directory.filter((c) => c.county === county);
    const mine = profile.played.filter((p) => p.course.county === county);
    const total = inCounty.length;
    const played = mine.length;
    const dates = mine.map((p) => p.lastPlayed).filter((d): d is string => d !== null);

    let nearestUnplayed: CountyCompletion['nearestUnplayed'] = null;
    if (playedCourses.length > 0) {
      for (const c of inCounty) {
        if (playedKeys.has(c.key)) continue;
        const m = Math.min(...playedCourses.map((p) => metresBetween(p, c)));
        if (nearestUnplayed === null || m / 1000 < nearestUnplayed.km) nearestUnplayed = { course: c, km: m / 1000 };
      }
    }
    if (nearestUnplayed) nearestUnplayed.km = Math.round(nearestUnplayed.km * 10) / 10;

    return {
      county,
      province: provinceOf(county)!,
      played,
      total,
      percent: total === 0 ? 0 : Math.floor((played / total) * 100),
      cleared: total > 0 && played >= total,
      lastPlayed: dates.length ? dates.sort().at(-1)! : null,
      nearestUnplayed,
    };
  });

  return rows.sort((a, b) => b.percent - a.percent || b.played - a.played || a.county.localeCompare(b.county, 'en'));
}

export type Achievement = {
  id: string;
  title: string;
  description: string;
  /** How far along, out of `target`. */
  progress: number;
  target: number;
  earned: boolean;
  group: 'counties' | 'provinces' | 'cleared';
};

const COUNTY_MILESTONES: { n: number; title: string }[] = [
  { n: 1, title: 'On the map' },
  { n: 8, title: 'Eight counties' },
  { n: 16, title: 'Halfway round' },
  { n: 32, title: 'All 32' },
];

/**
 * The achievement list, in display order. Every one is always listed (earned or not) so the page
 * can show what's next.
 */
export function buildAchievements(counties: readonly CountyCompletion[]): Achievement[] {
  const visited = new Set(counties.filter((c) => c.played > 0).map((c) => c.county));
  const count = (list: readonly County[]) => list.filter((c) => visited.has(c)).length;
  const out: Achievement[] = [];
  const add = (a: Omit<Achievement, 'earned'>) => out.push({ ...a, progress: Math.min(a.progress, a.target), earned: a.progress >= a.target });

  for (const m of COUNTY_MILESTONES) {
    add({
      id: `counties-${m.n}`,
      title: m.title,
      description: m.n === 1 ? 'Play a course in any county.' : `Play a course in ${m.n} different counties.`,
      progress: visited.size,
      target: m.n,
      group: 'counties',
    });
  }
  const republic = COUNTIES.filter((c) => !NORTHERN_IRELAND.includes(c));
  add({ id: 'republic-26', title: 'The 26', description: 'Play a course in every county in the Republic.', progress: count(republic), target: republic.length, group: 'counties' });
  add({ id: 'north-6', title: 'The Six', description: 'Play a course in every county in Northern Ireland.', progress: count(NORTHERN_IRELAND), target: NORTHERN_IRELAND.length, group: 'counties' });

  const provincesTouched = (Object.values(PROVINCES) as (readonly County[])[]).filter((list) => count(list) > 0).length;
  add({ id: 'provinces-4', title: 'Four provinces', description: 'Play a course in all four provinces.', progress: provincesTouched, target: 4, group: 'provinces' });
  for (const [p, list] of Object.entries(PROVINCES) as [Province, readonly County[]][]) {
    add({
      id: `province-${p.toLowerCase()}`,
      title: `${p} complete`,
      description: `Play a course in all ${list.length} counties of ${p}.`,
      progress: count(list),
      target: list.length,
      group: 'provinces',
    });
  }

  const cleared = counties.filter((c) => c.cleared).length;
  add({ id: 'cleared-1', title: 'County cleared', description: 'Play every course in our list for one county.', progress: cleared, target: 1, group: 'cleared' });
  add({ id: 'cleared-4', title: 'Four counties cleared', description: 'Play every course in our list for four counties.', progress: cleared, target: 4, group: 'cleared' });

  return out;
}
