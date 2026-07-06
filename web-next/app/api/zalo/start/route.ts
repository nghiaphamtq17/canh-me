import {NextRequest, NextResponse} from 'next/server';
import {startZaloQrSession} from '@/lib/zaloSessionStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  return NextResponse.json(startZaloQrSession(request.headers.get('authorization')));
}
