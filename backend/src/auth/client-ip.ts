import type {Request} from 'express';

export function getClientIp(request: Request) {
  const forwarded = request.headers['x-forwarded-for'];
  const raw = Array.isArray(forwarded)
    ? forwarded[0]
    : forwarded?.split(',')[0] || request.ip || request.socket.remoteAddress || '';
  return normalizeIp(raw);
}

function normalizeIp(value: string) {
  return value.trim().replace(/^::ffff:/, '') || 'unknown';
}
