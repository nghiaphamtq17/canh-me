import {NextRequest, NextResponse} from 'next/server';
import {sendZaloReply} from '@/lib/zaloSessionStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    return NextResponse.json(
      await sendZaloReply(request.headers.get('authorization'), {
        conversationId: body.conversationId,
        messageId: body.messageId,
        quoteData: body.quoteData,
        text: body.text,
      }),
    );
  } catch (error) {
    return NextResponse.json(
      {message: error instanceof Error ? error.message : 'Không gửi được trả lời.'},
      {status: 400},
    );
  }
}
