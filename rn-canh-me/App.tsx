import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  FlatList,
  Modal,
  NativeEventEmitter,
  NativeModules,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import nodejs from 'nodejs-mobile-react-native';
import type {Purchase} from 'react-native-iap';
import { API_BASE_URL, API_BASE_URLS } from './src/apiConfig';
import { QR_EXPIRES_IN_SECONDS } from './src/constants';
import { TabButton } from './src/components/AppNavigation';
import { AuthScreen } from './src/components/AuthScreen';
import { LinkAccountCard } from './src/components/LinkAccountCard';
import { SplashScreen } from './src/components/SplashScreen';
import {
  DotSlider,
  KeywordEditor,
  SettingSwitchRow,
  SoundSelectModal,
  ValueSettingRow,
} from './src/components/SettingsControls';
import {
  GroupList,
  MessageSubTabButton,
  RideHistoryList,
  RideMessageCard,
} from './src/components/MessageLists';
import type {
  AuthSession,
  AuthUser,
  MessagesSubTab,
  NotificationSoundType,
  SubscriptionPlan,
  SubscriptionUsageSummary,
  Tab,
  ZaloGroup,
  ZaloMessage,
} from './src/domain/types';
import {
  disconnectIap,
  finishIapPurchase,
  getIapDisplayPrice,
  listenForIapPurchases,
  loadIapProducts,
  restoreIapPurchases,
  startIapPurchase,
  type IapProductMap,
} from './src/services/iap';

