import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Tab } from '../domain/types';

export function TabButton({
  label,
  tab,
  activeTab,
  setTab,
  badgeCount = 0,
}: {
  label: string;
  tab: Tab;
  activeTab: Tab;
  setTab: (tab: Tab) => void;
  badgeCount?: number;
}) {
  const active = tab === activeTab;
  const showBadge = badgeCount > 0;
  const badgeLabel = badgeCount > 99 ? '99+' : String(badgeCount);
  return (
    <Pressable style={styles.tabButton} onPress={() => setTab(tab)}>
      <View style={styles.iconWrap}>
        <ApkIcon tab={tab} color={active ? '#1973CE' : '#565D6D'} size={28} />
        {showBadge ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badgeLabel}</Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.tabText, active && styles.tabTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

function ApkIcon({
  tab,
  color,
  size,
}: {
  tab: Tab;
  color: string;
  size: number;
}) {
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
      <Circle cx={11.999} cy={12} r={9.46} stroke={color} strokeWidth={2.064} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  iconWrap: {
    width: 34,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -5,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: '#ff3b30',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#1b1c22',
  },
  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '900',
    lineHeight: 12,
  },
  tabText: { color: '#565D6D', fontSize: 12, fontWeight: '800' },
  tabTextActive: { color: '#1fa2ff' },
});
