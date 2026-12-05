import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Button, Card, SectionLabel, Tappable } from '@/components/ui';
import { GlowBackground, HexBadge, LogoMark, MeterBar } from '@/components/visuals';
import { computeProgress, XP_PER_LEVEL } from '@/lib/progress';
import { useAppStore } from '@/store/useAppStore';
import { colors, fonts, space } from '@/theme/tokens';

/** Profile + achievements: level, XP bar, hexagon badges, next goal. */
export default function AchievementsScreen() {
  const debates = useAppStore((s) => s.debates);
  const name = useAppStore((s) => s.settings.profileName) || 'Debater';
  const p = computeProgress(debates);
  const [showAll, setShowAll] = useState(false);

  // Unlocked first, then closest to unlocking.
  const sorted = [...p.achievements].sort((a, b) => Number(b.unlocked) - Number(a.unlocked) || b.current / b.target - a.current / a.target);
  const badges = showAll ? sorted : sorted.slice(0, 3);

  return (
    <View style={{ flex: 1 }}>
      <GlowBackground />
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic" showsVerticalScrollIndicator={false}>
          {/* Profile */}
          <View style={styles.profile}>
            <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.avatarRing}>
              <LogoMark size={64} />
            </Animated.View>
            <AppText variant="h2">{name}</AppText>
            <AppText style={{ fontFamily: fonts.bodySemi }} color={colors.pink}>
              Level {p.level}
            </AppText>
            <View style={{ alignSelf: 'stretch', gap: 6, marginTop: space.xs }}>
              <MeterBar value={p.levelXp} max={XP_PER_LEVEL} height={10} />
              <AppText variant="small" color={colors.textMuted} style={{ textAlign: 'center' }}>
                {p.levelXp} / {XP_PER_LEVEL} XP to level {p.level + 1}
              </AppText>
            </View>
          </View>

          {/* Badges */}
          <View>
            <SectionLabel
              right={
                <Tappable onPress={() => setShowAll((v) => !v)} hitSlop={10} accessibilityLabel={showAll ? 'Show fewer achievements' : 'See all achievements'}>
                  <AppText variant="small" color={colors.pink}>
                    {showAll ? 'Show less' : `See all (${p.unlockedCount}/${p.achievements.length})`}
                  </AppText>
                </Tappable>
              }>
              Achievements
            </SectionLabel>
            <View style={styles.grid}>
              {badges.map((a, i) => (
                <Animated.View key={a.id} entering={FadeInDown.delay(i * 60).duration(350)} style={styles.badgeCell} accessible accessibilityLabel={`${a.title}: ${a.unlocked ? 'unlocked' : a.description}`}>
                  <HexBadge size={84} unlocked={a.unlocked}>
                    <MaterialCommunityIcons name={a.icon as never} size={32} color={a.unlocked ? colors.pink : colors.textMuted} />
                  </HexBadge>
                  <AppText variant="small" style={{ fontFamily: fonts.bodySemi, textAlign: 'center' }} color={a.unlocked ? colors.text : colors.textMuted} numberOfLines={2}>
                    {a.title}
                  </AppText>
                </Animated.View>
              ))}
            </View>
          </View>

          {/* Next goal */}
          {p.nextGoal ? (
            <Animated.View entering={FadeInDown.delay(200).duration(400)}>
              <Card highlight style={{ gap: space.sm }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                  <View style={styles.goalIcon}>
                    <MaterialCommunityIcons name={p.nextGoal.icon as never} size={22} color={colors.pink} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppText variant="label" color={colors.textMuted}>
                      Next goal
                    </AppText>
                    <AppText variant="bodyStrong">{p.nextGoal.title}</AppText>
                    <AppText variant="small" color={colors.textDim}>
                      {p.nextGoal.description}
                    </AppText>
                  </View>
                  <AppText style={{ fontFamily: fonts.display }} color={colors.pink}>
                    {p.nextGoal.current}/{p.nextGoal.target}
                  </AppText>
                </View>
                <MeterBar value={p.nextGoal.current} max={p.nextGoal.target} />
              </Card>
            </Animated.View>
          ) : (
            <Card highlight>
              <AppText variant="bodyStrong">Every badge unlocked. Legendary.</AppText>
            </Card>
          )}

          <Button label="Start a debate" icon="flash" caps chevron onPress={() => router.push('/new')} />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, paddingBottom: 120, gap: space.xl },
  profile: { alignItems: 'center', gap: 4, paddingTop: space.md },
  avatarRing: { width: 104, height: 104, borderRadius: 52, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.lineStrong, backgroundColor: 'rgba(255,77,166,0.10)', marginBottom: space.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md },
  badgeCell: { width: '33.33%', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  goalIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.pinkSoft, borderWidth: 1, borderColor: colors.pinkLine },
});
