import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Badge, Button, Card, SectionLabel, Tappable } from '@/components/ui';
import { Avatar, GlowBackground, Sparkline } from '@/components/visuals';
import { OPPONENTS } from '@/lib/opponents';
import { computeProgress } from '@/lib/progress';
import type { Debate } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';
import { colors, fonts, radius, space } from '@/theme/tokens';

function when(ts: number) {
  const d = (Date.now() - ts) / 1000;
  if (d < 60) return 'just now';
  if (d < 3600) return `${Math.floor(d / 60)}m ago`;
  if (d < 86400) return `${Math.floor(d / 3600)}h ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** Stats: overall score trend, streak/XP tiles, strengths and focus areas, recent debates. */
export default function StatsScreen() {
  const debates = useAppStore((s) => s.debates);
  const deleteDebate = useAppStore((s) => s.deleteDebate);
  const p = computeProgress(debates);

  const open = (d: Debate) =>
    d.score ? router.push({ pathname: '/results/[id]', params: { id: d.id } }) : router.push({ pathname: '/debate/[id]', params: { id: d.id } });

  const remove = (d: Debate) =>
    Alert.alert('Delete this debate?', d.topic, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteDebate(d.id) },
    ]);

  return (
    <View style={{ flex: 1 }}>
      <GlowBackground />
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic" showsVerticalScrollIndicator={false}>
          <AppText variant="title">Your Stats</AppText>

          {/* Overall score */}
          <Animated.View entering={FadeInDown.duration(400)}>
            <Card highlight style={styles.overall}>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="small" color={colors.textDim}>
                  {p.played ? 'Latest score' : 'Overall score'}
                </AppText>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                  <AppText style={styles.bigNum}>{p.played ? p.latest : '–'}</AppText>
                  {p.delta != null && (
                    <AppText style={{ fontFamily: fonts.bodySemi }} color={p.delta >= 0 ? colors.success : colors.danger}>
                      {p.delta >= 0 ? `+${p.delta}` : p.delta}
                    </AppText>
                  )}
                </View>
                <AppText variant="small" color={colors.textMuted}>
                  {p.played ? `Avg ${p.avg} · Best ${p.best}` : 'Finish a debate to get scored'}
                </AppText>
              </View>
              <Sparkline values={p.history} width={140} height={64} />
            </Card>
          </Animated.View>

          {/* Tiles */}
          <Animated.View entering={FadeInDown.delay(80).duration(400)} style={styles.tiles}>
            <Tile icon="fire" value={String(p.streak)} label="Day Streak" />
            <Tile icon="lightning-bolt" value={p.xp >= 1000 ? `${(p.xp / 1000).toFixed(1)}k` : String(p.xp)} label="Total XP" />
            <Tile icon="forum" value={String(p.played)} label="Debates" />
          </Animated.View>

          {/* Strengths / focus */}
          <Animated.View entering={FadeInDown.delay(160).duration(400)} style={{ gap: space.md }}>
            <View>
              <SectionLabel>Strengths</SectionLabel>
              <View style={styles.chips}>
                {p.strengths.length ? (
                  p.strengths.map((s) => <StatChip key={s.key} label={s.label} icon="check-circle" good />)
                ) : (
                  <AppText variant="small" color={colors.textMuted}>
                    Appears after your first scored debate.
                  </AppText>
                )}
              </View>
            </View>
            <View>
              <SectionLabel>Focus Areas</SectionLabel>
              <View style={styles.chips}>
                {p.focus.length ? (
                  p.focus.map((s) => <StatChip key={s.key} label={s.label} icon="target" />)
                ) : (
                  <AppText variant="small" color={colors.textMuted}>
                    We’ll spot what to train next.
                  </AppText>
                )}
              </View>
            </View>
          </Animated.View>

          {/* Recent */}
          <View>
            <SectionLabel>Recent debates</SectionLabel>
            {p.recent.length === 0 ? (
              <Card style={styles.empty}>
                <Ionicons name="chatbubbles-outline" size={34} color={colors.pink} />
                <AppText variant="h3">No debates yet</AppText>
                <AppText color={colors.textDim} style={{ textAlign: 'center' }}>
                  Debates and scores are saved on this phone.
                </AppText>
                <Button label="Start a debate" icon="flash" size="md" onPress={() => router.push('/new')} style={{ marginTop: space.xs, alignSelf: 'stretch' }} />
              </Card>
            ) : (
              <View style={{ gap: space.xs }}>
                {p.recent.slice(0, 20).map((d, i) => {
                  const o = OPPONENTS[d.opponentId];
                  return (
                    <Animated.View key={d.id} entering={FadeInDown.delay(200 + Math.min(i, 8) * 40).duration(300)}>
                      <View style={styles.row}>
                      <Tappable onPress={() => open(d)} accessibilityLabel={`${d.topic} versus ${o.name}`} style={styles.rowMain}>
                        <Avatar id={d.opponentId} size={42} ring={false} />
                        <View style={{ flex: 1, gap: 3 }}>
                          <AppText variant="bodyStrong" numberOfLines={2}>
                            {d.topic}
                          </AppText>
                          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                            <AppText variant="small" color={colors.textMuted}>
                              {o.short} · {when(d.updatedAt)}
                            </AppText>
                            {!d.score && <Badge label={d.status === 'active' ? 'IN PROGRESS' : 'UNSCORED'} tone="neutral" />}
                          </View>
                        </View>
                        {d.score ? (
                          <View style={[styles.score, d.score.verdict === 'win' && styles.scoreWin]}>
                            <AppText style={{ fontFamily: fonts.display, fontSize: 18 }} color={d.score.verdict === 'win' ? colors.pink : colors.text}>
                              {d.score.overall}
                            </AppText>
                          </View>
                        ) : null}
                      </Tappable>
                        <Tappable hitSlop={10} accessibilityLabel="Delete debate" onPress={() => remove(d)} hapticStyle="none">
                          <Ionicons name="trash-outline" size={17} color={colors.textMuted} />
                        </Tappable>
                      </View>
                    </Animated.View>
                  );
                })}
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function Tile({ icon, value, label }: { icon: string; value: string; label: string }) {
  return (
    <View style={styles.tile}>
      <MaterialCommunityIcons name={icon as never} size={22} color={colors.hot} />
      <AppText style={styles.tileNum}>{value}</AppText>
      <AppText variant="small" color={colors.textDim} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

function StatChip({ label, icon, good }: { label: string; icon: string; good?: boolean }) {
  return (
    <View style={[styles.chip, good && styles.chipGood]}>
      <MaterialCommunityIcons name={icon as never} size={15} color={good ? colors.pink : colors.textDim} />
      <AppText variant="small" style={{ fontFamily: fonts.bodySemi }} color={good ? colors.text : colors.textDim}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, paddingBottom: 120, gap: space.lg },
  overall: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.lg },
  bigNum: { fontFamily: fonts.brand, fontSize: 44, lineHeight: 52 },
  tiles: { flexDirection: 'row', gap: space.xs },
  tile: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: space.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  tileNum: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.sm, height: 34, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  chipGood: { borderColor: colors.lineStrong, backgroundColor: 'rgba(255,77,166,0.14)' },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm, paddingRight: space.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  score: { minWidth: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  scoreWin: { borderColor: colors.pinkLine, backgroundColor: colors.pinkSoft },
  empty: { alignItems: 'center', gap: space.xs, padding: space.xl },
});
