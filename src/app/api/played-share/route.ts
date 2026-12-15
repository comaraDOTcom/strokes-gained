import { NextRequest, NextResponse } from 'next/server';
import { requireApiUser, toErrorResponse } from '@/lib/auth/guards';
import { parseShareAction, rotateShareToken, startSharing, stopSharing } from '@/lib/directory/share';

/**
 * The caller's public "courses played" link (issue #44). Only ever the caller's own: there is no id
 * in the request. POST `{ action: 'start' }` turns sharing on (keeps an existing link),
 * `{ action: 'rotate' }` replaces the link; DELETE stops sharing.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await requireApiUser();
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Body must be valid JSON' }, { status: 400 });
    }
    const parsed = parseShareAction(body);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const token = parsed.action === 'rotate' ? await rotateShareToken(user.id) : await startSharing(user.id);
    return NextResponse.json({ token });
  } catch (e) {
    return toErrorResponse(e);
  }
}

export async function DELETE() {
  try {
    const user = await requireApiUser();
    await stopSharing(user.id);
    return NextResponse.json({ token: null });
  } catch (e) {
    return toErrorResponse(e);
  }
}
