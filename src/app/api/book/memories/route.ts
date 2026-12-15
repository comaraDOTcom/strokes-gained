import { NextRequest, NextResponse } from 'next/server';
import { requireApiUser, toErrorResponse } from '@/lib/auth/guards';
import { parseNewMemory, todayInIreland } from '@/lib/book/memories';
import { createMemory } from '@/lib/book/queries';

/** Write a memory in the caller's own book. Also ticks the course off as played. */
export async function POST(req: NextRequest) {
  try {
    const user = await requireApiUser();
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Body must be valid JSON' }, { status: 400 });
    }
    const parsed = parseNewMemory(body, todayInIreland());
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const memory = await createMemory(user.id, parsed.memory);
    return NextResponse.json({ memory }, { status: 201 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
