const {Zalo, LoginQRCallbackEventType, ThreadType} = require('zca-js');
const rnBridge = require('rn-bridge');
const http = require('node:http');
const https = require('node:https');
const zlib = require('node:zlib');
const {Buffer} = require('node:buffer');

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0';

let api = null;
let listener = null;
let loginSessionId = 0;
let loginState = {
  qr: null,
  scanned: false,
  loggedIn: false,
  groups: [],
};

function send(type, payload = {}) {
  rnBridge.channel.send(JSON.stringify({type, payload}));
}

function sendLog(message, data = {}) {
  send('engine:log', {message, ...data});
}

function serializeError(error) {
  return {
    message: error?.message || String(error),
    cause: error?.cause?.message || String(error?.cause || ''),
    stack: error?.stack || '',
  };
}

class MobileHeaders {
  constructor(headers = {}) {
    this.headers = {};
    for (const [key, value] of Object.entries(headers)) {
      this.headers[key.toLowerCase()] = value;
    }
  }

  get(name) {
    const value = this.headers[String(name).toLowerCase()];
    if (Array.isArray(value)) return value.join(', ');
    return value == null ? null : String(value);
  }

  getSetCookie() {
    const value = this.headers['set-cookie'];
    if (!value) return [];
    return Array.isArray(value) ? value : [String(value)];
  }
}

class MobileResponse {
  constructor({status, statusText, headers, body, url}) {
    this.status = status;
    this.statusText = statusText;
    this.headers = new MobileHeaders(headers);
    this.url = url;
    this.ok = status >= 200 && status < 300;
    this._body = body;
  }

  async text() {
    return this._body.toString('utf8');
  }

  async json() {
    return JSON.parse(await this.text());
  }

  async arrayBuffer() {
    return this._body.buffer.slice(
      this._body.byteOffset,
      this._body.byteOffset + this._body.byteLength,
    );
  }
}

function normalizeHeaders(headers = {}) {
  const out = {};
  if (typeof headers.forEach === 'function') {
    headers.forEach((value, key) => {
      out[key] = value;
    });
  } else {
    Object.assign(out, headers);
  }
  out['accept-encoding'] = 'gzip, deflate, br';
  return out;
}

function normalizeBody(body) {
  if (!body) return undefined;
  if (typeof body === 'string' || Buffer.isBuffer(body)) return body;
  if (body instanceof URLSearchParams) return body.toString();
  return String(body);
}

function decodeBody(buffer, encoding = '') {
  const value = String(encoding).toLowerCase();
  if (value.includes('br')) return zlib.brotliDecompressSync(buffer);
  if (value.includes('gzip')) return zlib.gunzipSync(buffer);
  if (value.includes('deflate')) return zlib.inflateSync(buffer);
  return buffer;
}

function mobileFetch(url, options = {}) {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    const transport = target.protocol === 'http:' ? http : https;
    const body = normalizeBody(options.body);
    const headers = normalizeHeaders(options.headers);
    if (body && !headers['content-length'] && !headers['Content-Length']) {
      headers['content-length'] = Buffer.byteLength(body);
    }

    const req = transport.request(
      target,
      {
        method: options.method || 'GET',
        headers,
        agent: options.agent,
      },
      res => {
        const chunks = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('end', () => {
          try {
            const raw = Buffer.concat(chunks);
            const decoded = decodeBody(raw, res.headers['content-encoding']);
            resolve(
              new MobileResponse({
                status: res.statusCode || 0,
                statusText: res.statusMessage || '',
                headers: res.headers,
                body: decoded,
                url: target.toString(),
              }),
            );
          } catch (error) {
            reject(error);
          }
        });
      },
    );

    req.on('error', reject);

    if (options.signal) {
      if (options.signal.aborted) {
        req.destroy(new Error('Request aborted'));
        return;
      }
      options.signal.addEventListener(
        'abort',
        () => req.destroy(new Error('Request aborted')),
        {once: true},
      );
    }

    if (body) req.write(body);
    req.end();
  });
}

function normalizeQrImageUri(image) {
  const value = String(image || '');
  if (!value) return '';
  if (value.startsWith('data:image/')) return value;
  return `data:image/png;base64,${value.replace(/^data:image\/png;base64,/, '')}`;
}

function getGroupTitle(threadId) {
  return (
    loginState.groups.find(group => String(group.id) === String(threadId))
      ?.title || String(threadId)
  );
}

