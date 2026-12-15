/**
 * The book in the database. Every function takes the player's id: memories are private to the
 * player who wrote them (the admin can't read them either). Ids from URLs go through
 * `requireMemoryOwner` in `src/lib/auth/guards.ts` first.
 */
import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '../../db/client';
import { courseMemories, playedCourses, type CourseMemory } from '../../db/schema';
import { resolveKey } from '../directory';
import type { MemoryFields } from './memories';

/** Every memory a player has written, newest played first, keys resolved to the current directory key. */
export async function listMemories(userId: string, courseKey?: string): Promise<CourseMemory[]> {
  const rows = await db
    .select()
    .from(courseMemories)
    .where(eq(courseMemories.userId, userId))
    .orderBy(desc(courseMemories.playedOn), desc(courseMemories.id));
  const resolved = rows.map((r) => ({ ...r, courseKey: resolveKey(r.courseKey) }));
  return courseKey ? resolved.filter((r) => r.courseKey === resolveKey(courseKey)) : resolved;
}

/** One memory by id, with no ownership check. Use `requireMemoryOwner` for ids from a URL. */
export async function findMemory(id: number): Promise<CourseMemory | undefined> {
  const [row] = await db.select().from(courseMemories).where(eq(courseMemories.id, id));
  return row ? { ...row, courseKey: resolveKey(row.courseKey) } : undefined;
}

/**
 * Write a memory, and tick its course off as played in the same transaction: you can't have a
 * memory of a course you haven't played.
 */
export async function createMemory(userId: string, m: MemoryFields): Promise<CourseMemory> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(courseMemories)
      .values({ userId, ...m })
      .returning();
    await tx.insert(playedCourses).values({ userId, courseKey: m.courseKey }).onConflictDoNothing();
    return row!;
  });
}

/** Apply a validated patch to the player's own memory. Moving it to another course ticks that one off too. */
export async function updateMemory(userId: string, id: number, patch: Partial<MemoryFields>): Promise<CourseMemory | undefined> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(courseMemories)
      .set({ ...patch, updatedAt: sql`now()` })
      .where(and(eq(courseMemories.id, id), eq(courseMemories.userId, userId)))
      .returning();
    if (row && patch.courseKey) {
      await tx.insert(playedCourses).values({ userId, courseKey: patch.courseKey }).onConflictDoNothing();
    }
    return row;
  });
}

/** Delete the player's own memory. The course stays ticked off: you still played it. */
export async function deleteMemory(userId: string, id: number): Promise<boolean> {
  const rows = await db
    .delete(courseMemories)
    .where(and(eq(courseMemories.id, id), eq(courseMemories.userId, userId)))
    .returning({ id: courseMemories.id });
  return rows.length > 0;
}
