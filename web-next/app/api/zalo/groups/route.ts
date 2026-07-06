import {NextRequest, NextResponse} from 'next/server';
import {
  getZaloGroups,
  updateZaloGroupWatching,
} from '@/lib/zaloSessionStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  return NextResponse.json(await getZaloGroups(request.headers.get('authorization')));
}

export async function PATCH(request: NextRequest) {
  const body = await request.json();
  return NextResponse.json(
    updateZaloGroupWatching(
      request.headers.get('authorization'),
      String(body.groupId || ''),
      Boolean(body.isWatching),
    ),
  );
}
