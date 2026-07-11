import {createHash, randomUUID} from 'node:crypto';
import {LoginQRCallbackEventType, ThreadType, Zalo} from 'zca-js';
import {backendFetch} from './backendApi';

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
  api?: any;
  credentials?: unknown;
  error?: string;
  groups: ZaloGroup[];
  listener?: any;
  messages: ZaloMessage[];
  timings: Record<string, number>;
  qrCode?: string;
  qrImage?: string;
  scannedUser?: {
    avatar?: string;
    displayName?: string;
    id?: string;
  };
  sessionId: string;
  startedAt: number;
  status: ZaloSessionStatus;
};

type ZaloCredentials = {
  cookie: unknown[];
  imei: string;
  language?: string;
  userAgent: string;
};

type StoredZaloCredentials = {
  credentials?: ZaloCredentials;
  hasCredentials?: boolean;
  zaloAccountAvatar?: string;
  zaloAccountId?: string;
  zaloAccountName?: string;
};

export type ZaloEvent = {
  payload: unknown;
  type: string;
};

export type ZaloGroup = {
  avatarUrl: string;
  id: string;
  isWatching: boolean;
  memberCount: number;
  title: string;
};

export type ZaloMessage = {
  conversationId: string;
  conversationTitle: string;
  conversationType: 'group' | 'user';
  createdAt: number;
  id: string;
  msgType: string;
  quoteData?: Record<string, unknown>;
  senderId: string;
  senderName: string;
  text: string;
};

const globalForZalo = globalThis as typeof globalThis & {
  __canhMeZaloSubscribers?: Map<string, Set<(event: ZaloEvent) => void>>;
  __canhMeZaloSessions?: Map<string, ZaloSession>;
};

const sessions = globalForZalo.__canhMeZaloSessions ?? new Map<string, ZaloSession>();
globalForZalo.__canhMeZaloSessions = sessions;
const subscribers =
  globalForZalo.__canhMeZaloSubscribers ?? new Map<string, Set<(event: ZaloEvent) => void>>();
globalForZalo.__canhMeZaloSubscribers = subscribers;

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
    timings: session.timings,
    zaloAccountId: session.scannedUser?.id || session.scannedUser?.displayName || 'default',
    zaloAccountName: session.scannedUser?.displayName || '',
    zaloAccountAvatar: session.scannedUser?.avatar || '',
  };
}

function emitZaloEvent(key: string, type: string, payload: unknown) {
  const listeners = subscribers.get(key);
  if (!listeners?.size) return;
  const event = {payload, type};
  for (const listener of listeners) {
    listener(event);
  }
}

function emitSessionStatus(key: string, session: ZaloSession) {
  emitZaloEvent(key, 'zalo:status', publicSession(session));
}

export function subscribeZaloEvents(
  authHeader: string | null,
  listener: (event: ZaloEvent) => void,
) {
  const key = getSessionKey(authHeader);
  const listeners = subscribers.get(key) ?? new Set<(event: ZaloEvent) => void>();
  listeners.add(listener);
  subscribers.set(key, listeners);

  const session = sessions.get(key);
  listener({payload: publicSession(session), type: 'zalo:status'});
  if (session?.groups.length) listener({payload: {groups: session.groups}, type: 'groups:list'});
  if (session?.messages.length) listener({payload: {messages: session.messages}, type: 'messages:list'});

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) subscribers.delete(key);
  };
}

export function getZaloSession(authHeader: string | null) {
  return publicSession(sessions.get(getSessionKey(authHeader)));
}

export async function unlinkZaloSession(authHeader: string | null) {
  const key = getSessionKey(authHeader);
  sessions.delete(key);
  if (authHeader) {
    await backendFetch('/zalo-session', authHeader, {method: 'DELETE'}).catch(() => undefined);
  }
  emitZaloEvent(key, 'zalo:status', publicSession(undefined));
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
    groups: [],
    messages: [],
    sessionId: randomUUID(),
    startedAt: Date.now(),
    status: 'creating_qr',
    timings: {start: Date.now()},
  };
  sessions.set(key, session);
  emitSessionStatus(key, session);

  void runLoginQr(session, key, authHeader);
  return publicSession(session);
}

