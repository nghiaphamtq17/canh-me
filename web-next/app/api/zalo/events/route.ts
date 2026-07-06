import {NextRequest} from 'next/server';
import {subscribeZaloEvents} from '@/lib/zaloSessionStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token') || '';
  const authHeader = token ? `Bearer ${token}` : request.headers.get('authorization');
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = (type: string, payload: unknown) => {
        controller.enqueue(
          encoder.encode(`event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`),
        );
      };

      const unsubscribe = subscribeZaloEvents(authHeader, (event) => {
        send(event.type, event.payload);
      });
      const heartbeat = windowlessInterval(() => {
        controller.enqueue(encoder.encode(': ping\n\n'));
      }, 15000);

      request.signal.addEventListener('abort', () => {
        unsubscribe();
        clearInterval(heartbeat);
        try {
          controller.close();
        } catch {
          // The stream may already be closed by the runtime.
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'Content-Type': 'text/event-stream',
      'X-Accel-Buffering': 'no',
    },
  });
}

function windowlessInterval(callback: () => void, ms: number) {
  return setInterval(callback, ms);
}
