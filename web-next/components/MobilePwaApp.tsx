'use client';

import {
  Bell,
  CheckCircle2,
  Eye,
  EyeOff,
  Flashlight,
  Home,
  Loader2,
  MessageCircle,
  RefreshCw,
  Search,
  Settings,
  Share,
  Smartphone,
  Sparkles,
  UserCircle,
  X,
} from 'lucide-react';
import {usePathname, useRouter} from 'next/navigation';
import {FormEvent, useEffect, useMemo, useRef, useState} from 'react';
import {featuredPosts} from '@/lib/posts';

const DEFAULT_API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || '';
const TOKEN_KEY = 'canh-me-next-token';
const API_BASE_KEY = 'canh-me-next-api-base';
const LINKED_KEY = 'canh-me-next-linked';
const ACTIVE_ZALO_ACCOUNT_KEY = 'canh-me-next-active-zalo-account';
const HANDLED_MESSAGE_IDS_KEY = 'canh-me-next-handled-message-ids';
const INSTALL_HINT_DISMISSED_KEY = 'canh-me-next-shortcut-icon-dismissed';
const CONTACT_PHONE = '0823675541';
const CONTACT_PHONE_DISPLAY = '0823 675 541';
const CONTACT_PHONE_TEL = '+84823675541';
const FACEBOOK_FANPAGE_URL = 'https://www.facebook.com/profile.php?id=61591553682945';
const ZALO_CONTACT_URL = 'https://zalo.me/0823675541';

export type TabKey = 'watch' | 'messages' | 'settings' | 'conversations' | 'account';
type AuthMode = 'login' | 'register';
type InstallPlatform = 'android' | 'ios' | 'other';
type SettingsPage = 'home' | 'notifications' | 'filters' | 'quickActions' | 'autoReply';
type SettingsPanelKey = Exclude<SettingsPage, 'home'>;

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'; platform: string}>;
};

type User = {
  id: string;
  phone: string;
  fullName: string;
  subscriptionStatus: string;
  subscriptionExpiresAt?: string;
  subscriptionPlanName?: string;
  subscriptionPlanNotificationsEnabled?: boolean;
};

type Plan = {
  _id?: string;
  id?: string;
  name: string;
  price: number;
  periodLabel?: string;
  durationDays?: number;
  usageLimit?: number;
  resetPeriod?: string;
  features?: string[];
};

type PaymentConfig = {
  qrImageUrl?: string;
  contactZaloUrl?: string;
};

type ZaloGroup = {
  avatarUrl: string;
  id: string;
  isWatching: boolean;
  memberCount: number;
  title: string;
  zaloAccountId?: string;
};

type StoredZaloGroup = ZaloGroup & {
  zaloGroupId?: string;
};

type ZaloMessage = {
  conversationId: string;
  conversationTitle: string;
  conversationType?: 'group' | 'user';
  createdAt: number;
  id: string;
  msgType: string;
  quoteData?: Record<string, unknown>;
  senderId: string;
  senderName: string;
  text: string;
};

type ConversationThread = {
  id: string;
  latest: ZaloMessage;
  messages: ZaloMessage[];
  title: string;
  type: 'group' | 'user';
};

type RideHistoryItem = {
  _id?: string;
  conversationId: string;
  conversationTitle: string;
  createdAt?: string;
  messageCreatedAt?: string;
  messageId: string;
  msgType?: string;
  replyText?: string;
  senderId?: string;
  senderName?: string;
  text: string;
};

type AppSessionCache = {
  dashboardLoaded: boolean;
  rideHistoryLoaded: boolean;
  token: string;
  groups: ZaloGroup[];
  handledMessageIds: Set<string>;
  linked: boolean;
  messages: ZaloMessage[];
  paymentConfig: PaymentConfig;
  plans: Plan[];
  rideHistory: RideHistoryItem[];
  settings: UserSettings | null;
  user: User | null;
  zaloAccount: ZaloAccount | null;
  zaloStatus: string;
};

const appSessionCache: AppSessionCache = {
  dashboardLoaded: false,
  rideHistoryLoaded: false,
  token: '',
  groups: [],
  handledMessageIds: new Set(),
  linked: false,
  messages: [],
  paymentConfig: {},
  plans: [],
  rideHistory: [],
  settings: null,
  user: null,
  zaloAccount: null,
  zaloStatus: 'idle',
};

type NotificationSoundType = 'default' | 'beep' | 'silent' | 'custom';

type UserSettings = {
  autoAccept: boolean;
  autoSkipSeconds: number;
  buttonPosition: 'Bên trái' | 'Bên phải';
  dedupeNotifications: boolean;
  excludeKeywords: string[];
  filterNotifications: boolean;
  includeKeywords: string[];
  notificationFontSize: number;
  notificationSoundName: string;
  notificationSoundType: NotificationSoundType;
  notifyOnRide: boolean;
  playRideSound: boolean;
  replyTemplate: string;
  showImagePreview: boolean;
  showVoiceMessage: boolean;
  swipeToReply: boolean;
  tapToQuickReceive: boolean;
};

type ZaloLinkState = {
  avatar?: string;
  displayName?: string;
  error?: string;
  linked?: boolean;
  qrCode?: string;
  qrImage?: string;
  sessionId?: string;
  startedAt?: number;
  status?: string;
  zaloAccountAvatar?: string;
  zaloAccountId?: string;
  zaloAccountName?: string;
};

type ZaloAccount = {
  avatar: string;
  id: string;
  name: string;
};

const defaultZaloAccount: ZaloAccount = {
  avatar: '',
  id: 'default',
  name: '',
};

const defaultSettings: UserSettings = {
  autoAccept: false,
  autoSkipSeconds: 30,
  buttonPosition: 'Bên trái',
  dedupeNotifications: true,
  excludeKeywords: ['hủy', 'huỷ', 'đã nhận', 'full', 'xong'],
  filterNotifications: true,
  includeKeywords: ['tin', 'đón', 'trả', 'đi', 'km'],
  notificationFontSize: 12,
  notificationSoundName: '',
  notificationSoundType: 'default',
  notifyOnRide: true,
  playRideSound: true,
  replyTemplate: 'Em xác nhận ạ',
  showImagePreview: true,
  showVoiceMessage: true,
  swipeToReply: false,
  tapToQuickReceive: false,
};

const tabs: Array<{key: TabKey; label: string; icon: typeof Home}> = [
  {key: 'watch', label: 'Zalo Nhanh', icon: Home},
  {key: 'messages', label: 'Tin nhắn', icon: MessageCircle},
  {key: 'conversations', label: 'Hội thoại', icon: MessageCircle},
  {key: 'settings', label: 'Cài đặt', icon: Settings},
  {key: 'account', label: 'Tài khoản', icon: UserCircle},
];

const appTabRoutes: Record<TabKey, string> = {
  account: '/app/account',
  conversations: '/app/conversations',
  messages: '/app/messages',
  settings: '/app/settings',
  watch: '/app/watch',
};

function tabFromPath(pathname: string | null): TabKey {
  const segment = (pathname || '').split('/').filter(Boolean)[1];
  if (segment === 'notifications' || segment === 'conversations') return 'conversations';
  if (segment === 'messages' || segment === 'settings' || segment === 'account') {
    return segment;
  }
  return 'watch';
}

function normalizeApiBaseUrl(value: string) {
  const trimmed = value.trim().replace(/\/+$/, '');
  if (typeof window === 'undefined') return trimmed;
  if (!trimmed) {
    return ['localhost', '127.0.0.1'].includes(window.location.hostname)
      ? 'https://zalo-nhanh.online'
      : '';
  }

  try {
    const url = new URL(trimmed);
    if (url.host === window.location.host) return '';
  } catch {
    return trimmed;
  }

  return trimmed;
}

type MobilePwaAppProps = {
  appOnly?: boolean;
  initialAuthMode?: AuthMode;
  initialAuthScreenOpen?: boolean;
  initialTab?: TabKey;
  landingOnly?: boolean;
};