async function runLoginQr(session: ZaloSession, key: string, authHeader: string | null) {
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
          current.timings.qrGenerated = Date.now();
          emitSessionStatus(key, current);
          emitZaloEvent(key, 'qr:generated', publicSession(current));
        }

        if (event.type === LoginQRCallbackEventType.QRCodeScanned) {
          current.status = 'scanned';
          current.timings.scanned = Date.now();
          const scannedData = event.data as Record<string, unknown>;
          current.scannedUser = {
            avatar: event.data?.avatar || '',
            displayName: event.data?.display_name || '',
            id: String(
              scannedData.uid ||
                scannedData.id ||
                scannedData.user_id ||
                scannedData.phone ||
                '',
            ),
          };
          emitSessionStatus(key, current);
          emitZaloEvent(key, 'qr:scanned', publicSession(current));
        }

        if (event.type === LoginQRCallbackEventType.GotLoginInfo) {
          current.status = 'finalizing';
          current.timings.gotLoginInfo = Date.now();
          current.credentials = {
            cookie: event.data?.cookie || [],
            imei: event.data?.imei || '',
            language: 'vi',
            userAgent: event.data?.userAgent || USER_AGENT,
          };
          void saveZaloCredentials(authHeader, current).catch((error) => {
            current.error = error instanceof Error ? error.message : String(error);
            emitSessionStatus(key, current);
          });
          emitSessionStatus(key, current);
          emitZaloEvent(key, 'zalo:finalizing', publicSession(current));
        }

        if (event.type === LoginQRCallbackEventType.QRCodeExpired) {
          current.status = 'expired';
          emitSessionStatus(key, current);
        }

        if (event.type === LoginQRCallbackEventType.QRCodeDeclined) {
          current.status = 'declined';
          emitSessionStatus(key, current);
        }
      },
    );

    const current = sessions.get(key);
    if (!current || current.sessionId !== session.sessionId) return;
    current.api = api;
    await verifyZaloSession(current);
    current.status = 'logged_in';
    current.timings.loginResolved = Date.now();
    void saveZaloCredentials(authHeader, current).catch(() => undefined);
    emitSessionStatus(key, current);
    emitZaloEvent(key, 'zalo:logged_in', publicSession(current));
    void prepareLoggedInSession(current, key);
  } catch (error) {
    const current = sessions.get(key);
    if (!current || current.sessionId !== session.sessionId) return;
    current.status = 'error';
    current.error = error instanceof Error ? error.message : String(error);
    emitSessionStatus(key, current);
  }
}

async function saveZaloCredentials(authHeader: string | null, session: ZaloSession) {
  if (!authHeader || !session.credentials) return;
  await backendFetch('/zalo-session', authHeader, {
    method: 'PUT',
    body: JSON.stringify({
      credentials: session.credentials,
      zaloAccountAvatar: session.scannedUser?.avatar || '',
      zaloAccountId: session.scannedUser?.id || session.scannedUser?.displayName || 'default',
      zaloAccountName: session.scannedUser?.displayName || '',
    }),
  });
}

export async function restoreZaloSession(authHeader: string | null) {
  const key = getSessionKey(authHeader);
  const current = sessions.get(key);
  if (current?.status === 'logged_in') return publicSession(current);

  const stored = await backendFetch<StoredZaloCredentials>(
    '/zalo-session/credentials',
    authHeader,
  ).catch(() => null);
  if (!stored?.hasCredentials || !stored.credentials) {
    return publicSession(current);
  }

  const session: ZaloSession = {
    credentials: stored.credentials,
    groups: current?.groups || [],
    messages: current?.messages || [],
    scannedUser: {
      avatar: stored.zaloAccountAvatar || '',
      displayName: stored.zaloAccountName || '',
      id: stored.zaloAccountId || 'default',
    },
    sessionId: randomUUID(),
    startedAt: Date.now(),
    status: 'finalizing',
    timings: {restoreStart: Date.now()},
  };
  sessions.set(key, session);
  emitSessionStatus(key, session);

  try {
    const zalo = new Zalo({
      apiVersion: 671,
      apiType: 30,
      checkUpdate: false,
      logging: false,
    });
    session.api = await zalo.login({
      cookie: stored.credentials.cookie as any,
      imei: stored.credentials.imei,
      language: stored.credentials.language || 'vi',
      userAgent: stored.credentials.userAgent || USER_AGENT,
    });
    await verifyZaloSession(session);
    session.status = 'logged_in';
    session.timings.restoreVerified = Date.now();
    emitSessionStatus(key, session);
    emitZaloEvent(key, 'zalo:logged_in', publicSession(session));
    await saveZaloCredentials(authHeader, session).catch(() => undefined);
    await backendFetch('/zalo-session/restored', authHeader, {method: 'PATCH'}).catch(() => undefined);
    void prepareLoggedInSession(session, key);
    return publicSession(session);
  } catch (error) {
    session.status = 'error';
    session.error = error instanceof Error ? error.message : String(error);
    emitSessionStatus(key, session);
    await backendFetch('/zalo-session/restore-error', authHeader, {
      method: 'PATCH',
      body: JSON.stringify({error: session.error}),
    }).catch(() => undefined);
    return publicSession(session);
  }
}

