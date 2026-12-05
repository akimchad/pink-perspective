import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Badge, Banner, Button, Tappable } from '@/components/ui';
import { GlowBackground, LogoMark, Wordmark } from '@/components/visuals';
import { useHealth } from '@/hooks/useHealth';
import { computeProgress } from '@/lib/progress';
import { useAppStore } from '@/store/useAppStore';
import { colors, fonts, radius, space } from '@/theme/tokens';

export default function HomeScreen() {
  const debates = useAppStore((s) => s.debates);
  const p = computeProgress(debates);
  const { health, error, waking, refresh } = useHealth();
  const { height, width } = useWindowDimensions();
  const compact = height < 740 || width < 380; // iPhone SE / mini
  const active = p.recent.find((d) => d.status !== 'finished');

  return (
    <View style={{ flex: 1 }}>
      <GlowBackground variant="hero" />
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={[styles.content, compact && { gap: space.lg }]} contentInsetAdjustmentBehavior="automatic" showsVerticalScrollIndicator={false}>
          <View style={styles.topRow}>
            {waking ? (
              <Badge label="Waking up the server…" tone="neutral" icon="cloud-outline" />
            ) : health?.demoMode ? (
              <Badge label="DEMO MODE" tone="warning" icon="flask" />
            ) : (
              <View />
            )}
            <Tappable onPress={() => router.push('/achievements')} accessibilityLabel="Your profile" style={styles.profile} hitSlop={8}>
              <Ionicons name="person" size={18} color={colors.text} />
            </Tappable>
          </View>

          <View style={[styles.brand, compact && { paddingTop: 0 }]}>
            <Animated.View entering={ZoomIn.springify().damping(14)}>
              <LogoMark size={compact ? 88 : 112} />
            </Animated.View>
            <Animated.View entering={FadeInDown.delay(120).duration(500)}>
              <Wordmark size={compact ? 30 : 36} />
            </Animated.View>
            <Animated.View entering={FadeInDown.delay(220).duration(500)}>
              <AppText color={colors.textDim} style={styles.tagline}>
                Debate. Think. Improve.
              </AppText>
            </Animated.View>
          </View>

          {error && (
            <Banner
              icon="cloud-offline-outline"
              title="Server offline"
              body={`${error} Check your internet connection and tap Retry. (Developing locally? Run "npm run server" on your Mac.)`}
              action={
                <Tappable onPress={refresh} style={{ marginTop: 6 }}>
                  <AppText variant="small" color={colors.warning} style={{ textDecorationLine: 'underline' }}>
                    Retry
                  </AppText>
                </Tappable>
              }
            />
          )}

          <Animated.View entering={FadeInDown.delay(320).duration(500)} style={{ gap: space.sm }}>
            <Button label="Quick debate · 2 rounds" icon="flash" caps chevron onPress={() => router.push({ pathname: '/new', params: { rounds: '2' } })} />
            <Button label="Deep debate · 5 rounds" icon="time-outline" caps chevron variant="secondary" onPress={() => router.push({ pathname: '/new', params: { rounds: '5' } })} />
            {active && (
              <Button
                label={`Resume: ${active.topic.length > 24 ? active.topic.slice(0, 24) + '…' : active.topic}`}
                icon="play"
                variant="ghost"
                size="md"
                onPress={() => router.push({ pathname: '/debate/[id]', params: { id: active.id } })}
              />
            )}
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(420).duration(500)}>
            <Tappable onPress={() => router.push('/stats')} accessibilityLabel="Your streak and XP" style={styles.streak}>
              <Ionicons name="flame" size={18} color={colors.hot} />
              <AppText variant="bodyStrong" style={{ flex: 1 }}>
                {p.streak > 0 ? `${p.streak} day streak` : 'Start your streak today'}
              </AppText>
              <AppText style={{ fontFamily: fonts.bodySemi }} color={colors.pink}>
                {p.lastXp > 0 ? `+${p.lastXp} XP` : `Lv ${p.level}`}
              </AppText>
            </Tappable>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, paddingBottom: 120, gap: space.xl },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: space.xs },
  profile: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceHigh, borderWidth: 1, borderColor: colors.line },
  brand: { alignItems: 'center', gap: space.sm, paddingTop: space.lg, paddingBottom: space.sm },
  tagline: { fontFamily: fonts.bodyMedium, fontSize: 17, marginTop: space.xs },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
});
