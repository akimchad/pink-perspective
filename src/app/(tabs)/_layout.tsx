import { NativeTabs } from 'expo-router/native-tabs';
import { colors, fonts } from '@/theme/tokens';

/** Native tab bar (Liquid Glass on iOS 26). Brand pink #FFBAFF marks the active tab. */
export default function TabsLayout() {
  return (
    <NativeTabs
      tintColor={colors.pink}
      iconColor={{ default: colors.textMuted, selected: colors.pink }}
      labelStyle={{ default: { color: colors.textMuted, fontFamily: fonts.bodyMedium }, selected: { color: colors.pink, fontFamily: fonts.bodySemi } }}
      backgroundColor={colors.bgElevated}
      blurEffect="systemChromeMaterialDark"
      minimizeBehavior="onScrollDown">
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="stats">
        <NativeTabs.Trigger.Label>Stats</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'chart.bar', selected: 'chart.bar.fill' }} md="bar_chart" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="achievements">
        <NativeTabs.Trigger.Label>Achievements</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'trophy', selected: 'trophy.fill' }} md="emoji_events" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} md="settings" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
