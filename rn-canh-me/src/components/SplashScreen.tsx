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
import Svg, {Circle, Defs, LinearGradient, Path, Rect, Stop} from 'react-native-svg';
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
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="0.54" stopColor="#F1FCFF" />
          <Stop offset="1" stopColor="#DDF9F4" />
        </LinearGradient>
        <LinearGradient id="zn-stroke" x1="126" y1="162" x2="404" y2="342">
          <Stop offset="0" stopColor="#0068FF" />
          <Stop offset="0.46" stopColor="#18BFFF" />
          <Stop offset="1" stopColor="#15C7A8" />
        </LinearGradient>
      </Defs>
      <Rect width="512" height="512" rx="124" fill="url(#zn-bg)" />
      <Rect x="10" y="10" width="492" height="492" rx="116" stroke="#BDEFFF" strokeWidth={12} />
      <Circle cx="258" cy="252" r="130" stroke="#18BFFF" strokeWidth={9} opacity={0.16} />
      <Circle cx="258" cy="252" r="100" stroke="#18BFFF" strokeWidth={8} opacity={0.2} />
      <Circle cx="258" cy="252" r="70" stroke="#18BFFF" strokeWidth={7} opacity={0.22} />
      <Path
        d="M152 170H274C289 170 296 188 286 199L177 323H292"
        stroke="url(#zn-stroke)"
        strokeWidth={38}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M306 330V184L383 325L399 181"
        fill="#096BFF"
        stroke="#0068FF"
        strokeWidth={32}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M386 161L405 181L377 188L386 161Z" fill="#0068FF" />
      <Circle cx="334" cy="246" r="10" fill="#18BFFF" />
      <Circle cx="365" cy="292" r="8" fill="#15C7A8" />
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
