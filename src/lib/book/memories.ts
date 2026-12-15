/**
 * The book: dated memories of courses played. Pure validation and shaping only; the database
 * side is in `queries.ts`. A memory is keyed on the course directory (`src/lib/directory`), so it
 * works for any course in Ireland, whether or not it has a scorecard here.
 *
 * Validation lives here rather than in DB CHECK constraints, like `src/lib/rounds/details.ts`.
 */
import { directoryCourse } from '../directory';
import type { DirectoryCourse } from '../directory/build';
import { isRealIsoDate } from '../rounds/details';

export const MAX_TITLE_LENGTH = 120;
/** Generous: a memory can be a long story. */
export const MAX_BODY_LENGTH = 20_000;
export const MIN_RATING = 1;
export const MAX_RATING = 5;

export type MemoryFields = {
  courseKey: string;
  playedOn: string;
  title: string | null;
  body: string | null;
  rating: number | null;
};

export type MemoryParse = { ok: true; memory: MemoryFields } | { ok: false; error: string };
export type MemoryPatchParse = { ok: true; patch: Partial<MemoryFields> } | { ok: false; error: string };

/** One field at a time, so a create and a patch apply the same rules. */
function parseField(key: keyof MemoryFields, v: unknown, today: string): { ok: true; value: unknown } | { ok: false; error: string } {
  switch (key) {
    case 'courseKey': {
      const course = typeof v === 'string' ? directoryCourse(v) : undefined;
      if (!course) return { ok: false, error: 'Unknown course' };
      // Store the current key, even if an old (aliased) one was sent.
      return { ok: true, value: course.key };
    }
    case 'playedOn':
      if (typeof v !== 'string' || !isRealIsoDate(v)) return { ok: false, error: 'The date must be a real date in YYYY-MM-DD form' };
      if (v > today) return { ok: false, error: "The date can't be in the future" };
      return { ok: true, value: v };
    case 'title':
    case 'body': {
      if (v === null || v === undefined) return { ok: true, value: null };
      if (typeof v !== 'string') return { ok: false, error: `${key} must be text` };
      const max = key === 'title' ? MAX_TITLE_LENGTH : MAX_BODY_LENGTH;
      const trimmed = key === 'title' ? v.trim() : v.replace(/\s+$/, '').replace(/^\s*\n/, '');
      if (trimmed.length > max) return { ok: false, error: `${key === 'title' ? 'The title' : 'The memory'} can be at most ${max} characters` };
      return { ok: true, value: trimmed.trim() === '' ? null : trimmed };
    }
    case 'rating':
      if (v === null || v === undefined) return { ok: true, value: null };
      if (typeof v === 'number' && Number.isInteger(v) && v >= MIN_RATING && v <= MAX_RATING) return { ok: true, value: v };
      return { ok: false, error: `The rating must be a whole number from ${MIN_RATING} to ${MAX_RATING}, or none` };
  }
}

const FIELDS: (keyof MemoryFields)[] = ['courseKey', 'playedOn', 'title', 'body', 'rating'];

function isObject(body: unknown): body is Record<string, unknown> {
  return typeof body === 'object' && body !== null && !Array.isArray(body);
}

/** A memory needs something in it beyond the course and date: a title, some words, or a rating. */
function isEmpty(m: Pick<MemoryFields, 'title' | 'body' | 'rating'>): boolean {
  return m.title === null && m.body === null && m.rating === null;
}
const EMPTY_ERROR = 'Add a title, a few words or a rating';

/**
 * Validate a new memory. `today` is the player's "today" (YYYY-MM-DD) so a date in the future is
 * refused; pass it in rather than reading the clock, so this stays pure.
 */
export function parseNewMemory(body: unknown, today: string): MemoryParse {
  if (!isObject(body)) return { ok: false, error: 'Body must be a JSON object' };
  const out: Record<string, unknown> = {};
  for (const key of FIELDS) {
    const r = parseField(key, body[key], today);
    if (!r.ok) return r;
    out[key] = r.value;
  }
  const memory = out as MemoryFields;
  if (isEmpty(memory)) return { ok: false, error: EMPTY_ERROR };
  return { ok: true, memory };
}

/**
 * Validate a partial update. Only keys present end up in the patch, so sending `{ rating }` can't
 * clear the text. `current` is the stored memory, to refuse a patch that would leave it empty.
 */
export function parseMemoryPatch(body: unknown, today: string, current: Pick<MemoryFields, 'title' | 'body' | 'rating'>): MemoryPatchParse {
  if (!isObject(body)) return { ok: false, error: 'Body must be a JSON object' };
  const patch: Record<string, unknown> = {};
  for (const key of FIELDS) {
    if (!(key in body)) continue;
    const r = parseField(key, body[key], today);
    if (!r.ok) return r;
    patch[key] = r.value;
  }
  if (Object.keys(patch).length === 0) return { ok: false, error: 'Nothing to change' };
  if (isEmpty({ ...current, ...patch } as MemoryFields)) return { ok: false, error: EMPTY_ERROR };
  return { ok: true, patch: patch as Partial<MemoryFields> };
}

/** Today's date in Ireland, as YYYY-MM-DD. The book is Ireland-first; a late-evening entry in
 * Dublin must not be refused as "tomorrow" by a UTC clock. */
export function todayInIreland(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Dublin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export type BookEntry<M extends { courseKey: string; playedOn: string; id: number }> = M & {
  course: DirectoryCourse | undefined;
};

/**
 * The book's order: newest first, by date played, then newest written. Grouped by year, each
 * memory with its directory course (undefined if the key has gone from the directory, so the
 * page can still show the memory).
 */
export function bookByYear<M extends { courseKey: string; playedOn: string; id: number }>(
  memories: readonly M[],
  lookup: (key: string) => DirectoryCourse | undefined = directoryCourse,
): { year: string; entries: BookEntry<M>[] }[] {
  const sorted = [...memories].sort((a, b) => (a.playedOn === b.playedOn ? b.id - a.id : a.playedOn < b.playedOn ? 1 : -1));
  const years: { year: string; entries: BookEntry<M>[] }[] = [];
  for (const m of sorted) {
    const year = m.playedOn.slice(0, 4);
    let g = years[years.length - 1];
    if (!g || g.year !== year) {
      g = { year, entries: [] };
      years.push(g);
    }
    g.entries.push({ ...m, course: lookup(m.courseKey) });
  }
  return years;
}

/** Per course: how many memories, and the latest date, for map pins and popups. */
export function memoriesByCourse(memories: readonly { courseKey: string; playedOn: string }[]): Map<string, { count: number; last: string }> {
  const out = new Map<string, { count: number; last: string }>();
  for (const m of memories) {
    const cur = out.get(m.courseKey);
    if (!cur) out.set(m.courseKey, { count: 1, last: m.playedOn });
    else out.set(m.courseKey, { count: cur.count + 1, last: m.playedOn > cur.last ? m.playedOn : cur.last });
  }
  return out;
}

/** Book stats: memories written, distinct courses, and the average of the rated ones (1 dp). */
export function bookStats(memories: readonly { courseKey: string; rating: number | null }[]) {
  const rated = memories.filter((m) => m.rating !== null);
  return {
    memories: memories.length,
    courses: new Set(memories.map((m) => m.courseKey)).size,
    rated: rated.length,
    averageRating: rated.length ? Math.round((rated.reduce((s, m) => s + m.rating!, 0) / rated.length) * 10) / 10 : null,
  };
}