async function verifyZaloSession(session: ZaloSession) {
  if (!session.api?.fetchAccountInfo) {
    throw new Error('Không kiểm tra được phiên Zalo.');
  }
  const account = await session.api.fetchAccountInfo();
  const profile = account?.profile || {};
  const ownId = typeof session.api.getOwnId === 'function' ? session.api.getOwnId() : '';
  session.scannedUser = {
    avatar: profile.avatar || session.scannedUser?.avatar || '',
    displayName:
      profile.displayName ||
      profile.zaloName ||
      profile.username ||
      session.scannedUser?.displayName ||
      '',
    id: String(profile.userId || ownId || session.scannedUser?.id || 'default'),
  };
  session.timings.accountVerified = Date.now();
  return account;
}

async function prepareLoggedInSession(session: ZaloSession, key: string) {
  try {
    session.timings.prepareStart = Date.now();
    await refreshGroupsForSession(session);
    session.timings.groupsFetched = Date.now();
    emitZaloEvent(key, 'groups:list', {groups: session.groups});
    startListenerForSession(session, key);
    session.timings.listenerStarted = Date.now();
  } catch (error) {
    session.error = error instanceof Error ? error.message : String(error);
    emitSessionStatus(key, session);
  }
}

export async function getZaloGroups(authHeader: string | null) {
  const session = sessions.get(getSessionKey(authHeader));
  if (!session || session.status !== 'logged_in') return {groups: []};
  if (session.groups.length === 0) {
    await refreshGroupsForSession(session);
  }
  return {groups: session.groups};
}

export function getZaloMessages(authHeader: string | null) {
  const session = sessions.get(getSessionKey(authHeader));
  if (!session || session.status !== 'logged_in') return {messages: []};
  return {messages: session.messages};
}

export async function sendZaloReply(
  authHeader: string | null,
  payload: {
    conversationId?: string;
    conversationType?: 'group' | 'user';
    messageId?: string;
    quoteData?: Record<string, unknown>;
    text?: string;
  },
) {
  const session = sessions.get(getSessionKey(authHeader));
  if (!session?.api || session.status !== 'logged_in') {
    throw new Error('Chưa đăng nhập Zalo.');
  }
  const text = String(payload.text || '').trim();
  const conversationId = String(payload.conversationId || '').trim();
  if (!text) throw new Error('Nội dung trả lời đang trống.');
  if (!conversationId) throw new Error('Thiếu ID nhóm để trả lời.');

  const sourceMessage = payload.messageId
    ? session.messages.find((message) => message.id === payload.messageId)
    : undefined;
  const quoteData = payload.quoteData?.msgId ? payload.quoteData : sourceMessage?.quoteData;
  const messagePayload = quoteData?.msgId
    ? {msg: text, quote: quoteData}
    : text;
  const conversationType = payload.conversationType || sourceMessage?.conversationType;
  const threadType =
    conversationType === 'user'
      ? ThreadType.User
      : conversationType === 'group'
        ? ThreadType.Group
        : session.groups.some((group) => group.id === conversationId)
          ? ThreadType.Group
          : ThreadType.User;
  const result = await session.api.sendMessage(messagePayload, conversationId, threadType);
  return {conversationId, quoted: Boolean(quoteData?.msgId), result, sent: true, threadType};
}

export function updateZaloGroupWatching(
  authHeader: string | null,
  groupId: string,
  isWatching: boolean,
) {
  const session = sessions.get(getSessionKey(authHeader));
  if (!session || session.status !== 'logged_in') return {groups: []};
  session.groups = session.groups.map((group) =>
    group.id === groupId ? {...group, isWatching} : group,
  );
  emitZaloEvent(getSessionKey(authHeader), 'groups:list', {groups: session.groups});
  return {groups: session.groups};
}

