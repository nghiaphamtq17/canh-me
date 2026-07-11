import React, {useEffect, useRef} from 'react';
import {
  Animated,
  Easing,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, {Circle, Defs, LinearGradient, Path, Rect, Stop, Text as SvgText} from 'react-native-svg';
import {APP_TAGLINE} from '../constants';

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

export function SplashScreen() {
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
            <ZaloNhanhLogo size={96} />
          </Animated.View>
        </View>
        <Text style={styles.splashTitle}>Zalo Nhanh</Text>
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

function ZaloNhanhLogo({size = 96}: {size?: number}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 512 512" fill="none">
      <Defs>
        <LinearGradient id="zn-bg" x1="80" y1="48" x2="448" y2="464">
          <Stop offset="0" stopColor="#096BFF" />
          <Stop offset="0.58" stopColor="#1698FF" />
          <Stop offset="1" stopColor="#16D6B2" />
        </LinearGradient>
      </Defs>
      <Rect width="512" height="512" rx="124" fill="url(#zn-bg)" />
      <Circle cx="410" cy="96" r="92" fill="#FFFFFF" opacity={0.14} />
      <Circle cx="102" cy="408" r="120" fill="#001B57" opacity={0.16} />
      <Path
        d="M141 162C141 130.52 166.52 105 198 105H314C345.48 105 371 130.52 371 162V232C371 263.48 345.48 289 314 289H252L188 337V289H198C166.52 289 141 263.48 141 232V162Z"
        fill="white"
      />
      <Path
        d="M270 132L202 219H252L230 292L318 191H263L270 132Z"
        fill="#096BFF"
      />
      <SvgText
        x="256"
        y="409"
        fill="white"
        fontSize="88"
        fontWeight="900"
        letterSpacing="-5"
        textAnchor="middle">
        ZN
      </SvgText>
    </Svg>
  );
}

const styles = StyleSheet.create({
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
});
