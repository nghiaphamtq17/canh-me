export type Tab = 'watch' | 'messages' | 'settings' | 'notifications' | 'account';

export type MessagesSubTab = 'all' | 'watching' | 'history';

export type ZaloGroup = {
  id: string;
  title: string;
  avatarUrl: string;
  memberCount: number;
  isWatching: boolean;
};

export type ZaloMessage = {
  id: string;
  conversationId: string;
  conversationTitle: string;
  conversationType?: 'group' | 'user';
  senderId?: string;
  senderName?: string;
  msgType?: string;
  text: string;
  createdAt: number;
  quoteData?: Record<string, unknown>;
};

export type AuthUser = {
  id: string;
  phone: string;
  fullName: string;
  subscriptionStatus: string;
  subscriptionExpiresAt?: string | null;
  subscriptionPlanId?: string;
  subscriptionPlanName?: string;
  subscriptionPlanNotificationsEnabled?: boolean;
  subscriptionPlanMode?: string;
  subscriptionUsageLimit?: number;
  subscriptionResetPeriod?: string;
};

export type AuthSession = {
  accessToken: string;
  user: AuthUser;
};

export type NotificationSoundType = 'default' | 'beep' | 'silent' | 'custom';

export type SubscriptionPlan = {
  _id: string;
  name: string;
  price: number;
  periodLabel: string;
  durationDays: number;
  usageLimit: number;
  resetPeriod: string;
  notificationsEnabled: boolean;
  notificationMode: string;
  features: string[];
  isActive: boolean;
  sortOrder: number;
};

export type PaymentConfig = {
  qrImageUrl?: string;
  contactZaloUrl?: string;
};

export type SubscriptionUsageSummary = {
  planId: string;
  planName: string;
  resetPeriod: string;
  periodKey: string;
  used: number;
  limit: number;
  remaining: number | null;
  unlimited: boolean;
};