async function refreshGroupsForSession(session: ZaloSession) {
  if (!session.api) return;
  const groups = await session.api.getAllGroups();
  const gridVerMap = groups?.gridVerMap || {};
  const ids = Object.keys(gridVerMap);
  const info = ids.length > 0 ? await session.api.getGroupInfo(ids) : {};
  const map = info?.gridInfoMap || info || {};
  const watchingMap = new Map(session.groups.map((group) => [group.id, group.isWatching]));
  session.groups = ids.map((id) => {
    const item = map[id] || {};
    return {
      avatarUrl: item.fullAvt || item.avt || item.avatar || '',
      id,
      isWatching: watchingMap.get(id) || false,
      memberCount: Number(item.totalMember || item.memberCount || 0),
      title: item.name || item.groupName || id,
    };
  });
}

function startListenerForSession(session: ZaloSession, key: string) {
  if (!session.api || session.listener) return;
  const listener = session.api.listener;
  session.listener = listener;
  listener.on('message', (message: unknown) => {
    const normalized = normalizeZaloMessage(session, message);
    if (!normalized.text) return;
    session.messages = [
      normalized,
      ...session.messages.filter((item) => item.id !== normalized.id),
    ].slice(0, 200);
    emitZaloEvent(key, 'message:new', {message: normalized});
  });
  listener.on('old_messages', (messages: unknown[]) => {
    if (!Array.isArray(messages)) return;
    const normalized = messages
      .map((message) => normalizeZaloMessage(session, message))
      .filter((message) => message.text);
    session.messages = [...normalized, ...session.messages].slice(0, 200);
    emitZaloEvent(key, 'messages:list', {messages: session.messages});
  });
  listener.start({retryOnClose: true});
}

function getGroupTitle(session: ZaloSession, threadId: string) {
  return session.groups.find((group) => group.id === threadId)?.title || threadId;
}

function parseContentText(content: unknown, msgType = '') {
  if (content == null) return '';
  if (typeof content === 'string') return content;
  if (typeof content !== 'object') return String(content);
  const data = content as Record<string, any>;
  if (typeof data.title === 'string') return data.title;
  if (typeof data.text === 'string') return data.text;
  if (typeof data.message === 'string') return data.message;
  if (typeof data.description === 'string') return data.description;
  if (typeof data.href === 'string') return data.href;
  if (msgType === 'chat.photo') return '[Hình ảnh]';
  if (msgType === 'chat.sticker') return '[Sticker]';
  if (msgType === 'chat.voice') return '[Tin nhắn thoại]';
  if (msgType === 'chat.video.msg') return '[Video]';
  if (msgType === 'share.file') return `[Tệp] ${data.fileName || data.name || ''}`.trim();
  if (msgType === 'chat.location.new') return '[Vị trí]';
  if (msgType === 'chat.link') {
    return [data.title, data.desc, data.href].filter(Boolean).join(' ');
  }
  return JSON.stringify(content);
}

function buildQuoteData(data: Record<string, any>, msgType: string) {
  return {
    cliMsgId: data.cliMsgId,
    content: data.content,
    msgId: data.msgId,
    msgType,
    propertyExt: data.propertyExt,
    ts: data.ts,
    ttl: data.ttl,
    uidFrom: data.uidFrom,
  };
}

function normalizeZaloMessage(session: ZaloSession, message: any): ZaloMessage {
  const data = message?.data || message || {};
  const isGroup = Number(message?.type) === ThreadType.Group;
  const threadId = String(message?.threadId || (isGroup ? data.idTo : data.uidFrom || data.idTo) || '');
  const msgType = String(data.msgType || data.msg_type || '');
  const text = parseContentText(data.content, msgType);
  return {
    conversationId: threadId,
    conversationTitle: isGroup ? getGroupTitle(session, threadId) : data.dName || data.senderName || threadId,
    conversationType: isGroup ? 'group' : 'user',
    createdAt: Number(data.ts || data.tsMsg || Date.now()),
    id: String(data.msgId || data.cliMsgId || data.msgId2 || `${threadId}-${Date.now()}`),
    msgType,
    quoteData: data.quote || data.quoteData || buildQuoteData(data, msgType),
    senderId: String(data.uidFrom || ''),
    senderName: data.dName || data.srcName || '',
    text,
  };
}