function parseContentText(content, msgType = '') {
  if (content == null) return '';
  if (typeof content === 'string') return content;
  if (typeof content !== 'object') return String(content);

  if (typeof content.title === 'string') return content.title;
  if (typeof content.text === 'string') return content.text;
  if (typeof content.message === 'string') return content.message;
  if (typeof content.description === 'string') return content.description;
  if (typeof content.href === 'string') return content.href;

  if (msgType === 'chat.photo') return '[Hình ảnh]';
  if (msgType === 'chat.sticker') return '[Sticker]';
  if (msgType === 'chat.voice') return '[Tin nhắn thoại]';
  if (msgType === 'chat.video.msg') return '[Video]';
  if (msgType === 'share.file') {
    return `[Tệp] ${content.fileName || content.name || ''}`.trim();
  }
  if (msgType === 'chat.location.new') return '[Vị trí]';
  if (msgType === 'chat.link') {
    return [content.title, content.desc, content.href].filter(Boolean).join(' ');
  }
  if (msgType === 'chat.todo' && typeof content.params === 'string') {
    try {
      return JSON.parse(content.params)?.item?.content || '[Việc cần làm]';
    } catch (_) {
      return '[Việc cần làm]';
    }
  }

  return JSON.stringify(content);
}

function normalizeZaloMessage(message) {
  const data = message?.data || message || {};
  const isGroup = Number(message?.type) === ThreadType.Group;
  const threadId = String(message?.threadId || (isGroup ? data.idTo : data.uidFrom || data.idTo) || '');
  const msgType = String(data.msgType || data.msg_type || '');
  const text = parseContentText(data.content, msgType);
  return {
    id: String(data.msgId || data.cliMsgId || data.msgId2 || `${threadId}-${Date.now()}`),
    conversationId: threadId,
    conversationTitle: isGroup ? getGroupTitle(threadId) : data.dName || threadId,
    conversationType: isGroup ? 'group' : 'user',
    text,
    msgType,
    senderId: String(data.uidFrom || ''),
    senderName: data.dName || data.srcName || '',
    createdAt: Number(data.ts || data.tsMsg || Date.now()),
    quoteData: {
      content: data.content,
      msgType,
      propertyExt: data.propertyExt,
      uidFrom: data.uidFrom,
      msgId: data.msgId,
      cliMsgId: data.cliMsgId,
      ts: data.ts,
      ttl: data.ttl,
    },
    raw: message,
  };
}

function createZaloClient() {
  return new Zalo({
    apiVersion: 671,
    apiType: 30,
    logging: false,
    checkUpdate: false,
    polyfill: mobileFetch,
  });
}

async function replyToMessage({messageId, conversationId, conversationType, text, quoteData}) {
  if (!api) throw new Error('Chưa đăng nhập Zalo.');
  const trimmedText = String(text || '').trim();
  const threadId = String(conversationId || '').trim();
  if (!trimmedText) throw new Error('Nội dung trả lời đang trống.');
  if (!threadId) throw new Error('Thiếu ID nhóm để trả lời.');

  const payload = quoteData?.msgId
    ? {
        msg: trimmedText,
        quote: quoteData,
      }
    : trimmedText;

  sendLog('reply:start', {
    messageId,
    conversationId: threadId,
    conversationType,
    hasQuote: Boolean(quoteData?.msgId),
  });
  const threadType =
    conversationType === 'user'
      ? ThreadType.User
      : conversationType === 'group'
        ? ThreadType.Group
        : loginState.groups.some(group => String(group.id) === threadId)
          ? ThreadType.Group
          : ThreadType.User;
  const result = await api.sendMessage(payload, threadId, threadType);
  sendLog('reply:done', {messageId, conversationId: threadId});
  send('reply:sent', {messageId, conversationId: threadId, threadType, result});
}

async function loginQr() {
  stopListener();
  const sessionId = ++loginSessionId;
  sendLog('loginQr:start');
  api = null;
  loginState = {
    qr: null,
    scanned: false,
    loggedIn: false,
    groups: [],
  };

  const zalo = createZaloClient();

  send('qr:status', {message: 'Đang tạo mã QR Zalo...'});
  api = await zalo.loginQR(
    {
      userAgent: USER_AGENT,
      language: 'vi',
    },
    event => {
      if (event.type === LoginQRCallbackEventType.QRCodeGenerated) {
        if (sessionId !== loginSessionId) return;
        const imageFileUri = normalizeQrImageUri(event.data.image);
        loginState.qr = {
          code: event.data.code,
          imageFileUri,
        };
        sendLog('loginQr:qrGenerated', {
          codePrefix: String(event.data.code || '').slice(0, 8),
          imageLength: String(event.data.image || '').length,
        });
        send('qr:generated', loginState.qr);
      }
      if (event.type === LoginQRCallbackEventType.QRCodeScanned) {
        if (sessionId !== loginSessionId) return;
        loginState.scanned = true;
        send('qr:scanned', {
          displayName: event.data?.display_name || event.data?.name || '',
          avatar: event.data?.avatar || '',
        });
      }
      if (event.type === LoginQRCallbackEventType.GotLoginInfo) {
        if (sessionId !== loginSessionId) return;
        send('qr:credentials', {
          cookie: event.data?.cookie || [],
          imei: event.data?.imei || '',
          userAgent: event.data?.userAgent || USER_AGENT,
          language: 'vi',
        });
      }
      if (event.type === LoginQRCallbackEventType.QRCodeExpired) {
        if (sessionId !== loginSessionId) return;
        send('qr:expired');
      }
      if (event.type === LoginQRCallbackEventType.QRCodeDeclined) {
        if (sessionId !== loginSessionId) return;
        send('qr:declined');
      }
    },
  );

  if (sessionId !== loginSessionId) {
    api = null;
    sendLog('loginQr:cancelled', {sessionId});
    return;
  }
  loginState.loggedIn = true;
  sendLog('loginQr:success');
  send('login:success');
  await fetchGroups();
  startListener();
}

