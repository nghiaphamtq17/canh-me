import {NextRequest, NextResponse} from 'next/server';
import {restoreZaloSession} from '@/lib/zaloSessionStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  return NextResponse.json(await restoreZaloSession(request.headers.get('authorization')));
}
