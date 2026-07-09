import {NextRequest, NextResponse} from 'next/server';
import {unlinkZaloSession} from '@/lib/zaloSessionStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  return NextResponse.json(await unlinkZaloSession(request.headers.get('authorization')));
}