async function restoreZalo(credentials) {
  stopListener();
  sendLog('restore:start');
  if (!credentials?.cookie || !credentials?.imei || !credentials?.userAgent) {
    throw new Error('Thiếu phiên Zalo đã lưu.');
  }
  const zalo = createZaloClient();
  api = await zalo.login({
    cookie: credentials.cookie,
    imei: credentials.imei,
    userAgent: credentials.userAgent,
    language: credentials.language || 'vi',
  });
  loginState.loggedIn = true;
  send('login:success', {restored: true});
  await fetchGroups();
  startListener();
}

function unlinkZalo() {
  loginSessionId += 1;
  stopListener();
  api = null;
  loginState = {
    qr: null,
    scanned: false,
    loggedIn: false,
    groups: [],
  };
  send('zalo:unlinked');
}

async function fetchGroups() {
  if (!api) throw new Error('Chưa đăng nhập Zalo.');
  sendLog('groups:refresh:start');
  const groups = await api.getAllGroups();
  const gridVerMap = groups?.gridVerMap || {};
  const ids = Object.keys(gridVerMap);
  const info = ids.length > 0 ? await api.getGroupInfo(ids) : {};
  const map = info?.gridInfoMap || info || {};
  loginState.groups = ids.map(id => {
    const item = map[id] || {};
    return {
      id,
      title: item.name || item.groupName || id,
      avatarUrl: item.fullAvt || item.avt || item.avatar || '',
      memberCount: Number(item.totalMember || item.memberCount || 0),
      isWatching: false,
    };
  });
  sendLog('groups:refresh:done', {count: loginState.groups.length});
  send('groups:list', {groups: loginState.groups});
}

function startListener() {
  if (!api || listener) return;
  listener = api.listener;
  listener.on('connected', () => send('listen:connected'));
  listener.on('closed', (code, reason) => send('listen:closed', {code, reason}));
  listener.on('error', error => send('listen:error', serializeError(error)));
  listener.on('message', message => {
    const normalized = normalizeZaloMessage(message);
    sendLog('listen:message', {
      conversationId: normalized.conversationId,
      msgType: normalized.msgType,
      text: normalized.text.slice(0, 160),
    });
    send('message:new', normalized);
  });
  listener.on('old_messages', (messages, threadType) => {
    sendLog('listen:old_messages', {
      count: Array.isArray(messages) ? messages.length : 0,
      threadType,
    });
  });
  listener.on('undo', undo => {
    sendLog('listen:undo', {threadId: undo?.threadId || undo?.data?.idTo || ''});
  });
  listener.on('reaction', reaction => {
    sendLog('listen:reaction', {
      threadId: reaction?.threadId || reaction?.data?.idTo || '',
    });
  });
  listener.on('group_event', event => {
    sendLog('listen:group_event', {
      type: event?.type || '',
      threadId: event?.threadId || event?.groupId || '',
    });
  });
  listener.start({retryOnClose: true});
}

function stopListener() {
  try {
    listener?.stop?.();
  } catch (_) {}
  listener = null;
}

async function handleCommand(command) {
  const {id, type} = command;
  try {
    if (type === 'engine:ping') send('engine:ready', {userAgent: USER_AGENT});
    if (type === 'qr:generate') await loginQr();
    if (type === 'groups:refresh') await fetchGroups();
    if (type === 'zalo:restore') await restoreZalo(command.payload || {});
    if (type === 'zalo:unlink') unlinkZalo();
    if (type === 'listen:start') startListener();
    if (type === 'listen:stop') stopListener();
    if (type === 'message:reply') await replyToMessage(command.payload || {});
    send('command:ok', {id, type});
  } catch (error) {
    send('command:error', {
      id,
      type,
      messageId: command.payload?.messageId,
      error: serializeError(error),
    });
  }
}

rnBridge.channel.on('message', message => {
  try {
    const command = typeof message === 'string' ? JSON.parse(message) : message;
    handleCommand(command);
  } catch (error) {
    send('command:error', {error: serializeError(error)});
  }
});

process.on('uncaughtException', error => {
  send('engine:fatal', {error: serializeError(error)});
});

process.on('unhandledRejection', error => {
  send('engine:fatal', {error: serializeError(error)});
});

send('engine:ready', {userAgent: USER_AGENT});