export function MobilePwaApp({
  appOnly = false,
  initialAuthMode = 'login',
  initialAuthScreenOpen = false,
  initialTab = 'watch',
  landingOnly = false,
}: MobilePwaAppProps = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);
  const [authMode, setAuthMode] = useState<AuthMode>(initialAuthMode);
  const [apiBaseUrl, setApiBaseUrl] = useState(DEFAULT_API_BASE_URL);
  const [token, setTokenState] = useState('');
  const [user, setUser] = useState<User | null>(appSessionCache.user);
  const [plans, setPlans] = useState<Plan[]>(appSessionCache.plans);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig>(appSessionCache.paymentConfig);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [groups, setGroups] = useState<ZaloGroup[]>(appSessionCache.groups);
  const [linked, setLinked] = useState(appSessionCache.linked);
  const [messages, setMessages] = useState<ZaloMessage[]>(appSessionCache.messages);
  const [rideHistory, setRideHistory] = useState<RideHistoryItem[]>(appSessionCache.rideHistory);
  const [selectedRideHistory, setSelectedRideHistory] = useState<RideHistoryItem | null>(null);
  const [qrCode, setQrCode] = useState('');
  const [qrImage, setQrImage] = useState('');
  const [zaloStatus, setZaloStatus] = useState(appSessionCache.zaloStatus);
  const [zaloAccount, setZaloAccount] = useState<ZaloAccount>(appSessionCache.zaloAccount || defaultZaloAccount);
  const [linkStatus, setLinkStatus] = useState('Chưa liên kết Zalo.');
  const [loadingText, setLoadingText] = useState('');
  const [toast, setToast] = useState('');
  const [settings, setSettings] = useState<UserSettings>(appSessionCache.settings || defaultSettings);
  const [settingsSyncStatus, setSettingsSyncStatus] = useState('');
  const [expandedSettingsPanels, setExpandedSettingsPanels] = useState<Set<SettingsPanelKey>>(new Set());
  const [autoReplyExpanded, setAutoReplyExpanded] = useState(false);
  const [messageSubTab, setMessageSubTab] = useState<'all' | 'watching' | 'history'>('all');
  const [messageSearch, setMessageSearch] = useState('');
  const [handledMessageIds, setHandledMessageIds] = useState<Set<string>>(() => new Set(appSessionCache.handledMessageIds));
  const [pendingReplyIds, setPendingReplyIds] = useState<Set<string>>(new Set());
  const [autoSkipDeadlines, setAutoSkipDeadlines] = useState<Record<string, number>>({});
  const [installPlatform, setInstallPlatform] = useState<InstallPlatform>('other');
  const [installDismissed, setInstallDismissed] = useState(false);
  const [installStandalone, setInstallStandalone] = useState(false);
  const [canPromptInstall, setCanPromptInstall] = useState(false);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [authScreenOpen, setAuthScreenOpen] = useState(initialAuthScreenOpen);
  const [bootstrapped, setBootstrapped] = useState(false);
  const autoSkipTimersRef = useRef<Record<string, number>>({});
  const deferredInstallPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const zaloAccountRef = useRef<ZaloAccount>(defaultZaloAccount);

  const loggedIn = Boolean(user);
  const displayPlans = plans;
  const canUseApp = Boolean(user && canListenForMessages(user));
  const watchedGroupIds = useMemo(
    () => new Set(groups.filter((group) => group.isWatching).map((group) => group.id)),
    [groups],
  );
  const watchFeed = useMemo(
    () =>
      messages.filter((message) => {
        if (!watchedGroupIds.has(message.conversationId)) return false;
        if (handledMessageIds.has(message.id)) return false;
        if (!settings.filterNotifications) return true;
        const text = [message.conversationTitle, message.senderName, message.text]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        const include = settings.includeKeywords.map((keyword) => keyword.toLowerCase()).filter(Boolean);
        const exclude = settings.excludeKeywords.map((keyword) => keyword.toLowerCase()).filter(Boolean);
        const matchesInclude = include.length === 0 || include.some((keyword) => text.includes(keyword));
        const matchesExclude = exclude.some((keyword) => text.includes(keyword));
        return matchesInclude && !matchesExclude;
      }),
    [handledMessageIds, messages, settings.excludeKeywords, settings.filterNotifications, settings.includeKeywords, watchedGroupIds],
  );
  const activeNotificationCount = canUseApp && linked ? watchFeed.length : 0;
  const showInstallShortcutButton = !installStandalone && !installDismissed;

  useEffect(() => {
    appSessionCache.groups = groups;
    appSessionCache.handledMessageIds = handledMessageIds;
    appSessionCache.linked = linked;
    appSessionCache.messages = messages;
    appSessionCache.paymentConfig = paymentConfig;
    appSessionCache.plans = plans;
    appSessionCache.rideHistory = rideHistory;
    appSessionCache.settings = settings;
    appSessionCache.user = user;
    appSessionCache.zaloAccount = zaloAccount;
    appSessionCache.zaloStatus = zaloStatus;
  }, [groups, handledMessageIds, linked, messages, paymentConfig, plans, rideHistory, settings, user, zaloAccount, zaloStatus]);

  useEffect(() => {
    const nextApiBaseUrl = normalizeApiBaseUrl(localStorage.getItem(API_BASE_KEY) || DEFAULT_API_BASE_URL);
    setApiBaseUrl(nextApiBaseUrl);
    if (nextApiBaseUrl) localStorage.setItem(API_BASE_KEY, nextApiBaseUrl);
    else localStorage.removeItem(API_BASE_KEY);
    const savedToken = localStorage.getItem(TOKEN_KEY) || '';
    setTokenState(savedToken);
    setAuthScreenOpen(Boolean(savedToken) || initialAuthScreenOpen);
    mergeHandledMessageIds(readStoredHandledMessageIds());
    if (!appSessionCache.dashboardLoaded) setLinked(false);
    const savedZaloAccount = appSessionCache.zaloAccount || readSavedZaloAccount();
    setZaloAccountState(savedZaloAccount);
    setInstallDismissed(localStorage.getItem(INSTALL_HINT_DISMISSED_KEY) === 'true');
    setInstallPlatform(detectInstallPlatform());
    setInstallStandalone(isStandaloneMode());
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())))
        .catch(() => undefined);
    }
    if ('caches' in window) {
      caches
        .keys()
        .then((keys) =>
          Promise.all(keys.filter((key) => key.startsWith('canh-me-next-pwa')).map((key) => caches.delete(key))),
        )
        .catch(() => undefined);
    }

    setBootstrapped(true);

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      deferredInstallPromptRef.current = event as BeforeInstallPromptEvent;
      setCanPromptInstall(true);
      setInstallPlatform((current) => (current === 'ios' ? current : 'android'));
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, [initialAuthScreenOpen]);

  useEffect(() => {
    if (!token) return;
    loadDashboard(token).catch((error) => {
      setToken('');
      notify(error.message);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!appOnly) return;
    const nextTab = tabFromPath(pathname);
    setActiveTab((current) => (current === nextTab ? current : nextTab));
  }, [appOnly, pathname]);

  useEffect(() => {
    if (appOnly && bootstrapped && !token) {
      router.replace('/login');
    }
  }, [appOnly, bootstrapped, router, token]);

  useEffect(() => {
    if (!appOnly && !landingOnly && initialAuthScreenOpen && authScreenOpen && bootstrapped && loggedIn) {
      router.replace(appTabRoutes.watch);
    }
  }, [appOnly, authScreenOpen, bootstrapped, initialAuthScreenOpen, landingOnly, loggedIn, router]);

  useEffect(() => {
    if (activeTab === 'messages' && messageSubTab === 'history' && token && canUseApp && !appSessionCache.rideHistoryLoaded) {
      loadRideHistory().catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, canUseApp, messageSubTab, token]);

  useEffect(() => {
    mergeHandledMessageIds(rideHistory.map((item) => item.messageId), true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rideHistory]);

  useEffect(() => {
    if (!token || !canUseApp) return;
    const events = new EventSource(`/api/zalo/events?token=${encodeURIComponent(token)}`);

    const readPayload = <T,>(event: MessageEvent<string>) => JSON.parse(event.data) as T;
    const applyStatusEvent = (event: MessageEvent<string>) => {
      applyZaloLinkState(readPayload<ZaloLinkState>(event));
    };

    events.addEventListener('zalo:status', applyStatusEvent);
    events.addEventListener('qr:generated', applyStatusEvent);
    events.addEventListener('qr:scanned', applyStatusEvent);
    events.addEventListener('zalo:finalizing', applyStatusEvent);
    events.addEventListener('zalo:logged_in', applyStatusEvent);
    events.addEventListener('groups:list', (event) => {
      const data = readPayload<{groups?: ZaloGroup[]}>(event as MessageEvent<string>);
      const nextGroups = Array.isArray(data.groups) ? data.groups : [];
      setGroups(nextGroups);
      syncZaloGroupsToBackend(nextGroups, zaloAccountRef.current)
        .then((syncedGroups) => {
          if (syncedGroups.length) setGroups(mergeWatchingState(nextGroups, syncedGroups));
        })
        .catch(() => undefined);
    });
    events.addEventListener('messages:list', (event) => {
      const data = readPayload<{messages?: ZaloMessage[]}>(event as MessageEvent<string>);
      setMessages(Array.isArray(data.messages) ? data.messages : []);
    });
    events.addEventListener('message:new', (event) => {
      const data = readPayload<{message?: ZaloMessage}>(event as MessageEvent<string>);
      if (!data.message) return;
      setMessages((current) => [
        data.message!,
        ...current.filter((message) => message.id !== data.message!.id),
      ].slice(0, 200));
    });

    return () => events.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canUseApp, token]);

  useEffect(() => {
    if (!canUseApp) return;
    for (const message of watchFeed) {
      if (!autoSkipDeadlines[message.id]) scheduleAutoSkip(message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canUseApp, settings.autoSkipSeconds, watchFeed]);

  useEffect(() => {
    if (!settings.autoAccept || !canUseApp) return;
    for (const message of watchFeed) {
      if (!pendingReplyIds.has(message.id) && !handledMessageIds.has(message.id)) {
        markMessageHandled(message, 'take');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canUseApp, handledMessageIds, pendingReplyIds, settings.autoAccept, watchFeed]);

  useEffect(() => {
    const timers = autoSkipTimersRef.current;
    return () => {
      Object.values(timers).forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  const header = useMemo(() => {
    const map: Record<TabKey, {title: string; subtitle: string}> = {
      watch: {title: 'Zalo Nhanh', subtitle: canUseApp ? 'Hãy luôn mở ứng dụng' : 'Cần nâng cấp'},
      messages: {title: 'Tin nhắn', subtitle: linked ? 'Nhóm và lịch sử' : 'Chưa liên kết'},
      settings: {title: 'Cài đặt', subtitle: 'Đồng bộ như app mobile'},
      conversations: {title: 'Hội thoại', subtitle: 'Tin nhắn realtime từ nhóm và khách'},
      account: {title: 'Tài khoản', subtitle: loggedIn ? 'Đã đăng nhập' : 'Chưa đăng nhập'},
    };
    return map[activeTab];
  }, [activeTab, canUseApp, linked, loggedIn]);

  function setToken(value: string) {
    if (appSessionCache.token && appSessionCache.token !== value) {
      appSessionCache.dashboardLoaded = false;
      appSessionCache.rideHistoryLoaded = false;
      appSessionCache.handledMessageIds = new Set();
      localStorage.removeItem(HANDLED_MESSAGE_IDS_KEY);
    }
    if (!value) {
      appSessionCache.dashboardLoaded = false;
      appSessionCache.rideHistoryLoaded = false;
      appSessionCache.token = '';
      appSessionCache.groups = [];
      appSessionCache.handledMessageIds = new Set();
      appSessionCache.linked = false;
      appSessionCache.messages = [];
      appSessionCache.rideHistory = [];
      appSessionCache.user = null;
      appSessionCache.zaloStatus = 'idle';
      localStorage.removeItem(HANDLED_MESSAGE_IDS_KEY);
    }
    setTokenState(value);
    if (value) localStorage.setItem(TOKEN_KEY, value);
    else localStorage.removeItem(TOKEN_KEY);
  }

  function readStoredHandledMessageIds() {
    try {
      const raw = localStorage.getItem(HANDLED_MESSAGE_IDS_KEY);
      const ids = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(ids) ? ids.map(String).filter(Boolean) : []);
    } catch {
      return new Set<string>();
    }
  }

  function persistHandledMessageIds(ids: Set<string>) {
    const cappedIds = Array.from(ids).filter(Boolean).slice(-800);
    localStorage.setItem(HANDLED_MESSAGE_IDS_KEY, JSON.stringify(cappedIds));
  }

  function mergeHandledMessageIds(ids: Iterable<string>, persist = false) {
    const cleanIds = Array.from(ids).map(String).filter(Boolean);
    if (!cleanIds.length) return;
    setHandledMessageIds((current) => {
      const next = new Set(current);
      cleanIds.forEach((id) => next.add(id));
      appSessionCache.handledMessageIds = next;
      if (persist) persistHandledMessageIds(next);
      return next;
    });
  }

  function forgetHandledMessageId(id: string) {
    setHandledMessageIds((current) => {
      const next = new Set(current);
      next.delete(id);
      appSessionCache.handledMessageIds = next;
      persistHandledMessageIds(next);
      return next;
    });
  }

  function setLinkedState(value: boolean) {
    setLinked(value);
    localStorage.setItem(LINKED_KEY, value ? 'true' : 'false');
    setLinkStatus(value ? 'Đã liên kết tài khoản Zalo.' : 'Chưa liên kết Zalo.');
  }

  function readSavedZaloAccount() {
    try {
      const raw = localStorage.getItem(ACTIVE_ZALO_ACCOUNT_KEY);
      const saved = raw ? (JSON.parse(raw) as Partial<ZaloAccount>) : null;
      if (!saved?.id) return defaultZaloAccount;
      return {
        avatar: saved.avatar || '',
        id: saved.id,
        name: saved.name || '',
      };
    } catch {
      return defaultZaloAccount;
    }
  }

  function setZaloAccountState(account: ZaloAccount) {
    zaloAccountRef.current = account;
    setZaloAccount(account);
  }

  function getZaloAccountFromState(data: ZaloLinkState): ZaloAccount {
    const hasAccountData = Boolean(data.zaloAccountId || data.zaloAccountName || data.displayName);
    if (!hasAccountData) return zaloAccountRef.current;
    return {
      avatar: data.zaloAccountAvatar || data.avatar || '',
      id: data.zaloAccountId || data.displayName || 'default',
      name: data.zaloAccountName || data.displayName || '',
    };
  }

  async function clearLinkedGroupsForAccount(accountId: string) {
    if (!token || !accountId || accountId === 'default') return;
    await apiFetch('/zalo-groups/clear-linked', {
      method: 'POST',
      body: JSON.stringify({zaloAccountId: accountId}),
    }).catch(() => undefined);
  }

  function applyZaloLinkState(data: ZaloLinkState) {
    const status = data.status || 'idle';
    const nextZaloAccount = getZaloAccountFromState(data);
    setZaloStatus(status);
    setQrCode(data.qrCode || '');
    setQrImage(data.qrImage || '');
    setZaloAccountState(nextZaloAccount);
    if (data.linked || status === 'logged_in') {
      const previousAccount = readSavedZaloAccount();
      const accountChanged =
        Boolean(previousAccount.id && previousAccount.id !== 'default') &&
        previousAccount.id !== nextZaloAccount.id;
      setLinkedState(true);
      setLinkStatus('Đã liên kết tài khoản Zalo.');
      localStorage.setItem(ACTIVE_ZALO_ACCOUNT_KEY, JSON.stringify(nextZaloAccount));
      if (accountChanged) {
        setGroups([]);
        setMessages([]);
        setHandledMessageIds(new Set());
        appSessionCache.handledMessageIds = new Set();
        localStorage.removeItem(HANDLED_MESSAGE_IDS_KEY);
        setPendingReplyIds(new Set());
        setAutoSkipDeadlines({});
        Object.values(autoSkipTimersRef.current).forEach((timer) => window.clearTimeout(timer));
        autoSkipTimersRef.current = {};
        clearLinkedGroupsForAccount(previousAccount.id).catch(() => undefined);
        notify('Đã đổi tài khoản Zalo, nhóm liên kết cũ đã được làm mới.');
      }
      refreshZaloData(nextZaloAccount).catch((error) => notify(error.message));
      return;
    }
    if (status === 'idle') {
      setLinked(false);
      localStorage.setItem(LINKED_KEY, 'false');
      if (nextZaloAccount.id && nextZaloAccount.id !== 'default') {
        setLinkStatus('Đã tải nhóm đã lưu. Liên kết lại Zalo để lắng nghe tin mới.');
      } else {
        setLinkStatus('Chưa liên kết Zalo.');
      }
      return;
    }
    if (status === 'error' || status === 'declined' || status === 'expired') {
      setLinkedState(false);
    }
    if (status === 'error' || status === 'declined' || status === 'expired') {
      setMessages([]);
    }
    if (status === 'creating_qr') setLinkStatus('Đang tạo mã QR Zalo...');
    else if (status === 'qr_generated') setLinkStatus('Quét QR bằng Zalo để liên kết.');
    else if (status === 'scanned') {
      setLinkStatus(
        data.displayName
          ? `Đã quét QR bởi ${data.displayName}. Hãy xác nhận trên Zalo.`
          : 'Đã quét QR. Hãy xác nhận đăng nhập trên Zalo.',
      );
    } else if (status === 'finalizing') {
      setLinkStatus('Đã nhận xác nhận. Đang hoàn tất đăng nhập Zalo...');
    } else if (status === 'expired') setLinkStatus('QR đã hết hạn. Bấm liên kết để lấy mã mới.');
    else if (status === 'declined') setLinkStatus('Bạn đã từ chối đăng nhập trên Zalo.');
    else if (status === 'error') setLinkStatus(data.error || 'Không tạo được QR Zalo.');
    else setLinkStatus('Chưa liên kết Zalo.');
  }

  async function zaloFetch(path: string, options: RequestInit = {}, authToken = token) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((options.headers as Record<string, string>) || {}),
    };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    const response = await fetch(path, {...options, headers});
    const text = await response.text();
    const data = text ? JSON.parse(text) : null;
    if (!response.ok) throw new Error(data?.message || data?.error || 'Không gọi được Zalo API.');
    return data as ZaloLinkState;
  }

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(''), 2800);
  }

  function navigateToTab(tab: TabKey, options: {replace?: boolean} = {}) {
    setActiveTab(tab);
    if (!appOnly) return;
    if (options.replace) router.replace(appTabRoutes[tab]);
    else router.push(appTabRoutes[tab]);
  }

  function dismissInstallHint() {
    setInstallDismissed(true);
    localStorage.setItem(INSTALL_HINT_DISMISSED_KEY, 'true');
    setInstallHelpOpen(false);
  }

  async function promptInstall() {
    if (!deferredInstallPromptRef.current) {
      notify('Trên iOS hãy mở bằng Safari, bấm Chia sẻ, rồi chọn Thêm vào Màn hình chính.');
      return;
    }
    await deferredInstallPromptRef.current.prompt();
    const choice = await deferredInstallPromptRef.current.userChoice;
    deferredInstallPromptRef.current = null;
    setCanPromptInstall(false);
    if (choice.outcome === 'accepted') dismissInstallHint();
  }

  async function apiFetch<T>(path: string, options: RequestInit = {}, authToken = token): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((options.headers as Record<string, string>) || {}),
    };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    const response = await fetch(`${apiBaseUrl.replace(/\/+$/, '')}${path}`, {...options, headers});
    const text = await response.text();
    const data = text ? JSON.parse(text) : null;
    if (!response.ok) throw new Error(data?.message || data?.error || 'Không thể kết nối máy chủ.');
    return data;
  }

  async function loadDashboard(authToken = token, options: {force?: boolean} = {}) {
    if (!options.force && appSessionCache.dashboardLoaded && appSessionCache.token === authToken) {
      return;
    }
    setLoadingText('Đang tải dữ liệu...');
    try {
      const [me, livePlans, config, remoteSettings] = await Promise.all([
        apiFetch<User | null>('/auth/me', {}, authToken),
        apiFetch<Plan[]>('/subscription-plans', {}, authToken),
        apiFetch<PaymentConfig>('/payment-config', {}, authToken),
        apiFetch<Partial<UserSettings>>('/settings', {}, authToken).catch(() => null),
      ]);
      setUser(me);
      setPlans(Array.isArray(livePlans) ? livePlans : []);
      setPaymentConfig(config || {});
      if (remoteSettings) setSettings(normalizeSettings(remoteSettings));
      const savedZaloAccount = readSavedZaloAccount();
      if (savedZaloAccount.id && savedZaloAccount.id !== 'default') {
        setZaloAccountState(savedZaloAccount);
        await loadStoredZaloGroups(savedZaloAccount, authToken);
      }
      if (me && canListenForMessages(me)) {
        await loadRideHistory(authToken);
        const restoredState = await zaloFetch('/api/zalo/restore', {method: 'POST'}, authToken).catch(() => null);
        if (restoredState) applyZaloLinkState(restoredState);
      }
      appSessionCache.dashboardLoaded = true;
      appSessionCache.token = authToken;
    } finally {
      setLoadingText('');
    }
  }

  function updateSettings(partial: Partial<UserSettings>) {
    setSettings((current) => {
      const next = normalizeSettings({...current, ...partial});
      setSettingsSyncStatus('Đang lưu cài đặt...');
      apiFetch('/settings', {
        method: 'PUT',
        body: JSON.stringify(settingsToPayload(next)),
      })
        .then(() => {
          setSettingsSyncStatus('Đã đồng bộ cài đặt.');
          window.setTimeout(() => setSettingsSyncStatus(''), 1800);
        })
        .catch((error) => {
          setSettingsSyncStatus('Không lưu được cài đặt.');
          notify(error instanceof Error ? error.message : 'Không lưu được cài đặt.');
        });
      return next;
    });
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body: Record<string, string> = {
      phone: String(form.get('phone') || '').trim(),
      password: String(form.get('password') || ''),
    };
    const confirmPassword = String(form.get('confirmPassword') || '');
    if (authMode === 'register') {
      body.fullName = String(form.get('fullName') || '').trim();
      if (body.password !== confirmPassword) {
        notify('Mật khẩu nhập lại chưa khớp.');
        return;
      }
    }

    setLoadingText(authMode === 'register' ? 'Đang tạo tài khoản...' : 'Đang đăng nhập...');
    try {
      const data = await apiFetch<{accessToken?: string; token?: string; user?: User}>(
        authMode === 'register' ? '/auth/register' : '/auth/login',
        {method: 'POST', body: JSON.stringify(body)},
        '',
      );
      const nextToken = data.accessToken || data.token || '';
      setToken(nextToken);
      if (data.user) setUser(data.user);
      await loadDashboard(nextToken);
      router.replace(appTabRoutes.watch);
      notify(authMode === 'register' ? 'Đã tạo tài khoản.' : 'Đã đăng nhập.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Không đăng nhập được.');
    } finally {
      setLoadingText('');
    }
  }

  async function submitReceipt(file: File | undefined) {
    if (!selectedPlan) return;
    if (!file) {
      notify('Vui lòng chọn ảnh xác nhận chuyển khoản.');
      return;
    }
    setLoadingText('Đang gửi ảnh xác nhận...');
    try {
      const receiptImageDataUrl = await readFileAsDataUrl(file);
      await apiFetch('/payment-receipts', {
        method: 'POST',
        body: JSON.stringify({
          planId: selectedPlan._id || selectedPlan.id,
          receiptImageDataUrl,
          note: `Next PWA - ${user?.phone || ''}`,
        }),
      });
      notify('Đã gửi ảnh xác nhận. Quản trị viên sẽ kiểm tra và nâng cấp.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Không gửi được ảnh.');
    } finally {
      setLoadingText('');
    }
  }

  function startLinkFlow() {
    setZaloStatus('creating_qr');
    setLinkStatus('Đang tạo mã QR Zalo...');
    zaloFetch('/api/zalo/start', {method: 'POST'})
      .then((data) => {
        applyZaloLinkState(data);
        notify('Đã gửi yêu cầu tạo QR Zalo.');
      })
      .catch((error) => notify(error instanceof Error ? error.message : 'Không lấy được QR.'))
  }

  async function refreshZaloData(account = zaloAccountRef.current) {
    await Promise.all([loadZaloGroups(account), loadZaloMessages()]);
  }

  async function loadRideHistory(authToken = token) {
    if (!authToken) return;
    const data = await apiFetch<{items?: RideHistoryItem[]}>('/ride-history?limit=50', {}, authToken).catch(() => ({items: []}));
    const items = Array.isArray(data.items) ? data.items : [];
    setRideHistory(items);
    mergeHandledMessageIds(items.map((item) => item.messageId), true);
    appSessionCache.rideHistoryLoaded = true;
  }

  async function loadZaloGroups(account = zaloAccountRef.current) {
    const data = (await zaloFetch('/api/zalo/groups')) as unknown as {groups?: ZaloGroup[]};
    const nextGroups = Array.isArray(data.groups) ? data.groups : [];
    setGroups(nextGroups);
    syncZaloGroupsToBackend(nextGroups, account)
      .then((syncedGroups) => {
        if (syncedGroups.length) setGroups(mergeWatchingState(nextGroups, syncedGroups));
      })
      .catch(() => undefined);
  }

  async function loadStoredZaloGroups(account = zaloAccountRef.current, authToken = token) {
    if (!authToken || !account.id || account.id === 'default') return;
    const query = new URLSearchParams({zaloAccountId: account.id}).toString();
    const storedGroups = await apiFetch<StoredZaloGroup[]>(`/zalo-groups?${query}`, {}, authToken).catch(() => []);
    const normalizedGroups = normalizeStoredZaloGroups(storedGroups);
    setGroups(normalizedGroups);
    if (normalizedGroups.length) {
      setLinkStatus('Đã tải lại nhóm đã lưu. Liên kết Zalo để lắng nghe tin mới.');
    }
  }

  async function loadZaloMessages() {
    const data = (await zaloFetch('/api/zalo/messages')) as unknown as {messages?: ZaloMessage[]};
    setMessages(Array.isArray(data.messages) ? data.messages : []);
  }

  async function toggleGroupWatching(groupId: string, isWatching: boolean) {
    const previousGroups = groups;
    const optimisticGroups = groups.map((group) =>
      group.id === groupId ? {...group, isWatching} : group,
    );
    setGroups(optimisticGroups);

    if (!linked) {
      await persistStoredGroupWatching(groupId, isWatching).catch((error) => {
        setGroups(previousGroups);
        notify(error instanceof Error ? error.message : 'Không lưu được nhóm.');
      });
      return;
    }
    const data = (await zaloFetch('/api/zalo/groups', {
      method: 'PATCH',
      body: JSON.stringify({groupId, isWatching}),
    })) as unknown as {groups?: ZaloGroup[]};
    const sessionGroups = Array.isArray(data.groups) && data.groups.length ? data.groups : optimisticGroups;
    const nextGroups = sessionGroups.map((group) =>
      group.id === groupId ? {...group, isWatching} : group,
    );
    setGroups(nextGroups);
    syncZaloGroupsToBackend(nextGroups, zaloAccountRef.current).catch(() => undefined);
  }

  async function persistStoredGroupWatching(groupId: string, isWatching: boolean) {
    const account = zaloAccountRef.current;
    const groupAccountId =
      groups.find((group) => group.id === groupId)?.zaloAccountId || account.id;
    if (!token || !groupAccountId || groupAccountId === 'default') return;
    const query = new URLSearchParams({zaloAccountId: groupAccountId}).toString();
    await apiFetch(`/zalo-groups/${encodeURIComponent(groupId)}?${query}`, {
      method: 'PATCH',
      body: JSON.stringify({isWatching}),
    });
  }

  async function syncZaloGroupsToBackend(nextGroups = groups, account = zaloAccountRef.current) {
    if (!token || !nextGroups.length) return [];
    const data = await apiFetch<{groups?: Array<ZaloGroup & {zaloGroupId?: string}>}>('/zalo-groups/sync', {
      method: 'POST',
      body: JSON.stringify({
        zaloAccountAvatar: account.avatar,
        zaloAccountId: account.id || 'default',
        zaloAccountName: account.name,
        groups: nextGroups.map((group) => ({
          avatarUrl: group.avatarUrl,
          id: group.id,
          isWatching: group.isWatching,
          memberCount: group.memberCount,
          title: group.title,
        })),
      }),
    });
    return Array.isArray(data.groups) ? data.groups : [];
  }

  function mergeWatchingState(
    sourceGroups: ZaloGroup[],
    syncedGroups: Array<ZaloGroup & {zaloGroupId?: string}>,
  ) {
    const watchingMap = new Map(
      syncedGroups.map((group) => [group.zaloGroupId || group.id, Boolean(group.isWatching)]),
    );
    return sourceGroups.map((group) => ({
      ...group,
      isWatching: watchingMap.get(group.id) ?? group.isWatching,
    }));
  }

  function normalizeStoredZaloGroups(storedGroups: StoredZaloGroup[]) {
    return storedGroups.map((group) => ({
      avatarUrl: group.avatarUrl || '',
      id: group.zaloGroupId || group.id,
      isWatching: Boolean(group.isWatching),
      memberCount: Number(group.memberCount || 0),
      title: group.title || group.zaloGroupId || group.id,
      zaloAccountId: group.zaloAccountId,
    }));
  }

  function clearAutoSkipTimer(messageId: string) {
    const timer = autoSkipTimersRef.current[messageId];
    if (timer) {
      window.clearTimeout(timer);
      delete autoSkipTimersRef.current[messageId];
    }
    setAutoSkipDeadlines((current) => {
      if (!current[messageId]) return current;
      const next = {...current};
      delete next[messageId];
      return next;
    });
  }

  function scheduleAutoSkip(message: ZaloMessage) {
    clearAutoSkipTimer(message.id);
    setAutoSkipDeadlines((current) => ({
      ...current,
      [message.id]: Date.now() + settings.autoSkipSeconds * 1000,
    }));
    autoSkipTimersRef.current[message.id] = window.setTimeout(() => {
      setPendingReplyIds((current) => {
        const next = new Set(current);
        next.delete(message.id);
        return next;
      });
      mergeHandledMessageIds([message.id], true);
      setAutoSkipDeadlines((current) => {
        const next = {...current};
        delete next[message.id];
        return next;
      });
      delete autoSkipTimersRef.current[message.id];
    }, settings.autoSkipSeconds * 1000);
  }

  async function markMessageHandled(message: ZaloMessage, action: 'take' | 'skip') {
    clearAutoSkipTimer(message.id);
    mergeHandledMessageIds([message.id]);
    if (action === 'take') {
      setPendingReplyIds((current) => new Set(current).add(message.id));
      notify('Đang xác nhận...');
      try {
        const status = await zaloFetch('/api/zalo/status');
        if (!status.linked && status.status !== 'logged_in') {
          throw new Error('Chưa đăng nhập Zalo.');
        }
        await zaloFetch('/api/zalo/reply', {
          method: 'POST',
          body: JSON.stringify({
            conversationId: message.conversationId,
            messageId: message.id,
            quoteData: message.quoteData,
            text: settings.replyTemplate,
          }),
        });
        mergeHandledMessageIds([message.id], true);
        const postReplyResults = await Promise.allSettled([
          consumeUsage(message.id),
          saveRideHistory(message),
        ]);
        loadRideHistory().catch(() => undefined);
        setPendingReplyIds((current) => {
          const next = new Set(current);
          next.delete(message.id);
          return next;
        });
        if (postReplyResults.some((result) => result.status === 'rejected')) {
          notify('\u0110\u00e3 g\u1eedi tr\u1ea3 l\u1eddi Zalo, nh\u01b0ng ch\u01b0a l\u01b0u \u0111\u01b0\u1ee3c l\u1ecbch s\u1eed ho\u1eb7c l\u01b0\u1ee3t d\u00f9ng.');
          return;
        }
        notify(`Đã xác nhận: ${settings.replyTemplate || 'Em xác nhận ạ'}`);
      } catch (error) {
        setPendingReplyIds((current) => {
          const next = new Set(current);
          next.delete(message.id);
          return next;
        });
        forgetHandledMessageId(message.id);
        scheduleAutoSkip(message);
        const messageText = error instanceof Error ? error.message : 'Không xác nhận được tin.';
        if (messageText.toLowerCase().includes('chưa đăng nhập zalo')) {
          setLinkedState(false);
          setZaloStatus('idle');
          setGroups([]);
          setMessages([]);
          navigateToTab('watch', {replace: true});
          setLinkStatus('Phiên Zalo đã mất. Vui lòng liên kết lại để xác nhận tin.');
        }
        notify(messageText);
      }
      return;
    }
    mergeHandledMessageIds([message.id], true);
    notify('Đã bỏ qua tin này.');
  }

  async function consumeUsage(messageId: string) {
    return apiFetch('/subscription-usage/consume', {
      method: 'POST',
      body: JSON.stringify({messageId}),
    });
  }

  async function saveRideHistory(message: ZaloMessage) {
    const replyText = settings.replyTemplate || 'Em xác nhận ạ';
    const saved = await apiFetch<RideHistoryItem>('/ride-history', {
      method: 'POST',
      body: JSON.stringify({
        conversationId: message.conversationId,
        conversationTitle: message.conversationTitle,
        createdAt: message.createdAt,
        messageId: message.id,
        msgType: message.msgType,
        replyText,
        senderId: message.senderId,
        senderName: message.senderName,
        text: message.text,
      }),
    });
    setRideHistory((current) => [
      saved,
      ...current.filter((item) => item.messageId !== saved.messageId),
    ].slice(0, 50));
    return saved;
  }

  async function sendConversationMessage(conversation: ConversationThread, text: string) {
    const cleanText = text.trim();
    if (!cleanText) return;
    const sentAt = Date.now();
    try {
      await zaloFetch('/api/zalo/reply', {
        method: 'POST',
        body: JSON.stringify({
          conversationId: conversation.id,
          conversationType: conversation.type,
          text: cleanText,
        }),
      });
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Không gửi được tin nhắn.');
      throw error;
    }
    setMessages((current) => [
      {
        conversationId: conversation.id,
        conversationTitle: conversation.title,
        conversationType: conversation.type,
        createdAt: sentAt,
        id: `local-${sentAt}`,
        msgType: 'text',
        senderId: 'me',
        senderName: 'Bạn',
        text: cleanText,
      },
      ...current,
    ].slice(0, 200));
  }

  if (!loggedIn) {
    if (appOnly) {
      return (
        <div className="phone-frame">
          <div className="loading">
            <Loader2 className="spin-icon" size={36} />
            <span>Đang kiểm tra đăng nhập...</span>
          </div>
        </div>
      );
    }

    if (!authScreenOpen || landingOnly) {
      return (
        <LandingPage
          onLogin={() => {
            window.location.assign('/login');
          }}
          onRegister={() => {
            window.location.assign('/login?mode=register');
          }}
        />
      );
    }

    return (
      <AuthGate
        authMode={authMode}
        canPromptInstall={canPromptInstall}
        installHelpOpen={installHelpOpen}
        installPlatform={installPlatform}
        showInstallShortcutButton={showInstallShortcutButton}
        loadingText={loadingText}
        toast={toast}
        onAuthModeChange={setAuthMode}
        onCloseInstallHelp={() => setInstallHelpOpen(false)}
        onDismissInstallHint={dismissInstallHint}
        onOpenInstallHelp={() => setInstallHelpOpen(true)}
        onPromptInstall={promptInstall}
        onBackToHome={() => window.location.assign('/')}
        onLogin={handleAuth}
      />
    );
  }

  return (
    <div className="phone-frame">
      <header className="app-header">
        <div className="header-copy">
          <h1>{header.title}</h1>
        </div>
        <div className="header-actions">
          {showInstallShortcutButton && (
            <button className="icon-button" type="button" aria-label="Thêm shortcut vào màn hình" onClick={() => setInstallHelpOpen(true)}>
              <Smartphone size={21} />
            </button>
          )}
          <button className="icon-button" type="button" aria-label="Làm mới" onClick={() => loadDashboard(token, {force: true}).catch((error) => notify(error.message))}>
            <RefreshCw size={21} />
          </button>
        </div>
      </header>

      {activeTab === 'watch' && canUseApp && (
        <section className="notice-strip">*Hãy luôn mở ứng dụng để không bỏ lỡ tin nhắn</section>
      )}

      <main className={activeTab === 'messages' || activeTab === 'conversations' ? 'messages-main' : undefined}>
        {activeTab === 'watch' && (
          <WatchScreen
            canUseApp={canUseApp}
            linked={linked}
            linkStatus={linkStatus}
            qrCode={qrCode}
            qrImage={qrImage}
            zaloStatus={zaloStatus}
            onOpenAccount={() => navigateToTab('account')}
            onOpenMessages={() => navigateToTab('messages')}
            onStartLink={startLinkFlow}
            autoSkipDeadlines={autoSkipDeadlines}
            onHandleMessage={markMessageHandled}
            pendingReplyIds={pendingReplyIds}
            settings={settings}
            watchFeed={watchFeed}
            watchedGroupsCount={watchedGroupIds.size}
          />
        )}
        {activeTab === 'messages' && (
          <MessagesScreen
            canUseApp={canUseApp}
            linked={linked}
            messageSubTab={messageSubTab}
            groups={groups}
            rideHistory={rideHistory}
            searchValue={messageSearch}
            onMessageSubTabChange={setMessageSubTab}
            onOpenHistoryChat={setSelectedRideHistory}
            onOpenAccount={() => navigateToTab('account')}
            onOpenWatch={() => navigateToTab('watch')}
            onSearchChange={setMessageSearch}
            onToggleGroup={toggleGroupWatching}
          />
        )}
        {activeTab === 'settings' && (
          <SettingsScreen
            autoReplyExpanded={autoReplyExpanded}
            expandedPanels={expandedSettingsPanels}
            settings={settings}
            settingsSyncStatus={settingsSyncStatus}
            onTogglePanel={(panel) =>
              setExpandedSettingsPanels((current) => {
                const next = new Set(current);
                if (next.has(panel)) next.delete(panel);
                else next.add(panel);
                return next;
              })
            }
            onToggleAutoReplyExpanded={() => setAutoReplyExpanded((value) => !value)}
            onUpdateSettings={updateSettings}
          />
        )}
        {activeTab === 'conversations' && (
          <ConversationsScreen messages={messages} onSendMessage={sendConversationMessage} />
        )}
        {activeTab === 'account' && (
          <AccountScreen
            displayPlans={displayPlans}
            linked={linked}
            paymentConfig={paymentConfig}
            user={user!}
            onLogout={() => {
              setToken('');
              setUser(null);
              setLinkedState(false);
              router.replace('/login');
              notify('Đã đăng xuất.');
            }}
            onSelectPlan={setSelectedPlan}
            onUnlink={() => {
              zaloFetch('/api/zalo/unlink', {method: 'POST'})
                .then((data) => {
                  applyZaloLinkState(data);
                  notify('Đã hủy liên kết Zalo.');
                })
                .catch((error) => notify(error instanceof Error ? error.message : 'Không hủy được liên kết.'));
            }}
          />
        )}
      </main>

      <nav className="bottom-nav" aria-label="Điều hướng chính">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const badge = tab.key === 'watch' ? activeNotificationCount : 0;
          return (
            <button
              key={tab.key}
              aria-label={tab.label}
              className={`tab-button ${activeTab === tab.key ? 'active' : ''}`}
              title={tab.label}
              type="button"
              onClick={() => navigateToTab(tab.key)}>
              <span className="nav-icon-wrap">
                <Icon size={24} />
                {badge > 0 && <span className="nav-badge">{badge}</span>}
              </span>
              <span className="nav-label">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {selectedPlan && (
        <PaymentModal
          paymentConfig={paymentConfig}
          plan={selectedPlan}
          user={user}
          onClose={() => setSelectedPlan(null)}
          onSubmit={submitReceipt}
        />
      )}

      {selectedRideHistory && (
        <HistoryChatSheet
          item={selectedRideHistory}
          onClose={() => setSelectedRideHistory(null)}
        />
      )}

      {installHelpOpen && (
        <InstallShortcutModal
          canPromptInstall={canPromptInstall}
          platform={installPlatform}
          onClose={() => setInstallHelpOpen(false)}
          onDismiss={dismissInstallHint}
          onPromptInstall={promptInstall}
        />
      )}

      {loadingText && (
        <div className="loading">
          <Loader2 className="spin-icon" size={36} />
          <span>{loadingText}</span>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function LandingPage({onLogin, onRegister}: {onLogin: () => void; onRegister: () => void}) {
  const features = [
    {
      icon: Flashlight,
      title: 'Canh đúng nhóm Zalo',
      body: 'Liên kết Zalo bằng QR, đồng bộ danh sách nhóm và chỉ bật canh những nhóm có khách đặt xe thật sự quan trọng.',
      points: ['Chọn nhóm cần theo dõi', 'Đổi tài khoản Zalo vẫn giữ cấu hình'],
    },
    {
      icon: Sparkles,
      title: 'Lọc tin đặt xe và phản hồi nhanh',
      body: 'Tin mới được lọc theo từ khóa như đón, trả, đi, km và loại bớt các tin đã nhận, full, hủy để giảm nhiễu.',
      points: ['Xác nhận bằng mẫu trả lời', 'Tự bỏ qua sau số giây cấu hình'],
    },
  ];

  const plans = [
    {name: 'Dùng thử', price: 'Miễn phí', suffix: '', details: ['Tạo tài khoản miễn phí', 'Làm quen giao diện và cấu hình']},
    {name: 'Gói nâng cao', price: 'Theo gói', suffix: '', details: ['Mở lắng nghe tin nhắn', 'Thông báo và xác nhận nhanh', 'Lưu lịch sử cuốc đã nhận']},
    {name: 'Đội xe', price: 'Liên hệ', suffix: '', details: ['Tư vấn cấu hình nhóm', 'Hỗ trợ thiết lập gói và thanh toán']},
  ];

  return (
    <div className="landing-page">
      <header className="landing-nav">
        <a className="landing-brand" href="#top" aria-label="Zalo Nhanh">
          <img src="/brand/zalo-nhanh-mark.svg" alt="" aria-hidden="true" />
          <strong>Zalo Nhanh</strong>
        </a>
        <nav>
          <a href="/gioi-thieu">Giới thiệu</a>
          <a href="/tinh-nang">Tính năng</a>
          <a href="/huong-dan">Hướng dẫn</a>
          <a href="/bang-gia">Gói dùng</a>
          <a href="/bai-viet">Bài viết</a>
          <a href="/lien-he">Liên hệ</a>
        </nav>
        <div className="landing-nav-actions">
          <a
            className="landing-login ghost"
            href="/login"
            onClick={(event) => {
              event.preventDefault();
              onLogin();
            }}>
            Đăng nhập
          </a>
          <a
            className="landing-login"
            href="/login?mode=register"
            onClick={(event) => {
              event.preventDefault();
              onRegister();
            }}>
            Dùng thử
          </a>
        </div>
      </header>

      <main className="landing-main" id="top">
        <section className="landing-hero">
          <div className="landing-copy">
            <span className="landing-pill">Ứng dụng web canh tin Zalo cho dịch vụ xe</span>
            <h1>Canh tin đặt xe trong nhóm Zalo nhanh hơn, ít bỏ lỡ hơn</h1>
            <p>
              Zalo Nhanh giúp tài xế và dịch vụ xe theo dõi nhóm Zalo, lọc đúng tin có nhu cầu đi xe, thông báo tức thời và phản hồi bằng mẫu xác nhận đã cấu hình.
            </p>
            <div className="landing-actions">
              <a
                className="landing-primary"
                href="/login?mode=register"
                onClick={(event) => {
                  event.preventDefault();
                  onRegister();
                }}>
                Đăng ký dùng thử
              </a>
              <a className="landing-secondary" href="/huong-dan">
                Xem cách hoạt động
              </a>
            </div>
          </div>

          <div className="landing-shot landing-promo-shot" aria-label="Giao diện quảng bá Zalo Nhanh">
            <img
              alt="Minh họa Zalo Nhanh lọc đúng tin đặt xe và báo ngay khi có cơ hội"
              src="/fanpage/video/zalo-nhanh-video-scene-02.png"
            />
            <div className="landing-speed-card">
              <CheckCircle2 size={20} />
              <span>
                <small>Luồng chính</small>
                <strong>Canh - Lọc - Xác nhận</strong>
              </span>
            </div>
          </div>
        </section>

        <section className="landing-proof-strip" aria-label="Điểm mạnh sản phẩm">
          <div>
            <strong>3 bước</strong>
            <span>Liên kết Zalo, chọn nhóm, bắt đầu canh tin.</span>
          </div>
          <div>
            <strong>30 giây</strong>
            <span>Tự bỏ qua tin nếu bạn không thao tác.</span>
          </div>
          <div>
            <strong>QR</strong>
            <span>Thanh toán và gửi biên lai để quản trị viên kích hoạt gói.</span>
          </div>
        </section>

        <section className="landing-section landing-problem" id="problem">
          <div className="landing-section-head">
            <h2>Vấn đề của tài xế chạy nhóm Zalo</h2>
            <p>Nhóm đông, tin trôi nhanh, nhiều người cùng nhận khách. Chỉ chậm vài giây là có thể mất một cuốc xe tốt.</p>
          </div>
          <div className="landing-problem-grid">
            {['Tin đặt xe bị lẫn trong tin trao đổi, hủy, full hoặc đã nhận.', 'Vừa lái xe vừa đọc nhóm và gõ trả lời gây mất tập trung.', 'Không có lịch sử rõ ràng để xem lại cuốc nào đã xác nhận.'].map((item) => (
              <article key={item}>
                <CheckCircle2 size={20} />
                <p>{item}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-section landing-visual-guide" id="visual-guide">
          <div className="landing-section-head">
            <h2>Hình ảnh giới thiệu luồng sử dụng</h2>
            <p>Các hình minh họa này giúp người mới hiểu nhanh Zalo Nhanh dùng để liên kết Zalo, lọc tin đặt xe và kích hoạt gói như thế nào.</p>
          </div>
          <div className="landing-visual-grid">
            <article>
              <img src="/landing/link-zalo.svg" alt="Minh họa liên kết tài khoản Zalo bằng mã QR trong Zalo Nhanh" />
              <div>
                <h3>Liên kết Zalo bằng QR</h3>
                <p>Người dùng quét QR để đồng bộ nhóm Zalo, sau đó ứng dụng giữ phiên liên kết nếu tài khoản vẫn hợp lệ.</p>
              </div>
            </article>
            <article>
              <img src="/landing/filter-message.svg" alt="Minh họa lọc tin đặt xe trong nhóm Zalo theo từ khóa" />
              <div>
                <h3>Lọc đúng tin đặt xe</h3>
                <p>Tin có nhu cầu đi xe được nổi bật, tin full, đã nhận hoặc hủy sẽ được loại bớt để giảm nhiễu.</p>
              </div>
            </article>
            <article>
              <img src="/landing/payment-activation.svg" alt="Minh họa thanh toán QR và quản trị viên kích hoạt gói Zalo Nhanh" />
              <div>
                <h3>Kích hoạt gói sử dụng</h3>
                <p>Người dùng chọn gói, chuyển khoản QR và gửi biên lai để quản trị viên kiểm tra rồi mở quyền lắng nghe.</p>
              </div>
            </article>
          </div>
        </section>

        <section className="landing-section" id="features">
          <div className="landing-section-head">
            <h2>Tính năng đúng với nghiệp vụ Zalo Nhanh</h2>
            <p>Tập trung vào việc không bỏ lỡ tin đặt xe, thao tác nhanh và quản lý gói sử dụng rõ ràng.</p>
          </div>
          <div className="landing-feature-grid">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <article className="landing-card" key={feature.title}>
                  <span className="landing-icon">
                    <Icon size={26} />
                  </span>
                  <h3>{feature.title}</h3>
                  <p>{feature.body}</p>
                  <ul>
                    {feature.points.map((point) => (
                      <li key={point}>
                        <CheckCircle2 size={17} />
                        {point}
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        </section>

        <section className="landing-section landing-workflow" id="workflow">
          <div className="landing-section-head">
            <h2>Quy trình sử dụng</h2>
            <p>Trang chủ nên nói rõ người dùng sẽ làm gì sau khi đăng ký, để họ hiểu Zalo Nhanh không phải công cụ nhắn tin quảng cáo đại trà.</p>
          </div>
          <div className="landing-workflow-grid">
            {[
              ['1', 'Đăng ký bằng số điện thoại', 'Tài khoản bắt đầu ở trạng thái dùng thử, sau đó có thể nâng cấp gói để mở lắng nghe.'],
              ['2', 'Liên kết Zalo bằng QR', 'Ứng dụng tạo QR đăng nhập Zalo và đồng bộ danh sách nhóm thật về tài khoản.'],
              ['3', 'Chọn nhóm cần canh', 'Bật canh cho nhóm có khách, tắt nhóm nhiễu để danh sách chỉ còn tin đáng xử lý.'],
              ['4', 'Lọc tin và xác nhận', 'Tin khớp từ khóa hiển thị nổi bật, có nút xác nhận, tự bỏ qua và lưu lịch sử.'],
            ].map(([step, title, body]) => (
              <article key={step}>
                <span>{step}</span>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-section landing-video-guide" id="video-guide">
          <div className="landing-section-head">
            <h2>{'Video h\u01b0\u1edbng d\u1eabn'}</h2>
            <p>{'Xem nhanh c\u00e1ch th\u00eam Zalo Nhanh ra m\u00e0n h\u00ecnh ch\u00ednh \u0111\u1ec3 m\u1edf nh\u01b0 app, kh\u00f4ng c\u1ea7n c\u1eeda h\u00e0ng \u1ee9ng d\u1ee5ng.'}</p>
          </div>
          <div className="landing-video-grid">
            <article className="landing-video-card">
              <div className="landing-video-copy">
                <span>iPhone / iOS</span>
                <h3>{'Th\u00eam l\u1ed1i t\u1eaft Zalo Nhanh'}</h3>
                <p>{'M\u1edf website b\u1eb1ng Safari, b\u1ea5m Chia s\u1ebb, ch\u1ecdn Th\u00eam v\u00e0o M\u00e0n h\u00ecnh ch\u00ednh r\u1ed3i m\u1edf l\u1ea1i t\u1eeb icon.'}</p>
              </div>
              <video controls preload="metadata" playsInline poster="/icons/icon-512.png">
                <source src="/video/tutorial.mp4" type="video/mp4" />
                {'Tr\u00ecnh duy\u1ec7t c\u1ee7a b\u1ea1n ch\u01b0a h\u1ed7 tr\u1ee3 ph\u00e1t video.'}
              </video>
            </article>
            <article className="landing-video-card empty">
              <div className="landing-video-placeholder" aria-label={'Khung tr\u1ed1ng \u0111\u1ec3 th\u00eam video Android'}>
                <div>
                  <span>Android</span>
                  <strong>{'Ch\u01b0a th\u00eam video'}</strong>
                  <small>{'\u00d4 n\u00e0y \u0111\u1ec3 tr\u1ed1ng \u0111\u1ec3 b\u1ed5 sung video h\u01b0\u1edbng d\u1eabn Android sau.'}</small>
                </div>
              </div>
            </article>
          </div>
        </section>

        <section className="landing-section" id="pricing">
          <div className="landing-section-head">
            <h2>Gói dùng và kích hoạt</h2>
            <p>Gói dùng thử dành cho bước làm quen. Khi cần lắng nghe tin nhắn, người dùng chọn gói, chuyển khoản QR và gửi biên lai để quản trị viên duyệt.</p>
          </div>
          <div className="landing-price-grid">
            {plans.map((plan, index) => (
              <article className={`landing-price-card ${index === 1 ? 'featured' : ''}`} key={plan.name}>
                {index === 1 && <span className="landing-popular">Phổ biến nhất</span>}
                <h3>{plan.name}</h3>
                <div className="landing-plan-price">
                  <strong>{plan.price}</strong>
                  {plan.suffix && <span>{plan.suffix}</span>}
                </div>
                <ul>
                  {plan.details.map((detail) => (
                    <li key={detail}>
                      <CheckCircle2 size={16} />
                      {detail}
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={index === 2 ? onLogin : onRegister}>
                  {index === 0 ? 'Tạo tài khoản' : index === 1 ? 'Nâng cấp gói' : 'Liên hệ tư vấn'}
                </button>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-section landing-qa" id="qa">
          <div className="landing-section-head">
            <h2>Câu hỏi thường gặp</h2>
          </div>
          <details open>
            <summary>Zalo Nhanh có tự động nhận mọi tin trong nhóm không?</summary>
            <p>Không. Bạn chọn nhóm cần theo dõi và cấu hình bộ lọc từ khóa. Tin không khớp hoặc chứa từ khóa loại trừ sẽ được bỏ qua.</p>
          </details>
          <details>
            <summary>Gói dùng thử có lắng nghe tin nhắn không?</summary>
            <p>Gói dùng thử dùng để đăng ký và làm quen. Quyền lắng nghe/thông báo được mở theo gói đã kích hoạt do quản trị viên duyệt.</p>
          </details>
          <details>
            <summary>Thanh toán hiện xử lý thế nào?</summary>
            <p>Hiện quy trình chính là QR chuyển khoản và gửi biên lai. Quản trị viên kiểm tra biên lai rồi kích hoạt gói cho tài khoản.</p>
          </details>
        </section>

        <section className="landing-section landing-blog-preview" id="blog">
          <div className="landing-section-head">
            <h2>Bài viết hướng dẫn</h2>
            <p>Nội dung SEO tập trung vào đúng nhu cầu tìm kiếm: canh tin Zalo, lọc tin đặt xe và tối ưu phản hồi cho tài xế.</p>
          </div>
          <div className="landing-blog-grid">
            {featuredPosts.map((post) => (
              <article className="landing-blog-card" key={post.slug}>
                <p className="post-meta">
                  {new Date(post.publishedAt).toLocaleDateString('vi-VN')} · {post.readingMinutes} phút đọc
                </p>
                <h3>
                  <a href={`/bai-viet/${post.slug}`}>{post.title}</a>
                </h3>
                <p>{post.description}</p>
                <a className="landing-read-more" href={`/bai-viet/${post.slug}`}>
                  Đọc bài viết
                </a>
              </article>
            ))}
          </div>
          <a className="landing-all-posts" href="/bai-viet">
            Xem tất cả bài viết
          </a>
        </section>

        <section className="landing-section landing-contact" id="contact">
          <div className="landing-contact-panel">
            <div>
              <h2>Liên hệ với chúng tôi</h2>
              <p>Bạn chạy xe dịch vụ, xe ghép hoặc quản lý nhóm tài xế? Để lại thông tin để được tư vấn cách cấu hình nhóm, từ khóa và gói dùng phù hợp.</p>
              <div className="landing-contact-lines">
                <a href={`tel:${CONTACT_PHONE_TEL}`}>Điện thoại: {CONTACT_PHONE_DISPLAY}</a>
                <a href={ZALO_CONTACT_URL} target="_blank" rel="noreferrer">
                  Zalo hỗ trợ: {CONTACT_PHONE}
                </a>
                <a href={FACEBOOK_FANPAGE_URL} target="_blank" rel="noreferrer">
                  Fanpage Zalo Nhanh
                </a>
              </div>
            </div>
            <form className="landing-contact-form" onSubmit={(event) => event.preventDefault()}>
              <label>
                <span>Họ và tên</span>
                <input placeholder="Nhập tên của bạn" />
              </label>
              <label>
                <span>Email</span>
                <input placeholder="example@gmail.com" type="email" />
              </label>
              <label>
                <span>Lời nhắn</span>
                <textarea placeholder="Bạn cần hỗ trợ gì?" rows={4} />
              </label>
              <button type="submit">Gửi yêu cầu</button>
            </form>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div>
          <strong>Zalo Nhanh</strong>
          <span>Giải pháp canh tin Zalo, lọc tin đặt xe và phản hồi nhanh cho dịch vụ xe.</span>
        </div>
        <nav>
          <a href="/gioi-thieu">Giới thiệu</a>
          <a href="/tinh-nang">Tính năng</a>
          <a href="/huong-dan">Hướng dẫn</a>
          <a href="/bang-gia">Bảng giá</a>
          <a href="/lien-he">Hỗ trợ</a>
          <a href={ZALO_CONTACT_URL} target="_blank" rel="noreferrer">
            Zalo {CONTACT_PHONE_DISPLAY}
          </a>
          <a href={FACEBOOK_FANPAGE_URL} target="_blank" rel="noreferrer">
            Fanpage
          </a>
        </nav>
      </footer>
    </div>
  );
}

function AuthGate({
  authMode,
  canPromptInstall,
  installHelpOpen,
  installPlatform,
  loadingText,
  showInstallShortcutButton,
  toast,
  onAuthModeChange,
  onCloseInstallHelp,
  onDismissInstallHint,
  onOpenInstallHelp,
  onPromptInstall,
  onBackToHome,
  onLogin,
}: {
  authMode: AuthMode;
  canPromptInstall: boolean;
  installHelpOpen: boolean;
  installPlatform: InstallPlatform;
  loadingText: string;
  showInstallShortcutButton: boolean;
  toast: string;
  onAuthModeChange: (mode: AuthMode) => void;
  onCloseInstallHelp: () => void;
  onDismissInstallHint: () => void;
  onOpenInstallHelp: () => void;
  onPromptInstall: () => void;
  onBackToHome: () => void;
  onLogin: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const isRegister = authMode === 'register';
  const [showPassword, setShowPassword] = useState(false);
  const passwordType = showPassword ? 'text' : 'password';
  return (
    <div className="auth-shell">
      <section className="auth-card">
        <div className="auth-brand">
          <img className="brand-logo-mark" src="/brand/zalo-nhanh-mark.svg" alt="" aria-hidden="true" />
          <span>
            <strong>Zalo Nhanh</strong>
            <small>Lắng nghe nhóm Zalo</small>
          </span>
        </div>
        <button className="auth-back-button" type="button" onClick={onBackToHome}>
          ← Trang chủ
        </button>
        {showInstallShortcutButton && (
          <button className="auth-install-button" type="button" aria-label="Thêm shortcut vào màn hình" onClick={onOpenInstallHelp}>
            <Smartphone size={21} />
          </button>
        )}
        <h1>{isRegister ? 'Đăng ký' : 'Đăng nhập'}</h1>
        <p className="muted">Đăng nhập tài khoản Zalo Nhanh trước khi liên kết Zalo.</p>
        <div className="segment">
          <button className={!isRegister ? 'active' : ''} type="button" onClick={() => onAuthModeChange('login')}>
            Đăng nhập
          </button>
          <button className={isRegister ? 'active' : ''} type="button" onClick={() => onAuthModeChange('register')}>
            Đăng ký
          </button>
        </div>
        <form className="form-grid" onSubmit={onLogin}>
          {isRegister && (
            <label className="field">
              <span>Họ tên</span>
              <input name="fullName" autoComplete="name" required />
            </label>
          )}
          <label className="field">
            <span>Số điện thoại</span>
            <input name="phone" autoComplete="tel" inputMode="tel" placeholder="+84901234567" required />
          </label>
          <label className="field">
            <span>Mật khẩu</span>
            <span className="password-control">
              <input name="password" type={passwordType} autoComplete="current-password" minLength={6} required />
              <button
                type="button"
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                onClick={() => setShowPassword((value) => !value)}>
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </span>
          </label>
          {isRegister && (
            <label className="field">
              <span>Nhập lại mật khẩu</span>
              <span className="password-control">
                <input name="confirmPassword" type={passwordType} minLength={6} required />
                <button
                  type="button"
                  aria-label={showPassword ? 'Ẩn mật khẩu nhập lại' : 'Hiện mật khẩu nhập lại'}
                  onClick={() => setShowPassword((value) => !value)}>
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </span>
            </label>
          )}
          <button className="primary-button" type="submit">
            {isRegister ? 'Tạo tài khoản' : 'Đăng nhập'}
          </button>
        </form>
      </section>
      {loadingText && (
        <div className="loading">
          <Loader2 className="spin-icon" size={36} />
          <span>{loadingText}</span>
        </div>
      )}
      {installHelpOpen && (
        <InstallShortcutModal
          canPromptInstall={canPromptInstall}
          platform={installPlatform}
          onClose={onCloseInstallHelp}
          onDismiss={onDismissInstallHint}
          onPromptInstall={onPromptInstall}
        />
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function InstallShortcutModal({
  canPromptInstall,
  onClose,
  onDismiss,
  onPromptInstall,
  platform,
}: {
  canPromptInstall: boolean;
  onClose: () => void;
  onDismiss: () => void;
  onPromptInstall: () => void;
  platform: InstallPlatform;
}) {
  const isIos = platform === 'ios';
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="install-sheet">
        <div className="panel-title">
          <div>
            <p className="eyebrow">Lối tắt</p>
            <h2>{isIos ? 'Thêm vào màn hình chính' : 'Cài Zalo Nhanh'}</h2>
          </div>
          <button className="icon-button" type="button" aria-label="Đóng" onClick={onClose}>
            <X size={22} />
          </button>
        </div>
        <div className="install-hero-icon">
          <img src="/brand/zalo-nhanh-mark.svg" alt="" aria-hidden="true" />
        </div>
        {isIos ? (
          <ol className="shortcut-steps">
            <li>Mở trang này bằng Safari trên iPhone.</li>
            <li>
              Bấm biểu tượng <Share size={15} /> Chia sẻ ở thanh dưới.
            </li>
            <li>Chọn Thêm vào Màn hình chính.</li>
            <li>Bấm Thêm để tạo icon Zalo Nhanh ngoài màn hình.</li>
          </ol>
        ) : (
          <ol className="shortcut-steps">
            <li>Bấm Cài app nếu trình duyệt hỗ trợ.</li>
            <li>Nếu không thấy nút, mở menu trình duyệt.</li>
            <li>Chọn Cài đặt ứng dụng hoặc Thêm vào màn hình chính.</li>
          </ol>
        )}
        <div className="install-actions">
          {!isIos && canPromptInstall && (
            <button className="primary-button" type="button" onClick={onPromptInstall}>
              Cài app
            </button>
          )}
          <button className="secondary-button" type="button" onClick={onClose}>
            Đóng
          </button>
          <button className="text-button" type="button" onClick={onDismiss}>
            Không hiện nữa
          </button>
        </div>
      </div>
    </div>
  );
}

function WatchScreen({
  autoSkipDeadlines,
  canUseApp,
  linked,
  linkStatus,
  qrCode,
  qrImage,
  zaloStatus,
  onHandleMessage,
  onOpenAccount,
  onOpenMessages,
  onStartLink,
  pendingReplyIds,
  settings,
  watchedGroupsCount,
  watchFeed,
}: {
  autoSkipDeadlines: Record<string, number>;
  canUseApp: boolean;
  linked: boolean;
  linkStatus: string;
  qrCode: string;
  qrImage: string;
  zaloStatus: string;
  onHandleMessage: (message: ZaloMessage, action: 'take' | 'skip') => void;
  onOpenAccount: () => void;
  onOpenMessages: () => void;
  onStartLink: () => void;
  pendingReplyIds: Set<string>;
  settings: UserSettings;
  watchedGroupsCount: number;
  watchFeed: ZaloMessage[];
}) {
  if (!canUseApp) {
    return <UpgradeRequiredCard onOpenAccount={onOpenAccount} />;
  }
  if (!linked) {
    return (
      <LinkAccountCard
        linkStatus={linkStatus}
        qrCode={qrCode}
        qrImage={qrImage}
        zaloStatus={zaloStatus}
        onStartLink={onStartLink}
      />
    );
  }
  return (
    <>
      <section className="panel">
        <div className="panel-title">
          <h2>{watchedGroupsCount ? 'Đang chờ tin mới' : 'Chưa bật nhóm canh'}</h2>
          <button className="text-button" type="button" onClick={onOpenMessages}>
            Chọn nhóm
          </button>
        </div>
        <p className="muted">
          {watchedGroupsCount
            ? `App đang lắng nghe ${watchedGroupsCount} nhóm. Khi có tin mới, card xác nhận sẽ xuất hiện ở đây.`
            : 'Vào tab Tin nhắn và bật nhóm bạn muốn lắng nghe.'}
        </p>
      </section>
      <section className="panel">
        <div className="panel-title">
          <h2>Tin khớp gần đây</h2>
          <Search size={20} color="var(--muted)" />
        </div>
        {watchFeed.length ? (
          <div className="feed-list">
            {watchFeed.map((message) => (
              <RideCard
                key={message.id}
                autoSkipDeadline={autoSkipDeadlines[message.id]}
                autoSkipSeconds={settings.autoSkipSeconds}
                buttonPosition={settings.buttonPosition}
                fontSize={settings.notificationFontSize}
                isSending={pendingReplyIds.has(message.id)}
                message={message}
                replyText={settings.replyTemplate}
                swipeToReply={settings.swipeToReply}
                tapToQuickReceive={settings.tapToQuickReceive}
                onSkip={() => onHandleMessage(message, 'skip')}
                onTake={() => onHandleMessage(message, 'take')}
              />
            ))}
          </div>
        ) : (
          <p className="muted">Chưa có tin mới từ nhóm đang canh.</p>
        )}
      </section>
    </>
  );
}

function UpgradeRequiredCard({onOpenAccount}: {onOpenAccount: () => void}) {
  return (
    <section className="empty-card">
      <h2>Cần nâng cấp để lắng nghe</h2>
      <p>
        Gói dùng thử chỉ dùng để xem tài khoản và chọn gói nâng cấp. Sau khi quản trị viên kích hoạt gói,
        app mới lắng nghe nhóm và đẩy thông báo.
      </p>
      <button className="primary-button" type="button" onClick={onOpenAccount}>
        Chọn gói nâng cấp
      </button>
    </section>
  );
}

function LinkAccountCard({
  linkStatus,
  qrCode,
  qrImage,
  zaloStatus,
  onStartLink,
}: {
  linkStatus: string;
  qrCode: string;
  qrImage: string;
  zaloStatus: string;
  onStartLink: () => void;
}) {
  const hasQr = Boolean(qrImage || qrCode);
  const busy = zaloStatus === 'creating_qr' || zaloStatus === 'scanned' || zaloStatus === 'finalizing';
  const waitingForQr = busy && !hasQr;
  return (
    <section className="link-card">
      <h2>Liên kết tài khoản để tiếp tục</h2>
      <p>Kết nối tài khoản để có thể phản hồi tin một cách nhanh và hiệu quả nhất.</p>
      {waitingForQr ? (
        <ZaloLoginSkeleton status={zaloStatus} />
      ) : hasQr ? (
        <>
          <div className="zalo-qr-box">
            {qrImage ? <img src={qrImage} alt="QR đăng nhập Zalo" /> : <span>Đang chờ ảnh QR...</span>}
          </div>
          {busy && <ZaloLoginSkeleton compact status={zaloStatus} />}
          <button className="secondary-button" type="button" disabled={busy} onClick={onStartLink}>
            {zaloStatus === 'scanned' || zaloStatus === 'finalizing' ? 'Đang hoàn tất...' : busy ? 'Đang xử lý...' : 'Tải lại QR'}
          </button>
        </>
      ) : (
        <button className="primary-button" type="button" disabled={busy} onClick={onStartLink}>
          {busy ? 'Đang tạo QR...' : 'Liên kết ngay'}
        </button>
      )}
      <span className="link-status">{linkStatus}</span>
    </section>
  );
}

function ZaloLoginSkeleton({compact = false, status}: {compact?: boolean; status: string}) {
  const label =
    status === 'scanned'
      ? 'Đã quét QR, đang chờ xác nhận trên Zalo...'
      : status === 'finalizing'
        ? 'Đang hoàn tất đăng nhập Zalo...'
        : 'Đang tạo mã QR đăng nhập Zalo...';
  return (
    <div className={`zalo-login-skeleton ${compact ? 'compact' : ''}`}>
      {!compact && <div className="skeleton-qr" />}
      <div className="skeleton-lines">
        <span />
        <span />
        <span />
      </div>
      <strong>{label}</strong>
    </div>
  );
}

function MessagesScreen({
  canUseApp,
  groups,
  linked,
  messageSubTab,
  rideHistory,
  searchValue,
  onMessageSubTabChange,
  onOpenHistoryChat,
  onOpenAccount,
  onOpenWatch,
  onSearchChange,
  onToggleGroup,
}: {
  canUseApp: boolean;
  groups: ZaloGroup[];
  linked: boolean;
  messageSubTab: 'all' | 'watching' | 'history';
  rideHistory: RideHistoryItem[];
  searchValue: string;
  onMessageSubTabChange: (value: 'all' | 'watching' | 'history') => void;
  onOpenHistoryChat: (item: RideHistoryItem) => void;
  onOpenAccount: () => void;
  onOpenWatch: () => void;
  onSearchChange: (value: string) => void;
  onToggleGroup: (groupId: string, isWatching: boolean) => void;
}) {
  if (!canUseApp) return <UpgradeRequiredCard onOpenAccount={onOpenAccount} />;
  const hasSavedGroups = groups.length > 0;
  if (!linked && !hasSavedGroups) {
    return (
      <section className="empty-card">
        <h2>Chưa liên kết Zalo</h2>
        <p>Liên kết tài khoản trước khi tải danh sách nhóm và tin nhắn.</p>
        <button className="primary-button" type="button" onClick={onOpenWatch}>
          Liên kết ngay
        </button>
      </section>
    );
  }
  const normalizedSearch = searchValue.trim().toLowerCase();
  const tabGroups = messageSubTab === 'watching' ? groups.filter((group) => group.isWatching) : groups;
  const visibleGroups = normalizedSearch
    ? tabGroups.filter((group) =>
        [group.title, String(group.memberCount)].some((value) =>
          value.toLowerCase().includes(normalizedSearch),
        ),
      )
    : tabGroups;
  const visibleRideHistory = normalizedSearch
    ? rideHistory.filter((item) =>
        [item.conversationTitle, item.senderName || '', item.text, item.replyText || ''].some((value) =>
          value.toLowerCase().includes(normalizedSearch),
        ),
      )
    : rideHistory;
  return (
    <div className="messages-screen">
      {!linked && hasSavedGroups && (
        <section className="panel">
          <p className="muted">Đang hiển thị nhóm đã lưu. Liên kết lại Zalo để lắng nghe tin mới.</p>
        </section>
      )}
      <section className="panel messages-controls">
        <div className="message-sub-tabs">
          <button className={messageSubTab === 'all' ? 'active' : ''} type="button" onClick={() => onMessageSubTabChange('all')}>
            Tất cả
          </button>
          <button className={messageSubTab === 'watching' ? 'active' : ''} type="button" onClick={() => onMessageSubTabChange('watching')}>
            Đang thông báo
          </button>
          <button className={messageSubTab === 'history' ? 'active' : ''} type="button" onClick={() => onMessageSubTabChange('history')}>
            Lịch sử nhận
          </button>
        </div>
        <label className="search-field">
          <Search size={19} />
          <input
            aria-label="Tìm kiếm tin nhắn hoặc nhóm"
            placeholder={messageSubTab === 'history' ? 'Tìm tin nhắn, nhóm, người gửi' : 'Tìm nhóm Zalo'}
            value={searchValue}
            onChange={(event) => onSearchChange(event.target.value)}
          />
          {searchValue && (
            <button type="button" aria-label="Xóa tìm kiếm" onClick={() => onSearchChange('')}>
              <X size={17} />
            </button>
          )}
        </label>
      </section>
      <section className="panel messages-results">
        {messageSubTab === 'history' ? (
          visibleRideHistory.length ? (
            <div className="feed-list history-list">
              {visibleRideHistory.map((item) => (
                <HistoryRideCard
                  item={item}
                  key={item._id || item.messageId}
                  onOpen={() => onOpenHistoryChat(item)}
                />
              ))}
            </div>
          ) : (
            <p className="muted">{searchValue ? 'Không tìm thấy lịch sử phù hợp.' : 'Chưa có lịch sử nhận cuốc.'}</p>
          )
        ) : (
          visibleGroups.length ? (
            <div className="feed-list message-list">
              {visibleGroups.map((group) => (
              <article className="message-row" key={group.id}>
                <div className="avatar">{group.title.slice(0, 1) || 'Z'}</div>
                <div className="row-main">
                  <h3>{group.title}</h3>
                  <p>{group.memberCount} thành viên</p>
                </div>
                <button
                  className={`toggle-pill ${group.isWatching ? 'active' : ''}`}
                  type="button"
                  onClick={() => onToggleGroup(group.id, !group.isWatching)}>
                  {group.isWatching ? 'Đang canh' : 'Bật'}
                </button>
              </article>
              ))}
            </div>
          ) : (
            <p className="muted">{searchValue ? 'Không tìm thấy nhóm phù hợp.' : 'Chưa tải được danh sách nhóm từ Zalo.'}</p>
          )
        )}
      </section>
    </div>
  );
}

function ConversationsScreen({
  messages,
  onSendMessage,
}: {
  messages: ZaloMessage[];
  onSendMessage: (conversation: ConversationThread, text: string) => Promise<void>;
}) {
  const [selectedConversationId, setSelectedConversationId] = useState('');
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const conversations = useMemo(() => {
    const grouped = new Map<string, ConversationThread>();
    for (const message of messages) {
      const id = message.conversationId || message.senderId || message.id;
      const current = grouped.get(id);
      if (current) {
        current.messages.push(message);
        if (message.createdAt > current.latest.createdAt) current.latest = message;
      } else {
        grouped.set(id, {
          id,
          latest: message,
          messages: [message],
          title: message.conversationTitle || message.senderName || 'Khách Zalo',
          type: message.conversationType || 'user',
        });
      }
    }
    return Array.from(grouped.values())
      .map((conversation) => ({
        ...conversation,
        messages: conversation.messages.sort((a, b) => a.createdAt - b.createdAt),
      }))
      .sort((a, b) => b.latest.createdAt - a.latest.createdAt);
  }, [messages]);
  const selectedConversation = conversations.find((conversation) => conversation.id === selectedConversationId);

  async function handleSendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedConversation || sending) return;
    const text = replyText.trim();
    if (!text) return;
    setSending(true);
    try {
      await onSendMessage(selectedConversation, text);
      setReplyText('');
    } catch {
      // The parent sender shows the toast.
    } finally {
      setSending(false);
    }
  }

  if (selectedConversation) {
    return (
      <section className="panel conversation-chat-panel">
        <header className="conversation-chat-header">
          <button className="icon-button" type="button" aria-label="Quay lại danh sách hội thoại" onClick={() => setSelectedConversationId('')}>
            <X size={20} />
          </button>
          <div className="history-chat-title">
            <strong>{selectedConversation.title}</strong>
            <span>{selectedConversation.type === 'group' ? 'Nhóm Zalo' : 'Người dùng'} · {selectedConversation.messages.length} tin trong phiên</span>
          </div>
        </header>
        <div className="conversation-chat-body">
          {selectedConversation.messages.map((message) => (
            <div className={`chat-bubble ${message.senderId === 'me' ? 'outgoing' : 'incoming'}`} key={message.id}>
              <p>{message.text}</p>
              <small>{message.senderName || 'Zalo'} · {formatShortDateTime(message.createdAt)}</small>
            </div>
          ))}
        </div>
        <form className="conversation-compose" onSubmit={handleSendMessage}>
          <input
            value={replyText}
            placeholder="Nhập tin nhắn..."
            onChange={(event) => setReplyText(event.target.value)}
          />
          <button className="primary-button" type="submit" disabled={sending || !replyText.trim()}>
            {sending ? 'Đang gửi' : 'Gửi'}
          </button>
        </form>
      </section>
    );
  }

  return (
    <>
      <section className="panel conversations-panel">
        {conversations.length ? (
          <div className="feed-list conversation-list">
            {conversations.map((conversation) => (
              <button className="conversation-row" key={conversation.id} type="button" onClick={() => setSelectedConversationId(conversation.id)}>
                <span className="avatar">{conversation.title.slice(0, 1) || 'Z'}</span>
                <span className="row-main">
                  <span className="conversation-head">
                    <strong>{conversation.title}</strong>
                    <small>{formatShortDateTime(conversation.latest.createdAt)}</small>
                  </span>
                  <span className="conversation-sender">
                    {conversation.type === 'group' ? 'Nhóm' : 'Người dùng'} · {conversation.latest.senderName || 'Zalo'}
                  </span>
                  <span className="conversation-preview">{conversation.latest.text}</span>
                </span>
                <span className="conversation-count">{conversation.messages.length}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="muted">Chưa có hội thoại realtime. Hãy liên kết Zalo và giữ web đang mở để nhận tin mới.</p>
        )}
      </section>
      {selectedConversation && (
        <ConversationChatSheet
          conversation={selectedConversation}
          onClose={() => setSelectedConversationId('')}
        />
      )}
    </>
  );
}

function ConversationChatSheet({
  conversation,
  onClose,
}: {
  conversation: {id: string; title: string; type: 'group' | 'user'; latest: ZaloMessage; messages: ZaloMessage[]};
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop chat-backdrop" role="presentation" onClick={onClose}>
      <section className="history-chat-sheet" role="dialog" aria-modal="true" aria-label="Hội thoại realtime" onClick={(event) => event.stopPropagation()}>
        <header className="history-chat-header">
          <button className="icon-button" type="button" aria-label="Đóng hội thoại" onClick={onClose}>
            <X size={20} />
          </button>
          <div className="history-chat-title">
            <strong>{conversation.title}</strong>
            <span>{conversation.type === 'group' ? 'Nhóm Zalo' : 'Người dùng'} · {conversation.messages.length} tin realtime đã nhận</span>
          </div>
        </header>
        <div className="history-chat-body">
          {conversation.messages.map((message) => (
            <div className="chat-bubble incoming" key={message.id}>
              <p>{message.text}</p>
              <small>{message.senderName || 'Zalo'} · {formatShortDateTime(message.createdAt)}</small>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function SettingsScreen({
  autoReplyExpanded,
  expandedPanels,
  settings,
  settingsSyncStatus,
  onTogglePanel,
  onToggleAutoReplyExpanded,
  onUpdateSettings,
}: {
  autoReplyExpanded: boolean;
  expandedPanels: Set<SettingsPanelKey>;
  settings: UserSettings;
  settingsSyncStatus: string;
  onTogglePanel: (panel: SettingsPanelKey) => void;
  onToggleAutoReplyExpanded: () => void;
  onUpdateSettings: (settings: Partial<UserSettings>) => void;
}) {
  return (
    <>
      {settingsSyncStatus && <p className="settings-sync-status">{settingsSyncStatus}</p>}
      <section className="settings-section settings-accordion">
        <SettingsPanel
          title="Thông báo"
          description={`${settings.notifyOnRide ? 'Đẩy TB bật' : 'Đẩy TB tắt'} · ${settings.playRideSound ? getNotificationSoundLabel(settings.notificationSoundType) : 'Tắt âm'}`}
          expanded={expandedPanels.has('notifications')}
          onToggle={() => onTogglePanel('notifications')}>
          <SettingSwitchRow title="Đẩy TB" infoText="Gửi thông báo tin mới lên thiết bị khi app nhận được nội dung phù hợp." value={settings.notifyOnRide} onValueChange={(value) => onUpdateSettings({notifyOnRide: value})} />
          <SettingSwitchRow title="Âm báo" infoText="Bật hoặc tắt âm thanh khi có thông báo tin mới." value={settings.playRideSound} onValueChange={(value) => onUpdateSettings({playRideSound: value})} />
          <ValueSettingRow
            title="Chọn chuông"
            value={getNotificationSoundLabel(settings.notificationSoundType)}
            onPress={() => {
              const order: NotificationSoundType[] = ['default', 'beep', 'silent', 'custom'];
              onUpdateSettings({notificationSoundType: order[(order.indexOf(settings.notificationSoundType) + 1) % order.length]});
            }}
          />
          {settings.notificationSoundType === 'custom' && (
            <label className="settings-field-block">
              <span>File âm thanh riêng</span>
              <input value={settings.notificationSoundName} placeholder="Tên file .caf, .aiff hoặc .wav" onChange={(event) => onUpdateSettings({notificationSoundName: event.target.value})} />
            </label>
          )}
          <SettingSwitchRow title="Lọc trùng" infoText="Bỏ qua các tin đã xử lý để tránh báo nhiều lần cùng một nội dung." value={settings.dedupeNotifications} onValueChange={(value) => onUpdateSettings({dedupeNotifications: value})} />
          <SettingSwitchRow title="Ảnh" infoText="Hiển thị ảnh đính kèm trong tin nhắn nếu có." value={settings.showImagePreview} onValueChange={(value) => onUpdateSettings({showImagePreview: value})} />
          <SettingSwitchRow title="Tin thoại" infoText="Hiển thị tin nhắn thoại trong danh sách tin." value={settings.showVoiceMessage} onValueChange={(value) => onUpdateSettings({showVoiceMessage: value})} />
        </SettingsPanel>

        <SettingsPanel
          title="Lọc thông báo"
          description={`${settings.filterNotifications ? 'Đang lọc' : 'Không lọc'} · ${settings.includeKeywords.length} hiện · ${settings.excludeKeywords.length} ẩn`}
          expanded={expandedPanels.has('filters')}
          onToggle={() => onTogglePanel('filters')}>
          <SettingSwitchRow title="Lọc TB" strong infoText="Chỉ đẩy thông báo khi tin nhắn khớp nhóm từ khóa bên dưới." value={settings.filterNotifications} onValueChange={(value) => onUpdateSettings({filterNotifications: value})} />
          <KeywordEditor title="Hiện khi có" infoText="App sẽ báo khi tin nhắn chứa một trong các từ này. Để trống nghĩa là không giới hạn từ khóa hiện." keywords={settings.includeKeywords} placeholder="Thêm từ khóa" onChange={(includeKeywords) => onUpdateSettings({includeKeywords})} />
          <div className="setting-divider" />
          <KeywordEditor title="Ẩn khi có" infoText="App sẽ bỏ qua tin nhắn nếu chứa một trong các từ này, dù tin đó khớp nhóm từ khóa hiện." keywords={settings.excludeKeywords} placeholder="Thêm từ khóa" onChange={(excludeKeywords) => onUpdateSettings({excludeKeywords})} />
        </SettingsPanel>

        <SettingsPanel
          title="Hành động nhanh"
          description={`${settings.autoSkipSeconds}s · ${settings.tapToQuickReceive ? 'Chạm nhận' : 'Chạm tắt'} · ${settings.swipeToReply ? 'Vuốt bật' : 'Vuốt tắt'}`}
          expanded={expandedPanels.has('quickActions')}
          onToggle={() => onTogglePanel('quickActions')}>
          <div className="slider-block">
            <span>Cỡ chữ thông báo</span>
            <input type="range" min={12} max={24} step={2} value={settings.notificationFontSize} onChange={(event) => onUpdateSettings({notificationFontSize: Number(event.target.value)})} />
            <strong>{settings.notificationFontSize}</strong>
          </div>
          <ValueSettingRow title="Bỏ qua sau" value={`${settings.autoSkipSeconds}s`} onPress={() => onUpdateSettings({autoSkipSeconds: settings.autoSkipSeconds >= 60 ? 15 : settings.autoSkipSeconds + 15})} />
          <SettingSwitchRow title="Chạm nhận" infoText="Chạm vào tin nhắn để xác nhận nhanh thay vì phải bấm nút riêng." value={settings.tapToQuickReceive} onValueChange={(value) => onUpdateSettings({tapToQuickReceive: value})} />
          <SettingSwitchRow title="Vuốt trả lời" value={settings.swipeToReply} onValueChange={(value) => onUpdateSettings({swipeToReply: value})} />
          <ValueSettingRow title="Vị trí nút" value={settings.buttonPosition} onPress={() => onUpdateSettings({buttonPosition: settings.buttonPosition === 'Bên trái' ? 'Bên phải' : 'Bên trái'})} />
        </SettingsPanel>

        <SettingsPanel
          title="Tự động trả lời"
          description={`${settings.autoAccept ? 'Đang bật' : 'Đang tắt'} · ${settings.replyTemplate || 'Chưa có nội dung'}`}
          expanded={expandedPanels.has('autoReply')}
          onToggle={() => onTogglePanel('autoReply')}>
          <SettingSwitchRow title="Tự động nhận" strong infoText="Khi bật, app tự xác nhận tin mới khớp bộ lọc và gửi nội dung trả lời đã cấu hình." value={settings.autoAccept} onValueChange={(value) => onUpdateSettings({autoAccept: value})} />
          <div className="editable-setting-block">
            <strong>Nội dung trả lời</strong>
            <p>Tin nhắn sẽ tự gửi khi bấm “Xác nhận” hoặc khi tự động nhận.</p>
            <textarea value={settings.replyTemplate} placeholder="Em xác nhận ạ" onChange={(event) => onUpdateSettings({replyTemplate: event.target.value})} />
          </div>
          <button className="expand-button" type="button" onClick={onToggleAutoReplyExpanded}>
            {autoReplyExpanded ? 'Thu gọn⌃' : 'Mở rộng⌄'}
          </button>
          {autoReplyExpanded && (
            <div className="auto-reply-panel">
              <h3>Tự động trả lời</h3>
              <p>{settings.autoAccept ? 'Đang bật: tin khớp bộ lọc sẽ tự nhận và gửi trả lời.' : 'Đang tắt: app chỉ hiện card để bạn tự xác nhận.'}</p>
              <AutoReplySummary label="Nội dung" value={settings.replyTemplate || 'Chưa có nội dung'} />
              <AutoReplySummary label="Điều kiện" value={settings.filterNotifications ? 'Theo từ khóa lọc TB' : 'Mọi tin từ nhóm đang canh'} />
              <AutoReplySummary label="Hiệu lực" value={`${settings.autoSkipSeconds}s`} />
              <AutoReplySummary label="Thao tác nhanh" value={[settings.tapToQuickReceive ? 'Chạm nhận' : '', settings.swipeToReply ? 'Vuốt trả lời' : ''].filter(Boolean).join(' · ') || 'Chưa bật'} />
            </div>
          )}
        </SettingsPanel>
      </section>
    </>
  );
}

function SettingsPanel({
  children,
  description,
  expanded,
  onToggle,
  title,
}: {
  children: React.ReactNode;
  description: string;
  expanded: boolean;
  onToggle: () => void;
  title: string;
}) {
  return (
    <div className={`settings-panel ${expanded ? 'expanded' : ''}`}>
      <button className="settings-menu-row" type="button" aria-expanded={expanded} onClick={onToggle}>
        <span>
          <strong>{title}</strong>
          <small>{description}</small>
        </span>
        <span className="chevron">{expanded ? '⌄' : '›'}</span>
      </button>
      {expanded && <div className="settings-panel-content">{children}</div>}
    </div>
  );
}

function AccountScreen({
  displayPlans,
  linked,
  paymentConfig,
  user,
  onLogout,
  onSelectPlan,
  onUnlink,
}: {
  displayPlans: Plan[];
  linked: boolean;
  paymentConfig: PaymentConfig;
  user: User;
  onLogout: () => void;
  onSelectPlan: (plan: Plan) => void;
  onUnlink: () => void;
}) {
  const isTrial = user.subscriptionStatus === 'trial';
  return (
    <>
      <section className="panel account-card">
        <div>
          <p className="muted">Tài khoản</p>
          <h2 className="account-name">{user.fullName || 'Người dùng'}</h2>
          <p className="muted">{user.phone || '-'}</p>
        </div>
        <button className="secondary-button" type="button" onClick={onLogout}>
          Đăng xuất
        </button>
      </section>
      <section className="panel">
        <div className="metric-grid">
          <div className="metric">
            <span>Gói</span>
            <strong>{isTrial ? 'Dùng thử' : user.subscriptionPlanName || formatSubscriptionStatus(user.subscriptionStatus)}</strong>
          </div>
          <div className="metric">
            <span>Hạn dùng</span>
            <strong>{isTrial ? 'Không có' : formatDate(user.subscriptionExpiresAt)}</strong>
          </div>
          <div className="metric">
            <span>Lắng nghe</span>
            <strong>{user.subscriptionPlanNotificationsEnabled ? 'Đã mở' : 'Chưa mở'}</strong>
          </div>
        </div>
        {isTrial && <p className="notice">Gói dùng thử chưa mở lắng nghe. Hãy chọn gói để nâng cấp.</p>}
      </section>
      <section className="panel">
        <div className="panel-title">
          <h2>Bảng giá</h2>
          <span className="badge">{displayPlans.length}</span>
        </div>
        {displayPlans.length ? (
          <div className="plans-list">
            {displayPlans.map((plan) => (
            <article className="plan-card" key={plan._id || plan.id || plan.name}>
              <header>
                <div>
                  <h3>{plan.name}</h3>
                  <p className="muted">{Number(plan.durationDays || 30)} ngày sử dụng</p>
                </div>
                <span className="price">{formatPrice(plan.price)}/{plan.periodLabel || 'Gói'}</span>
              </header>
              <ul>
                {(plan.features?.length ? plan.features : [`${Number(plan.usageLimit || 0)} lượt sử dụng`, 'Cấu hình theo gói']).map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
              <button className="primary-button" type="button" onClick={() => onSelectPlan(plan)}>
                Chọn gói này
              </button>
            </article>
            ))}
          </div>
        ) : (
          <p className="muted">Chưa tải được bảng giá từ backend.</p>
        )}
        {!paymentConfig.qrImageUrl && <p className="notice">Nếu hệ thống chưa có QR, khung thanh toán sẽ hiển thị trạng thái chờ cấu hình.</p>}
      </section>
      <section className="panel">
        {linked ? (
          <button className="warning-button" type="button" onClick={onUnlink}>
            Hủy liên kết tài khoản Zalo
          </button>
        ) : (
          <p className="muted">Chưa liên kết tài khoản Zalo.</p>
        )}
      </section>
    </>
  );
}

function PaymentModal({
  paymentConfig,
  plan,
  user,
  onClose,
  onSubmit,
}: {
  paymentConfig: PaymentConfig;
  plan: Plan;
  user: User | null;
  onClose: () => void;
  onSubmit: (file: File | undefined) => void;
}) {
  const [file, setFile] = useState<File | undefined>();
  const qrSource = normalizeQrSource(paymentConfig.qrImageUrl);
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal">
        <div className="panel-title">
          <div>
            <p className="eyebrow">Nâng cấp</p>
            <h2>{plan.name}</h2>
          </div>
          <button className="icon-button" type="button" aria-label="Đóng" onClick={onClose}>
            <X size={22} />
          </button>
        </div>
        <p className="price">{formatPrice(plan.price)} / {plan.periodLabel || 'Gói'}</p>
        <div className="qr-box">
          {qrSource ? <img src={qrSource} alt="QR chuyển khoản" /> : <span>Quản trị viên chưa cấu hình QR chuyển khoản</span>}
        </div>
        <p className="notice">Nội dung chuyển khoản: {plan.name} - {user?.phone || 'số điện thoại tài khoản'}.</p>
        <label className="field">
          <span>Ảnh xác nhận chuyển khoản</span>
          <input type="file" accept="image/*" onChange={(event) => setFile(event.target.files?.[0])} />
        </label>
        <div className="split-row" style={{marginTop: 14}}>
          <button className="primary-button" type="button" onClick={() => onSubmit(file)}>
            Gửi ảnh
          </button>
          <button className="secondary-button" type="button" onClick={onClose}>
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}

function RideCard({
  autoSkipDeadline,
  autoSkipSeconds,
  buttonPosition = 'Bên trái',
  fontSize = 12,
  isSending = false,
  message,
  replyText = 'Em xác nhận ạ',
  swipeToReply = false,
  tapToQuickReceive = false,
  onSkip,
  onTake,
}: {
  autoSkipDeadline?: number;
  autoSkipSeconds?: number;
  buttonPosition?: 'Bên trái' | 'Bên phải';
  fontSize?: number;
  isSending?: boolean;
  message: ZaloMessage;
  replyText?: string;
  swipeToReply?: boolean;
  tapToQuickReceive?: boolean;
  onSkip?: () => void;
  onTake?: () => void;
}) {
  const [dragStart, setDragStart] = useState<number | null>(null);
  const quickHint = swipeToReply
    ? 'Vuốt phải nhận · Vuốt trái bỏ qua'
    : tapToQuickReceive
      ? 'Chạm nội dung để nhận nhanh'
      : '';
  const hasActions = Boolean(onTake || onSkip);
  return (
    <article
      className={`ride-card ${swipeToReply ? 'swipe-enabled' : ''}`}
      onPointerDown={(event) => {
        if (swipeToReply && !isSending) setDragStart(event.clientX);
      }}
      onPointerUp={(event) => {
        if (dragStart === null || !swipeToReply || isSending) return;
        const delta = event.clientX - dragStart;
        setDragStart(null);
        if (delta > 72) onTake?.();
        else if (delta < -72) onSkip?.();
      }}>
      {quickHint && <span className="quick-hint">{quickHint}</span>}
      <button
        className="ride-tap-area"
        type="button"
        disabled={!tapToQuickReceive || isSending}
        onClick={() => {
          if (tapToQuickReceive) onTake?.();
        }}>
        <strong style={{fontSize: `${Math.max(12, Math.min(24, fontSize)) + 5}px`}}>{message.text}</strong>
        <span className="ride-meta-line">
          <span>Nhóm: {message.conversationTitle}</span>
          <span>{message.senderName || 'Zalo'}</span>
        </span>
      </button>
      {hasActions && (
        <div className={`ride-actions ${buttonPosition === 'Bên phải' ? 'right' : ''}`}>
          <button className="primary-button" type="button" disabled={isSending} onClick={onTake}>
            {isSending ? 'Đang gửi...' : 'Xác nhận'}
          </button>
          <button className="secondary-button" type="button" onClick={onSkip}>
            Bỏ qua
          </button>
        </div>
      )}
      {autoSkipDeadline && autoSkipSeconds ? (
        <div className="auto-skip-box">
          <div className="auto-skip-track">
            <div
              className="auto-skip-fill"
              style={{animationDuration: `${Math.max(1, autoSkipSeconds)}s`}}
            />
          </div>
        </div>
      ) : null}
      <p className="reply-preview">Trả lời: {replyText || 'Chưa có nội dung'}</p>
    </article>
  );
}

function HistoryRideCard({
  item,
  onOpen,
}: {
  item: RideHistoryItem;
  onOpen: () => void;
}) {
  const replyText = item.replyText || 'Chưa lưu nội dung trả lời';
  return (
    <button className="history-card" type="button" onClick={onOpen}>
      <span className="history-card-avatar">{(item.senderName || item.conversationTitle || 'Z').slice(0, 1)}</span>
      <span className="history-card-main">
        <span className="history-card-head">
          <strong>{item.senderName || 'Khách Zalo'}</strong>
          <small>{formatShortDateTime(item.messageCreatedAt || item.createdAt)}</small>
        </span>
        <span className="history-card-group">{item.conversationTitle}</span>
        <span className="history-card-message">{item.text}</span>
        <span className="history-card-reply">Đã trả lời: {replyText}</span>
      </span>
    </button>
  );
}

function HistoryChatSheet({
  item,
  onClose,
}: {
  item: RideHistoryItem;
  onClose: () => void;
}) {
  const replyText = item.replyText || 'Chưa lưu nội dung trả lời';
  return (
    <div className="modal-backdrop chat-backdrop" role="presentation" onClick={onClose}>
      <section className="history-chat-sheet" role="dialog" aria-modal="true" aria-label="Tin nhắn đã nhận" onClick={(event) => event.stopPropagation()}>
        <header className="history-chat-header">
          <button className="icon-button" type="button" aria-label="Đóng tin nhắn" onClick={onClose}>
            <X size={20} />
          </button>
          <div className="history-chat-title">
            <strong>{item.senderName || 'Khách Zalo'}</strong>
            <span>{item.conversationTitle}</span>
          </div>
        </header>
        <div className="history-chat-body">
          <time>{formatShortDateTime(item.messageCreatedAt || item.createdAt)}</time>
          <div className="chat-bubble incoming">
            <p>{item.text}</p>
            <small>{item.senderName || 'Khách Zalo'}</small>
          </div>
          <div className="chat-bubble outgoing">
            <p>{replyText}</p>
            <small>Bạn đã trả lời</small>
          </div>
        </div>
      </section>
    </div>
  );
}

function SettingSwitchRow({
  infoText,
  onValueChange,
  strong = false,
  title,
  value,
}: {
  infoText?: string;
  onValueChange: (value: boolean) => void;
  strong?: boolean;
  title: string;
  value: boolean;
}) {
  return (
    <div className="setting-row">
      <span className="setting-title-row">
        <strong className={strong ? 'strong' : ''}>{title}</strong>
        {infoText && (
          <button className="info-dot" type="button" title={infoText} aria-label={`${title} info`}>
            i
          </button>
        )}
      </span>
      <button
        className={`switch ${value ? 'on' : ''}`}
        type="button"
        role="switch"
        aria-checked={value}
        onClick={() => onValueChange(!value)}>
        <span />
      </button>
    </div>
  );
}

function ValueSettingRow({onPress, title, value}: {onPress: () => void; title: string; value: string}) {
  return (
    <button className="setting-row value-row-button" type="button" onClick={onPress}>
      <strong>{title}</strong>
      <span className="value-row">
        <span>{value}</span>
        <span className="chevron">›</span>
      </span>
    </button>
  );
}

function KeywordEditor({
  infoText,
  keywords,
  onChange,
  placeholder,
  title,
}: {
  infoText: string;
  keywords: string[];
  onChange: (keywords: string[]) => void;
  placeholder: string;
  title: string;
}) {
  const [draft, setDraft] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  function commitDraft() {
    const value = draft.trim();
    if (!value) return;
    const next = [...keywords];
    if (editingIndex === null) {
      if (!next.some((keyword) => keyword.toLowerCase() === value.toLowerCase())) next.push(value);
    } else {
      next[editingIndex] = value;
    }
    onChange(next);
    setDraft('');
    setEditingIndex(null);
  }

  return (
    <div className="keyword-editor">
      <div className="keyword-header">
        <strong>{title}</strong>
        <button className="info-dot" type="button" title={infoText} aria-label={`${title} info`}>
          i
        </button>
      </div>
      <div className="keyword-input-row">
        <input
          value={draft}
          placeholder={placeholder}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commitDraft();
          }}
        />
        <button type="button" onClick={commitDraft}>
          {editingIndex === null ? '+' : '✓'}
        </button>
      </div>
      <div className="chips">
        {keywords.length ? (
          keywords.map((keyword, index) => (
            <span className={`chip ${editingIndex === index ? 'editing' : ''}`} key={`${keyword}-${index}`}>
              <button
                type="button"
                onClick={() => {
                  setDraft(keyword);
                  setEditingIndex(index);
                }}>
                {keyword}
              </button>
              <button type="button" aria-label={`Xóa ${keyword}`} onClick={() => onChange(keywords.filter((_, itemIndex) => itemIndex !== index))}>
                ×
              </button>
            </span>
          ))
        ) : (
          <p className="muted">Chưa có từ khóa.</p>
        )}
      </div>
      <p className="keyword-hint">Chạm từ khóa để sửa.</p>
    </div>
  );
}

function AutoReplySummary({label, value}: {label: string; value: string}) {
  return (
    <div className="auto-reply-summary-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function isSubscriptionExpired(user: User) {
  if (user.subscriptionStatus === 'trial') return false;
  return (
    user.subscriptionStatus === 'expired' ||
    (user.subscriptionStatus === 'active' &&
      Boolean(user.subscriptionExpiresAt) &&
      new Date(user.subscriptionExpiresAt || '').getTime() <= Date.now())
  );
}

function canListenForMessages(user: User) {
  return (
    user.subscriptionStatus === 'active' &&
    !isSubscriptionExpired(user) &&
    user.subscriptionPlanNotificationsEnabled !== false
  );
}

function formatSubscriptionStatus(status: string) {
  if (status === 'active') return 'Đã kích hoạt';
  if (status === 'trial') return 'Dùng thử';
  if (status === 'expired') return 'Đã hết hạn';
  if (status === 'inactive') return 'Chưa kích hoạt';
  return status || 'Chưa có gói';
}

function normalizeSettings(value: Partial<UserSettings> | null | undefined): UserSettings {
  const input = value || {};
  return {
    ...defaultSettings,
    ...input,
    autoSkipSeconds: Number(input.autoSkipSeconds || defaultSettings.autoSkipSeconds),
    buttonPosition: input.buttonPosition === 'Bên phải' ? 'Bên phải' : 'Bên trái',
    excludeKeywords: normalizeKeywordList(input.excludeKeywords, defaultSettings.excludeKeywords),
    includeKeywords: normalizeKeywordList(input.includeKeywords, defaultSettings.includeKeywords),
    notificationFontSize: Number(input.notificationFontSize || defaultSettings.notificationFontSize),
    notificationSoundType: isNotificationSoundType(input.notificationSoundType)
      ? input.notificationSoundType
      : defaultSettings.notificationSoundType,
  };
}

function normalizeKeywordList(value: unknown, fallback: string[]) {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  if (typeof value === 'string') return value.split(',').map((item) => item.trim()).filter(Boolean);
  return fallback;
}

function settingsToPayload(value: UserSettings) {
  return {
    ...value,
    autoSkipSeconds: Number(value.autoSkipSeconds),
    notificationDuration: Number(value.autoSkipSeconds),
    notificationFontSize: Number(value.notificationFontSize),
  };
}

function isNotificationSoundType(value: unknown): value is NotificationSoundType {
  return value === 'default' || value === 'beep' || value === 'silent' || value === 'custom';
}

function getNotificationSoundLabel(value: NotificationSoundType) {
  const labels: Record<NotificationSoundType, string> = {
    beep: 'Bíp',
    custom: 'File riêng',
    default: 'Mặc định',
    silent: 'Tắt âm',
  };
  return labels[value];
}

function detectInstallPlatform(): InstallPlatform {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent.toLowerCase();
  const isIos =
    /iphone|ipad|ipod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIos) return 'ios';
  if (/android/.test(ua)) return 'android';
  return 'other';
}

function isStandaloneMode() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const navigatorWithStandalone = navigator as Navigator & {standalone?: boolean};
  return Boolean(
    navigatorWithStandalone.standalone ||
      window.matchMedia('(display-mode: standalone)').matches,
  );
}

function formatPrice(value?: number) {
  return `${Number(value || 0).toLocaleString('vi-VN')}đ`;
}

function formatDate(value?: string) {
  if (!value) return 'Không có';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Không có';
  return date.toLocaleDateString('vi-VN');
}

function formatShortDateTime(value?: string | number) {
  if (!value) return '';
  const date = new Date(typeof value === 'number' ? value : value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: '2-digit',
  });
}

function normalizeQrSource(value?: string) {
  const source = String(value || '').trim();
  if (!source) return '';
  if (/^data:image\//i.test(source)) return source;
  if (/^https?:\/\//i.test(source)) return source;
  if (/^[A-Za-z0-9+/=\s]+$/.test(source) && source.length > 80) {
    return `data:image/png;base64,${source.replace(/\s/g, '')}`;
  }
  return source;
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không đọc được ảnh.'));
    reader.readAsDataURL(file);
  });
}
