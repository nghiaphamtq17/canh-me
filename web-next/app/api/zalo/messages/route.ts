import {NextRequest, NextResponse} from 'next/server';
import {getZaloMessages} from '@/lib/zaloSessionStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  return NextResponse.json(getZaloMessages(request.headers.get('authorization')));
}
