import {NextRequest, NextResponse} from 'next/server';
import {getZaloSession} from '@/lib/zaloSessionStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  return NextResponse.json(getZaloSession(request.headers.get('authorization')));
}
