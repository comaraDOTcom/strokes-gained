import { describe, expect, it } from 'vitest';
import { DIRECTORY } from '../directory';
import { bookByYear, bookStats, memoriesByCourse, parseMemoryPatch, parseNewMemory, todayInIreland } from './memories';

const KEY = DIRECTORY[0]!.key;
const TODAY = '2026-12-15';
const ok = { courseKey: KEY, playedOn: '2026-06-01', title: 'Summer evening', body: 'Birdie on 18.', rating: 4 };

describe('parseNewMemory', () => {
  it('accepts a full memory and trims the title', () => {
    expect(parseNewMemory({ ...ok, title: '  Summer evening  ' }, TODAY)).toEqual({ ok: true, memory: ok });
  });

  it('needs a course from the directory', () => {
    expect(parseNewMemory({ ...ok, courseKey: 'osm:way/0' }, TODAY)).toMatchObject({ ok: false, error: 'Unknown course' });
    expect(parseNewMemory({ ...ok, courseKey: undefined }, TODAY).ok).toBe(false);
  });

  it('needs a real date, not in the future', () => {
    for (const bad of ['2026-02-30', '01/06/2026', '', null, 20260601]) {
      expect(parseNewMemory({ ...ok, playedOn: bad }, TODAY).ok).toBe(false);
    }
    expect(parseNewMemory({ ...ok, playedOn: '2026-12-16' }, TODAY)).toMatchObject({ ok: false, error: "The date can't be in the future" });
    expect(parseNewMemory({ ...ok, playedOn: TODAY }, TODAY).ok).toBe(true);
  });

  it('rating is a whole number 1 to 5, or none', () => {
    for (const r of [1, 5, null, undefined]) expect(parseNewMemory({ ...ok, rating: r }, TODAY).ok).toBe(true);
    for (const r of [0, 6, 3.5, '4']) expect(parseNewMemory({ ...ok, rating: r }, TODAY).ok).toBe(false);
  });

  it('blank text becomes null, and an empty memory is refused', () => {
    const r = parseNewMemory({ ...ok, title: '   ', body: '\n  \n' }, TODAY);
    expect(r).toEqual({ ok: true, memory: { ...ok, title: null, body: null } });
    expect(parseNewMemory({ courseKey: KEY, playedOn: '2026-06-01', title: ' ', body: '' }, TODAY)).toMatchObject({ ok: false });
    // A rating alone is enough.
    expect(parseNewMemory({ courseKey: KEY, playedOn: '2026-06-01', rating: 3 }, TODAY).ok).toBe(true);
  });

  it('keeps line breaks inside the story', () => {
    const r = parseNewMemory({ ...ok, body: 'Front nine wet.\n\nBack nine glorious.  \n' }, TODAY);
    expect(r.ok && r.memory.body).toBe('Front nine wet.\n\nBack nine glorious.');
  });

  it('refuses over-long text and non-objects', () => {
    expect(parseNewMemory({ ...ok, title: 'x'.repeat(121) }, TODAY).ok).toBe(false);
    expect(parseNewMemory({ ...ok, body: 'x'.repeat(20_001) }, TODAY).ok).toBe(false);
    for (const b of [null, [], 'memory']) expect(parseNewMemory(b, TODAY).ok).toBe(false);
  });
});

describe('parseMemoryPatch', () => {
  const current = { title: 'T', body: null, rating: 3 };
  it('only patches the keys sent', () => {
    expect(parseMemoryPatch({ rating: 5 }, TODAY, current)).toEqual({ ok: true, patch: { rating: 5 } });
  });
  it('may clear a field but not empty the memory', () => {
    expect(parseMemoryPatch({ rating: null }, TODAY, current)).toEqual({ ok: true, patch: { rating: null } });
    expect(parseMemoryPatch({ rating: null, title: '' }, TODAY, current)).toMatchObject({ ok: false });
  });
  it('refuses an empty patch and bad values', () => {
    expect(parseMemoryPatch({}, TODAY, current).ok).toBe(false);
    expect(parseMemoryPatch({ playedOn: '2027-01-01' }, TODAY, current).ok).toBe(false);
    expect(parseMemoryPatch({ courseKey: 'nope' }, TODAY, current).ok).toBe(false);
  });
});

describe('todayInIreland', () => {
  it('uses Irish time, not UTC', () => {
    // 23:30 UTC on 30 June is 00:30 on 1 July in Dublin (summer time).
    expect(todayInIreland(new Date('2026-06-30T23:30:00Z'))).toBe('2026-07-01');
    // In winter Dublin is on UTC.
    expect(todayInIreland(new Date('2026-12-15T23:30:00Z'))).toBe('2026-12-15');
  });
});

describe('bookByYear', () => {
  const m = (id: number, playedOn: string, courseKey = KEY) => ({ id, playedOn, courseKey });
  it('groups by year, newest first; same day newest written first', () => {
    const book = bookByYear([m(1, '2025-05-01'), m(2, '2026-08-01'), m(3, '2026-08-01'), m(4, '2026-03-01')]);
    expect(book.map((y) => [y.year, y.entries.map((e) => e.id)])).toEqual([
      ['2026', [3, 2, 4]],
      ['2025', [1]],
    ]);
    expect(book[0]!.entries[0]!.course?.key).toBe(KEY);
  });
  it('keeps a memory whose course left the directory', () => {
    const [y] = bookByYear([m(1, '2026-01-01', 'osm:way/gone')]);
    expect(y!.entries[0]!.course).toBeUndefined();
  });
  it('is empty for no memories', () => {
    expect(bookByYear([])).toEqual([]);
  });
});

describe('memoriesByCourse and bookStats', () => {
  const list = [
    { courseKey: 'a', playedOn: '2026-01-01', rating: 4 },
    { courseKey: 'a', playedOn: '2026-05-01', rating: null },
    { courseKey: 'b', playedOn: '2025-01-01', rating: 5 },
  ];
  it('counts per course with the latest date', () => {
    expect(memoriesByCourse(list)).toEqual(
      new Map([
        ['a', { count: 2, last: '2026-05-01' }],
        ['b', { count: 1, last: '2025-01-01' }],
      ]),
    );
  });
  it('averages only rated memories', () => {
    expect(bookStats(list)).toEqual({ memories: 3, courses: 2, rated: 2, averageRating: 4.5 });
    expect(bookStats([])).toEqual({ memories: 0, courses: 0, rated: 0, averageRating: null });
  });
});
