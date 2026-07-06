import {createHash, randomUUID} from 'node:crypto';
import {LoginQRCallbackEventType, Zalo} from 'zca-js';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0';

type ZaloSessionStatus =
  | 'idle'
  | 'creating_qr'
  | 'qr_generated'
  | 'scanned'
  | 'finalizing'
  | 'logged_in'
  | 'expired'
  | 'declined'
  | 'error';

type ZaloSession = {
  api?: unknown;
  credentials?: unknown;
  error?: string;
  qrCode?: string;
  qrImage?: string;
  scannedUser?: {
    avatar?: string;
    displayName?: string;
  };
  sessionId: string;
  startedAt: number;
  status: ZaloSessionStatus;
};

const globalForZalo = globalThis as typeof globalThis & {
  __canhMeZaloSessions?: Map<string, ZaloSession>;
};

const sessions = globalForZalo.__canhMeZaloSessions ?? new Map<string, ZaloSession>();
globalForZalo.__canhMeZaloSessions = sessions;

function normalizeQrImage(image: unknown) {
  const value = String(image || '');
  if (!value) return '';
  if (value.startsWith('data:image/')) return value;
  return `data:image/png;base64,${value.replace(/^data:image\/png;base64,/, '')}`;
}

function getSessionKey(authHeader: string | null) {
  const raw = authHeader?.trim() || 'anonymous-local';
  return createHash('sha256').update(raw).digest('hex');
}

function publicSession(session: ZaloSession | undefined) {
  if (!session) {
    return {
      linked: false,
      message: 'Chưa tạo QR.',
      status: 'idle',
    };
  }
  return {
    avatar: session.scannedUser?.avatar || '',
    displayName: session.scannedUser?.displayName || '',
    error: session.error || '',
    linked: session.status === 'logged_in',
    qrCode: session.qrCode || '',
    qrImage: session.qrImage || '',
    sessionId: session.sessionId,
    startedAt: session.startedAt,
    status: session.status,
  };
}

export function getZaloSession(authHeader: string | null) {
  return publicSession(sessions.get(getSessionKey(authHeader)));
}

export function unlinkZaloSession(authHeader: string | null) {
  sessions.delete(getSessionKey(authHeader));
  return publicSession(undefined);
}

export function startZaloQrSession(authHeader: string | null) {
  const key = getSessionKey(authHeader);
  const previous = sessions.get(key);
  if (
    previous &&
    ['creating_qr', 'qr_generated', 'scanned', 'logged_in'].includes(previous.status)
  ) {
    return publicSession(previous);
  }

  const session: ZaloSession = {
    sessionId: randomUUID(),
    startedAt: Date.now(),
    status: 'creating_qr',
  };
  sessions.set(key, session);

  void runLoginQr(session, key);
  return publicSession(session);
}

async function runLoginQr(session: ZaloSession, key: string) {
  try {
    const zalo = new Zalo({
      apiVersion: 671,
      apiType: 30,
      checkUpdate: false,
      logging: false,
    });

    const api = await zalo.loginQR(
      {
        language: 'vi',
        userAgent: USER_AGENT,
      },
      (event) => {
        const current = sessions.get(key);
        if (!current || current.sessionId !== session.sessionId) return;

        if (event.type === LoginQRCallbackEventType.QRCodeGenerated) {
          current.status = 'qr_generated';
          current.qrCode = event.data.code;
          current.qrImage = normalizeQrImage(event.data.image);
        }

        if (event.type === LoginQRCallbackEventType.QRCodeScanned) {
          current.status = 'scanned';
          current.scannedUser = {
            avatar: event.data?.avatar || '',
            displayName: event.data?.display_name || '',
          };
        }

        if (event.type === LoginQRCallbackEventType.GotLoginInfo) {
          current.status = 'finalizing';
          current.credentials = {
            cookie: event.data?.cookie || [],
            imei: event.data?.imei || '',
            language: 'vi',
            userAgent: event.data?.userAgent || USER_AGENT,
          };
        }

        if (event.type === LoginQRCallbackEventType.QRCodeExpired) {
          current.status = 'expired';
        }

        if (event.type === LoginQRCallbackEventType.QRCodeDeclined) {
          current.status = 'declined';
        }
      },
    );

    const current = sessions.get(key);
    if (!current || current.sessionId !== session.sessionId) return;
    current.api = api;
    current.status = 'logged_in';
  } catch (error) {
    const current = sessions.get(key);
    if (!current || current.sessionId !== session.sessionId) return;
    current.status = 'error';
    current.error = error instanceof Error ? error.message : String(error);
  }
}
