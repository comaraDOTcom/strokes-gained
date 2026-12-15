import { NextRequest, NextResponse } from 'next/server';
import { requireApiUser, requireMemoryOwner, toErrorResponse } from '@/lib/auth/guards';
import { parseMemoryPatch, todayInIreland } from '@/lib/book/memories';
import { deleteMemory, updateMemory } from '@/lib/book/queries';

type Ctx = { params: Promise<{ memoryId: string }> };

/** Change the caller's own memory. Anyone else's (or a missing one) is a 404. */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  try {
    const user = await requireApiUser();
    const current = await requireMemoryOwner(Number((await params).memoryId), user);
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Body must be valid JSON' }, { status: 400 });
    }
    const parsed = parseMemoryPatch(body, todayInIreland(), current);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const memory = await updateMemory(user.id, current.id, parsed.patch);
    return NextResponse.json({ memory });
  } catch (e) {
    return toErrorResponse(e);
  }
}

/** Delete the caller's own memory. The course stays ticked off as played. */
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  try {
    const user = await requireApiUser();
    const current = await requireMemoryOwner(Number((await params).memoryId), user);
    await deleteMemory(user.id, current.id);
    return new NextResponse(null, { status: 204 });
  } catch (e) {
    return toErrorResponse(e);
  }
}
