const String zaloInjectedScript = r'''
(function () {
  var bridgeVersion = 'indexeddb-groups-v2';
  if (window.__zautoBridgeInstalled && window.__zautoBridgeVersion === bridgeVersion) return;
  window.__zautoBridgeInstalled = true;
  window.__zautoBridgeVersion = bridgeVersion;

  function getText(node) {
    if (!node) return '';
    return (node.innerText || node.textContent || '').trim();
  }

  function getConversationTitle() {
    var heading = document.querySelector('header h1, header h2, [role="main"] h1, [role="main"] h2, .title, .name');
    return getText(heading) || document.title || 'Zalo Web';
  }

  function normalizeText(text) {
    return (text || '').replace(/\s+/g, ' ').trim();
  }

  function isNoiseText(text) {
    var lower = normalizeText(text).toLowerCase();
    if (!lower || lower.length < 2 || lower.length > 1200) return true;
    var blocked = [
      'đồng bộ ngay',
      'đồng bộ tin nhắn',
      'phân loại',
      'chưa có tin nhắn',
      'danh sách tin nhắn',
      'đang thông báo',
      'chưa đọc:',
      'cập nhật lúc',
      'my documents',
      'liên kết tài khoản',
      'mở trang đăng nhập',
      'tải lại'
    ];
    return blocked.some(function (part) {
      return lower.includes(part);
    });
  }

  function findMessageElement(node) {
    if (!(node instanceof HTMLElement)) return null;

    var current = node;
    while (current && current !== document.body) {
      var text = normalizeText(getText(current));
      var rect = current.getBoundingClientRect();
      if (
        text &&
        !isNoiseText(text) &&
        rect.width >= 80 &&
        rect.height >= 18 &&
        rect.height <= 240 &&
        rect.left >= window.innerWidth * 0.28 &&
        rect.right <= window.innerWidth - 8
      ) {
        return current;
      }
      current = current.parentElement;
    }

    return null;
  }

  function buildMessagePayload(node) {
    var messageNode = findMessageElement(node);
    if (!messageNode) return null;

    var conversationTitle = normalizeText(getConversationTitle());
    var messageText = normalizeText(getText(messageNode));
    if (!conversationTitle || !messageText) return null;
    if (conversationTitle.toLowerCase() === 'zalo web') return null;
    if (messageText === conversationTitle || isNoiseText(messageText)) return null;

    var rect = messageNode.getBoundingClientRect();
    return {
      conversationTitle: conversationTitle,
      messageText: messageText,
      timestamp: Date.now(),
      isOutgoing: rect.left > window.innerWidth * 0.58
    };
  }

  function emit(payload) {
    if (!window.flutter_inappwebview) return;
    window.flutter_inappwebview.callHandler('onZaloMessage', payload);
  }

  function emitQr(payload) {
    if (!window.flutter_inappwebview) return;
    window.flutter_inappwebview.callHandler('onZaloQr', payload);
  }

  function emitQrStatus(changeType, details) {
    if (!window.flutter_inappwebview) return;
    window.flutter_inappwebview.callHandler('onZaloQrStatusChange', {
      changeType: changeType,
      timestamp: Date.now(),
      status: readQrStatus(),
      scan: readScanStatus(),
      login: readLoginStatus(),
      details: details || {}
    });
  }

  function emitDataSync(payload) {
    if (!window.flutter_inappwebview) return;
    window.flutter_inappwebview.callHandler('onZaloDataSync', payload);
  }

  function toAbsoluteUrl(url) {
    try {
      return new URL(url, window.location.href).toString();
    } catch (_) {
      return url || '';
    }
  }

  function collectCandidatesDeep(selectors) {
    var results = [];
    var seen = new Set();

    function visit(root) {
      if (!root || !root.querySelectorAll) return;

      selectors.forEach(function (selector) {
        root.querySelectorAll(selector).forEach(function (node) {
          if (seen.has(node)) return;
          seen.add(node);
          results.push(node);
        });
      });

      root.querySelectorAll('*').forEach(function (node) {
        if (node && node.shadowRoot) {
          visit(node.shadowRoot);
        }
      });
    }

    visit(document);
    return results;
  }

  function findQrElement() {
    var selectors = [
      '.qr-container svg',
      '.qr-container img[src^="data:image"]',
      '.qr-container img',
      '.qr-container canvas',
      '.qrcode .qr-container svg',
      '.qrcode .qr-container img',
      'img[alt="QR"]',
      '.form-signin .qr-container svg',
      '.form-signin .qr-container img',
      'img[src^="data:image/png"]',
      'img[src*="base64"]',
      'canvas',
      'svg',
      'img[src*="qr"]',
      'img[alt*="QR"]',
      'img[alt*="qr"]'
    ];

    var bestNode = null;
    var bestScore = -1;

    for (var i = 0; i < selectors.length; i++) {
      var nodes = collectCandidatesDeep([selectors[i]]);
      for (var j = 0; j < nodes.length; j++) {
        var node = nodes[j];
        if (!(node instanceof HTMLElement) && !(node instanceof SVGElement)) continue;
        var rect = node.getBoundingClientRect();
        if (rect.width < 80 || rect.height < 80) continue;
        if (rect.width > window.innerWidth * 0.95) continue;

        var textScope = node.closest('section, div, article, main, body') || document.body;
        var scopeText = getText(textScope).toLowerCase();
        var score = Math.min(rect.width, rect.height);

        if (
          scopeText.includes('đăng nhập qua mã qr') ||
          scopeText.includes('dang nhap qua ma qr') ||
          scopeText.includes('qr')
        ) {
          score += 500;
        }

        if (
          node.tagName === 'CANVAS' ||
          node.tagName === 'SVG' ||
          node.tagName === 'IMG'
        ) {
          score += 120;
        }

        var distanceToCenter =
          Math.abs(rect.left + rect.width / 2 - window.innerWidth / 2) +
          Math.abs(rect.top + rect.height / 2 - window.innerHeight / 2);
        score -= distanceToCenter * 0.1;

        if (score > bestScore) {
          bestScore = score;
          bestNode = node;
        }
      }
    }

    return bestNode;
  }

  function readQrStatus() {
    var qrcodeDiv = document.querySelector('.qrcode');
    var hasDisabled = !!(qrcodeDiv && qrcodeDiv.classList.contains('disabled'));
    var expiredDiv = document.querySelector('.qrcode-expired');
    var expiredVisible = !!(
      expiredDiv && window.getComputedStyle(expiredDiv).display !== 'none'
    );
    var refreshButton =
      document.querySelector('.qrcode-expired .btn.btn--s') ||
      document.querySelector('.qrcode-expired .btn') ||
      document.querySelector('.btn.btn--s[tabindex="0"]');
    var qrNode = findQrElement();

    return {
      qrFound: !!qrNode,
      qrType: qrNode ? qrNode.tagName : null,
      isExpired: hasDisabled || expiredVisible,
      hasDisabled: hasDisabled,
      expiredVisible: expiredVisible,
      hasRefreshButton: !!refreshButton,
      refreshButtonText: refreshButton ? getText(refreshButton) : null,
      qrGuideText: document.querySelector('.qr-guide')
        ? getText(document.querySelector('.qr-guide'))
        : null
    };
  }

  function readScanStatus() {
    var qrcodeElement = document.querySelector('.qrcode');
    var avatarElement = document.querySelector('.avatar');
    var userInfo = null;

    if (avatarElement) {
      var avatarStyle = avatarElement.getAttribute('style') || '';
      var avatarMatch = avatarStyle.match(/url\(["']?([^"')]+)["']?\)/);
      var usernameElement = document.querySelector('.username');
      var messageElement = document.querySelector('.textAlign-center.otr-2');
      userInfo = {
        avatarUrl: avatarMatch ? avatarMatch[1] : null,
        username: usernameElement ? getText(usernameElement) : null,
        message: messageElement ? getText(messageElement) : null
      };
    }

    return {
      hasQRCode: qrcodeElement !== null,
      hasAvatar: avatarElement !== null,
      isScanned: qrcodeElement === null && avatarElement !== null,
      userInfo: userInfo
    };
  }

  function readLoginStatus() {
    var currentUrl = window.location.href;
    var hasChatContainer =
      document.querySelector('#app') !== null ||
      document.querySelector('.chat-container') !== null ||
      document.querySelector('[data-translate-inner="KEY_ZCHAT_CONVERSATION"]') !== null;

    return {
      currentUrl: currentUrl,
      isChatPage: currentUrl.indexOf('chat.zalo.me') >= 0,
      hasLoginElements: hasChatContainer,
      timestamp: Date.now()
    };
  }

  function firstString(obj, keys) {
    if (!obj || typeof obj !== 'object') return '';
    for (var i = 0; i < keys.length; i++) {
      var value = obj[keys[i]];
      if (value === null || value === undefined) continue;
      if (typeof value === 'string' && normalizeText(value)) {
        return normalizeText(value);
      }
      if (typeof value === 'number' && Number.isFinite(value)) {
        return String(value);
      }
    }
    return '';
  }

  function firstNumber(obj, keys) {
    if (!obj || typeof obj !== 'object') return 0;
    for (var i = 0; i < keys.length; i++) {
      var value = obj[keys[i]];
      if (typeof value === 'number' && Number.isFinite(value)) return value;
      if (typeof value === 'string' && /^\d+$/.test(value)) return Number(value);
    }
    return 0;
  }

  function timestampOf(obj) {
    var value = firstNumber(obj, [
      'timestamp',
      'ts',
      'time',
      'createdAt',
      'createTime',
      'lastMessageAt',
      'lastMsgTime',
      'updateTime'
    ]);
    if (!value) return Date.now();
    if (value < 10000000000) return value * 1000;
    return value;
  }

  function avatarOf(obj) {
    return firstString(obj, [
      'avatarUrl',
      'avatar',
      'avt',
      'photo',
      'picture',
      'thumbnail',
      'thumb',
      'url'
    ]);
  }

  function extractZaloData(root, sourceUrl) {
    var conversations = [];
    var messages = [];
    var seenConversations = new Set();
    var seenMessages = new Set();

    function addConversation(item, fallback) {
      var id = firstString(item, [
        'conversationId',
        'threadId',
        'groupId',
        'grid',
        'uid',
        'userId',
        'id'
      ]);
      var title = firstString(item, [
        'conversationTitle',
        'threadName',
        'groupName',
        'displayName',
        'dName',
        'name',
        'title',
        'label'
      ]) || fallback || '';
      var lastMessage = firstString(item, [
        'lastMessage',
        'lastMsg',
        'preview',
        'snippet',
        'message',
        'msg',
        'text',
        'content',
        'body',
        'desc'
      ]);
      var isGroupInfo =
        !!firstString(item, ['groupId', 'grid', 'groupName', 'groupAvatar']) ||
        String(sourceUrl || '').toLowerCase().includes('/api/group');

      if (!title || isNoiseText(title)) return;
      if (!lastMessage && !isGroupInfo) return;
      if (lastMessage && isNoiseText(lastMessage)) return;
      var key = (id || title) + '|' + (lastMessage || 'group-info');
      if (seenConversations.has(key)) return;
      seenConversations.add(key);

      conversations.push({
        id: id,
        title: title,
        avatarUrl: avatarOf(item),
        lastMessage: lastMessage || '',
        lastMessageAt: timestampOf(item),
        unreadCount: firstNumber(item, ['unreadCount', 'unread', 'nUnread', 'newMsgCount']),
        isNotifying: firstNumber(item, ['unreadCount', 'unread', 'nUnread', 'newMsgCount']) > 0,
        sourceUrl: sourceUrl
      });
    }

    function addMessage(item, fallbackTitle) {
      var text = firstString(item, [
        'messageText',
        'message',
        'msg',
        'text',
        'content',
        'body',
        'caption',
        'preview'
      ]);
      var title = firstString(item, [
        'conversationTitle',
        'threadName',
        'groupName',
        'displayName',
        'dName',
        'name',
        'title'
      ]) || fallbackTitle || getConversationTitle();
      var conversationId = firstString(item, [
        'conversationId',
        'threadId',
        'groupId',
        'grid',
        'uid',
        'userId',
        'id'
      ]);

      if (!title || !text || isNoiseText(title) || isNoiseText(text)) return;
      if (title === text) return;

      var timestamp = timestampOf(item);
      var key = (conversationId || title) + '|' + text + '|' + timestamp;
      if (seenMessages.has(key)) return;
      seenMessages.add(key);

      messages.push({
        conversationId: conversationId,
        conversationTitle: title,
        messageText: text,
        timestamp: timestamp,
        isOutgoing:
          item.isOutgoing === true ||
          item.fromMe === true ||
          item.own === true ||
          item.direction === 'out' ||
          item.type === 'out',
        sourceUrl: sourceUrl
      });
    }

    function walk(value, depth, inheritedTitle) {
      if (!value || depth > 7) return;

      if (Array.isArray(value)) {
        for (var i = 0; i < value.length && i < 200; i++) {
          walk(value[i], depth + 1, inheritedTitle);
        }
        return;
      }

      if (typeof value !== 'object') return;

      var title = firstString(value, [
        'conversationTitle',
        'threadName',
        'groupName',
        'displayName',
        'dName',
        'name',
        'title'
      ]) || inheritedTitle || '';
      var messageText = firstString(value, [
        'messageText',
        'message',
        'msg',
        'text',
        'content',
        'body',
        'caption',
        'preview',
        'lastMessage',
        'lastMsg'
      ]);

      if (title && messageText) {
        addConversation(value, title);
        addMessage(value, title);
      } else if (title && firstString(value, ['groupId', 'grid', 'groupName'])) {
        addConversation(value, title);
      }

      Object.keys(value).forEach(function (key) {
        var child = value[key];
        if (child && (Array.isArray(child) || typeof child === 'object')) {
          walk(child, depth + 1, title || inheritedTitle);
        }
      });
    }

    walk(root, 0, '');
    return {
      source: 'network',
      sourceUrl: sourceUrl,
      timestamp: Date.now(),
      conversations: conversations.slice(0, 120),
      messages: messages.slice(-200)
    };
  }

  function shouldInspectUrl(url) {
    if (!url) return false;
    var lower = String(url).toLowerCase();
    return lower.includes('zalo.me') || lower.includes('zalo');
  }

  function inspectNetworkJson(url, text) {
    if (!shouldInspectUrl(url) || !text || text.length > 3000000) return;
    var trimmed = String(text).trim();
    if (!trimmed || (trimmed[0] !== '{' && trimmed[0] !== '[')) return;

    try {
      var json = JSON.parse(trimmed);
      var data = extractZaloData(json, String(url || window.location.href));
      if (data.conversations.length === 0 && data.messages.length === 0) return;

      var fingerprint = JSON.stringify({
        url: data.sourceUrl,
        c: data.conversations.map(function (item) {
          return item.title + '|' + item.lastMessage;
        }).slice(0, 20),
        m: data.messages.map(function (item) {
          return item.conversationTitle + '|' + item.messageText;
        }).slice(-30)
      });
      if (window.__zautoLastDataFingerprint === fingerprint) return;
      window.__zautoLastDataFingerprint = fingerprint;
      emitDataSync(data);
    } catch (_) {}
  }

  function emitExtractedData(source, sourceUrl, extractedBatches) {
    var conversations = [];
    var messages = [];
    var seenConversations = new Set();
    var seenMessages = new Set();

    extractedBatches.forEach(function (batch) {
      (batch.conversations || []).forEach(function (item) {
        var key = (item.id || item.title || '') + '|' + (item.title || '');
        if (!key.trim() || seenConversations.has(key)) return;
        seenConversations.add(key);
        conversations.push(item);
      });
      (batch.messages || []).forEach(function (item) {
        var key =
          (item.conversationId || item.conversationTitle || '') +
          '|' +
          (item.messageText || '') +
          '|' +
          (item.timestamp || '');
        if (!key.trim() || seenMessages.has(key)) return;
        seenMessages.add(key);
        messages.push(item);
      });
    });

    if (conversations.length === 0 && messages.length === 0) return;
    emitDataSync({
      source: source,
      sourceUrl: sourceUrl,
      timestamp: Date.now(),
      conversations: conversations.slice(0, 1000),
      messages: messages.slice(-500)
    });
  }

  function openIndexedDb(name) {
    return new Promise(function (resolve) {
      try {
        var request = indexedDB.open(name);
        request.onerror = function () {
          resolve(null);
        };
        request.onsuccess = function () {
          resolve(request.result);
        };
        request.onblocked = function () {
          resolve(null);
        };
      } catch (_) {
        resolve(null);
      }
    });
  }

  function readStoreItems(db, storeName, limit) {
    return new Promise(function (resolve) {
      var items = [];
      try {
        var transaction = db.transaction(storeName, 'readonly');
        var store = transaction.objectStore(storeName);
        var request = store.openCursor();
        request.onerror = function () {
          resolve(items);
        };
        request.onsuccess = function (event) {
          var cursor = event.target.result;
          if (!cursor || items.length >= limit) {
            resolve(items);
            return;
          }
          try {
            items.push({
              key: cursor.key,
              value: cursor.value
            });
          } catch (_) {}
          cursor.continue();
        };
      } catch (_) {
        resolve(items);
      }
    });
  }

  function looksLikeUsefulStore(name) {
    var lower = String(name || '').toLowerCase();
    return (
      lower.includes('group') ||
      lower.includes('conv') ||
      lower.includes('conversation') ||
      lower.includes('thread') ||
      lower.includes('chat') ||
      lower.includes('msg') ||
      lower.includes('friend') ||
      lower.includes('recent') ||
      lower.includes('pin') ||
      lower.includes('contact') ||
      lower.includes('user') ||
      lower.includes('data')
    );
  }

  async function scanIndexedDbForZaloData() {
    if (!window.indexedDB || !indexedDB.databases) {
      try { console.log('zauto indexeddb unavailable'); } catch (_) {}
      return;
    }
    if (window.__zautoIndexedDbScanRunning) return;
    window.__zautoIndexedDbScanRunning = true;
    try {
      var databases = await indexedDB.databases();
      try { console.log('zauto indexeddb databases=' + databases.length); } catch (_) {}
      var uidHint = '';
      try {
        var uidMatch = JSON.stringify(databases).match(/(?:zdb|r_db|msginfo|sync|media)_([0-9]+)/);
        uidHint = uidMatch ? uidMatch[1] : '';
      } catch (_) {}

      var batches = [];
      var scannedStores = 0;
      var scannedRows = 0;
      for (var i = 0; i < databases.length; i++) {
        var dbName = databases[i] && databases[i].name;
        if (!dbName || !/zdb|r_db|msginfo|sync|zlocalstorage|zsecure|trust|media/i.test(dbName)) {
          continue;
        }

        var db = await openIndexedDb(dbName);
        if (!db) continue;
        var storeNames = Array.prototype.slice.call(db.objectStoreNames || []);
        for (var s = 0; s < storeNames.length; s++) {
          var storeName = storeNames[s];
          if (!looksLikeUsefulStore(storeName) && storeNames.length > 8) continue;
          var rows = await readStoreItems(db, storeName, 1200);
          scannedStores++;
          scannedRows += rows.length;
          if (!rows.length) continue;
          var sourceUrl = 'indexeddb://' + dbName + '/' + storeName;
          var extracted = extractZaloData(
            {
              rows: rows,
              dbName: dbName,
              storeName: storeName,
              uidHint: uidHint
            },
            sourceUrl
          );
          if (extracted.conversations.length || extracted.messages.length) {
            try {
              console.log(
                'zauto indexeddb extracted ' +
                  extracted.conversations.length +
                  ' conversations, ' +
                  extracted.messages.length +
                  ' messages from ' +
                  sourceUrl
              );
            } catch (_) {}
            batches.push(extracted);
          }
        }
        try {
          db.close();
        } catch (_) {}
      }
      try {
        console.log(
          'zauto indexeddb scanned stores=' +
            scannedStores +
            ' rows=' +
            scannedRows +
            ' batches=' +
            batches.length
        );
      } catch (_) {}
      emitExtractedData('indexeddb', 'indexeddb://zalo', batches);
    } catch (_) {
    } finally {
      window.__zautoIndexedDbScanRunning = false;
    }
  }

  function installNetworkObserver() {
    if (window.__zautoNetworkObserverInstalled) return;
    window.__zautoNetworkObserverInstalled = true;

    var originalFetch = window.fetch;
    if (typeof originalFetch === 'function') {
      window.fetch = function () {
        var requestUrl = '';
        try {
          requestUrl = arguments[0] && arguments[0].url ? arguments[0].url : String(arguments[0]);
        } catch (_) {}

        return originalFetch.apply(this, arguments).then(function (response) {
          try {
            if (shouldInspectUrl(requestUrl)) {
              response.clone().text().then(function (text) {
                inspectNetworkJson(requestUrl || response.url, text);
              }).catch(function () {});
            }
          } catch (_) {}
          return response;
        });
      };
    }

    var originalOpen = XMLHttpRequest.prototype.open;
    var originalSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (method, url) {
      this.__zautoUrl = url;
      return originalOpen.apply(this, arguments);
    };
    XMLHttpRequest.prototype.send = function () {
      this.addEventListener('loadend', function () {
        try {
          var contentType = this.getResponseHeader('content-type') || '';
          if (
            shouldInspectUrl(this.__zautoUrl || this.responseURL) &&
            (contentType.includes('json') || typeof this.responseText === 'string')
          ) {
            inspectNetworkJson(this.__zautoUrl || this.responseURL, this.responseText);
          }
        } catch (_) {}
      });
      return originalSend.apply(this, arguments);
    };
  }

  function cloneQrNode(node) {
    if (!node) return null;

    if (node instanceof HTMLCanvasElement) {
      var imgFromCanvas = document.createElement('img');
      imgFromCanvas.src = node.toDataURL('image/png');
      imgFromCanvas.style.width = '100%';
      imgFromCanvas.style.height = 'auto';
      imgFromCanvas.style.display = 'block';
      return imgFromCanvas;
    }

    if (node instanceof SVGElement) {
      var svgClone = node.cloneNode(true);
      svgClone.style.width = '100%';
      svgClone.style.height = 'auto';
      svgClone.style.display = 'block';
      return svgClone;
    }

    if (node instanceof HTMLImageElement) {
      var imageClone = node.cloneNode(true);
      imageClone.style.width = '100%';
      imageClone.style.height = 'auto';
      imageClone.style.display = 'block';
      return imageClone;
    }

    return node.cloneNode(true);
  }

  function renderQrOverlay(node) {
    if (!node) return;

    var overlay = document.getElementById('__zauto_qr_overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = '__zauto_qr_overlay';
      overlay.style.position = 'fixed';
      overlay.style.inset = '0';
      overlay.style.zIndex = '2147483647';
      overlay.style.background = '#ffffff';
      overlay.style.display = 'flex';
      overlay.style.alignItems = 'center';
      overlay.style.justifyContent = 'center';
      overlay.style.padding = '24px';
      overlay.style.boxSizing = 'border-box';
      document.body.appendChild(overlay);
    }

    overlay.innerHTML = '';

    var card = document.createElement('div');
    card.style.width = 'min(84vw, 430px)';
    card.style.aspectRatio = '1 / 1';
    card.style.background = '#ffffff';
    card.style.borderRadius = '28px';
    card.style.boxShadow = '0 10px 30px rgba(0, 0, 0, 0.12)';
    card.style.padding = '20px';
    card.style.boxSizing = 'border-box';
    card.style.display = 'flex';
    card.style.alignItems = 'center';
    card.style.justifyContent = 'center';

    var clone = cloneQrNode(node);
    if (clone) {
      card.appendChild(clone);
    }

    overlay.appendChild(card);
  }

  function readQrPayload() {
    var node = findQrElement();
    if (!node) return null;

    var rect = node.getBoundingClientRect();
    var payload = {
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      timestamp: Date.now(),
      pageUrl: window.location.href
    };

    if (node instanceof HTMLCanvasElement) {
      try {
        payload.qrDataUrl = node.toDataURL('image/png');
        payload.sourceType = 'canvas';
        return payload;
      } catch (_) {}
    }

    if (node instanceof HTMLImageElement) {
      payload.qrImageUrl = toAbsoluteUrl(node.currentSrc || node.src || '');
      payload.sourceType = 'img';
      return payload;
    }

    if (node instanceof SVGElement) {
      try {
        payload.qrDataUrl =
          'data:image/svg+xml;base64,' +
          btoa(unescape(encodeURIComponent(node.outerHTML)));
        payload.sourceType = 'svg';
        return payload;
      } catch (_) {}
    }

    return null;
  }

  function emitQrIfFound() {
    var payload = readQrPayload();
    emitQrStatus('qr_check', { hasPayload: !!payload });
    if (!payload) return;

    var node = findQrElement();
    renderQrOverlay(node);

    payload.status = readQrStatus();
    payload.scan = readScanStatus();
    payload.login = readLoginStatus();

    var fingerprint =
      (payload.qrDataUrl || payload.qrImageUrl || '') +
      '|' +
      payload.width +
      'x' +
      payload.height;
    if (window.__zautoLastQrFingerprint === fingerprint) return;
    window.__zautoLastQrFingerprint = fingerprint;

    emitQr(payload);
    emitQrStatus('qr_image_changed', {
      sourceType: payload.sourceType,
      width: payload.width,
      height: payload.height
    });
  }

  window.__zautoRefreshQr = function () {
    var refreshButton =
      document.querySelector('.qrcode-expired .btn.btn--s') ||
      document.querySelector('.qrcode-expired .btn') ||
      document.querySelector('.btn.btn--s[tabindex="0"]');
    if (!refreshButton) return false;
    refreshButton.click();
    emitQrStatus('refresh_clicked', {});
    setTimeout(emitQrIfFound, 800);
    setTimeout(emitQrIfFound, 1800);
    return true;
  };

  function shouldHandleNode(node) {
    if (!node || !node.isConnected) return false;
    return buildMessagePayload(node) != null;
  }

  window.__zautoRefreshData = function () {
    try {
      [
        '/api/group/getlg/v4?zpw_ver=665&zpw_type=30',
        '/api/group/getmg-v2?zpw_ver=665&zpw_type=30',
        '/api/social/profile/me-v2?zpw_ver=665&zpw_type=30'
      ].forEach(function (url) {
        try {
          fetch(url, {
            method: 'GET',
            credentials: 'include',
            headers: {
              Accept: 'application/json, text/plain, */*',
              'X-Requested-With': 'XMLHttpRequest'
            }
          })
            .then(function (response) {
              return response
                .clone()
                .text()
                .then(function (text) {
                  inspectNetworkJson(url, text);
                });
            })
            .catch(function () {});
        } catch (_) {}
      });
    } catch (_) {}

    try {
      scanIndexedDbForZaloData();
    } catch (_) {}

    try {
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange'));
      var searchInput =
        document.querySelector('input[placeholder*="Tìm"]') ||
        document.querySelector('input[placeholder*="Search"]');
      if (searchInput) {
        searchInput.dispatchEvent(new Event('focus', { bubbles: true }));
        searchInput.dispatchEvent(new Event('input', { bubbles: true }));
      }
    } catch (_) {}
    return true;
  };

  installNetworkObserver();

  var observer = new MutationObserver(function (mutations) {
    mutations.forEach(function (mutation) {
      mutation.addedNodes.forEach(function (node) {
        if (!(node instanceof HTMLElement)) return;
        if (!shouldHandleNode(node)) return;
        var payload = buildMessagePayload(node);
        if (!payload) return;
        emit(payload);
      });
    });

    emitQrIfFound();
    emitQrStatus('dom_changed', {});
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

  emitQrIfFound();
  setTimeout(emitQrIfFound, 500);
  setTimeout(emitQrIfFound, 1500);
  setInterval(function () {
    var status = readQrStatus();
    var scan = readScanStatus();
    var login = readLoginStatus();
    var fingerprint = JSON.stringify({
      expired: status.isExpired,
      found: status.qrFound,
      scanned: scan.isScanned,
      loggedIn: login.isChatPage || login.hasLoginElements
    });
    if (window.__zautoLastQrStatusFingerprint !== fingerprint) {
      window.__zautoLastQrStatusFingerprint = fingerprint;
      emitQrStatus('status_changed', {});
    }
  }, 1000);
  setInterval(emitQrIfFound, 3000);
})();
''';
