import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Animated,
  Easing,
  FlatList,
  Image,
  Modal,
  NativeEventEmitter,
  NativeModules,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import nodejs from 'nodejs-mobile-react-native';
import QRCode from 'react-native-qrcode-svg';
import Svg, {Circle, Path, Rect} from 'react-native-svg';
import {API_BASE_URL} from './src/apiConfig';

type Tab = 'watch' | 'messages' | 'settings' | 'notifications' | 'account';
type MessagesSubTab = 'all' | 'watching' | 'history';

type RideHistoryPage = {
  items: ZaloMessage[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type ZaloGroup = {
  id: string;
  title: string;
  avatarUrl: string;
  memberCount: number;
  isWatching: boolean;
};

type ZaloMessage = {
  id: string;
  conversationId: string;
  conversationTitle: string;
  senderId?: string;
  senderName?: string;
  msgType?: string;
  text: string;
  createdAt: number;
  quoteData?: Record<string, unknown>;
};

type EngineEvent = {
  type: string;
  payload?: Record<string, unknown>;
};

type AuthUser = {
  id: string;
  phone: string;
  fullName: string;
  subscriptionStatus: string;
  subscriptionExpiresAt: string;
};

type AuthSession = {
  accessToken: string;
  user: AuthUser;
};

type NotificationSoundType = 'default' | 'beep' | 'silent' | 'custom';

type StoredSettings = {
  replyTemplate: string;
  includeKeywords: string;
  excludeKeywords: string;
  notifyOnRide: boolean;
  playRideSound: boolean;
  notificationSoundType: NotificationSoundType;
  notificationSoundName: string;
  dedupeNotifications: boolean;
  showImagePreview: boolean;
  showVoiceMessage: boolean;
  filterNotifications: boolean;
  notificationDuration?: number;
  autoSkipSeconds: number;
  notificationFontSize: number;
  tapToQuickReceive: boolean;
  swipeToReply: boolean;
  buttonPosition: 'Bên trái' | 'Bên phải';
  autoAccept: boolean;
};

type BackendSettings = Partial<
  Omit<StoredSettings, 'includeKeywords' | 'excludeKeywords'>
> & {
  includeKeywords?: string[] | string;
  excludeKeywords?: string[] | string;
};

type NotificationBridge = {
  requestPermission: () => Promise<boolean>;
  pickNotificationSound?: () => Promise<{
    fileName: string;
    label?: string;
  }>;
  show: (
    title: string,
    body: string,
    sound: boolean,
    delay: number,
    soundType: NotificationSoundType,
    soundName: string,
  ) => Promise<boolean>;
  showRide: (
    title: string,
    body: string,
    sound: boolean,
    delay: number,
    messageId: string,
    conversationId: string,
    soundType: NotificationSoundType,
    soundName: string,
  ) => Promise<boolean>;
  speak: (text: string, rate: number) => Promise<boolean>;
  setString: (key: string, value: string) => Promise<boolean>;
  getString: (key: string) => Promise<string | null>;
  remove: (key: string) => Promise<boolean>;
};

const {CanhMeNotifications} = NativeModules as {
  CanhMeNotifications?: NotificationBridge;
};

const SPLASH_MIN_DURATION_MS = 1800;
const APP_TAGLINE = 'Phản hồi nhanh - nhận cuốc dễ dàng';
const QR_EXPIRES_IN_SECONDS = 120;
const QR_MIN_REFRESH_SECONDS = 10;
const ATMOSPHERE_DOTS = [
  {left: '8%', top: '16%', size: 5, opacity: 0.14},
  {left: '19%', top: '76%', size: 3, opacity: 0.12},
  {left: '28%', top: '28%', size: 4, opacity: 0.1},
  {left: '39%', top: '88%', size: 6, opacity: 0.09},
  {left: '54%', top: '19%', size: 3, opacity: 0.13},
  {left: '68%', top: '70%', size: 4, opacity: 0.11},
  {left: '79%', top: '34%', size: 6, opacity: 0.08},
  {left: '91%', top: '83%', size: 3, opacity: 0.12},
] as const;
const STORAGE_KEYS = {
  auth: 'canh_me.auth_session',
  settings: 'canh_me.settings',
  watchingIds: 'canh_me.watching_ids',
  zaloCredentials: 'canh_me.zalo_credentials',
};

let commandSeq = 0;

function sendCommand(type: string, payload: Record<string, unknown> = {}) {
  commandSeq += 1;
  nodejs.channel.send(JSON.stringify({id: commandSeq, type, payload}));
}

function splitKeywords(raw: string) {
  return raw
    .split(',')
    .map(item => item.trim().toLowerCase())
    .filter(Boolean);
}

function isRideMessage(
  text: string,
  includeKeywords: string[],
  excludeKeywords: string[],
) {
  const normalized = text.toLowerCase();
  const matchesInclude =
    includeKeywords.length === 0 ||
    includeKeywords.some(keyword => normalized.includes(keyword));
  const matchesExclude = excludeKeywords.some(keyword =>
    normalized.includes(keyword),
  );
  return matchesInclude && !matchesExclude;
}

function isSubscriptionExpired(user: AuthUser) {
  return (
    user.subscriptionStatus === 'expired' ||
    new Date(user.subscriptionExpiresAt).getTime() <= Date.now()
  );
}

function getTabTitle(tab: Tab) {
  const titles: Record<Tab, string> = {
    watch: 'Canh me',
    messages: 'Tin nhắn',
    settings: 'Cài đặt',
    notifications: 'Thông báo',
    account: 'Tài khoản',
  };
  return titles[tab];
}

async function saveJson(key: string, value: unknown) {
  if (!CanhMeNotifications) return;
  await CanhMeNotifications.setString(key, JSON.stringify(value));
}

async function loadJson<T>(key: string): Promise<T | null> {
  if (!CanhMeNotifications) return null;
  const raw = await CanhMeNotifications.getString(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

async function removeStored(key: string) {
  if (!CanhMeNotifications) return;
  await CanhMeNotifications.remove(key);
}

function App() {
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [storageLoaded, setStorageLoaded] = useState(false);
  const [zaloRestoreRequested, setZaloRestoreRequested] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authPhone, setAuthPhone] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authFullName, setAuthFullName] = useState('');
  const [authStatus, setAuthStatus] = useState('');
  const [settingsSyncStatus, setSettingsSyncStatus] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [tab, setTab] = useState<Tab>('watch');
  const [engineReady, setEngineReady] = useState(false);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [qrImageUri, setQrImageUri] = useState<string | null>(null);
  const [qrExpiresAt, setQrExpiresAt] = useState<number | null>(null);
  const [qrGeneratedAt, setQrGeneratedAt] = useState<number | null>(null);
  const [qrStatus, setQrStatus] = useState('Chưa liên kết Zalo.');
  const [linked, setLinked] = useState(false);
  const [groups, setGroups] = useState<ZaloGroup[]>([]);
  const [messages, setMessages] = useState<ZaloMessage[]>([]);
  const [rideHistory, setRideHistory] = useState<ZaloMessage[]>([]);
  const [rideHistoryPage, setRideHistoryPage] = useState(1);
  const [rideHistoryTotalPages, setRideHistoryTotalPages] = useState(1);
  const [rideHistoryTotal, setRideHistoryTotal] = useState(0);
  const [rideHistoryLoading, setRideHistoryLoading] = useState(false);
  const [handledMessageIds, setHandledMessageIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [pendingReplyIds, setPendingReplyIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [autoSkipDeadlines, setAutoSkipDeadlines] = useState<
    Record<string, number>
  >({});
  const [replyTemplate, setReplyTemplate] = useState('Em nhận cuốc ạ');
  const [includeKeywords, setIncludeKeywords] = useState(
    'cuốc, đón, trả, đi, sân bay, bến xe, km, 250k, 300k, kcn, bệnh viện, bv',
  );
  const [excludeKeywords, setExcludeKeywords] = useState(
    'hủy, huỷ, đã nhận, full, xong',
  );
  const [messageSearch, setMessageSearch] = useState('');
  const [messagesSubTab, setMessagesSubTab] = useState<MessagesSubTab>('all');
  const [notifyOnRide, setNotifyOnRide] = useState(true);
  const [playRideSound, setPlayRideSound] = useState(true);
  const [notificationSoundType, setNotificationSoundType] =
    useState<NotificationSoundType>('default');
  const [notificationSoundName, setNotificationSoundName] = useState('');
  const [soundSelectVisible, setSoundSelectVisible] = useState(false);
  const [dedupeNotifications, setDedupeNotifications] = useState(true);
  const [showImagePreview, setShowImagePreview] = useState(true);
  const [showVoiceMessage, setShowVoiceMessage] = useState(true);
  const [filterNotifications, setFilterNotifications] = useState(true);
  const [autoSkipSeconds, setAutoSkipSeconds] = useState(30);
  const [notificationFontSize, setNotificationFontSize] = useState(12);
  const [tapToQuickReceive, setTapToQuickReceive] = useState(false);
  const [swipeToReply, setSwipeToReply] = useState(false);
  const [buttonPosition, setButtonPosition] = useState<'Bên trái' | 'Bên phải'>(
    'Bên trái',
  );
  const [autoAccept, setAutoAccept] = useState(false);
  const [zaloCredentials, setZaloCredentials] = useState<Record<
    string,
    unknown
  > | null>(null);
  const watchingIdsRef = useRef<Set<string>>(new Set());
  const notifiedMessageIdsRef = useRef<Set<string>>(new Set());
  const autoSkipTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>(
    {},
  );
  const messagesRef = useRef<ZaloMessage[]>([]);
  const replyTemplateRef = useRef(replyTemplate);
  const syncedSettingsTokenRef = useRef<string | null>(null);
  const lastServerSettingsJsonRef = useRef('');
  const lastSavedSettingsJsonRef = useRef('');
  const settingsSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const canUseApp = Boolean(
    authSession && !isSubscriptionExpired(authSession.user),
  );

  const currentSettings = useMemo<StoredSettings>(
    () => ({
      replyTemplate,
      includeKeywords,
      excludeKeywords,
      notifyOnRide,
      playRideSound,
      notificationSoundType,
      notificationSoundName,
      dedupeNotifications,
      showImagePreview,
      showVoiceMessage,
      filterNotifications,
      autoSkipSeconds,
      notificationFontSize,
      tapToQuickReceive,
      swipeToReply,
      buttonPosition,
      autoAccept,
    }),
    [
      replyTemplate,
      includeKeywords,
      excludeKeywords,
      notifyOnRide,
      playRideSound,
      notificationSoundType,
      notificationSoundName,
      dedupeNotifications,
      showImagePreview,
      showVoiceMessage,
      filterNotifications,
      autoSkipSeconds,
      notificationFontSize,
      tapToQuickReceive,
      swipeToReply,
      buttonPosition,
      autoAccept,
    ],
  );

  useEffect(() => {
    let mounted = true;
    const minimumSplash = new Promise<void>(resolve =>
      setTimeout(() => resolve(), SPLASH_MIN_DURATION_MS),
    );
    Promise.all([
      Promise.all([
        loadJson<AuthSession>(STORAGE_KEYS.auth),
        loadJson<StoredSettings>(STORAGE_KEYS.settings),
        loadJson<string[]>(STORAGE_KEYS.watchingIds),
        loadJson<Record<string, unknown>>(STORAGE_KEYS.zaloCredentials),
      ]),
      minimumSplash,
    ])
      .then(([[storedAuth, storedSettings, storedWatchingIds, storedZalo]]) => {
        return [
          storedAuth,
          storedSettings,
          storedWatchingIds,
          storedZalo,
        ] as const;
      })
      .then(([storedAuth, storedSettings, storedWatchingIds, storedZalo]) => {
        if (!mounted) return;
        if (storedAuth) setAuthSession(storedAuth);
        if (storedSettings) {
          setReplyTemplate(storedSettings.replyTemplate ?? replyTemplate);
          setIncludeKeywords(storedSettings.includeKeywords ?? includeKeywords);
          setExcludeKeywords(storedSettings.excludeKeywords ?? excludeKeywords);
          setNotifyOnRide(storedSettings.notifyOnRide ?? notifyOnRide);
          setPlayRideSound(storedSettings.playRideSound ?? playRideSound);
          setNotificationSoundType(
            normalizeNotificationSoundType(
              storedSettings.notificationSoundType,
              notificationSoundType,
            ),
          );
          setNotificationSoundName(
            storedSettings.notificationSoundName ?? notificationSoundName,
          );
          setDedupeNotifications(
            storedSettings.dedupeNotifications ?? dedupeNotifications,
          );
          setShowImagePreview(
            storedSettings.showImagePreview ?? showImagePreview,
          );
          setShowVoiceMessage(
            storedSettings.showVoiceMessage ?? showVoiceMessage,
          );
          setFilterNotifications(
            storedSettings.filterNotifications ?? filterNotifications,
          );
          setAutoSkipSeconds(
            storedSettings.autoSkipSeconds ??
              storedSettings.notificationDuration ??
              autoSkipSeconds,
          );
          setNotificationFontSize(
            storedSettings.notificationFontSize ?? notificationFontSize,
          );
          setTapToQuickReceive(
            storedSettings.tapToQuickReceive ?? tapToQuickReceive,
          );
          setSwipeToReply(storedSettings.swipeToReply ?? swipeToReply);
          setButtonPosition(storedSettings.buttonPosition ?? buttonPosition);
          setAutoAccept(storedSettings.autoAccept ?? autoAccept);
        }
        if (storedWatchingIds) {
          watchingIdsRef.current = new Set(storedWatchingIds);
        }
        if (storedZalo) {
          setZaloCredentials(storedZalo);
          setLinked(true);
        }
      })
      .finally(() => {
        if (mounted) setStorageLoaded(true);
      });
    return () => {
      mounted = false;
    };
    // Hydration should only run once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!storageLoaded || !authSession) return;
    saveJson(STORAGE_KEYS.auth, authSession).catch(() => {});
  }, [authSession, storageLoaded]);

  useEffect(() => {
    if (!storageLoaded || !authSession) return;
    if (syncedSettingsTokenRef.current === authSession.accessToken) return;
    syncedSettingsTokenRef.current = authSession.accessToken;
    syncSettingsFromBackend(authSession.accessToken).catch(error => {
      setAuthStatus(String(error instanceof Error ? error.message : error));
    });
    // Settings sync should run once per auth token.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authSession, storageLoaded]);

  useEffect(() => {
    if (!storageLoaded) return;
    saveJson(STORAGE_KEYS.settings, currentSettings).catch(() => {});
  }, [currentSettings, storageLoaded]);

  useEffect(() => {
    if (!storageLoaded || !authSession) return;
    const payload = buildBackendSettingsPayload(currentSettings);
    const payloadJson = JSON.stringify(payload);
    if (
      payloadJson === lastServerSettingsJsonRef.current ||
      payloadJson === lastSavedSettingsJsonRef.current
    ) {
      return;
    }
    if (settingsSaveTimerRef.current) {
      clearTimeout(settingsSaveTimerRef.current);
    }
    setSettingsSyncStatus('Đang lưu cài đặt...');
    settingsSaveTimerRef.current = setTimeout(() => {
      saveSettingsToBackend(authSession.accessToken, payload, payloadJson).catch(
        error => {
          setSettingsSyncStatus(
            String(error instanceof Error ? error.message : error),
          );
        },
      );
    }, 800);
    return () => {
      if (settingsSaveTimerRef.current) {
        clearTimeout(settingsSaveTimerRef.current);
      }
    };
    // Autosave should react to settings/auth/storage changes only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authSession, currentSettings, storageLoaded]);

  useEffect(() => {
    if (!canUseApp) return;
    nodejs.start('main.js');
    const sub = nodejs.channel.addListener('message', raw => {
      const event: EngineEvent =
        typeof raw === 'string' ? JSON.parse(raw) : raw;
      handleEngineEvent(event);
    });
    return () => sub.remove();
    // Node channel is intentionally subscribed once on app start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canUseApp]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    if (!authSession || tab !== 'messages' || messagesSubTab !== 'history') {
      return;
    }
    loadRideHistory(rideHistoryPage);
    // Reload only when opening history or changing page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authSession, messagesSubTab, rideHistoryPage, tab]);

  useEffect(() => {
    if (linked || engineReady || !(tab === 'watch' || tab === 'messages')) {
      return;
    }
    const timer = setTimeout(() => sendCommand('engine:ping'), 600);
    return () => clearTimeout(timer);
  }, [engineReady, linked, tab]);

  useEffect(() => {
    replyTemplateRef.current = replyTemplate;
  }, [replyTemplate]);

  useEffect(() => {
    if (!CanhMeNotifications) return;
    const emitter = new NativeEventEmitter(
      CanhMeNotifications as unknown as NonNullable<
        ConstructorParameters<typeof NativeEventEmitter>[0]
      >,
    );
    const sub = emitter.addListener(
      'notificationAction',
      (event: {action?: string; messageId?: string}) => {
        const message = messagesRef.current.find(
          item => item.id === event.messageId,
        );
        if (!message) return;
        if (event.action === 'accept') {
          markMessageHandled(message, 'take');
        }
        if (event.action === 'skip') {
          markMessageHandled(message, 'skip');
        }
      },
    );
    return () => sub.remove();
    // Native notification action listener is intentionally subscribed once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleEngineEvent(event: EngineEvent) {
    const payload = event.payload || {};
    if (event.type === 'engine:ready') {
      setEngineReady(true);
      setQrStatus('Zalo engine đã sẵn sàng.');
    }
    if (event.type === 'qr:status') {
      setQrStatus(String(payload.message || 'Đang tạo QR...'));
    }
    if (event.type === 'qr:generated') {
      setQrCode(String(payload.code || ''));
      setQrImageUri(String(payload.imageFileUri || ''));
      const generatedAt = Date.now();
      setQrGeneratedAt(generatedAt);
      setQrExpiresAt(generatedAt + QR_EXPIRES_IN_SECONDS * 1000);
      setQrStatus('Quét QR bằng Zalo để liên kết.');
    }
    if (event.type === 'qr:scanned') {
      setQrStatus('Đã quét QR. Hãy xác nhận đăng nhập trên Zalo.');
    }
    if (event.type === 'qr:credentials') {
      setZaloCredentials(payload);
      saveJson(STORAGE_KEYS.zaloCredentials, payload).catch(() => {});
    }
    if (event.type === 'login:success') {
      setLinked(true);
      setQrCode(null);
      setQrImageUri(null);
      setQrExpiresAt(null);
      setQrGeneratedAt(null);
      setQrStatus('Đăng nhập Zalo thành công. Đang lấy danh sách nhóm...');
      setTab('messages');
    }
    if (event.type === 'zalo:unlinked') {
      resetZaloLinkState('Đã hủy liên kết Zalo. Bấm Liên kết ngay để lấy QR mới.');
      setEngineReady(true);
      setTab('watch');
    }
    if (event.type === 'groups:list') {
      const nextGroups = ((payload.groups as ZaloGroup[]) || []).map(item => ({
        ...item,
        isWatching: watchingIdsRef.current.has(item.id),
      }));
      setGroups(nextGroups);
      setQrStatus(`Đã lấy ${nextGroups.length} nhóm Zalo.`);
    }
    if (event.type === 'listen:error') {
      console.warn('Zalo listen error', payload.error);
    }
    if (event.type === 'engine:log') {
      console.log('Zalo engine', payload);
    }
    if (event.type === 'engine:fatal') {
      const error = payload.error as {message?: string} | undefined;
      setQrStatus(error?.message || 'Zalo engine fatal.');
    }
    if (event.type === 'message:new') {
      const message = payload as unknown as ZaloMessage;
      setMessages(current => [message, ...current].slice(0, 300));
    }
    if (event.type === 'reply:sent') {
      const messageId = String(payload.messageId || '');
      clearAutoSkipTimer(messageId);
      setPendingReplyIds(current => {
        const next = new Set(current);
        next.delete(messageId);
        return next;
      });
      setHandledMessageIds(current => {
        const next = new Set(current);
        next.add(messageId);
        return next;
      });
      setQrStatus('Đã gửi trả lời nhận cuốc.');
    }
    if (event.type === 'command:error') {
      const error = payload.error as {message?: string} | undefined;
      setQrStatus(error?.message || 'Zalo engine lỗi.');
      if (payload.type === 'zalo:restore') {
        setLinked(false);
        setZaloCredentials(null);
        setZaloRestoreRequested(false);
        removeStored(STORAGE_KEYS.zaloCredentials).catch(() => {});
      }
      if (payload.type === 'message:reply') {
        const messageId = String(payload.messageId || '');
        setPendingReplyIds(current => {
          const next = new Set(current);
          next.delete(messageId);
          return next;
        });
      }
    }
  }

  function resetZaloLinkState(status: string) {
    setLinked(false);
    setQrCode(null);
    setQrImageUri(null);
    setQrExpiresAt(null);
    setQrGeneratedAt(null);
    setGroups([]);
    setMessages([]);
    setRideHistory([]);
    setZaloCredentials(null);
    setZaloRestoreRequested(false);
    setHandledMessageIds(new Set());
    setPendingReplyIds(new Set());
    setAutoSkipDeadlines({});
    Object.values(autoSkipTimersRef.current).forEach(timer => clearTimeout(timer));
    autoSkipTimersRef.current = {};
    watchingIdsRef.current = new Set();
    notifiedMessageIdsRef.current = new Set();
    removeStored(STORAGE_KEYS.zaloCredentials).catch(() => {});
    removeStored(STORAGE_KEYS.watchingIds).catch(() => {});
    setQrStatus(status);
  }

  function startLogin() {
    if (!engineReady) {
      sendCommand('engine:ping');
      setQrStatus('Đang đánh thức Zalo engine...');
      return;
    }
    setQrCode(null);
    setQrImageUri(null);
    setQrExpiresAt(null);
    setQrGeneratedAt(null);
    setLinked(false);
    setQrStatus('Đang tạo QR mới...');
    sendCommand('qr:generate');
  }

  function refreshGroups() {
    sendCommand('groups:refresh');
  }

  function toggleWatching(group: ZaloGroup, value: boolean) {
    const next = new Set(watchingIdsRef.current);
    if (value) {
      next.add(group.id);
    } else {
      next.delete(group.id);
    }
    watchingIdsRef.current = next;
    saveJson(STORAGE_KEYS.watchingIds, Array.from(next)).catch(() => {});
    setGroups(current =>
      current.map(item =>
        item.id === group.id ? {...item, isWatching: value} : item,
      ),
    );
  }

  const watchedGroups = useMemo(
    () => groups.filter(item => item.isWatching),
    [groups],
  );

  const watchedIds = useMemo(
    () => new Set(watchedGroups.map(item => item.id)),
    [watchedGroups],
  );

  const includeKeywordList = useMemo(
    () => splitKeywords(includeKeywords),
    [includeKeywords],
  );
  const excludeKeywordList = useMemo(
    () => splitKeywords(excludeKeywords),
    [excludeKeywords],
  );

  const watchFeed = useMemo(
    () =>
      messages.filter(
        item =>
          watchedIds.has(item.conversationId) &&
          !handledMessageIds.has(item.id) &&
          (!filterNotifications ||
            isRideMessage(item.text, includeKeywordList, excludeKeywordList)) &&
          (showImagePreview || item.msgType !== 'chat.photo') &&
          (showVoiceMessage || item.msgType !== 'chat.voice'),
      ),
    [
      messages,
      handledMessageIds,
      watchedIds,
      filterNotifications,
      includeKeywordList,
      excludeKeywordList,
      showVoiceMessage,
      showImagePreview,
    ],
  );

  const filteredGroups = useMemo(
    () =>
      groups.filter(item => {
        const keyword = messageSearch.trim().toLowerCase();
        if (!keyword) return true;
        return item.title.toLowerCase().includes(keyword);
      }),
    [groups, messageSearch],
  );

  const filteredWatchingGroups = useMemo(
    () => filteredGroups.filter(item => item.isWatching),
    [filteredGroups],
  );

  useEffect(() => {
    if (
      !engineReady ||
      !zaloCredentials ||
      !canUseApp ||
      zaloRestoreRequested
    ) {
      return;
    }
    setZaloRestoreRequested(true);
    setQrStatus('Đang khôi phục phiên Zalo đã lưu...');
    sendCommand('zalo:restore', zaloCredentials);
  }, [canUseApp, engineReady, zaloCredentials, zaloRestoreRequested]);

  const clearAutoSkipTimer = useCallback((messageId: string) => {
    const timer = autoSkipTimersRef.current[messageId];
    if (timer) {
      clearTimeout(timer);
      delete autoSkipTimersRef.current[messageId];
    }
    setAutoSkipDeadlines(current => {
      if (!current[messageId]) return current;
      const next = {...current};
      delete next[messageId];
      return next;
    });
  }, []);

  const scheduleAutoSkip = useCallback(
    (message: ZaloMessage) => {
      clearAutoSkipTimer(message.id);
      setAutoSkipDeadlines(current => ({
        ...current,
        [message.id]: Date.now() + autoSkipSeconds * 1000,
      }));
      autoSkipTimersRef.current[message.id] = setTimeout(() => {
        setPendingReplyIds(current => {
          const next = new Set(current);
          next.delete(message.id);
          return next;
        });
        setHandledMessageIds(current => {
          if (current.has(message.id)) return current;
          const next = new Set(current);
          next.add(message.id);
          return next;
        });
        setAutoSkipDeadlines(current => {
          if (!current[message.id]) return current;
          const next = {...current};
          delete next[message.id];
          return next;
        });
        delete autoSkipTimersRef.current[message.id];
      }, autoSkipSeconds * 1000);
    },
    [autoSkipSeconds, clearAutoSkipTimer],
  );

  useEffect(() => {
    if (!notifyOnRide || !CanhMeNotifications) return;
    for (const item of watchFeed) {
      if (dedupeNotifications && notifiedMessageIdsRef.current.has(item.id)) {
        continue;
      }
      notifiedMessageIdsRef.current.add(item.id);
      CanhMeNotifications.requestPermission()
        .then(granted => {
          if (!granted) {
            setQrStatus('Chưa cấp quyền thông báo trên thiết bị.');
            return false;
          }
          return CanhMeNotifications.showRide(
            item.conversationTitle,
            item.text,
            playRideSound,
            1,
            item.id,
            item.conversationId,
            notificationSoundType,
            notificationSoundName,
          );
        })
        .catch(error => {
          setQrStatus(
            `Không đẩy được thông báo: ${String(error?.message || error)}`,
          );
        });
    }
  }, [
    watchFeed,
    notifyOnRide,
    playRideSound,
    notificationSoundType,
    notificationSoundName,
    dedupeNotifications,
  ]);

  useEffect(() => {
    for (const item of watchFeed) {
      scheduleAutoSkip(item);
    }
  }, [scheduleAutoSkip, watchFeed]);

  useEffect(() => {
    if (!autoAccept) return;
    for (const item of watchFeed) {
      if (!pendingReplyIds.has(item.id)) {
        markMessageHandled(item, 'take');
      }
    }
    // Auto accept should react only to new eligible messages and the toggle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoAccept, watchFeed]);

  function markMessageHandled(message: ZaloMessage, action: 'take' | 'skip') {
    clearAutoSkipTimer(message.id);
    if (action === 'take') {
      setRideHistory(current => {
        if (current.some(item => item.id === message.id)) return current;
        return [message, ...current].slice(0, 300);
      });
      saveRideHistoryToBackend(message)
        .then(() => {
          if (messagesSubTab === 'history') {
            loadRideHistory(rideHistoryPage);
          }
        })
        .catch(error => {
          setQrStatus(
            `Không lưu được lịch sử nhận: ${String(error?.message || error)}`,
          );
        });
      setPendingReplyIds(current => {
        const next = new Set(current);
        next.add(message.id);
        return next;
      });
      sendCommand('message:reply', {
        messageId: message.id,
        conversationId: message.conversationId,
        text: replyTemplateRef.current,
        quoteData: message.quoteData,
      });
      return;
    }

    setHandledMessageIds(current => {
      const next = new Set(current);
      next.add(message.id);
      return next;
    });
  }

  function normalizeKeywords(value: string[] | string | undefined, fallback: string) {
    if (Array.isArray(value)) return value.join(', ');
    if (typeof value === 'string') return value;
    return fallback;
  }

  function normalizeNotificationSoundType(
    value: unknown,
    fallback: NotificationSoundType,
  ): NotificationSoundType {
    if (
      value === 'default' ||
      value === 'beep' ||
      value === 'silent' ||
      value === 'custom'
    ) {
      return value;
    }
    return fallback;
  }

  function getNotificationSoundLabel(value: NotificationSoundType) {
    if (value === 'default') return 'Chuông mặc định của app';
    if (value === 'beep') return 'Bíp';
    if (value === 'silent') return 'Tắt âm';
    if (value === 'custom') return 'File custom';
    return 'Chuông mặc định của app';
  }

  function selectNotificationSoundType(value: NotificationSoundType) {
    setNotificationSoundType(value);
    setSoundSelectVisible(false);
    if (value !== 'custom') {
      setNotificationSoundName('');
    }
  }

  async function pickCustomNotificationSound() {
    if (!CanhMeNotifications?.pickNotificationSound) {
      setQrStatus('Thiết bị hiện tại chưa hỗ trợ chọn file âm báo.');
      return;
    }
    try {
      const sound = await CanhMeNotifications.pickNotificationSound();
      if (!sound?.fileName) return;
      setNotificationSoundType('custom');
      setSoundSelectVisible(false);
      setNotificationSoundName(sound.fileName);
      setQrStatus(
        `Đã chọn âm báo: ${sound.label || sound.fileName}. iOS hỗ trợ .caf, .aiff, .wav dưới 30 giây.`,
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error || '');
      if (!message.toLowerCase().includes('cancel')) {
        setQrStatus(`Không chọn được âm báo: ${message}`);
      }
    }
  }

  function splitSettingKeywords(value: string) {
    return value
      .split(',')
      .map(item => item.trim())
      .filter(Boolean);
  }

  function buildBackendSettingsPayload(settings: StoredSettings) {
    return {
      replyTemplate: settings.replyTemplate,
      includeKeywords: splitSettingKeywords(settings.includeKeywords),
      excludeKeywords: splitSettingKeywords(settings.excludeKeywords),
      notifyOnRide: settings.notifyOnRide,
      playRideSound: settings.playRideSound,
      notificationSoundType: settings.notificationSoundType,
      notificationSoundName: settings.notificationSoundName,
      dedupeNotifications: settings.dedupeNotifications,
      showImagePreview: settings.showImagePreview,
      showVoiceMessage: settings.showVoiceMessage,
      filterNotifications: settings.filterNotifications,
      notificationDuration: settings.autoSkipSeconds,
      autoSkipSeconds: settings.autoSkipSeconds,
      notificationFontSize: settings.notificationFontSize,
      tapToQuickReceive: settings.tapToQuickReceive,
      swipeToReply: settings.swipeToReply,
      buttonPosition: settings.buttonPosition,
      autoAccept: settings.autoAccept,
    };
  }

  function normalizeBackendSettingsForCompare(settings: BackendSettings) {
    return JSON.stringify(
      buildBackendSettingsPayload({
        ...currentSettings,
        ...settings,
        includeKeywords: normalizeKeywords(
          settings.includeKeywords,
          currentSettings.includeKeywords,
        ),
        excludeKeywords: normalizeKeywords(
          settings.excludeKeywords,
          currentSettings.excludeKeywords,
        ),
        buttonPosition:
          settings.buttonPosition === 'Bên phải' ? 'Bên phải' : 'Bên trái',
        notificationSoundType: normalizeNotificationSoundType(
          settings.notificationSoundType,
          currentSettings.notificationSoundType,
        ),
      }),
    );
  }

  function applyBackendSettings(settings: BackendSettings) {
    setReplyTemplate(settings.replyTemplate ?? replyTemplate);
    setIncludeKeywords(
      normalizeKeywords(settings.includeKeywords, includeKeywords),
    );
    setExcludeKeywords(
      normalizeKeywords(settings.excludeKeywords, excludeKeywords),
    );
    setNotifyOnRide(settings.notifyOnRide ?? notifyOnRide);
    setPlayRideSound(settings.playRideSound ?? playRideSound);
    setNotificationSoundType(
      normalizeNotificationSoundType(
        settings.notificationSoundType,
        notificationSoundType,
      ),
    );
    setNotificationSoundName(
      settings.notificationSoundName ?? notificationSoundName,
    );
    setDedupeNotifications(
      settings.dedupeNotifications ?? dedupeNotifications,
    );
    setFilterNotifications(settings.filterNotifications ?? filterNotifications);
    setAutoSkipSeconds(
      settings.autoSkipSeconds ?? settings.notificationDuration ?? autoSkipSeconds,
    );
    setNotificationFontSize(
      settings.notificationFontSize ?? notificationFontSize,
    );
    setTapToQuickReceive(settings.tapToQuickReceive ?? tapToQuickReceive);
    setSwipeToReply(settings.swipeToReply ?? swipeToReply);
    setButtonPosition(settings.buttonPosition ?? buttonPosition);
    setAutoAccept(settings.autoAccept ?? autoAccept);
  }

  async function syncSettingsFromBackend(accessToken: string) {
    setSettingsSyncStatus('Đang tải cài đặt...');
    const response = await fetch(`${API_BASE_URL}/settings`, {
      headers: {Authorization: `Bearer ${accessToken}`},
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data?.message || 'Không tải được settings từ backend.');
    }
    const backendSettings = data as BackendSettings;
    lastServerSettingsJsonRef.current =
      normalizeBackendSettingsForCompare(backendSettings);
    lastSavedSettingsJsonRef.current = lastServerSettingsJsonRef.current;
    applyBackendSettings(backendSettings);
    setSettingsSyncStatus('Đã tải cài đặt từ server.');
  }

  async function saveSettingsToBackend(
    accessToken: string,
    payload: ReturnType<typeof buildBackendSettingsPayload>,
    payloadJson: string,
  ) {
    const response = await fetch(`${API_BASE_URL}/settings`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data?.message || 'Không lưu được settings lên server.');
    }
    lastSavedSettingsJsonRef.current = payloadJson;
    lastServerSettingsJsonRef.current = payloadJson;
    setSettingsSyncStatus('Đã lưu cài đặt.');
  }

  function mapRideHistoryItem(item: Record<string, unknown>): ZaloMessage {
    return {
      id: String(item.messageId || item._id || ''),
      conversationId: String(item.conversationId || ''),
      conversationTitle: String(item.conversationTitle || ''),
      text: String(item.text || ''),
      msgType: String(item.msgType || ''),
      senderId: String(item.senderId || ''),
      senderName: String(item.senderName || ''),
      createdAt: new Date(String(item.messageCreatedAt || item.createdAt)).getTime(),
    };
  }

  async function loadRideHistory(page = rideHistoryPage) {
    if (!authSession) return;
    setRideHistoryLoading(true);
    try {
      const response = await fetch(
        `${API_BASE_URL}/ride-history?page=${page}&limit=20`,
        {headers: {Authorization: `Bearer ${authSession.accessToken}`}},
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || 'Không tải được lịch sử nhận.');
      }
      const payload = data as RideHistoryPage & {
        items: Array<Record<string, unknown>>;
      };
      setRideHistory(payload.items.map(mapRideHistoryItem));
      setRideHistoryPage(payload.page);
      setRideHistoryTotalPages(payload.totalPages);
      setRideHistoryTotal(payload.total);
    } catch (error) {
      setQrStatus(String(error instanceof Error ? error.message : error));
    } finally {
      setRideHistoryLoading(false);
    }
  }

  async function saveRideHistoryToBackend(message: ZaloMessage) {
    if (!authSession) return;
    const response = await fetch(`${API_BASE_URL}/ride-history`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authSession.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messageId: message.id,
        conversationId: message.conversationId,
        conversationTitle: message.conversationTitle,
        senderName: message.senderName,
        senderId: message.senderId,
        text: message.text,
        msgType: message.msgType,
        createdAt: message.createdAt,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data?.message || 'Không lưu được lịch sử nhận.');
    }
  }

  async function submitAuth() {
    setAuthLoading(true);
    setAuthStatus('');
    try {
      const endpoint = authMode === 'login' ? 'login' : 'register';
      const body =
        authMode === 'login'
          ? {phone: authPhone, password: authPassword}
          : {phone: authPhone, password: authPassword, fullName: authFullName};
      const response = await fetch(`${API_BASE_URL}/auth/${endpoint}`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || 'Không đăng nhập được.');
      }
      setAuthSession(data as AuthSession);
      setAuthStatus('Đăng nhập thành công.');
    } catch (error) {
      setAuthStatus(String(error instanceof Error ? error.message : error));
    } finally {
      setAuthLoading(false);
    }
  }

  async function renewUpgrade() {
    if (!authSession) return;
    setAuthLoading(true);
    setAuthStatus('');
    try {
      const response = await fetch(`${API_BASE_URL}/auth/renew`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authSession.accessToken}`,
        },
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || 'Không gia hạn được.');
      }
      setAuthSession(data as AuthSession);
      setAuthStatus('Đã gia hạn thêm 30 ngày.');
    } catch (error) {
      setAuthStatus(String(error instanceof Error ? error.message : error));
    } finally {
      setAuthLoading(false);
    }
  }

  function logout() {
    setAuthSession(null);
    resetZaloLinkState('Chưa liên kết Zalo.');
    removeStored(STORAGE_KEYS.auth).catch(() => {});
    sendCommand('zalo:unlink');
    setTimeout(() => sendCommand('engine:ping'), 250);
  }

  function unlinkZaloAccount() {
    resetZaloLinkState('Đã hủy liên kết Zalo. Bấm Liên kết ngay để lấy QR mới.');
    setEngineReady(true);
    setTab('watch');
    sendCommand('zalo:unlink');
    setTimeout(() => sendCommand('engine:ping'), 250);
  }

  if (!storageLoaded) {
    return <SplashScreen />;
  }

  if (!authSession) {
    return (
      <AuthScreen
        mode={authMode}
        phone={authPhone}
        password={authPassword}
        fullName={authFullName}
        loading={authLoading}
        status={authStatus}
        onModeChange={setAuthMode}
        onPhoneChange={setAuthPhone}
        onPasswordChange={setAuthPassword}
        onFullNameChange={setAuthFullName}
        onSubmit={submitAuth}
      />
    );
  }

  if (isSubscriptionExpired(authSession.user)) {
    return (
      <UpgradeExpiredScreen
        user={authSession.user}
        loading={authLoading}
        status={authStatus}
        onRenew={renewUpgrade}
        onLogout={logout}
      />
    );
  }

  const activeSession = authSession;

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" />
      <View style={styles.header}>
        <Text style={styles.title}>{getTabTitle(tab)}</Text>
        <View style={styles.headerRight}>
          {tab === 'messages' ? (
            <Pressable style={styles.headerAction} onPress={refreshGroups}>
              <Text style={styles.headerActionText}>Làm mới</Text>
            </Pressable>
          ) : (
            <Text style={styles.counter}>{watchedGroups.length}/{groups.length}</Text>
          )}
        </View>
      </View>

      {tab === 'watch' ? (
        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            *Hãy luôn mở ứng dụng để không bỏ lỡ tin nhắn
          </Text>
        </View>
      ) : null}

      <View style={styles.content}>{renderContent()}</View>

      <SoundSelectModal
        visible={soundSelectVisible}
        selected={notificationSoundType}
        customFileName={notificationSoundName}
        onSelect={selectNotificationSoundType}
        onUpload={pickCustomNotificationSound}
        onClose={() => setSoundSelectVisible(false)}
      />

      <View style={styles.tabBar}>
        <TabButton label="Canh me" tab="watch" activeTab={tab} setTab={setTab} />
        <TabButton
          label="Tin nhắn"
          tab="messages"
          activeTab={tab}
          setTab={setTab}
        />
        <TabButton
          label="Cài đặt"
          tab="settings"
          activeTab={tab}
          setTab={setTab}
        />
        <TabButton
          label="Thông báo"
          tab="notifications"
          activeTab={tab}
          setTab={setTab}
        />
        <TabButton
          label="Tài khoản"
          tab="account"
          activeTab={tab}
          setTab={setTab}
        />
      </View>
    </SafeAreaView>
  );

  function renderContent() {
    if (!linked && (tab === 'watch' || tab === 'messages')) {
      return (
        <View style={styles.linkCenter}>
          <View style={styles.linkCard}>
            <Text style={styles.cardTitle}>Liên kết tài khoản để tiếp tục</Text>
            <Text style={styles.cardDesc}>
              Kết nối tài khoản để có thể nhận cuốc một cách nhanh và hiệu quả
              nhất.
            </Text>
            {qrCode ? (
              <>
                {qrImageUri ? (
                  <Image source={{uri: qrImageUri}} style={styles.qr} />
                ) : (
                  <View style={styles.qr}>
                    <QRCode value={qrCode} size={240} />
                  </View>
                )}
                <QrExpiryCountdown
                  expiresAt={qrExpiresAt}
                  onExpired={() => {
                    setQrCode(null);
                    setQrImageUri(null);
                    setQrExpiresAt(null);
                    setQrGeneratedAt(null);
                    setQrStatus('QR đã hết hạn. Bấm liên kết để lấy mã mới.');
                  }}
                />
                <QrRefreshButton
                  generatedAt={qrGeneratedAt}
                  expiresAt={qrExpiresAt}
                  onRefresh={startLogin}
                />
              </>
            ) : (
              <Pressable
                style={[styles.primaryButton, !engineReady && styles.disabled]}
                onPress={startLogin}>
                <Text style={styles.primaryText}>
                  {engineReady ? 'Liên kết ngay' : 'Đang khởi động...'}
                </Text>
              </Pressable>
            )}
            <Text style={styles.status}>{qrStatus}</Text>
          </View>
        </View>
      );
    }

    if (tab === 'watch') {
      return (
        <View style={styles.watchPage}>
          {watchedGroups.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Chưa bật nhóm canh</Text>
              <Text style={styles.empty}>
                Vào tab Tin nhắn, bật nhóm bạn muốn lắng nghe. Tin mới từ nhóm
                đã bật sẽ hiện ở đây.
              </Text>
            </View>
          ) : watchFeed.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Đang chờ tin mới</Text>
              <Text style={styles.empty}>
                App đang lắng nghe {watchedGroups.length} nhóm. Khi có tin nhắn
                mới, card Nhận Cuốc sẽ xuất hiện rõ ở màn hình này.
              </Text>
            </View>
          ) : (
            <FlatList
              data={watchFeed}
              keyExtractor={item => item.id}
              renderItem={({item}) => (
                <RideMessageCard
                  message={item}
                  replyText={replyTemplate}
                  isSending={pendingReplyIds.has(item.id)}
                  autoSkipSeconds={autoSkipSeconds}
                  autoSkipDeadline={autoSkipDeadlines[item.id]}
                  onTake={() => markMessageHandled(item, 'take')}
                  onSkip={() => markMessageHandled(item, 'skip')}
                />
              )}
            />
          )}
        </View>
      );
    }

    if (tab === 'messages') {
      return (
        <View style={styles.page}>
          <View style={styles.messageSubTabs}>
            <MessageSubTabButton
              label="Tất cả"
              value="all"
              active={messagesSubTab}
              onPress={setMessagesSubTab}
            />
            <MessageSubTabButton
              label="Đang thông báo"
              value="watching"
              active={messagesSubTab}
              onPress={setMessagesSubTab}
            />
            <MessageSubTabButton
              label="Lịch sử nhận"
              value="history"
              active={messagesSubTab}
              onPress={setMessagesSubTab}
            />
          </View>
          {messagesSubTab !== 'history' ? (
            <View style={styles.searchBox}>
              <Text style={styles.searchIcon}>⌕</Text>
              <TextInput
                value={messageSearch}
                onChangeText={setMessageSearch}
                placeholder="Tìm hội thoại hoặc tên nhóm"
                placeholderTextColor="#777d8d"
                style={styles.searchInput}
              />
            </View>
          ) : null}
          {messagesSubTab === 'history' ? (
            <RideHistoryList
              messages={rideHistory}
              page={rideHistoryPage}
              total={rideHistoryTotal}
              totalPages={rideHistoryTotalPages}
              loading={rideHistoryLoading}
              onPrev={() =>
                setRideHistoryPage(current => Math.max(1, current - 1))
              }
              onNext={() =>
                setRideHistoryPage(current =>
                  Math.min(rideHistoryTotalPages, current + 1),
                )
              }
            />
          ) : (
            <GroupList
              groups={
                messagesSubTab === 'watching'
                  ? filteredWatchingGroups
                  : filteredGroups
              }
              onToggle={toggleWatching}
            />
          )}
        </View>
      );
    }

    if (tab === 'notifications') {
      return (
        <View style={styles.page}>
          <FlatList
            data={messages}
            keyExtractor={item => item.id}
            ListEmptyComponent={<Text style={styles.empty}>Chưa có tin mới.</Text>}
            renderItem={({item}) => (
              <View style={styles.messageCard}>
                <Text style={styles.groupTitle}>{item.conversationTitle}</Text>
                {item.senderName ? (
                  <Text style={styles.messageMeta}>{item.senderName}</Text>
                ) : null}
                <Text style={styles.messageText}>{item.text}</Text>
              </View>
            )}
          />
        </View>
      );
    }

    if (tab === 'settings') {
      return (
        <ScrollView style={styles.page} keyboardShouldPersistTaps="handled">
          {settingsSyncStatus ? (
            <Text style={styles.settingsSyncStatus}>{settingsSyncStatus}</Text>
          ) : null}
          <View style={styles.settingsSection}>
            <SettingSwitchRow
              title="Đẩy thông báo lên device"
              value={notifyOnRide}
              onValueChange={setNotifyOnRide}
            />
            <SettingSwitchRow
              title="Chuông thông báo cuốc"
              value={playRideSound}
              onValueChange={setPlayRideSound}
            />
            <ValueSettingRow
              title="Chọn chuông"
              value={getNotificationSoundLabel(notificationSoundType)}
              onPress={() => setSoundSelectVisible(true)}
            />
            {notificationSoundType === 'custom' ? (
              <>
                <Text style={styles.settingsDesc}>
                  Chọn file .caf, .aiff hoặc .wav dưới 30 giây để làm âm báo.
                </Text>
                <Pressable
                  style={styles.uploadSoundButton}
                  onPress={pickCustomNotificationSound}
                >
                  <Text style={styles.uploadSoundButtonText}>
                    Tải lên âm thanh
                  </Text>
                </Pressable>
                <TextInput
                  value={notificationSoundName}
                  onChangeText={setNotificationSoundName}
                  editable={false}
                  placeholder="Chưa chọn file âm thanh"
                  placeholderTextColor="#777d8d"
                  style={[styles.settingsInput, styles.soundFileInput]}
                />
              </>
            ) : null}
            <SettingSwitchRow
              title="Lọc trùng thông báo"
              info
              value={dedupeNotifications}
              onValueChange={setDedupeNotifications}
            />
            <SettingSwitchRow
              title="Hiển thị ảnh"
              value={showImagePreview}
              onValueChange={setShowImagePreview}
            />
            <SettingSwitchRow
              title="Hiển thị tin nhắn thoại"
              value={showVoiceMessage}
              onValueChange={setShowVoiceMessage}
            />
          </View>

          <View style={styles.settingsSection}>
            <SettingSwitchRow
              title="Lọc Thông báo"
              info
              titleStyle={styles.boldSettingTitle}
              value={filterNotifications}
              onValueChange={setFilterNotifications}
            />
            <Text style={styles.settingsDesc}>
              Hiện thông báo với các từ khoá
            </Text>
            <KeywordEditor
              value={includeKeywords}
              onChangeText={setIncludeKeywords}
              placeholder="Chưa có từ khóa"
            />
            <View style={styles.settingDivider} />
            <Text style={styles.settingsDesc}>
              Ẩn thông báo với các từ khoá
            </Text>
            <KeywordEditor
              value={excludeKeywords}
              onChangeText={setExcludeKeywords}
              placeholder="Chưa có từ khóa"
            />
          </View>

          <View style={styles.settingsSection}>
            <Text style={styles.sliderLabel}>Cỡ chữ thông báo</Text>
            <DotSlider
              value={notificationFontSize}
              min={12}
              max={24}
              step={2}
              label={`${notificationFontSize}`}
              onChange={setNotificationFontSize}
            />
          </View>

          <View style={styles.settingsSection}>
            <ValueSettingRow
              title="Không trả lời thì bỏ qua sau"
              value={`${autoSkipSeconds}s`}
              onPress={() =>
                setAutoSkipSeconds(current =>
                  current >= 60 ? 15 : current + 15,
                )
              }
            />
            <SettingSwitchRow
              title="Chạm vào tin nhắn để nhận nhanh"
              value={tapToQuickReceive}
              onValueChange={setTapToQuickReceive}
            />
            <View style={styles.editableSettingBlock}>
              <Text style={styles.editableSettingTitle}>Nội dung trả lời</Text>
              <Text style={styles.settingsDesc}>
                Tin nhắn sẽ tự gửi khi bấm “Nhận Cuốc”.
              </Text>
            </View>
            <TextInput
              value={replyTemplate}
              onChangeText={setReplyTemplate}
              placeholder="Em nhận cuốc ạ"
              placeholderTextColor="#777d8d"
              style={[styles.settingsInput, styles.settingsInputInSection]}
              multiline
              editable
              returnKeyType="done"
              blurOnSubmit
            />
            <SettingSwitchRow
              title="Vuốt để trả lời"
              value={swipeToReply}
              onValueChange={setSwipeToReply}
            />
            <ValueSettingRow
              title="Vị trí nút nhận"
              value={buttonPosition}
              onPress={() =>
                setButtonPosition(current =>
                  current === 'Bên trái' ? 'Bên phải' : 'Bên trái',
                )
              }
            />
          </View>

          <View style={styles.settingsSection}>
            <SettingSwitchRow
              title="Tự động nhận"
              info
              titleStyle={styles.boldSettingTitle}
              value={autoAccept}
              onValueChange={setAutoAccept}
            />
            <Text style={styles.expandText}>Mở rộng⌄</Text>
          </View>
        </ScrollView>
      );
    }

    return (
      <View style={styles.page}>
        <View style={styles.settingsSection}>
          <View style={styles.accountHeader}>
            <Text style={styles.accountName}>{activeSession.user.fullName}</Text>
            <Text style={styles.accountPhone}>{activeSession.user.phone}</Text>
          </View>
          <ValueSettingRow
            title="Gói nâng cấp"
            value={activeSession.user.subscriptionStatus}
            onPress={() => {}}
          />
          <ValueSettingRow
            title="Hạn dùng"
            value={new Date(
              activeSession.user.subscriptionExpiresAt,
            ).toLocaleDateString('vi-VN')}
            onPress={() => {}}
          />
          <Pressable style={styles.primaryButtonWide} onPress={renewUpgrade}>
            <Text style={styles.primaryText}>Gia hạn thêm 30 ngày</Text>
          </Pressable>
          {linked ? (
            <Pressable style={styles.warningButton} onPress={unlinkZaloAccount}>
              <Text style={styles.warningText}>Hủy liên kết tài khoản Zalo</Text>
            </Pressable>
          ) : (
            <View style={styles.accountNotice}>
              <Text style={styles.empty}>Chưa liên kết tài khoản Zalo.</Text>
            </View>
          )}
          <Pressable
            style={styles.dangerButton}
            onPress={logout}>
            <Text style={styles.dangerText}>Đăng xuất</Text>
          </Pressable>
        </View>
      </View>
    );
  }
}

function AuthScreen({
  mode,
  phone,
  password,
  fullName,
  loading,
  status,
  onModeChange,
  onPhoneChange,
  onPasswordChange,
  onFullNameChange,
  onSubmit,
}: {
  mode: 'login' | 'register';
  phone: string;
  password: string;
  fullName: string;
  loading: boolean;
  status: string;
  onModeChange: (mode: 'login' | 'register') => void;
  onPhoneChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onFullNameChange: (value: string) => void;
  onSubmit: () => void;
}) {
  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" />
      <View style={styles.authContainer}>
        <Text style={styles.authTitle}>
          {mode === 'login' ? 'Đăng nhập' : 'Đăng ký'}
        </Text>
        <Text style={styles.authDesc}>
          Đăng nhập tài khoản Canh me trước khi liên kết Zalo và nhận cuốc.
        </Text>

        {mode === 'register' ? (
          <TextInput
            value={fullName}
            onChangeText={onFullNameChange}
            placeholder="Họ tên"
            placeholderTextColor="#777d8d"
            style={styles.authInput}
          />
        ) : null}
        <TextInput
          value={phone}
          onChangeText={onPhoneChange}
          placeholder="Số điện thoại"
          placeholderTextColor="#777d8d"
          keyboardType="phone-pad"
          style={styles.authInput}
        />
        <TextInput
          value={password}
          onChangeText={onPasswordChange}
          placeholder="Mật khẩu"
          placeholderTextColor="#777d8d"
          secureTextEntry
          style={styles.authInput}
        />

        <Pressable
          disabled={loading}
          style={[styles.primaryButtonWide, loading && styles.disabled]}
          onPress={onSubmit}>
          <Text style={styles.primaryText}>
            {loading
              ? 'Đang xử lý...'
              : mode === 'login'
                ? 'Đăng nhập'
                : 'Tạo tài khoản'}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => onModeChange(mode === 'login' ? 'register' : 'login')}>
          <Text style={styles.authSwitch}>
            {mode === 'login'
              ? 'Chưa có tài khoản? Đăng ký'
              : 'Đã có tài khoản? Đăng nhập'}
          </Text>
        </Pressable>

        {status ? <Text style={styles.authStatus}>{status}</Text> : null}
      </View>
    </SafeAreaView>
  );
}

function UpgradeExpiredScreen({
  user,
  loading,
  status,
  onRenew,
  onLogout,
}: {
  user: AuthUser;
  loading: boolean;
  status: string;
  onRenew: () => void;
  onLogout: () => void;
}) {
  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" />
      <View style={styles.authContainer}>
        <Text style={styles.authTitle}>Cần gia hạn</Text>
        <Text style={styles.authDesc}>
          Tài khoản {user.fullName} đã hết hạn nâng cấp. Gia hạn để tiếp tục
          liên kết Zalo, nhận thông báo và trả lời cuốc.
        </Text>
        <View style={styles.expiredBox}>
          <Text style={styles.expiredLabel}>Hạn dùng</Text>
          <Text style={styles.expiredValue}>
            {new Date(user.subscriptionExpiresAt).toLocaleDateString('vi-VN')}
          </Text>
        </View>
        <Pressable
          disabled={loading}
          style={[styles.primaryButtonWide, loading && styles.disabled]}
          onPress={onRenew}>
          <Text style={styles.primaryText}>
            {loading ? 'Đang gia hạn...' : 'Gia hạn thêm 30 ngày'}
          </Text>
        </Pressable>
        <Pressable style={styles.dangerButton} onPress={onLogout}>
          <Text style={styles.dangerText}>Đăng xuất</Text>
        </Pressable>
        {status ? <Text style={styles.authStatus}>{status}</Text> : null}
      </View>
    </SafeAreaView>
  );
}

function SettingSwitchRow({
  title,
  value,
  onValueChange,
  info = false,
  titleStyle,
}: {
  title: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  info?: boolean;
  titleStyle?: object;
}) {
  return (
    <View style={styles.settingRow}>
      <View style={styles.settingTitleRow}>
        <Text style={[styles.settingTitle, titleStyle]}>{title}</Text>
        {info ? <Text style={styles.infoIcon}>i</Text> : null}
      </View>
      <Switch value={value} onValueChange={onValueChange} />
    </View>
  );
}

function ValueSettingRow({
  title,
  value,
  onPress,
}: {
  title: string;
  value: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.settingRow} onPress={onPress}>
      <Text style={styles.settingTitle}>{title}</Text>
      <View style={styles.valueRow}>
        <Text style={styles.settingValue}>{value}</Text>
        <Text style={styles.chevron}>›</Text>
      </View>
    </Pressable>
  );
}

function SoundSelectModal({
  visible,
  selected,
  customFileName,
  onSelect,
  onUpload,
  onClose,
}: {
  visible: boolean;
  selected: NotificationSoundType;
  customFileName: string;
  onSelect: (value: NotificationSoundType) => void;
  onUpload: () => void;
  onClose: () => void;
}) {
  const options: Array<{
    value: NotificationSoundType;
    title: string;
    desc: string;
  }> = [
    {
      value: 'default',
      title: 'Chuông mặc định của app',
      desc: 'Dùng âm thanh đã lưu sẵn trong app.',
    },
    {value: 'beep', title: 'Bíp', desc: 'Âm bíp ngắn, dễ nhận biết.'},
    {value: 'silent', title: 'Tắt âm', desc: 'Chỉ hiện thông báo, không phát chuông.'},
    {
      value: 'custom',
      title: 'File âm thanh riêng',
      desc: customFileName || 'Tải lên file .caf, .aiff hoặc .wav.',
    },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable
          style={styles.soundSelectSheet}
          onPress={event => event.stopPropagation()}>
          <Text style={styles.soundSelectTitle}>Chọn chuông thông báo cuốc</Text>
          <Text style={styles.soundSelectDesc}>
            Chuông này chỉ dùng khi có cuốc mới.
          </Text>
          {options.map(option => {
            const active = option.value === selected;
            return (
              <Pressable
                key={option.value}
                style={[
                  styles.soundOption,
                  active && styles.soundOptionActive,
                ]}
                onPress={() => onSelect(option.value)}>
                <View style={styles.soundOptionTextWrap}>
                  <Text style={styles.soundOptionTitle}>{option.title}</Text>
                  <Text style={styles.soundOptionDesc}>{option.desc}</Text>
                </View>
                <Text style={styles.soundOptionCheck}>{active ? '✓' : ''}</Text>
              </Pressable>
            );
          })}
          <Pressable style={styles.uploadSoundButton} onPress={onUpload}>
            <Text style={styles.uploadSoundButtonText}>Tải lên âm thanh</Text>
          </Pressable>
          <Pressable style={styles.soundCancelButton} onPress={onClose}>
            <Text style={styles.soundCancelButtonText}>Đóng</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function DotSlider({
  value,
  min,
  max,
  step,
  label,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  label: string;
  onChange: (value: number) => void;
}) {
  const count = Math.round((max - min) / step) + 1;
  const activeIndex = Math.round((value - min) / step);
  return (
    <View style={styles.dotSliderRow}>
      <View style={styles.dotTrack}>
        {Array.from({length: count}).map((_, index) => (
          <Pressable
            key={index}
            style={[
              styles.dot,
              index <= activeIndex && styles.dotActive,
              index === activeIndex && styles.dotThumb,
            ]}
            onPress={() => onChange(Number((min + index * step).toFixed(2)))}
          />
        ))}
      </View>
      <Text style={styles.sliderValue}>{label}</Text>
    </View>
  );
}

function KeywordEditor({
  value,
  onChangeText,
  placeholder,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
}) {
  return (
    <View style={styles.keywordEditor}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#777d8d"
        style={styles.keywordInput}
        multiline
      />
      <View style={styles.keywordButtons}>
        <Pressable style={styles.roundAction}>
          <Text style={styles.roundActionText}>＋</Text>
        </Pressable>
        <Pressable style={styles.roundAction}>
          <Text style={styles.roundActionText}>▣</Text>
        </Pressable>
        <Pressable style={styles.roundAction}>
          <Text style={styles.roundActionText}>☷</Text>
        </Pressable>
      </View>
    </View>
  );
}

function MessageSubTabButton({
  label,
  value,
  active,
  onPress,
}: {
  label: string;
  value: MessagesSubTab;
  active: MessagesSubTab;
  onPress: (value: MessagesSubTab) => void;
}) {
  const isActive = value === active;
  return (
    <Pressable
      style={[styles.messageSubTab, isActive && styles.messageSubTabActive]}
      onPress={() => onPress(value)}>
      <Text
        style={[
          styles.messageSubTabText,
          isActive && styles.messageSubTabTextActive,
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}

function RideHistoryList({
  messages,
  page,
  total,
  totalPages,
  loading,
  onPrev,
  onNext,
}: {
  messages: ZaloMessage[];
  page: number;
  total: number;
  totalPages: number;
  loading: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <>
      <View style={styles.historyPager}>
        <Text style={styles.historyPagerText}>
          {loading
            ? 'Đang tải...'
            : `Trang ${page}/${totalPages} · ${total} cuốc`}
        </Text>
        <View style={styles.historyPagerActions}>
          <Pressable
            disabled={page <= 1 || loading}
            style={[
              styles.historyPagerButton,
              (page <= 1 || loading) && styles.historyPagerButtonDisabled,
            ]}
            onPress={onPrev}>
            <Text style={styles.historyPagerButtonText}>Trước</Text>
          </Pressable>
          <Pressable
            disabled={page >= totalPages || loading}
            style={[
              styles.historyPagerButton,
              (page >= totalPages || loading) &&
                styles.historyPagerButtonDisabled,
            ]}
            onPress={onNext}>
            <Text style={styles.historyPagerButtonText}>Sau</Text>
          </Pressable>
        </View>
      </View>
      <FlatList
        data={messages}
        keyExtractor={item => item.id}
        ListEmptyComponent={
          <Text style={styles.empty}>Chưa có lịch sử nhận cuốc.</Text>
        }
        renderItem={({item}) => {
          const date = new Date(item.createdAt);
          return (
            <View style={styles.messageCard}>
              <Text style={styles.groupTitle}>{item.conversationTitle}</Text>
              <Text style={styles.messageMeta}>
                {Number.isNaN(date.getTime())
                  ? ''
                  : date.toLocaleString('vi-VN')}
                {item.senderName ? ` · ${item.senderName}` : ''}
              </Text>
              <Text style={styles.messageText}>{item.text}</Text>
            </View>
          );
        }}
      />
    </>
  );
}

function GroupList({
  groups,
  onToggle,
}: {
  groups: ZaloGroup[];
  onToggle: (group: ZaloGroup, value: boolean) => void;
}) {
  return (
    <FlatList
      data={groups}
      keyExtractor={item => item.id}
      ListEmptyComponent={<Text style={styles.empty}>Chưa có dữ liệu nhóm.</Text>}
      renderItem={({item}) => (
        <View style={styles.groupCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{item.title[0] || 'Z'}</Text>
          </View>
          <View style={styles.groupInfo}>
            <Text style={styles.groupTitle} numberOfLines={1}>
              {item.title}
            </Text>
            <Text style={styles.groupMeta}>{item.memberCount} thành viên</Text>
          </View>
          <Switch
            value={item.isWatching}
            onValueChange={value => onToggle(item, value)}
          />
        </View>
      )}
    />
  );
}

function RideMessageCard({
  message,
  replyText,
  isSending,
  autoSkipSeconds,
  autoSkipDeadline,
  onTake,
  onSkip,
}: {
  message: ZaloMessage;
  replyText: string;
  isSending: boolean;
  autoSkipSeconds: number;
  autoSkipDeadline?: number;
  onTake: () => void;
  onSkip: () => void;
}) {
  return (
    <View style={styles.rideCard}>
      <View style={styles.rideHeader}>
        <Text style={styles.rideMessage} numberOfLines={2}>
          {message.text}
        </Text>
      </View>

      <View style={styles.rideMetaRow}>
        <Text style={styles.rideGroup} numberOfLines={1}>
          Nhóm: {message.conversationTitle}
        </Text>
        <Text style={styles.rideSender} numberOfLines={1}>
          {message.senderName || 'Zalo'}
        </Text>
      </View>

      <View style={styles.rideActions}>
        <Pressable
          disabled={isSending}
          style={[styles.takeButton, isSending && styles.disabled]}
          onPress={onTake}>
          <Text style={styles.takeText}>
            {isSending ? 'Đang gửi...' : 'Nhận Cuốc'}
          </Text>
        </Pressable>
        <Pressable style={styles.skipButton} onPress={onSkip}>
          <Text style={styles.skipText}>Bỏ qua</Text>
        </Pressable>
      </View>
      <AutoSkipCountdown
        deadline={autoSkipDeadline}
        totalSeconds={autoSkipSeconds}
      />
      <Text style={styles.replyPreview}>Trả lời: {replyText}</Text>
    </View>
  );
}

function AutoSkipCountdown({
  deadline,
  totalSeconds,
}: {
  deadline?: number;
  totalSeconds: number;
}) {
  const progress = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!deadline) {
      progress.setValue(1);
      return;
    }

    progress.setValue(
      Math.max(
        0,
        Math.min(1, (deadline - Date.now()) / 1000 / Math.max(1, totalSeconds)),
      ),
    );
    Animated.timing(progress, {
      toValue: 0,
      duration: Math.max(0, deadline - Date.now()),
      easing: Easing.linear,
      useNativeDriver: false,
    }).start();

    return () => {
      progress.stopAnimation();
    };
  }, [deadline, progress, totalSeconds]);

  const width = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.autoSkipBox}>
      <View style={styles.autoSkipTrack}>
        <Animated.View style={[styles.autoSkipFill, {width}]} />
      </View>
    </View>
  );
}

function QrExpiryCountdown({
  expiresAt,
  onExpired,
}: {
  expiresAt: number | null;
  onExpired: () => void;
}) {
  const [remaining, setRemaining] = useState(QR_EXPIRES_IN_SECONDS);
  const progress = useRef(new Animated.Value(1)).current;
  const expiredRef = useRef(false);

  useEffect(() => {
    expiredRef.current = false;
    if (!expiresAt) {
      setRemaining(QR_EXPIRES_IN_SECONDS);
      progress.setValue(1);
      return;
    }

    const update = () => {
      const next = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      setRemaining(next);
      if (next <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        onExpired();
      }
    };

    update();
    const interval = setInterval(update, 250);
    progress.setValue(
      Math.max(
        0,
        Math.min(1, (expiresAt - Date.now()) / 1000 / QR_EXPIRES_IN_SECONDS),
      ),
    );
    Animated.timing(progress, {
      toValue: 0,
      duration: Math.max(0, expiresAt - Date.now()),
      easing: Easing.linear,
      useNativeDriver: false,
    }).start();

    return () => {
      clearInterval(interval);
      progress.stopAnimation();
    };
  }, [expiresAt, onExpired, progress]);

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const width = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.qrExpiryBox}>
      <View style={styles.qrExpiryRow}>
        <Text style={styles.qrExpiryLabel}>QR hết hạn sau</Text>
        <Text style={styles.qrExpiryTime}>
          {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
        </Text>
      </View>
      <View style={styles.qrExpiryTrack}>
        <Animated.View style={[styles.qrExpiryFill, {width}]} />
      </View>
    </View>
  );
}

function QrRefreshButton({
  generatedAt,
  expiresAt,
  onRefresh,
}: {
  generatedAt: number | null;
  expiresAt: number | null;
  onRefresh: () => void;
}) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(interval);
  }, []);

  const canRefresh =
    !generatedAt ||
    (expiresAt !== null && now >= expiresAt) ||
    now - generatedAt >= QR_MIN_REFRESH_SECONDS * 1000;
  const waitSeconds = generatedAt
    ? Math.max(
        0,
        Math.ceil((QR_MIN_REFRESH_SECONDS * 1000 - (now - generatedAt)) / 1000),
      )
    : 0;

  return (
    <Pressable
      disabled={!canRefresh}
      style={[styles.secondaryButton, !canRefresh && styles.secondaryDisabled]}
      onPress={onRefresh}>
      <Text style={[styles.secondaryText, !canRefresh && styles.secondaryTextDisabled]}>
        {canRefresh ? 'Tải lại QR' : `Có thể tải lại sau ${waitSeconds}s`}
      </Text>
    </Pressable>
  );
}

function TabButton({
  label,
  tab,
  activeTab,
  setTab,
}: {
  label: string;
  tab: Tab;
  activeTab: Tab;
  setTab: (tab: Tab) => void;
}) {
  const active = tab === activeTab;
  return (
    <Pressable style={styles.tabButton} onPress={() => setTab(tab)}>
      <ApkIcon tab={tab} color={active ? '#1973CE' : '#565D6D'} size={28} />
      <Text style={[styles.tabText, active && styles.tabTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

function ApkIcon({tab, color, size}: {tab: Tab; color: string; size: number}) {
  if (tab === 'watch') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M2.539 11.16 12 3.42l9.46 7.74"
          stroke={color}
          strokeWidth={2.064}
          strokeMiterlimit={10}
        />
        <Path
          d="M10.277 21.44v-5.16h3.44v5.16"
          stroke={color}
          strokeWidth={2.064}
          strokeMiterlimit={10}
        />
        <Path
          d="M5.117 12.84v6.88c0 .95.77 1.72 1.72 1.72h10.32c.95 0 1.72-.77 1.72-1.72v-6.88"
          stroke={color}
          strokeWidth={2.064}
          strokeMiterlimit={10}
          strokeLinecap="round"
        />
      </Svg>
    );
  }
  if (tab === 'messages') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M11.98 18.483c.797.243 1.667.377 2.58.377.508 0 1-.044 1.476-.122l3.684 1.842v-3.474c1.068-.91 1.72-2.099 1.72-3.406 0-.293-.032-.58-.096-.86"
          stroke={color}
          strokeWidth={2.064}
          strokeMiterlimit={10}
          strokeLinecap="round"
        />
        <Path
          d="M11.139 2.55c-4.75 0-8.6 3.08-8.6 6.88 0 1.545.645 2.967 1.72 4.115v4.485l4.156-2.078c.857.229 1.771.358 2.724.358 4.75 0 8.6-3.08 8.6-6.88 0-3.8-3.85-6.88-8.6-6.88Z"
          stroke={color}
          strokeWidth={2.064}
          strokeMiterlimit={10}
          strokeLinecap="round"
        />
      </Svg>
    );
  }
  if (tab === 'settings') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M12.002 14.58A2.58 2.58 0 1 0 12.002 9.42a2.58 2.58 0 0 0 0 5.16Z"
          stroke={color}
          strokeWidth={2.064}
          strokeMiterlimit={10}
          strokeLinecap="square"
        />
        <Path
          d="M18.882 12a6.9 6.9 0 0 0-.162-1.473l2.334-1.767-1.72-2.98-2.703 1.141a6.89 6.89 0 0 0-2.546-1.478l-.363-2.903h-3.44l-.363 2.903A6.89 6.89 0 0 0 7.372 6.92L4.669 5.78l-1.72 2.98 2.334 1.767a6.885 6.885 0 0 0 0 2.946L2.949 15.24l1.72 2.98 2.703-1.141a6.89 6.89 0 0 0 2.547 1.478l.363 2.903h3.44l.363-2.903a6.89 6.89 0 0 0 2.546-1.478l2.703 1.141 1.72-2.98-2.334-1.767c.107-.484.161-.978.162-1.473Z"
          stroke={color}
          strokeWidth={2.064}
          strokeMiterlimit={10}
          strokeLinecap="round"
        />
      </Svg>
    );
  }
  if (tab === 'notifications') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M18.022 12.86v-4.3a6.02 6.02 0 1 0-12.04 0v4.3c-.026 2.124-.62 4.203-1.72 6.02h15.48c-1.1-1.817-1.695-3.896-1.72-6.02Z"
          stroke={color}
          strokeWidth={2.064}
          strokeMiterlimit={10}
          strokeLinecap="round"
        />
        <Path
          d="M9.57 20.57c.367 1.028 1.34 1.714 2.431 1.714s2.064-.686 2.43-1.714H9.57Z"
          fill={color}
        />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M17.991 19.291c-.116-2.054-1.287-2.705-3-3.276-1.31-.437-1.67-1.811-1.768-2.54"
        stroke={color}
        strokeWidth={2.064}
        strokeMiterlimit={10}
        strokeLinecap="round"
      />
      <Path
        d="M10.766 13.474c-.097.726-.451 2.102-1.768 2.54-1.713.572-2.886 1.222-3.002 3.276"
        stroke={color}
        strokeWidth={2.064}
        strokeMiterlimit={10}
        strokeLinecap="round"
      />
      <Path
        d="M11.999 13.73a3.44 3.44 0 0 1-3.44-3.44v-.86a3.44 3.44 0 1 1 6.88 0v.86a3.44 3.44 0 0 1-3.44 3.44Z"
        stroke={color}
        strokeWidth={2.064}
        strokeMiterlimit={10}
        strokeLinecap="round"
      />
      <Circle
        cx={11.999}
        cy={12}
        r={9.46}
        stroke={color}
        strokeWidth={2.064}
      />
    </Svg>
  );
}

function ZCanhLogo({size = 96}: {size?: number}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200" fill="none">
      <Rect width="200" height="200" rx="48" fill="#0052ff" />
      <Path
        d="M60 60H140L100 100L140 100L60 140L100 100L60 100L100 60Z"
        fill="white"
        fillOpacity={0.1}
      />
      <Path
        d="M65 65H135L85 115H135L65 135L115 85H65L65 65Z"
        fill="white"
        stroke="white"
        strokeWidth={4}
        strokeLinejoin="round"
      />
      <Circle
        cx="100"
        cy="100"
        r="70"
        stroke="white"
        strokeWidth={2}
        strokeDasharray="8 8"
        opacity={0.3}
      />
    </Svg>
  );
}

function SplashScreen() {
  const progress = useRef(new Animated.Value(0)).current;
  const logoMotion = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const progressAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(progress, {
          toValue: 1,
          duration: 3000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(progress, {
          toValue: 0,
          duration: 0,
          useNativeDriver: false,
        }),
      ]),
    );
    const logoAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(logoMotion, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(logoMotion, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    progressAnimation.start();
    logoAnimation.start();
    return () => {
      progressAnimation.stop();
      logoAnimation.stop();
    };
  }, [logoMotion, progress]);

  const width = progress.interpolate({
    inputRange: [0, 0.2, 0.5, 0.8, 1],
    outputRange: ['0%', '15%', '45%', '75%', '100%'],
  });
  const logoScale = logoMotion.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.96, 1.04, 0.96],
  });
  const glowScale = logoMotion.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.9, 1.18, 0.9],
  });
  const floatUp = logoMotion.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [8, -10, 8],
  });
  const floatDown = logoMotion.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [-6, 10, -6],
  });
  const floatOpacity = logoMotion.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.25, 0.7, 0.25],
  });

  return (
    <SafeAreaView style={styles.splashRoot}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.splashAtmosphere} pointerEvents="none">
        {ATMOSPHERE_DOTS.map((dot, index) => (
          <View
            key={index}
            style={[
              styles.splashDot,
              {
                left: dot.left,
                top: dot.top,
                width: dot.size,
                height: dot.size,
                borderRadius: dot.size / 2,
                opacity: dot.opacity,
              },
            ]}
          />
        ))}
      </View>

      <View style={styles.splashTopSpacer} />
      <View style={styles.splashCenter}>
        <View style={styles.splashLogoWrap}>
          <Animated.View
            style={[
              styles.splashLogoGlow,
              {transform: [{scale: glowScale}], opacity: floatOpacity},
            ]}
          />
          <Animated.View
            style={[
              styles.splashCenterParticle,
              styles.splashCenterParticleLeft,
              {opacity: floatOpacity, transform: [{translateY: floatUp}]},
            ]}
          />
          <Animated.View
            style={[
              styles.splashCenterParticle,
              styles.splashCenterParticleRight,
              {opacity: floatOpacity, transform: [{translateY: floatDown}]},
            ]}
          />
          <Animated.View style={{transform: [{scale: logoScale}]}}>
            <ZCanhLogo size={96} />
          </Animated.View>
        </View>
        <Text style={styles.splashTitle}>ZCanh</Text>
        <Text style={styles.splashStatus}>Đang khôi phục phiên đã lưu...</Text>
        <View style={styles.splashProgressTrack}>
          <Animated.View style={[styles.splashProgressFill, {width}]} />
        </View>
      </View>

      <View style={styles.splashFooter}>
        <Text style={styles.splashTagline}>{APP_TAGLINE}</Text>
        <View style={styles.splashVersionRow}>
          <View style={styles.splashVersionDot} />
          <Text style={styles.splashVersion}>v1.0.4</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: '#101010'},
  splashRoot: {
    flex: 1,
    backgroundColor: '#faf8ff',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 48,
  },
  splashAtmosphere: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
  },
  splashDot: {
    position: 'absolute',
    backgroundColor: '#0052ff',
  },
  splashTopSpacer: {height: 64},
  splashCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
  },
  splashLogoWrap: {
    width: 128,
    height: 128,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashLogoGlow: {
    position: 'absolute',
    width: 128,
    height: 128,
    borderRadius: 64,
    backgroundColor: '#0052ff',
    opacity: 0.06,
  },
  splashCenterParticle: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#0052ff',
  },
  splashCenterParticleLeft: {
    left: 6,
    top: 42,
  },
  splashCenterParticleRight: {
    right: 9,
    bottom: 36,
  },
  splashTitle: {
    color: '#003ec7',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.5,
    fontWeight: '900',
  },
  splashStatus: {
    color: '#737688',
    fontSize: 14,
    lineHeight: 20,
    marginTop: -12,
  },
  splashProgressTrack: {
    width: 160,
    height: 4,
    borderRadius: 999,
    backgroundColor: '#eaedff',
    overflow: 'hidden',
  },
  splashProgressFill: {
    height: 4,
    borderRadius: 999,
    backgroundColor: '#0052ff',
  },
  splashFooter: {
    alignItems: 'center',
    gap: 14,
    marginBottom: 32,
  },
  splashTagline: {
    color: '#434656',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  splashVersionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    opacity: 0.4,
  },
  splashVersionDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#737688',
  },
  splashVersion: {
    color: '#737688',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.6,
    fontWeight: '700',
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {fontSize: 34, fontWeight: '800', color: '#fff'},
  headerRight: {alignItems: 'flex-end', gap: 6},
  headerAction: {
    minHeight: 38,
    borderRadius: 999,
    backgroundColor: '#15314a',
    borderWidth: 1,
    borderColor: '#1fa2ff',
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerActionText: {color: '#1fa2ff', fontSize: 15, fontWeight: '900'},
  counter: {color: '#f6a623', fontSize: 16, fontWeight: '700'},
  listenBadge: {color: '#777', fontSize: 12, fontWeight: '700'},
  listenOn: {color: '#1fa2ff'},
  notice: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#2a2a2a',
    paddingVertical: 8,
  },
  noticeText: {color: '#d7a642', textAlign: 'center', fontSize: 14},
  content: {flex: 1, padding: 18},
  linkCenter: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingBottom: 18,
  },
  linkCard: {
    padding: 28,
    borderRadius: 14,
    backgroundColor: '#f7f7f7',
    alignItems: 'center',
  },
  cardTitle: {fontSize: 22, fontWeight: '800', color: '#191919', textAlign: 'center'},
  cardDesc: {
    marginTop: 18,
    color: '#96989f',
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
  },
  primaryButton: {
    marginTop: 28,
    backgroundColor: '#3798e8',
    paddingVertical: 14,
    paddingHorizontal: 56,
    borderRadius: 8,
  },
  primaryButtonWide: {
    marginTop: 18,
    backgroundColor: '#3798e8',
    paddingVertical: 15,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: 'center',
  },
  disabled: {opacity: 0.55},
  primaryText: {color: '#fff', fontWeight: '700', fontSize: 18},
  dangerButton: {
    marginTop: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  dangerText: {color: '#ff3b64', fontSize: 16, fontWeight: '800'},
  warningButton: {
    marginHorizontal: 18,
    marginTop: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#d7a642',
    paddingVertical: 14,
    alignItems: 'center',
  },
  warningText: {color: '#d7a642', fontSize: 16, fontWeight: '900'},
  secondaryButton: {marginTop: 14, paddingVertical: 6, paddingHorizontal: 12},
  secondaryDisabled: {opacity: 0.55},
  secondaryText: {color: '#e91b54', fontSize: 16, fontWeight: '700'},
  secondaryTextDisabled: {color: '#7b808a'},
  qr: {
    marginTop: 22,
    width: 260,
    height: 260,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  qrExpiryBox: {
    width: '100%',
    marginTop: 14,
    borderRadius: 12,
    backgroundColor: '#eef2f8',
    padding: 10,
  },
  qrExpiryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 8,
  },
  qrExpiryLabel: {
    color: '#626b78',
    fontSize: 13,
    fontWeight: '800',
  },
  qrExpiryTime: {
    color: '#e91b54',
    fontSize: 16,
    fontWeight: '900',
  },
  qrExpiryTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: '#d5dce7',
    overflow: 'hidden',
  },
  qrExpiryFill: {
    height: 7,
    borderRadius: 999,
    backgroundColor: '#e91b54',
  },
  status: {marginTop: 14, color: '#555', textAlign: 'center'},
  page: {flex: 1},
  pageTitle: {fontSize: 28, color: '#fff', fontWeight: '800', marginBottom: 16},
  pageHint: {color: '#989ba5', fontSize: 14, marginTop: -10, marginBottom: 14},
  watchPage: {flex: 1, gap: 14},
  emptyCard: {
    backgroundColor: '#1d1d1f',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#2b2b30',
  },
  emptyTitle: {color: '#fff', fontSize: 18, fontWeight: '800', marginBottom: 8},
  rowBetween: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  linkText: {color: '#3798e8', fontWeight: '700'},
  empty: {color: '#989ba5', fontSize: 16, lineHeight: 24},
  authContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  authTitle: {color: '#fff', fontSize: 36, fontWeight: '900', textAlign: 'center'},
  authDesc: {
    color: '#989ba5',
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 24,
  },
  authInput: {
    minHeight: 54,
    borderRadius: 14,
    backgroundColor: '#17181d',
    borderWidth: 1,
    borderColor: '#303440',
    color: '#fff',
    fontSize: 17,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  authSwitch: {color: '#4397df', textAlign: 'center', marginTop: 18, fontSize: 16},
  authStatus: {color: '#d7a642', textAlign: 'center', marginTop: 14, lineHeight: 22},
  expiredBox: {
    backgroundColor: '#17181d',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#303440',
    padding: 18,
    marginBottom: 8,
  },
  expiredLabel: {color: '#989ba5', fontSize: 14},
  expiredValue: {color: '#fff', fontSize: 22, fontWeight: '900', marginTop: 6},
  searchBox: {
    height: 54,
    borderRadius: 16,
    backgroundColor: '#17181d',
    borderWidth: 1,
    borderColor: '#2c2f38',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  messageSubTabs: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
    backgroundColor: '#17181d',
    borderRadius: 16,
    padding: 5,
    borderWidth: 1,
    borderColor: '#2c2f38',
  },
  messageSubTab: {
    flex: 1,
    minHeight: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  messageSubTabActive: {backgroundColor: '#1fa2ff'},
  messageSubTabText: {
    color: '#8f96a4',
    fontSize: 13,
    fontWeight: '900',
    textAlign: 'center',
  },
  messageSubTabTextActive: {color: '#fff'},
  historyPager: {
    minHeight: 54,
    borderRadius: 16,
    backgroundColor: '#17181d',
    borderWidth: 1,
    borderColor: '#2c2f38',
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  historyPagerText: {color: '#d5d7dc', fontSize: 14, fontWeight: '800'},
  historyPagerActions: {flexDirection: 'row', gap: 8},
  historyPagerButton: {
    minHeight: 34,
    borderRadius: 12,
    backgroundColor: '#1fa2ff',
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyPagerButtonDisabled: {opacity: 0.42},
  historyPagerButtonText: {color: '#fff', fontSize: 13, fontWeight: '900'},
  searchIcon: {color: '#777d8d', fontSize: 24, marginRight: 8},
  searchInput: {flex: 1, color: '#fff', fontSize: 16, paddingVertical: 0},
  groupCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1d1d1f',
    borderRadius: 22,
    padding: 16,
    marginBottom: 12,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: '#183044',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarText: {color: '#2da2ff', fontSize: 24, fontWeight: '800'},
  groupInfo: {flex: 1},
  groupTitle: {color: '#fff', fontSize: 18, fontWeight: '800'},
  groupMeta: {color: '#8d91a0', fontSize: 15, marginTop: 6},
  messageCard: {
    backgroundColor: '#1d1d1f',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
  },
  messageMeta: {color: '#7b879b', marginTop: 4, fontSize: 13},
  messageText: {color: '#d5d7dc', marginTop: 6, fontSize: 15},
  rideCard: {
    backgroundColor: '#f4f5f7',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#cfd4da',
    padding: 14,
    marginBottom: 14,
  },
  rideHeader: {flexDirection: 'row', alignItems: 'flex-start'},
  rideMessage: {flex: 1, color: '#1d1f23', fontSize: 17, fontWeight: '900'},
  rideMetaRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rideGroup: {flex: 1, color: '#41a36b', fontSize: 15, fontWeight: '700'},
  rideSender: {flex: 1, color: '#2d6d9d', fontSize: 15, fontWeight: '700', textAlign: 'right'},
  rideActions: {flexDirection: 'row', gap: 14, marginTop: 16},
  autoSkipBox: {
    marginTop: 14,
    borderRadius: 12,
    backgroundColor: '#e9edf3',
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 10,
  },
  autoSkipTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: '#cfd6df',
    overflow: 'hidden',
  },
  autoSkipFill: {
    height: 7,
    borderRadius: 999,
    backgroundColor: '#ef3f5d',
  },
  takeButton: {
    flex: 1,
    backgroundColor: '#0b84d8',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
  },
  takeText: {color: '#fff', fontWeight: '900', fontSize: 18},
  skipButton: {
    flex: 1,
    backgroundColor: '#d9dbe1',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
  },
  skipText: {color: '#222', fontWeight: '800', fontSize: 18},
  replyPreview: {color: '#6b7280', fontSize: 13, marginTop: 10},
  settingsSection: {
    backgroundColor: '#1c1c1f',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#2d2d31',
    marginBottom: 16,
    overflow: 'hidden',
  },
  accountHeader: {padding: 18, borderBottomWidth: 1, borderBottomColor: '#2d2d31'},
  accountName: {color: '#fff', fontSize: 22, fontWeight: '900'},
  accountPhone: {color: '#989ba5', marginTop: 6, fontSize: 16},
  accountNotice: {paddingHorizontal: 18, paddingTop: 14},
  settingRow: {
    minHeight: 68,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#2d2d31',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  settingTitleRow: {flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1},
  settingTitle: {color: '#e3e3e8', fontSize: 19, flexShrink: 1},
  boldSettingTitle: {fontSize: 21, fontWeight: '900'},
  infoIcon: {
    color: '#1fa2ff',
    borderColor: '#1fa2ff',
    borderWidth: 2,
    width: 28,
    height: 28,
    borderRadius: 14,
    textAlign: 'center',
    lineHeight: 24,
    fontSize: 18,
    fontWeight: '900',
  },
  valueRow: {flexDirection: 'row', alignItems: 'center', gap: 10},
  settingValue: {color: '#4397df', fontSize: 18},
  chevron: {color: '#e1e1e1', fontSize: 42, lineHeight: 42},
  settingDivider: {height: 1, backgroundColor: '#313137', marginHorizontal: 18},
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
    padding: 16,
  },
  soundSelectSheet: {
    backgroundColor: '#1c1c1f',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#343842',
    padding: 18,
    gap: 10,
  },
  soundSelectTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '900',
    marginBottom: 2,
  },
  soundSelectDesc: {color: '#9ba1ad', fontSize: 15, marginBottom: 8},
  soundOption: {
    minHeight: 68,
    borderRadius: 16,
    backgroundColor: '#111216',
    borderWidth: 1,
    borderColor: '#2f333d',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  soundOptionActive: {
    borderColor: '#1fa2ff',
    backgroundColor: '#102235',
  },
  soundOptionTextWrap: {flex: 1, gap: 4},
  soundOptionTitle: {color: '#f5f7fb', fontSize: 17, fontWeight: '900'},
  soundOptionDesc: {color: '#8f96a4', fontSize: 13, lineHeight: 18},
  soundOptionCheck: {
    width: 30,
    textAlign: 'center',
    color: '#1fa2ff',
    fontSize: 22,
    fontWeight: '900',
  },
  uploadSoundButton: {
    minHeight: 54,
    marginHorizontal: 18,
    marginTop: 12,
    marginBottom: 8,
    borderRadius: 16,
    backgroundColor: '#1fa2ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadSoundButtonText: {color: '#fff', fontSize: 17, fontWeight: '900'},
  soundCancelButton: {
    minHeight: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2a2d34',
  },
  soundCancelButtonText: {color: '#e3e3e8', fontSize: 16, fontWeight: '800'},
  sliderLabel: {color: '#e3e3e8', fontSize: 19, marginHorizontal: 18, marginTop: 14},
  dotSliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 20,
  },
  dotTrack: {
    flex: 1,
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 3,
    borderBottomColor: '#101010',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#5c5f66',
    marginBottom: -5,
  },
  dotActive: {backgroundColor: '#1fa2ff'},
  dotThumb: {width: 34, height: 34, borderRadius: 17, marginBottom: -18},
  sliderValue: {width: 48, textAlign: 'right', color: '#e3e3e8', fontSize: 20},
  keywordEditor: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  keywordInput: {
    flex: 1,
    minHeight: 44,
    color: '#e3e3e8',
    fontSize: 17,
    paddingVertical: 8,
  },
  keywordButtons: {flexDirection: 'row', gap: 10},
  roundAction: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#f1f3f6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundActionText: {color: '#168fe4', fontSize: 22, fontWeight: '900'},
  expandText: {
    color: '#e3e3e8',
    fontSize: 18,
    textAlign: 'center',
    paddingBottom: 18,
  },
  settingsCard: {
    backgroundColor: '#17181d',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#2b2f3a',
    marginBottom: 16,
  },
  settingsTitle: {color: '#fff', fontSize: 19, fontWeight: '900'},
  settingsDesc: {color: '#989ba5', fontSize: 14, lineHeight: 21, marginTop: 8},
  settingsSyncStatus: {
    color: '#c9942d',
    fontSize: 14,
    marginTop: -8,
    marginBottom: 12,
  },
  editableSettingBlock: {
    paddingHorizontal: 18,
    paddingTop: 16,
  },
  editableSettingTitle: {
    color: '#e3e3e8',
    fontSize: 19,
    fontWeight: '800',
  },
  inputLabel: {color: '#cfd3dc', fontSize: 14, fontWeight: '800', marginTop: 16},
  settingsInput: {
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: '#101114',
    borderWidth: 1,
    borderColor: '#303440',
    color: '#fff',
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 10,
    textAlignVertical: 'top',
  },
  settingsInputInSection: {
    marginHorizontal: 18,
    marginBottom: 16,
  },
  soundFileInput: {
    marginHorizontal: 18,
    marginBottom: 14,
    color: '#bfc5d2',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#1b1b1d',
    borderTopWidth: 1,
    borderTopColor: '#2a2a2d',
    paddingBottom: 8,
    paddingTop: 8,
  },
  tabButton: {flex: 1, alignItems: 'center', paddingVertical: 8},
  tabIcon: {color: '#686d7d', fontSize: 26, fontWeight: '800', lineHeight: 28},
  tabText: {color: '#686d7d', fontWeight: '700', fontSize: 13},
  tabTextActive: {color: '#1fa2ff'},
});

export default App;
