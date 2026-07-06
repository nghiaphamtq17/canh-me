import React, {useEffect, useRef, useState} from 'react';
import {
  Animated,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import {QR_EXPIRES_IN_SECONDS, QR_MIN_REFRESH_SECONDS} from '../constants';

type LinkAccountCardProps = {
  qrCode: string | null;
  qrImageUri: string | null;
  qrExpiresAt: number | null;
  qrGeneratedAt: number | null;
  qrStatus: string;
  engineReady: boolean;
  onStartLogin: () => void;
  onExpired: () => void;
};

export function LinkAccountCard({
  qrCode,
  qrImageUri,
  qrExpiresAt,
  qrGeneratedAt,
  qrStatus,
  engineReady,
  onStartLogin,
  onExpired,
}: LinkAccountCardProps) {
  const qrImageSource = normalizeQrImageSource(qrImageUri || qrCode);
  return (
    <View style={styles.center}>
      <View style={styles.card}>
        <Text style={styles.title}>Liên kết tài khoản để tiếp tục</Text>
        <Text style={styles.desc}>
          Kết nối tài khoản để có thể phản hồi tin một cách nhanh và hiệu quả nhất.
        </Text>

        {qrCode ? (
          <>
            {qrImageSource ? (
              <Image source={{uri: qrImageSource}} style={styles.qr} />
            ) : (
              <View style={styles.qr}>
                <QRCode value={qrCode} size={188} />
              </View>
            )}
            <QrExpiryCountdown expiresAt={qrExpiresAt} onExpired={onExpired} />
            <QrRefreshButton
              generatedAt={qrGeneratedAt}
              expiresAt={qrExpiresAt}
              onRefresh={onStartLogin}
            />
          </>
        ) : (
          <Pressable
            style={[styles.primaryButton, !engineReady && styles.disabled]}
            onPress={onStartLogin}>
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

function normalizeQrImageSource(value: string | null) {
  if (!value) return '';
  const trimmed = value.trim();
  if (
    /^(data:image\/|https?:\/\/|file:\/\/|content:\/\/)/i.test(trimmed)
  ) {
    return trimmed;
  }
  if (/^[A-Za-z0-9+/]+={0,2}$/.test(trimmed) && trimmed.length > 120) {
    return `data:image/png;base64,${trimmed}`;
  }
  return '';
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
    <View style={styles.expiryBox}>
      <View style={styles.expiryRow}>
        <Text style={styles.expiryLabel}>QR hết hạn sau</Text>
        <Text style={styles.expiryTime}>
          {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
        </Text>
      </View>
      <View style={styles.expiryTrack}>
        <Animated.View style={[styles.expiryFill, {width}]} />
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
      <Text
        style={[
          styles.secondaryText,
          !canRefresh && styles.secondaryTextDisabled,
        ]}>
        {canRefresh ? 'Tải lại QR' : `Có thể tải lại sau ${waitSeconds}s`}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingBottom: 10,
  },
  card: {
    paddingHorizontal: 20,
    paddingVertical: 22,
    borderRadius: 18,
    backgroundColor: '#f7f7f7',
    alignItems: 'center',
    maxWidth: 360,
    alignSelf: 'center',
    width: '100%',
  },
  title: {
    fontSize: 20,
    lineHeight: 25,
    fontWeight: '900',
    color: '#191919',
    textAlign: 'center',
  },
  desc: {
    marginTop: 12,
    color: '#96989f',
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  primaryButton: {
    marginTop: 22,
    backgroundColor: '#3798e8',
    paddingVertical: 13,
    paddingHorizontal: 42,
    borderRadius: 9,
    minWidth: 218,
    alignItems: 'center',
  },
  disabled: {opacity: 0.55},
  primaryText: {color: '#fff', fontWeight: '800', fontSize: 16},
  secondaryButton: {marginTop: 10, paddingVertical: 5, paddingHorizontal: 10},
  secondaryDisabled: {opacity: 0.55},
  secondaryText: {color: '#e91b54', fontSize: 14, fontWeight: '800'},
  secondaryTextDisabled: {color: '#7b808a'},
  qr: {
    marginTop: 16,
    width: 204,
    height: 204,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  expiryBox: {
    width: '100%',
    marginTop: 10,
    borderRadius: 10,
    backgroundColor: '#eef2f8',
    padding: 9,
  },
  expiryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 7,
  },
  expiryLabel: {
    color: '#626b78',
    fontSize: 12,
    fontWeight: '800',
  },
  expiryTime: {
    color: '#e91b54',
    fontSize: 14,
    fontWeight: '900',
  },
  expiryTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: '#d5dce7',
    overflow: 'hidden',
  },
  expiryFill: {
    height: 6,
    borderRadius: 999,
    backgroundColor: '#e91b54',
  },
  status: {
    marginTop: 10,
    color: '#555',
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 18,
  },
});
