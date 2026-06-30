import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  FlatList,
  PanResponder,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import type { MessagesSubTab, ZaloGroup, ZaloMessage } from '../domain/types';

export function MessageSubTabButton({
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
      onPress={() => onPress(value)}
    >
      <Text
        style={[
          styles.messageSubTabText,
          isActive && styles.messageSubTabTextActive,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function RideHistoryList({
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
            : `Trang ${page}/${totalPages} · ${total} tin`}
        </Text>
        <View style={styles.historyPagerActions}>
          <Pressable
            disabled={page <= 1 || loading}
            style={[
              styles.historyPagerButton,
              (page <= 1 || loading) && styles.historyPagerButtonDisabled,
            ]}
            onPress={onPrev}
          >
            <Text style={styles.historyPagerButtonText}>Trước</Text>
          </Pressable>
          <Pressable
            disabled={page >= totalPages || loading}
            style={[
              styles.historyPagerButton,
              (page >= totalPages || loading) &&
                styles.historyPagerButtonDisabled,
            ]}
            onPress={onNext}
          >
            <Text style={styles.historyPagerButtonText}>Sau</Text>
          </Pressable>
        </View>
      </View>
      <FlatList
        data={messages}
        keyExtractor={item => item.id}
        ListEmptyComponent={
          <Text style={styles.empty}>Chưa có lịch sử xác nhận.</Text>
        }
        renderItem={({ item }) => {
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

export function GroupList({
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
      ListEmptyComponent={
        <Text style={styles.empty}>Chưa có dữ liệu nhóm.</Text>
      }
      renderItem={({ item }) => (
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

export function RideMessageCard({
  message,
  replyText,
  isSending,
  autoSkipSeconds,
  autoSkipDeadline,
  tapToQuickReceive,
  swipeToReply,
  onTake,
  onSkip,
}: {
  message: ZaloMessage;
  replyText: string;
  isSending: boolean;
  autoSkipSeconds: number;
  autoSkipDeadline?: number;
  tapToQuickReceive: boolean;
  swipeToReply: boolean;
  onTake: () => void;
  onSkip: () => void;
}) {
  const translateX = useRef(new Animated.Value(0)).current;
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          swipeToReply &&
          !isSending &&
          Math.abs(gesture.dx) > 16 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
        onPanResponderMove: (_, gesture) => {
          translateX.setValue(Math.max(-90, Math.min(90, gesture.dx)));
        },
        onPanResponderRelease: (_, gesture) => {
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
          if (gesture.dx > 72) {
            onTake();
          } else if (gesture.dx < -72) {
            onSkip();
          }
        },
        onPanResponderTerminate: () => {
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
        },
      }),
    [isSending, onSkip, onTake, swipeToReply, translateX],
  );

  const quickHint = swipeToReply
    ? 'Vuốt phải nhận · Vuốt trái bỏ qua'
    : tapToQuickReceive
    ? 'Chạm nội dung để nhận nhanh'
    : '';

  return (
    <Animated.View
      style={[
        styles.rideCard,
        swipeToReply && styles.rideCardSwipeEnabled,
        { transform: [{ translateX }] },
      ]}
      {...panResponder.panHandlers}
    >
      {quickHint ? <Text style={styles.quickHint}>{quickHint}</Text> : null}
      <Pressable
        disabled={!tapToQuickReceive || isSending}
        style={styles.rideTapArea}
        onPress={onTake}
      >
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
      </Pressable>

      <View style={styles.rideActions}>
        <Pressable
          disabled={isSending}
          style={[styles.takeButton, isSending && styles.disabled]}
          onPress={onTake}
        >
          <Text style={styles.takeText}>
            {isSending ? 'Đang gửi...' : 'Xác nhận'}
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
    </Animated.View>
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
        <Animated.View style={[styles.autoSkipFill, { width }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { color: '#989ba5', fontSize: 16, lineHeight: 24 },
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
  rideCard: {
    backgroundColor: '#f4f5f7',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#cfd4da',
    padding: 14,
    marginBottom: 14,
  },
  rideCardSwipeEnabled: {
    borderColor: '#9bc9ee',
  },
  quickHint: {
    color: '#4f6475',
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 8,
  },
  rideTapArea: { borderRadius: 10 },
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
  disabled: { opacity: 0.55 },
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
});