type RideHistoryPage = {
  items: ZaloMessage[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type EngineEvent = {
  type: string;
  payload?: Record<string, unknown>;
};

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

const { CanhMeNotifications } = NativeModules as {
  CanhMeNotifications?: NotificationBridge;
};

const SPLASH_MIN_DURATION_MS = 1800;
const STORAGE_KEYS = {
  auth: 'canh_me.auth_session',
  settings: 'canh_me.settings',
  watchingIds: 'canh_me.watching_ids',
  zaloCredentials: 'canh_me.zalo_credentials',
};

let commandSeq = 0;

function sendCommand(type: string, payload: Record<string, unknown> = {}) {
  commandSeq += 1;
  nodejs.channel.send(JSON.stringify({ id: commandSeq, type, payload }));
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

function getFilterText(item: ZaloMessage) {
  return [item.conversationTitle, item.senderName, item.text]
    .filter(Boolean)
    .join(' ');
}

function isSubscriptionExpired(user: AuthUser) {
  if (user.subscriptionStatus === 'trial') return false;
  return (
    user.subscriptionStatus === 'expired' ||
    (user.subscriptionStatus === 'active' &&
      new Date(user.subscriptionExpiresAt || '').getTime() <= Date.now())
  );
}

function canListenForMessages(user: AuthUser) {
  return (
    user.subscriptionStatus === 'active' &&
    !isSubscriptionExpired(user) &&
    user.subscriptionPlanNotificationsEnabled !== false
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

function getResetPeriodLabel(value?: string) {
  const labels: Record<string, string> = {
    day: 'Theo ngày',
    week: 'Theo tuần',
    month: 'Theo tháng',
    same_day: 'Đến hết ngày',
    none: 'Không reset',
  };
  return labels[value || 'none'] || 'Không reset';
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
  const [authConfirmPassword, setAuthConfirmPassword] = useState('');
  const [authFullName, setAuthFullName] = useState('');
  const [authStatus, setAuthStatus] = useState('');
  const [settingsSyncStatus, setSettingsSyncStatus] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [plansLoading, setPlansLoading] = useState(false);
  const [plansError, setPlansError] = useState('');
  const [iapProducts, setIapProducts] = useState<IapProductMap>({});
  const [iapStatus, setIapStatus] = useState('');
  const [iapLoading, setIapLoading] = useState(false);
  const [usageSummary, setUsageSummary] =
    useState<SubscriptionUsageSummary | null>(null);
  const [usageLoading, setUsageLoading] = useState(false);
  const [usageError, setUsageError] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [pendingIapPlanId, setPendingIapPlanId] = useState('');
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
  const [replyTemplate, setReplyTemplate] = useState('Em xác nhận ạ');
  const [includeKeywords, setIncludeKeywords] = useState(
    'tin, đón, trả, đi, sân bay, bến xe, km, 250k, 300k, kcn, bệnh viện, bv',
  );
  const [excludeKeywords, setExcludeKeywords] = useState(
    'hủy, huỷ, đã nhận, full, xong',
  );
  const [messageSearch, setMessageSearch] = useState('');
  const [messagesSubTab, setMessagesSubTab] = useState<MessagesSubTab>('all');
  const [showWatchingNotificationsOnly, setShowWatchingNotificationsOnly] =
    useState(false);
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
  const [autoReplyExpanded, setAutoReplyExpanded] = useState(false);
  const [zaloCredentials, setZaloCredentials] = useState<Record<
    string,
    unknown
  > | null>(null);
  const watchingIdsRef = useRef<Set<string>>(new Set());
  const notifiedMessageIdsRef = useRef<Set<string>>(new Set());
  const autoSkipTimersRef = useRef<
    Record<string, ReturnType<typeof setTimeout>>
  >({});
  const messagesRef = useRef<ZaloMessage[]>([]);
  const replyTemplateRef = useRef(replyTemplate);
  const syncedSettingsTokenRef = useRef<string | null>(null);
  const syncedUserTokenRef = useRef<string | null>(null);
  const lastServerSettingsJsonRef = useRef('');
  const lastSavedSettingsJsonRef = useRef('');
  const settingsSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const pendingIapPlanIdRef = useRef('');
  const canUseApp = Boolean(
    authSession && canListenForMessages(authSession.user),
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
    refreshAuthUser(authSession.accessToken).catch(error => {
      setAuthStatus(String(error instanceof Error ? error.message : error));
    });
    syncSettingsFromBackend(authSession.accessToken).catch(error => {
      setAuthStatus(String(error instanceof Error ? error.message : error));
    });
    // Auth/settings sync should run once per auth token.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authSession, storageLoaded]);

  useEffect(() => {
    if (!authSession) return;
    loadSubscriptionPlans();
    if (authSession.user.subscriptionStatus === 'active') {
      loadUsageSummary();
    } else {
      setUsageSummary(null);
      setUsageError('');
      setUsageLoading(false);
    }
  }, [authSession]);

  useEffect(() => {
    setIapStatus('');
  }, [selectedPlanId]);

  useEffect(() => {
    pendingIapPlanIdRef.current = pendingIapPlanId;
  }, [pendingIapPlanId]);

  useEffect(() => {
    const stopListening = listenForIapPurchases(handleIapPurchaseUpdate, error => {
      setIapLoading(false);
      setPendingIapPlanId('');
      setIapStatus(error.message || 'Không hoàn tất được giao dịch IAP.');
    });
    return () => {
      stopListening();
      disconnectIap().catch(() => undefined);
    };
    // IAP listeners should be attached once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      saveSettingsToBackend(
        authSession.accessToken,
        payload,
        payloadJson,
      ).catch(error => {
        setSettingsSyncStatus(
          String(error instanceof Error ? error.message : error),
        );
      });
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
      (event: { action?: string; messageId?: string }) => {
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
      resetZaloLinkState(
        'Đã hủy liên kết Zalo. Bấm Liên kết ngay để lấy QR mới.',
      );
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
      const error = payload.error as { message?: string } | undefined;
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
      setQrStatus('Đã gửi phản hồi xác nhận.');
    }
    if (event.type === 'command:error') {
      const error = payload.error as { message?: string } | undefined;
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
    Object.values(autoSkipTimersRef.current).forEach(timer =>
      clearTimeout(timer),
    );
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
        item.id === group.id ? { ...item, isWatching: value } : item,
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
            isRideMessage(
              getFilterText(item),
              includeKeywordList,
              excludeKeywordList,
            )) &&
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
  const activeNotificationCount = useMemo(() => {
    const now = Date.now();
    return Object.values(autoSkipDeadlines).filter(deadline => deadline > now)
      .length;
  }, [autoSkipDeadlines]);

  const selectPlanForPayment = useCallback((planId: string) => {
    setSelectedPlanId(planId);
    setPaymentModalVisible(true);
    setIapStatus('');
  }, []);

  const notificationMessages = useMemo(
    () =>
      showWatchingNotificationsOnly
        ? messages.filter(item => watchedIds.has(item.conversationId))
        : messages,
    [messages, showWatchingNotificationsOnly, watchedIds],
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
      const next = { ...current };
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
          const next = { ...current };
          delete next[message.id];
          return next;
        });
        delete autoSkipTimersRef.current[message.id];
      }, autoSkipSeconds * 1000);
    },
    [autoSkipSeconds, clearAutoSkipTimer],
  );

  useEffect(() => {
    if (
      !notifyOnRide ||
      !canUseApp ||
      !CanhMeNotifications ||
      authSession?.user.subscriptionPlanNotificationsEnabled === false
    ) {
      return;
    }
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
    canUseApp,
    notifyOnRide,
    playRideSound,
    notificationSoundType,
    notificationSoundName,
    dedupeNotifications,
    authSession?.user.subscriptionPlanNotificationsEnabled,
  ]);

  useEffect(() => {
    if (!canUseApp) return;
    for (const item of watchFeed) {
      scheduleAutoSkip(item);
    }
  }, [canUseApp, scheduleAutoSkip, watchFeed]);

  useEffect(() => {
    if (!autoAccept || !canUseApp) return;
    for (const item of watchFeed) {
      if (!pendingReplyIds.has(item.id) && !handledMessageIds.has(item.id)) {
        markMessageHandled(item, 'take');
      }
    }
    // Auto accept should react only to new eligible messages and the toggle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoAccept, canUseApp, watchFeed, handledMessageIds, pendingReplyIds]);

  async function markMessageHandled(message: ZaloMessage, action: 'take' | 'skip') {
    clearAutoSkipTimer(message.id);
    if (action === 'take') {
      setPendingReplyIds(current => {
        const next = new Set(current);
        next.add(message.id);
        return next;
      });
      try {
        await consumeUsage(message.id);
      } catch (error) {
        setQrStatus(String(error instanceof Error ? error.message : error));
        setPendingReplyIds(current => {
          const next = new Set(current);
          next.delete(message.id);
          return next;
        });
        return;
      }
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

  function normalizeKeywords(
    value: string[] | string | undefined,
    fallback: string,
  ) {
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
    if (value === 'default') return 'Mặc định';
    if (value === 'beep') return 'Bíp';
    if (value === 'silent') return 'Tắt âm';
    if (value === 'custom') return 'File custom';
    return 'Mặc định';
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
        `Đã chọn âm báo: ${
          sound.label || sound.fileName
        }. iOS hỗ trợ .caf, .aiff, .wav dưới 30 giây.`,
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
    setDedupeNotifications(settings.dedupeNotifications ?? dedupeNotifications);
    setFilterNotifications(settings.filterNotifications ?? filterNotifications);
    setAutoSkipSeconds(
      settings.autoSkipSeconds ??
        settings.notificationDuration ??
        autoSkipSeconds,
    );
    setNotificationFontSize(
      settings.notificationFontSize ?? notificationFontSize,
    );
    setTapToQuickReceive(settings.tapToQuickReceive ?? tapToQuickReceive);
    setSwipeToReply(settings.swipeToReply ?? swipeToReply);
    setButtonPosition(settings.buttonPosition ?? buttonPosition);
    setAutoAccept(settings.autoAccept ?? autoAccept);
  }

  async function loadSubscriptionPlans() {
    setPlansLoading(true);
    setPlansError('');
    try {
      let plansData: SubscriptionPlan[] | null = null;
      let lastError: unknown = null;
      for (const baseUrl of API_BASE_URLS) {
        try {
          const response = await fetch(`${baseUrl}/subscription-plans`);
          const data = await response.json();
          if (!response.ok) {
            throw new Error(data?.message || 'Không tải được bảng giá.');
          }
          plansData = data as SubscriptionPlan[];
          break;
        } catch (error) {
          lastError = error;
        }
      }
      if (!plansData) {
        throw lastError instanceof Error
          ? lastError
          : new Error('Không tải được bảng giá.');
      }
      setPlans(plansData);
      const productIds = plansData
        .map(plan => plan.iapProductId || '')
        .filter(Boolean);
      if (productIds.length) {
        try {
          setIapProducts(await loadIapProducts(productIds));
          setIapStatus('');
        } catch (error) {
          setIapProducts({});
          setIapStatus(
            String(
              error instanceof Error
                ? error.message
                : 'Không tải được sản phẩm IAP.',
            ),
          );
        }
      }
    } catch (error) {
      setPlansError(String(error instanceof Error ? error.message : error));
    } finally {
      setPlansLoading(false);
    }
  }

  async function refreshAuthUser(accessToken: string) {
    if (syncedUserTokenRef.current === accessToken) return;
    syncedUserTokenRef.current = accessToken;
    const response = await fetch(`${API_BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data?.message || 'Không tải được tài khoản.');
    }
    if (!data) return;
    setAuthSession(current =>
      current?.accessToken === accessToken
        ? {...current, user: data as AuthUser}
        : current,
    );
  }

  async function loadUsageSummary() {
    if (!authSession) return;
    setUsageLoading(true);
    setUsageError('');
    try {
      const response = await fetch(`${API_BASE_URL}/subscription-usage/summary`, {
        headers: { Authorization: `Bearer ${authSession.accessToken}` },
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.message || 'Không tải được số lượt sử dụng.');
      }
      setUsageSummary(data as SubscriptionUsageSummary);
    } catch (error) {
      setUsageError(String(error instanceof Error ? error.message : error));
    } finally {
      setUsageLoading(false);
    }
  }

  async function consumeUsage(messageId: string) {
    if (!authSession) return null;
    const response = await fetch(`${API_BASE_URL}/subscription-usage/consume`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authSession.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ messageId }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data?.message || 'Gói hiện tại không còn lượt sử dụng.');
    }
    const summary = data as SubscriptionUsageSummary;
    setUsageSummary(summary);
    return summary;
  }

  function formatPrice(value: number, periodLabel?: string) {
    return `${Number(value || 0).toLocaleString('vi-VN')}đ/${
      periodLabel || 'Tháng'
    }`;
  }

  async function purchasePlanWithIap(plan: SubscriptionPlan) {
    if (!authSession) {
      setIapStatus('Bạn cần đăng nhập để mua gói.');
      return;
    }
    if (!plan.iapProductId) {
      setIapStatus('Gói này chưa cấu hình IAP Product ID.');
      return;
    }
    if (!iapProducts[plan.iapProductId]) {
      setIapStatus('Store chưa trả sản phẩm này. Kiểm tra Product ID trên App Store/Google Play.');
      return;
    }
    try {
      setIapLoading(true);
      setPendingIapPlanId(plan._id);
      setIapStatus('Đang mở thanh toán qua store...');
      await startIapPurchase(plan.iapProductId, authSession.user.id || authSession.user.phone);
    } catch (error) {
      setPendingIapPlanId('');
      setIapLoading(false);
      setIapStatus(String(error instanceof Error ? error.message : error));
    }
  }

  async function handleIapPurchaseUpdate(purchase: Purchase) {
    const plan =
      plans.find(item => item.iapProductId === purchase.productId) ||
      plans.find(item => item._id === pendingIapPlanIdRef.current);
    if (!authSession || !plan) {
      setIapStatus('Không tìm thấy gói tương ứng với giao dịch IAP.');
      setIapLoading(false);
      return;
    }
    try {
      setIapLoading(true);
      setIapStatus('Đang xác thực giao dịch...');
      const response = await fetch(`${API_BASE_URL}/iap-purchases/verify`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authSession.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          planId: plan._id,
          productId: purchase.productId,
          platform: purchase.platform === 'android' ? 'android' : 'ios',
          transactionId:
            purchase.transactionId ||
            purchase.id ||
            purchase.purchaseToken ||
            '',
          purchaseToken: purchase.purchaseToken || '',
          rawPurchase: purchase,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.message || 'Không xác thực được giao dịch.');
      }
      await finishIapPurchase(purchase, true);
      if (data?.user) {
        setAuthSession(current =>
          current
            ? {...current, user: data.user as AuthUser}
            : current,
        );
      } else {
        await refreshAuthUser(authSession.accessToken);
      }
      await loadUsageSummary();
      setPaymentModalVisible(false);
      setIapStatus('Mua gói thành công.');
      setAuthStatus('Mua gói thành công.');
    } catch (error) {
      setIapStatus(String(error instanceof Error ? error.message : error));
    } finally {
      setIapLoading(false);
      setPendingIapPlanId('');
    }
  }

  async function restorePurchases() {
    if (!authSession) {
      setIapStatus('Bạn cần đăng nhập để khôi phục mua hàng.');
      return;
    }
    try {
      setIapLoading(true);
      setIapStatus('Đang tìm giao dịch cần khôi phục...');
      const purchases = await restoreIapPurchases();
      const matched = purchases.filter(purchase =>
        plans.some(plan => plan.iapProductId === purchase.productId),
      );
      if (!matched.length) {
        setIapStatus('Không tìm thấy giao dịch IAP nào cần khôi phục.');
        return;
      }
      for (const purchase of matched) {
        await handleIapPurchaseUpdate(purchase);
      }
    } catch (error) {
      setIapStatus(String(error instanceof Error ? error.message : error));
    } finally {
      setIapLoading(false);
    }
  }

  async function syncSettingsFromBackend(accessToken: string) {
    setSettingsSyncStatus('Đang tải cài đặt...');
    const response = await fetch(`${API_BASE_URL}/settings`, {
      headers: { Authorization: `Bearer ${accessToken}` },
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
      createdAt: new Date(
        String(item.messageCreatedAt || item.createdAt),
      ).getTime(),
    };
  }

  async function loadRideHistory(page = rideHistoryPage) {
    if (!authSession) return;
    setRideHistoryLoading(true);
    try {
      const response = await fetch(
        `${API_BASE_URL}/ride-history?page=${page}&limit=20`,
        { headers: { Authorization: `Bearer ${authSession.accessToken}` } },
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
      if (!authPhone.trim()) {
        throw new Error('Vui lòng nhập số điện thoại.');
      }
      if (!authPassword) {
        throw new Error('Vui lòng nhập mật khẩu.');
      }
      if (authMode === 'register') {
        if (!authFullName.trim()) {
          throw new Error('Vui lòng nhập họ tên.');
        }
        if (authPassword !== authConfirmPassword) {
          throw new Error('Mật khẩu nhập lại không khớp.');
        }
      }
      const endpoint = authMode === 'login' ? 'login' : 'register';
      const body =
        authMode === 'login'
          ? { phone: authPhone, password: authPassword }
          : {
              phone: authPhone,
              password: authPassword,
              fullName: authFullName,
            };
      const response = await fetch(`${API_BASE_URL}/auth/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
    resetZaloLinkState(
      'Đã hủy liên kết Zalo. Bấm Liên kết ngay để lấy QR mới.',
    );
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
        confirmPassword={authConfirmPassword}
        fullName={authFullName}
        loading={authLoading}
        status={authStatus}
        onModeChange={setAuthMode}
        onPhoneChange={setAuthPhone}
        onPasswordChange={setAuthPassword}
        onConfirmPasswordChange={setAuthConfirmPassword}
        onFullNameChange={setAuthFullName}
        onSubmit={submitAuth}
      />
    );
  }

  if (isSubscriptionExpired(authSession.user)) {
    return (
      <UpgradeExpiredScreen
        user={authSession.user}
        plans={plans}
        plansLoading={plansLoading}
        plansError={plansError}
        selectedPlanId={selectedPlanId}
        paymentModalVisible={paymentModalVisible}
        iapProducts={iapProducts}
        iapLoading={iapLoading}
        iapStatus={iapStatus}
        pendingIapPlanId={pendingIapPlanId}
        status={authStatus}
        formatPrice={formatPrice}
        onSelectPlan={selectPlanForPayment}
        onClosePayment={() => setPaymentModalVisible(false)}
        onRefreshPlans={loadSubscriptionPlans}
        onPurchasePlan={purchasePlanWithIap}
        onRestorePurchases={restorePurchases}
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
          ) : null}
        </View>
      </View>

      {tab === 'watch' && canUseApp ? (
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
        <TabButton
          label="Canh me"
          tab="watch"
          activeTab={tab}
          setTab={setTab}
          badgeCount={activeNotificationCount}
        />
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
    if (!canUseApp && (tab === 'watch' || tab === 'messages')) {
      return (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Cần nâng cấp để lắng nghe</Text>
          <Text style={styles.empty}>
            Gói trial chỉ dùng để xem tài khoản và chọn gói nâng cấp. Sau khi
            admin kích hoạt gói, app mới lắng nghe nhóm và đẩy thông báo.
          </Text>
          <Pressable style={styles.primaryButtonWide} onPress={() => setTab('account')}>
            <Text style={styles.primaryText}>Chọn gói nâng cấp</Text>
          </Pressable>
        </View>
      );
    }

    if (!linked && (tab === 'watch' || tab === 'messages')) {
      return (
        <LinkAccountCard
          qrCode={qrCode}
          qrImageUri={qrImageUri}
          qrExpiresAt={qrExpiresAt}
          qrGeneratedAt={qrGeneratedAt}
          qrStatus={qrStatus}
          engineReady={engineReady}
          onStartLogin={startLogin}
          onExpired={() => {
            setQrCode(null);
            setQrImageUri(null);
            setQrExpiresAt(null);
            setQrGeneratedAt(null);
            setQrStatus('QR đã hết hạn. Bấm liên kết để lấy mã mới.');
          }}
        />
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
                mới, card xác nhận sẽ xuất hiện rõ ở màn hình này.
              </Text>
            </View>
          ) : (
            <FlatList
              data={watchFeed}
              keyExtractor={item => item.id}
              renderItem={({ item }) => (
                <RideMessageCard
                  message={item}
                  replyText={replyTemplate}
                  isSending={pendingReplyIds.has(item.id)}
                  autoSkipSeconds={autoSkipSeconds}
                  autoSkipDeadline={autoSkipDeadlines[item.id]}
                  tapToQuickReceive={tapToQuickReceive}
                  swipeToReply={swipeToReply}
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
          <Pressable
            style={styles.filterNotificationButton}
            onPress={() => setShowWatchingNotificationsOnly(value => !value)}
          >
            <Text style={styles.filterNotificationText}>
              {showWatchingNotificationsOnly
                ? 'Đang xem tin nhóm đã đánh dấu'
                : 'Hiển thị toàn bộ tin nhắn đến các nhóm đã đánh dấu'}
            </Text>
          </Pressable>
          <FlatList
            data={notificationMessages}
            keyExtractor={item => item.id}
            ListEmptyComponent={
              <Text style={styles.empty}>Chưa có tin mới.</Text>
            }
            renderItem={({ item }) => (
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
              title="Đẩy TB"
              info
              infoText="Gửi thông báo tin mới lên thiết bị khi app nhận được nội dung phù hợp."
              value={notifyOnRide}
              onValueChange={setNotifyOnRide}
            />
            <SettingSwitchRow
              title="Âm báo"
              info
              infoText="Bật hoặc tắt âm thanh khi có thông báo tin mới."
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
              title="Lọc trùng"
              info
              infoText="Bỏ qua các tin đã xử lý để tránh báo nhiều lần cùng một nội dung."
              value={dedupeNotifications}
              onValueChange={setDedupeNotifications}
            />
            <SettingSwitchRow
              title="Ảnh"
              info
              infoText="Hiển thị ảnh đính kèm trong tin nhắn nếu có."
              value={showImagePreview}
              onValueChange={setShowImagePreview}
            />
            <SettingSwitchRow
              title="Tin thoại"
              info
              infoText="Hiển thị tin nhắn thoại trong danh sách tin."
              value={showVoiceMessage}
              onValueChange={setShowVoiceMessage}
            />
          </View>

          <View style={styles.settingsSection}>
            <SettingSwitchRow
              title="Lọc TB"
              info
              infoText="Chỉ đẩy thông báo khi tin nhắn khớp nhóm từ khóa bên dưới."
              titleStyle={styles.boldSettingTitle}
              value={filterNotifications}
              onValueChange={setFilterNotifications}
            />
            <KeywordEditor
              title="Hiện khi có"
              infoText="App sẽ báo khi tin nhắn chứa một trong các từ này. Để trống nghĩa là không giới hạn từ khóa hiện."
              value={includeKeywords}
              onChangeText={setIncludeKeywords}
              placeholder="Thêm từ khóa"
            />
            <View style={styles.settingDivider} />
            <KeywordEditor
              title="Ẩn khi có"
              infoText="App sẽ bỏ qua tin nhắn nếu chứa một trong các từ này, dù tin đó khớp nhóm từ khóa hiện."
              value={excludeKeywords}
              onChangeText={setExcludeKeywords}
              placeholder="Thêm từ khóa"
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
              title="Bỏ qua sau"
              value={`${autoSkipSeconds}s`}
              onPress={() =>
                setAutoSkipSeconds(current =>
                  current >= 60 ? 15 : current + 15,
                )
              }
            />
            <SettingSwitchRow
              title="Chạm nhận"
              info
              infoText="Chạm vào tin nhắn để xác nhận nhanh thay vì phải bấm nút riêng."
              value={tapToQuickReceive}
              onValueChange={setTapToQuickReceive}
            />
            <View style={styles.editableSettingBlock}>
              <Text style={styles.editableSettingTitle}>Nội dung trả lời</Text>
              <Text style={styles.settingsDesc}>
                Tin nhắn sẽ tự gửi khi bấm “Xác nhận”.
              </Text>
            </View>
            <TextInput
              value={replyTemplate}
              onChangeText={setReplyTemplate}
              placeholder="Em xác nhận ạ"
              placeholderTextColor="#777d8d"
              style={[styles.settingsInput, styles.settingsInputInSection]}
              multiline
              editable
              returnKeyType="done"
              blurOnSubmit
            />
            <SettingSwitchRow
              title="Vuốt trả lời"
              value={swipeToReply}
              onValueChange={setSwipeToReply}
            />
            <ValueSettingRow
              title="Vị trí nút"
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
              infoText="Khi bật, app tự xác nhận tin mới khớp bộ lọc và gửi nội dung trả lời đã cấu hình."
              titleStyle={styles.boldSettingTitle}
              value={autoAccept}
              onValueChange={setAutoAccept}
            />
            <Pressable
              style={styles.expandButton}
              onPress={() => setAutoReplyExpanded(current => !current)}
            >
              <Text style={styles.expandText}>
                {autoReplyExpanded ? 'Thu gọn⌃' : 'Mở rộng⌄'}
              </Text>
            </Pressable>
            {autoReplyExpanded ? (
              <View style={styles.autoReplyPanel}>
                <Text style={styles.autoReplyTitle}>Tự động trả lời</Text>
                <Text style={styles.autoReplyDesc}>
                  {autoAccept
                    ? 'Đang bật: tin khớp bộ lọc sẽ tự nhận và gửi trả lời.'
                    : 'Đang tắt: app chỉ hiện card để bạn tự xác nhận.'}
                </Text>
                <View style={styles.autoReplySummaryRow}>
                  <Text style={styles.autoReplyLabel}>Nội dung</Text>
                  <Text style={styles.autoReplyValue} numberOfLines={2}>
                    {replyTemplate || 'Chưa có nội dung'}
                  </Text>
                </View>
                <View style={styles.autoReplySummaryRow}>
                  <Text style={styles.autoReplyLabel}>Điều kiện</Text>
                  <Text style={styles.autoReplyValue}>
                    {filterNotifications
                      ? 'Theo từ khóa lọc TB'
                      : 'Mọi tin từ nhóm đang canh'}
                  </Text>
                </View>
                <View style={styles.autoReplySummaryRow}>
                  <Text style={styles.autoReplyLabel}>Hiệu lực</Text>
                  <Text style={styles.autoReplyValue}>{autoSkipSeconds}s</Text>
                </View>
                <View style={styles.autoReplySummaryRow}>
                  <Text style={styles.autoReplyLabel}>Thao tác nhanh</Text>
                  <Text style={styles.autoReplyValue}>
                    {[
                      tapToQuickReceive ? 'Chạm nhận' : '',
                      swipeToReply ? 'Vuốt trả lời' : '',
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Chưa bật'}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
        </ScrollView>
      );
    }

    const isTrial = activeSession.user.subscriptionStatus === 'trial';
    return (
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.accountScrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.settingsSection}>
          <View style={styles.accountHeader}>
            <Text style={styles.accountName}>
              {activeSession.user.fullName}
            </Text>
            <Text style={styles.accountPhone}>{activeSession.user.phone}</Text>
          </View>
          <ValueSettingRow
            title="Gói nâng cấp"
            value={
              activeSession.user.subscriptionPlanName ||
              (isTrial ? 'Trial' : activeSession.user.subscriptionStatus)
            }
            onPress={() => {}}
          />
          {isTrial ? (
            <View style={styles.accountNotice}>
              <Text style={styles.emptyTitle}>Trial chưa mở lắng nghe</Text>
              <Text style={styles.empty}>
                Tài khoản trial không có hạn dùng và chưa được lắng nghe nhóm
                hoặc nhận thông báo. Hãy chọn một gói bên dưới để nâng cấp.
              </Text>
            </View>
          ) : (
            <>
              <ValueSettingRow
                title="Hạn dùng"
                value={new Date(
                  activeSession.user.subscriptionExpiresAt || '',
                ).toLocaleDateString('vi-VN')}
                onPress={() => {}}
              />
              <UsageStatusCard
                summary={usageSummary}
                loading={usageLoading}
                error={usageError}
                onRetry={loadUsageSummary}
              />
            </>
          )}
          <PlanPurchaseSection
            plans={plans}
            loading={plansLoading}
            error={plansError}
            selectedPlanId={selectedPlanId}
            paymentModalVisible={paymentModalVisible}
            iapProducts={iapProducts}
            iapLoading={iapLoading}
            iapStatus={iapStatus}
            pendingIapPlanId={pendingIapPlanId}
            userPhone={activeSession.user.phone}
            formatPrice={formatPrice}
            onSelectPlan={selectPlanForPayment}
            onClosePayment={() => setPaymentModalVisible(false)}
            onRefresh={loadSubscriptionPlans}
            onPurchasePlan={purchasePlanWithIap}
            onRestorePurchases={restorePurchases}
          />
          {authStatus ? <Text style={styles.authStatus}>{authStatus}</Text> : null}
          {linked ? (
            <Pressable style={styles.warningButton} onPress={unlinkZaloAccount}>
              <Text style={styles.warningText}>
                Hủy liên kết tài khoản Zalo
              </Text>
            </Pressable>
          ) : (
            <View style={styles.accountNotice}>
              <Text style={styles.empty}>Chưa liên kết tài khoản Zalo.</Text>
            </View>
          )}
          <Pressable style={styles.dangerButton} onPress={logout}>
            <Text style={styles.dangerText}>Đăng xuất</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }
}

function UsageStatusCard({
  summary,
  loading,
  error,
  onRetry,
}: {
  summary: SubscriptionUsageSummary | null;
  loading: boolean;
  error: string;
  onRetry: () => void;
}) {
  if (loading) {
    return (
      <View style={styles.usageCard}>
        <Text style={styles.usageTitle}>Số lượt sử dụng</Text>
        <Text style={styles.loadingText}>Đang tải số lượt...</Text>
      </View>
    );
  }
  if (error) {
    return (
      <View style={styles.usageCard}>
        <Text style={styles.usageTitle}>Số lượt sử dụng</Text>
        <Text style={styles.errorDesc}>{error}</Text>
        <Pressable style={styles.retryButton} onPress={onRetry}>
          <Text style={styles.retryText}>Thử lại</Text>
        </Pressable>
      </View>
    );
  }
  if (!summary) {
    return (
      <View style={styles.usageCard}>
        <Text style={styles.usageTitle}>Số lượt sử dụng</Text>
        <Text style={styles.empty}>Chưa có dữ liệu lượt dùng.</Text>
      </View>
    );
  }

  const limitLabel = summary.unlimited ? 'Không giới hạn' : String(summary.limit);
  const remainingLabel = summary.unlimited
    ? 'Không giới hạn'
    : String(summary.remaining ?? 0);
  return (
    <View style={styles.usageCard}>
      <Text style={styles.usageTitle}>Số lượt sử dụng</Text>
      <View style={styles.usageGrid}>
        <View style={styles.usageMetric}>
          <Text style={styles.usageMetricLabel}>Đã dùng</Text>
          <Text style={styles.usageMetricValue}>{summary.used}</Text>
        </View>
        <View style={styles.usageMetric}>
          <Text style={styles.usageMetricLabel}>Giới hạn</Text>
          <Text style={styles.usageMetricValue}>{limitLabel}</Text>
        </View>
        <View style={styles.usageMetric}>
          <Text style={styles.usageMetricLabel}>Còn lại</Text>
          <Text style={styles.usageMetricValue}>{remainingLabel}</Text>
        </View>
      </View>
      <Text style={styles.usagePeriod}>
        Chu kỳ: {getResetPeriodLabel(summary.resetPeriod)} · {summary.periodKey}
      </Text>
    </View>
  );
}

function UpgradeExpiredScreen({
  user,
  plans,
  plansLoading,
  plansError,
  selectedPlanId,
  paymentModalVisible,
  iapProducts,
  iapLoading,
  iapStatus,
  pendingIapPlanId,
  status,
  formatPrice,
  onSelectPlan,
  onClosePayment,
  onRefreshPlans,
  onPurchasePlan,
  onRestorePurchases,
  onLogout,
}: {
  user: AuthUser;
  plans: SubscriptionPlan[];
  plansLoading: boolean;
  plansError: string;
  selectedPlanId: string;
  paymentModalVisible: boolean;
  iapProducts: IapProductMap;
  iapLoading: boolean;
  iapStatus: string;
  pendingIapPlanId: string;
  status: string;
  formatPrice: (value: number, periodLabel?: string) => string;
  onSelectPlan: (planId: string) => void;
  onClosePayment: () => void;
  onRefreshPlans: () => void;
  onPurchasePlan: (plan: SubscriptionPlan) => void;
  onRestorePurchases: () => void;
  onLogout: () => void;
}) {
  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.authContainer}
      >
        <Text style={styles.authTitle}>Cần gia hạn</Text>
        <Text style={styles.authDesc}>
          Tài khoản {user.fullName} đã hết hạn nâng cấp. Gia hạn để tiếp tục
          liên kết Zalo, nhận thông báo và phản hồi tin.
        </Text>
        <View style={styles.expiredBox}>
          <Text style={styles.expiredLabel}>Hạn dùng</Text>
          <Text style={styles.expiredValue}>
            {new Date(user.subscriptionExpiresAt || '').toLocaleDateString('vi-VN')}
          </Text>
        </View>
        <PlanPurchaseSection
          plans={plans}
          loading={plansLoading}
          error={plansError}
          selectedPlanId={selectedPlanId}
          paymentModalVisible={paymentModalVisible}
          iapProducts={iapProducts}
          iapLoading={iapLoading}
          iapStatus={iapStatus}
          pendingIapPlanId={pendingIapPlanId}
          userPhone={user.phone}
          formatPrice={formatPrice}
          onSelectPlan={onSelectPlan}
          onClosePayment={onClosePayment}
          onRefresh={onRefreshPlans}
          onPurchasePlan={onPurchasePlan}
          onRestorePurchases={onRestorePurchases}
        />
        <Pressable style={styles.dangerButton} onPress={onLogout}>
          <Text style={styles.dangerText}>Đăng xuất</Text>
        </Pressable>
        {status ? <Text style={styles.authStatus}>{status}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function PlanPurchaseSection({
  plans,
  loading,
  error,
  selectedPlanId,
  paymentModalVisible,
  iapProducts,
  iapLoading,
  iapStatus,
  pendingIapPlanId,
  userPhone,
  formatPrice,
  onSelectPlan,
  onClosePayment,
  onRefresh,
  onPurchasePlan,
  onRestorePurchases,
}: {
  plans: SubscriptionPlan[];
  loading: boolean;
  error: string;
  selectedPlanId: string;
  paymentModalVisible: boolean;
  iapProducts: IapProductMap;
  iapLoading: boolean;
  iapStatus: string;
  pendingIapPlanId: string;
  userPhone: string;
  formatPrice: (value: number, periodLabel?: string) => string;
  onSelectPlan: (planId: string) => void;
  onClosePayment: () => void;
  onRefresh: () => void;
  onPurchasePlan: (plan: SubscriptionPlan) => void;
  onRestorePurchases: () => void;
}) {
  const selectedPlan =
    plans.find(plan => plan._id === selectedPlanId) || null;
  const selectedProduct = selectedPlan?.iapProductId
    ? iapProducts[selectedPlan.iapProductId]
    : undefined;
  const selectedStorePrice = getIapDisplayPrice(selectedProduct);

  return (
    <View style={styles.planSection}>
      <View style={styles.planSectionHead}>
        <Text style={styles.planSectionTitle}>Bảng giá</Text>
        <Pressable onPress={onRefresh}>
          <Text style={styles.planRefreshText}>Làm mới</Text>
        </Pressable>
      </View>
      {loading ? (
        <View style={styles.loadingPanel}>
          <Text style={styles.loadingText}>Đang tải bảng giá...</Text>
        </View>
      ) : error ? (
        <View style={styles.errorPanel}>
          <Text style={styles.errorTitle}>Không tải được bảng giá</Text>
          <Text style={styles.errorDesc}>{error}</Text>
          <Pressable style={styles.retryButton} onPress={onRefresh}>
            <Text style={styles.retryText}>Thử lại</Text>
          </Pressable>
        </View>
      ) : plans.length === 0 ? (
        <View style={styles.emptyStatePanel}>
          <Text style={styles.emptyStateTitle}>Chưa có gói đang mở bán</Text>
          <Text style={styles.empty}>
            Admin cần bật ít nhất một gói để user có thể chọn mua.
          </Text>
        </View>
      ) : (
        plans.map(plan => {
          const storeProduct = plan.iapProductId ? iapProducts[plan.iapProductId] : undefined;
          return (
            <View
              key={plan._id}
              style={[
                styles.planCard,
                selectedPlanId === plan._id && styles.planCardActive,
              ]}
            >
              <Pressable onPress={() => onSelectPlan(plan._id)}>
                <Text style={styles.planName}>{plan.name}</Text>
                <Text style={styles.planPrice}>
                  Giá: {getIapDisplayPrice(storeProduct) || formatPrice(plan.price, plan.periodLabel)}
                </Text>
                <Text style={styles.iapCardMeta}>
                  {storeProduct ? 'Đã khớp store' : 'Chưa khớp store'}
                  {plan.iapProductId ? ` · ${plan.iapProductId}` : ' · thiếu Product ID'}
                </Text>
                {(plan.features || []).map(feature => (
                  <Text key={feature} style={styles.planFeature}>
                    ✓ {feature}
                  </Text>
                ))}
                <View style={styles.selectPlanButton}>
                  <Text style={styles.selectPlanText}>
                    {selectedPlanId === plan._id ? 'Mở thanh toán' : 'Chọn gói này'}
                  </Text>
                </View>
              </Pressable>
            </View>
          );
        })
      )}
      <Modal
        transparent
        visible={paymentModalVisible && !!selectedPlan}
        animationType="fade"
        onRequestClose={onClosePayment}
      >
        <View style={styles.paymentModalOverlay}>
          <View style={styles.paymentModalCard}>
            <View style={styles.paymentModalHead}>
              <View style={styles.paymentModalTitleWrap}>
                <Text style={styles.paymentTitle}>
                  Mua gói {selectedPlan?.name || ''}
                </Text>
                <Text style={styles.paymentModalSubtitle}>
                  Thanh toán qua App Store hoặc Google Play. App sẽ tự nâng cấp sau khi store xác nhận giao dịch.
                </Text>
              </View>
              <Pressable style={styles.modalCloseButton} onPress={onClosePayment}>
                <Text style={styles.modalCloseText}>×</Text>
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.iapInfoBox}>
                <Text style={styles.transferInfoLabel}>Tài khoản</Text>
                <Text style={styles.transferInfoValue}>{userPhone}</Text>
                <Text style={styles.transferInfoLabel}>Product ID</Text>
                <Text style={styles.iapProductId}>
                  {selectedPlan?.iapProductId || 'Chưa cấu hình'}
                </Text>
                <Text style={styles.transferInfoLabel}>Giá trên store</Text>
                <Text style={styles.transferInfoValue}>
                  {selectedStorePrice ||
                    (selectedPlan
                      ? formatPrice(selectedPlan.price, selectedPlan.periodLabel)
                      : '')}
                </Text>
                {!selectedProduct ? (
                  <Text style={styles.transferInfoHint}>
                    Store chưa trả sản phẩm này. Hãy kiểm tra IAP Product ID trong Admin, App Store Connect và Google Play Console.
                  </Text>
                ) : null}
              </View>
              {iapStatus ? (
                <Text style={styles.iapStatusText}>{iapStatus}</Text>
              ) : null}
              {selectedPlan ? (
                <Pressable
                  style={[
                    styles.primaryButtonWide,
                    (iapLoading || !selectedProduct) && styles.disabled,
                  ]}
                  disabled={iapLoading || !selectedProduct}
                  onPress={() => onPurchasePlan(selectedPlan)}
                >
                  <Text style={styles.primaryText}>
                    {iapLoading && pendingIapPlanId === selectedPlan._id
                      ? 'Đang xử lý...'
                      : 'Mua qua store'}
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                style={[styles.secondaryButtonWide, iapLoading && styles.disabled]}
                disabled={iapLoading}
                onPress={onRestorePurchases}
              >
                <Text style={styles.secondaryButtonText}>Khôi phục mua hàng</Text>
              </Pressable>
              <Text style={styles.transferInfoHint}>
                Nếu store đã trừ tiền nhưng app chưa nâng cấp, bấm Khôi phục mua hàng.
              </Text>
              <View style={styles.transferInfoBox}>
                <Text style={styles.transferInfoLabel}>Lưu ý</Text>
                <Text style={styles.transferInfoHint}>
                  Gói mua qua store cần Product ID trùng trên cả Admin và store. Giá hiển thị cuối cùng lấy từ App Store/Google Play.
                </Text>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#101010' },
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
  splashTopSpacer: { height: 64 },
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
  title: { fontSize: 34, fontWeight: '800', color: '#fff' },
  headerRight: { alignItems: 'flex-end', gap: 6 },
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
  headerActionText: { color: '#1fa2ff', fontSize: 15, fontWeight: '900' },
  listenBadge: { color: '#777', fontSize: 12, fontWeight: '700' },
  listenOn: { color: '#1fa2ff' },
  notice: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#2a2a2a',
    paddingVertical: 8,
  },
  noticeText: { color: '#d7a642', textAlign: 'center', fontSize: 14 },
  content: { flex: 1, padding: 18 },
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
  cardTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#191919',
    textAlign: 'center',
  },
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
  secondaryButtonWide: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#3d4350',
    backgroundColor: '#20242d',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: 'center',
  },
  secondaryButtonText: { color: '#dce4f2', fontSize: 16, fontWeight: '900' },
  disabled: { opacity: 0.55 },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 18 },
  dangerButton: {
    marginTop: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  dangerText: { color: '#ff3b64', fontSize: 16, fontWeight: '800' },
  warningButton: {
    marginHorizontal: 18,
    marginTop: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#d7a642',
    paddingVertical: 14,
    alignItems: 'center',
  },
  warningText: { color: '#d7a642', fontSize: 16, fontWeight: '900' },
  secondaryButton: { marginTop: 14, paddingVertical: 6, paddingHorizontal: 12 },
  secondaryDisabled: { opacity: 0.55 },
  secondaryText: { color: '#e91b54', fontSize: 16, fontWeight: '700' },
  secondaryTextDisabled: { color: '#7b808a' },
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
  status: { marginTop: 14, color: '#555', textAlign: 'center' },
  page: { flex: 1 },
  accountScrollContent: {
    paddingBottom: 120,
  },
  pageTitle: {
    fontSize: 28,
    color: '#fff',
    fontWeight: '800',
    marginBottom: 16,
  },
  pageHint: {
    color: '#989ba5',
    fontSize: 14,
    marginTop: -10,
    marginBottom: 14,
  },
  watchPage: { flex: 1, gap: 14 },
  emptyCard: {
    backgroundColor: '#1d1d1f',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#2b2b30',
  },
  emptyTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  linkText: { color: '#3798e8', fontWeight: '700' },
  empty: { color: '#989ba5', fontSize: 16, lineHeight: 24 },
  authContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  authTitle: {
    color: '#fff',
    fontSize: 36,
    fontWeight: '900',
    textAlign: 'center',
  },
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
  authSwitch: {
    color: '#4397df',
    textAlign: 'center',
    marginTop: 18,
    fontSize: 16,
  },
  authStatus: {
    color: '#d7a642',
    textAlign: 'center',
    marginTop: 14,
    lineHeight: 22,
  },
  expiredBox: {
    backgroundColor: '#17181d',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#303440',
    padding: 18,
    marginBottom: 8,
  },
  expiredLabel: { color: '#989ba5', fontSize: 14 },
  expiredValue: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '900',
    marginTop: 6,
  },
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
  messageSubTabActive: { backgroundColor: '#1fa2ff' },
  messageSubTabText: {
    color: '#8f96a4',
    fontSize: 13,
    fontWeight: '900',
    textAlign: 'center',
  },
  messageSubTabTextActive: { color: '#fff' },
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
  historyPagerText: { color: '#d5d7dc', fontSize: 14, fontWeight: '800' },
  historyPagerActions: { flexDirection: 'row', gap: 8 },
  historyPagerButton: {
    minHeight: 34,
    borderRadius: 12,
    backgroundColor: '#1fa2ff',
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyPagerButtonDisabled: { opacity: 0.42 },
  historyPagerButtonText: { color: '#fff', fontSize: 13, fontWeight: '900' },
  searchIcon: { color: '#777d8d', fontSize: 24, marginRight: 8 },
  searchInput: { flex: 1, color: '#fff', fontSize: 16, paddingVertical: 0 },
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
  avatarText: { color: '#2da2ff', fontSize: 24, fontWeight: '800' },
  groupInfo: { flex: 1 },
  groupTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  groupMeta: { color: '#8d91a0', fontSize: 15, marginTop: 6 },
  messageCard: {
    backgroundColor: '#1d1d1f',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
  },
  messageMeta: { color: '#7b879b', marginTop: 4, fontSize: 13 },
  messageText: { color: '#d5d7dc', marginTop: 6, fontSize: 15 },
  filterNotificationButton: {
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2f333d',
    backgroundColor: '#17181d',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  filterNotificationText: {
    color: '#1fa2ff',
    fontSize: 14,
    fontWeight: '900',
    textAlign: 'center',
  },
  rideCard: {
    backgroundColor: '#f4f5f7',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#cfd4da',
    padding: 14,
    marginBottom: 14,
  },
  rideHeader: { flexDirection: 'row', alignItems: 'flex-start' },
  rideMessage: { flex: 1, color: '#1d1f23', fontSize: 17, fontWeight: '900' },
  rideMetaRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rideGroup: { flex: 1, color: '#41a36b', fontSize: 15, fontWeight: '700' },
  rideSender: {
    flex: 1,
    color: '#2d6d9d',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'right',
  },
  rideActions: { flexDirection: 'row', gap: 14, marginTop: 16 },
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
  takeText: { color: '#fff', fontWeight: '900', fontSize: 18 },
  skipButton: {
    flex: 1,
    backgroundColor: '#d9dbe1',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
  },
  skipText: { color: '#222', fontWeight: '800', fontSize: 18 },
  replyPreview: { color: '#6b7280', fontSize: 13, marginTop: 10 },
  settingsSection: {
    backgroundColor: '#1c1c1f',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#2d2d31',
    marginBottom: 16,
    overflow: 'hidden',
  },
  accountHeader: {
    padding: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#2d2d31',
  },
  accountName: { color: '#fff', fontSize: 22, fontWeight: '900' },
  accountPhone: { color: '#989ba5', marginTop: 6, fontSize: 16 },
  accountNotice: { paddingHorizontal: 18, paddingTop: 14 },
  usageCard: {
    padding: 18,
    borderTopWidth: 1,
    borderTopColor: '#2d2d31',
  },
  usageTitle: { color: '#fff', fontSize: 18, fontWeight: '900', marginBottom: 12 },
  usageGrid: { flexDirection: 'row', gap: 10 },
  usageMetric: {
    flex: 1,
    minHeight: 74,
    borderRadius: 12,
    backgroundColor: '#111216',
    borderWidth: 1,
    borderColor: '#303440',
    padding: 10,
    justifyContent: 'center',
  },
  usageMetricLabel: {
    color: '#8f96a4',
    fontSize: 12,
    fontWeight: '900',
    marginBottom: 6,
  },
  usageMetricValue: { color: '#fff', fontSize: 18, fontWeight: '900' },
  usagePeriod: { color: '#989ba5', fontSize: 13, marginTop: 10 },
  planSection: {
    padding: 18,
    borderTopWidth: 1,
    borderTopColor: '#2d2d31',
  },
  planSectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  planSectionTitle: { color: '#fff', fontSize: 20, fontWeight: '900' },
  planRefreshText: { color: '#1fa2ff', fontSize: 14, fontWeight: '900' },
  loadingPanel: {
    minHeight: 84,
    borderRadius: 14,
    backgroundColor: '#111216',
    borderWidth: 1,
    borderColor: '#2f333d',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: { color: '#cfd3dc', fontSize: 16, fontWeight: '800' },
  errorPanel: {
    borderRadius: 14,
    backgroundColor: '#261820',
    borderWidth: 1,
    borderColor: '#5a2b3b',
    padding: 14,
  },
  errorTitle: { color: '#ff8aa1', fontSize: 16, fontWeight: '900' },
  errorDesc: { color: '#f2c4ce', fontSize: 14, lineHeight: 20, marginTop: 6 },
  retryButton: {
    alignSelf: 'flex-start',
    minHeight: 38,
    borderRadius: 10,
    backgroundColor: '#3798e8',
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  retryText: { color: '#fff', fontSize: 14, fontWeight: '900' },
  emptyStatePanel: {
    borderRadius: 14,
    backgroundColor: '#111216',
    borderWidth: 1,
    borderColor: '#303440',
    padding: 14,
  },
  emptyStateTitle: { color: '#fff', fontSize: 16, fontWeight: '900', marginBottom: 6 },
  planCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#303440',
    backgroundColor: '#111216',
    padding: 14,
    marginBottom: 12,
  },
  planCardActive: {
    borderColor: '#1fa2ff',
    backgroundColor: '#102235',
  },
  planName: { color: '#f6f8fb', fontSize: 18, fontWeight: '900', textAlign: 'center' },
  planPrice: {
    color: '#dfe6f2',
    fontSize: 14,
    fontWeight: '900',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 12,
  },
  planFeature: { color: '#bfc5d2', fontSize: 14, lineHeight: 22, marginTop: 2 },
  iapCardMeta: {
    color: '#8f96a4',
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 18,
    marginBottom: 10,
    textAlign: 'center',
  },
  selectPlanButton: {
    minHeight: 42,
    borderRadius: 10,
    backgroundColor: '#39c9e6',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  selectPlanText: { color: '#fff', fontSize: 14, fontWeight: '900' },
  paymentBox: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#303440',
    backgroundColor: '#111216',
    padding: 14,
    marginTop: 6,
  },
  paymentModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  paymentModalCard: {
    width: '100%',
    maxHeight: '88%',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#343946',
    backgroundColor: '#17191f',
    padding: 16,
  },
  paymentModalHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 8,
  },
  paymentModalTitleWrap: { flex: 1 },
  paymentModalSubtitle: {
    color: '#a9adb8',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
  },
  modalCloseButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#262a33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: {
    color: '#fff',
    fontSize: 26,
    lineHeight: 30,
    fontWeight: '800',
  },
  paymentTitle: { color: '#fff', fontSize: 17, fontWeight: '900', textAlign: 'center' },
  iapInfoBox: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#3d4350',
    backgroundColor: '#101216',
    padding: 14,
    marginTop: 14,
    gap: 8,
  },
  iapProductId: {
    color: '#39c9e6',
    fontSize: 15,
    fontWeight: '900',
  },
  iapStatusText: {
    color: '#d7a642',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 12,
    textAlign: 'center',
  },
  transferInfoBox: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#3d4350',
    backgroundColor: '#101216',
    padding: 14,
    marginTop: 14,
  },
  transferInfoLabel: {
    color: '#989ba5',
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  transferInfoValue: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
    marginTop: 8,
  },
  transferInfoHint: {
    color: '#d7a642',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
  },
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
  settingTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  settingTitle: { color: '#e3e3e8', fontSize: 19, flexShrink: 1 },
  boldSettingTitle: { fontSize: 21, fontWeight: '900' },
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
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  settingValue: { color: '#4397df', fontSize: 18 },
  chevron: { color: '#e1e1e1', fontSize: 42, lineHeight: 42 },
  settingDivider: {
    height: 1,
    backgroundColor: '#313137',
    marginHorizontal: 18,
  },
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
  soundSelectDesc: { color: '#9ba1ad', fontSize: 15, marginBottom: 8 },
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
  soundOptionTextWrap: { flex: 1, gap: 4 },
  soundOptionTitle: { color: '#f5f7fb', fontSize: 17, fontWeight: '900' },
  soundOptionDesc: { color: '#8f96a4', fontSize: 13, lineHeight: 18 },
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
  uploadSoundButtonText: { color: '#fff', fontSize: 17, fontWeight: '900' },
  soundCancelButton: {
    minHeight: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2a2d34',
  },
  soundCancelButtonText: { color: '#e3e3e8', fontSize: 16, fontWeight: '800' },
  sliderLabel: {
    color: '#e3e3e8',
    fontSize: 19,
    marginHorizontal: 18,
    marginTop: 14,
  },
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
  dotActive: { backgroundColor: '#1fa2ff' },
  dotThumb: { width: 34, height: 34, borderRadius: 17, marginBottom: -18 },
  sliderValue: {
    width: 48,
    textAlign: 'right',
    color: '#e3e3e8',
    fontSize: 20,
  },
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
  keywordButtons: { flexDirection: 'row', gap: 10 },
  roundAction: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#f1f3f6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundActionText: { color: '#168fe4', fontSize: 22, fontWeight: '900' },
  expandButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandText: {
    color: '#e3e3e8',
    fontSize: 18,
    textAlign: 'center',
    fontWeight: '800',
  },
  autoReplyPanel: {
    marginHorizontal: 18,
    marginBottom: 18,
    borderRadius: 16,
    backgroundColor: '#101114',
    borderWidth: 1,
    borderColor: '#303440',
    padding: 14,
    gap: 10,
  },
  autoReplyTitle: { color: '#fff', fontSize: 18, fontWeight: '900' },
  autoReplyDesc: { color: '#989ba5', fontSize: 14, lineHeight: 20 },
  autoReplySummaryRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 14,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#262a34',
  },
  autoReplyLabel: {
    width: 86,
    color: '#8791a3',
    fontSize: 13,
    fontWeight: '900',
  },
  autoReplyValue: {
    flex: 1,
    color: '#e3e3e8',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'right',
  },
  settingsCard: {
    backgroundColor: '#17181d',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#2b2f3a',
    marginBottom: 16,
  },
  settingsTitle: { color: '#fff', fontSize: 19, fontWeight: '900' },
  settingsDesc: {
    color: '#989ba5',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
  },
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
  inputLabel: {
    color: '#cfd3dc',
    fontSize: 14,
    fontWeight: '800',
    marginTop: 16,
  },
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
  tabButton: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  tabIcon: {
    color: '#686d7d',
    fontSize: 26,
    fontWeight: '800',
    lineHeight: 28,
  },
  tabText: { color: '#686d7d', fontWeight: '700', fontSize: 13 },
  tabTextActive: { color: '#1fa2ff' },
});

export default App;
