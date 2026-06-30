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
  subscriptionExpiresAt: string;
};

export type AuthSession = {
  accessToken: string;
  user: AuthUser;
};

export type NotificationSoundType = 'default' | 'beep' | 'silent' | 'custom';
