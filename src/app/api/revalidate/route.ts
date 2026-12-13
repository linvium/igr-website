import { revalidatePath } from 'next/cache';
import { timingSafeEqual } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';

/**
 * Called by a Sanity webhook after content is published.
 * Marks every cached page as stale so the next visit re-renders it with fresh content.
 *
 * Sanity webhook setup (sanity.io/manage -> API -> Webhooks):
 *   URL:          https://<site>/api/revalidate
 *   Trigger on:   Create, Update, Delete
 *   HTTP method:  POST
 *   HTTP header:  Authorization: Bearer <SANITY_REVALIDATE_SECRET>
 */
export async function POST(request: NextRequest) {
  const secret = process.env.SANITY_REVALIDATE_SECRET;
  if (!secret) {
    return NextResponse.json(
      { revalidated: false, message: 'SANITY_REVALIDATE_SECRET is not set' },
      { status: 500 },
    );
  }

  const provided = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);
  if (
    provided.length !== expected.length ||
    !timingSafeEqual(provided, expected)
  ) {
    return NextResponse.json({ revalidated: false }, { status: 401 });
  }

  revalidatePath('/', 'layout');
  return NextResponse.json({ revalidated: true, now: Date.now() });
}
