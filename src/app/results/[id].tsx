import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Badge, Button, Card, SectionLabel, Tappable } from '@/components/ui';
import { Avatar, Confetti, GlowBackground, MeterBar, SparkleOrb, TypingDots } from '@/components/visuals';
import { api, ApiError } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { OPPONENTS } from '@/lib/opponents';
import { xpForDebate } from '@/lib/progress';
import type { Score } from '@/lib/types';
import { providerOpts, useAppStore } from '@/store/useAppStore';
import { colors, fonts, radius, space } from '@/theme/tokens';

const CATS: { key: keyof Score['categories']; label: string; icon: string }[] = [
  { key: 'logic', label: 'Logic', icon: 'brain' },
  { key: 'evidence', label: 'Evidence', icon: 'magnify' },
  { key: 'rhetoric', label: 'Persuasiveness', icon: 'bullhorn-outline' },
  { key: 'rebuttal', label: 'Counterarguments', icon: 'shield-half-full' },
  { key: 'clarity', label: 'Clarity', icon: 'creation-outline' },
];

function headline(score: number, verdict: Score['verdict']) {
  if (score >= 90) return 'Outstanding argument!';
  if (score >= 75) return verdict === 'loss' ? 'Strong argument!' : 'Great argument!';
  if (score >= 60) return 'Solid effort!';
  if (score >= 40) return 'Good start. Keep pushing!';
  return 'Tough round. Run it back!';
}

const VERDICT = {
  win: { label: 'You won the room', icon: 'trophy' as const, tone: colors.pink },
  draw: { label: 'Dead heat', icon: 'git-compare' as const, tone: colors.warning },
  loss: { label: 'Opponent edged it', icon: 'refresh' as const, tone: colors.textDim },
};

export default function ResultsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const debate = useAppStore((s) => s.debates[id]);
  const setScore = useAppStore((s) => s.setScore);
  const createDebate = useAppStore((s) => s.createDebate);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const started = useRef(false);

  const runScore = useCallback(async () => {
    const d = useAppStore.getState().debates[id];
    if (!d) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.score({ ...providerOpts(useAppStore.getState().settings), topic: d.topic, userSide: d.userSide, opponentId: d.opponentId, messages: d.messages });
      setScore(id, res.score, { provider: res.meta.provider, model: res.meta.model });
      haptic.success();
    } catch (e) {
      haptic.error();
      setError(e instanceof ApiError ? e.message : 'Scoring failed.');
    } finally {
      setLoading(false);
    }
  }, [id, setScore]);

  useEffect(() => {
    if (debate && !debate.score && !started.current) {
      started.current = true;
      runScore();
    }
  }, [debate, runScore]);

  if (!debate) return null;
  const o = OPPONENTS[debate.opponentId];
  const s = debate.score;

  if (!s) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: '' }} />
        <GlowBackground />
        <Avatar id={debate.opponentId} size={96} pulse={loading} />
        <AppText variant="h2" style={{ marginTop: space.lg, textAlign: 'center' }}>
          {error ? 'Judges unavailable' : 'The judges are deliberating'}
        </AppText>
        {loading && <TypingDots />}
        <AppText color={colors.textDim} style={{ textAlign: 'center', paddingHorizontal: space.xxl }}>
          {error ?? 'Scoring logic, evidence, persuasiveness, counterarguments and clarity.'}
        </AppText>
        {error && <Button label="Try again" icon="refresh" onPress={runScore} style={{ marginTop: space.md, alignSelf: 'stretch', marginHorizontal: space.xxl }} />}
      </View>
    );
  }

  const v = VERDICT[s.verdict];
  const xp = xpForDebate(debate);
  const tip = s.improvements[0] ?? s.nextDrill;

  const rematch = () => {
    const newId = createDebate({ topic: debate.topic, userSide: debate.userSide, opponentId: debate.opponentId, totalRounds: debate.totalRounds, durationSec: debate.durationSec, usedSec: 0, evidenceMode: debate.evidenceMode, voiceMode: debate.voiceMode });
    router.replace({ pathname: '/debate/[id]', params: { id: newId } });
  };

  const share = () =>
    Share.share({ message: `I scored ${s.overall}/100 debating ${o.name} on "${debate.topic}" in Pink Perspective. ${v.label}!` }).catch(() => {});

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen
        options={{
          title: '',
          headerTransparent: true,
          headerStyle: { backgroundColor: 'transparent' },
          headerRight: () => (
            <Tappable onPress={share} accessibilityLabel="Share result" hitSlop={10}>
              <Ionicons name="share-outline" size={22} color={colors.pink} />
            </Tappable>
          ),
        }}
      />
      <GlowBackground variant="hero" />
      <Confetti width={width} height={300} />
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 56, paddingBottom: insets.bottom + space.xxl }]} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <View style={styles.hero}>
          <Animated.View entering={ZoomIn.springify().damping(12)}>
            <SparkleOrb size={60} />
          </Animated.View>
          <Animated.View entering={FadeIn.delay(150)}>
            <AppText variant="label" color={colors.pink} style={{ letterSpacing: 3 }}>
              Debate complete
            </AppText>
          </Animated.View>
          <Animated.View entering={ZoomIn.delay(250).springify().damping(14)} style={styles.scoreRow}>
            <AppText style={styles.score}>{s.overall}</AppText>
            <AppText style={styles.scoreOf}>/100</AppText>
          </Animated.View>
          <AppText variant="h3" style={{ textAlign: 'center' }}>
            {headline(s.overall, s.verdict)}
          </AppText>
          <View style={styles.metaRow}>
            <View style={[styles.verdict, { borderColor: v.tone + '66' }]}>
              <Ionicons name={v.icon} size={14} color={v.tone} />
              <AppText variant="small" color={v.tone} style={{ fontFamily: fonts.bodySemi }}>
                {v.label}
              </AppText>
            </View>
            <View style={styles.verdict}>
              <MaterialCommunityIcons name="lightning-bolt" size={14} color={colors.pink} />
              <AppText variant="small" color={colors.pink} style={{ fontFamily: fonts.bodySemi }}>
                +{xp} XP
              </AppText>
            </View>
          </View>
        </View>

        {/* Breakdown */}
        <Animated.View entering={FadeInDown.delay(300).duration(500)}>
          <Card style={{ gap: space.md, padding: space.lg }}>
            {CATS.map((c, i) => (
              <View key={c.key} style={{ gap: 8 }}>
                <View style={styles.catRow}>
                  <MaterialCommunityIcons name={c.icon as never} size={18} color={colors.pink} />
                  <AppText variant="bodyStrong" style={{ flex: 1 }}>
                    {c.label}
                  </AppText>
                  <AppText style={{ fontFamily: fonts.display, fontSize: 16 }} color={colors.text}>
                    {s.categories[c.key] * 10}
                    <AppText variant="small" color={colors.textMuted}>
                      /100
                    </AppText>
                  </AppText>
                </View>
                <MeterBar value={s.categories[c.key]} delay={450 + i * 120} height={7} />
              </View>
            ))}
          </Card>
        </Animated.View>

        {/* Improvement tip */}
        {tip ? (
          <Animated.View entering={FadeInDown.delay(400).duration(500)}>
            <Card highlight style={styles.tip}>
              <View style={styles.tipIcon}>
                <MaterialCommunityIcons name="lightbulb-on-outline" size={22} color={colors.pink} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="bodyStrong">Improvement Tip</AppText>
                <AppText variant="small" color={colors.textDim}>
                  {tip}
                </AppText>
              </View>
            </Card>
          </Animated.View>
        ) : null}

        <Animated.View entering={FadeInDown.delay(480).duration(500)} style={{ gap: space.sm }}>
          <Button label="Continue" caps chevron onPress={() => router.dismissTo('/')} />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button label="Rematch" icon="refresh" variant="secondary" size="md" style={{ flex: 1 }} onPress={rematch} />
            <Button label="Transcript" icon="chatbubbles-outline" variant="secondary" size="md" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/debate/[id]', params: { id } })} />
          </View>
        </Animated.View>

        {/* Deeper feedback */}
        <Animated.View entering={FadeInDown.delay(560).duration(500)} style={{ gap: space.md }}>
          <Card>
            <AppText color={colors.textDim}>{s.summary}</AppText>
          </Card>
          {s.bestMoment.quote ? (
            <View>
              <SectionLabel>Best moment</SectionLabel>
              <Card style={{ gap: space.xs }}>
                <AppText variant="h3" color={colors.pink}>
                  “{s.bestMoment.quote}”
                </AppText>
                <AppText variant="small" color={colors.textDim}>
                  {s.bestMoment.why}
                </AppText>
              </Card>
            </View>
          ) : null}
          <ListCard title="Strengths" icon="checkmark-circle" items={s.strengths} />
          {s.improvements.length > 1 && <ListCard title="Also work on" icon="trending-up" items={s.improvements.slice(1)} />}
          <Card style={{ flexDirection: 'row', gap: space.sm }}>
            <MaterialCommunityIcons name="dumbbell" size={20} color={colors.pink} />
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="label" color={colors.textMuted}>
                Next drill
              </AppText>
              <AppText>{s.nextDrill}</AppText>
            </View>
          </Card>
        </Animated.View>

        <AppText variant="small" color={colors.textMuted} style={{ textAlign: 'center' }}>
          vs {o.name} · “{debate.topic}”
        </AppText>
        {debate.scoreMeta && (
          <View style={{ alignItems: 'center' }}>
            <Badge label={debate.scoreMeta.provider === 'demo' ? 'Demo scoring' : `Judged by ${debate.scoreMeta.provider} · ${debate.scoreMeta.model}`} tone={debate.scoreMeta.provider === 'demo' ? 'warning' : 'neutral'} />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function ListCard({ title, icon, items }: { title: string; icon: React.ComponentProps<typeof Ionicons>['name']; items: string[] }) {
  if (!items.length) return null;
  return (
    <Card style={{ gap: space.sm }}>
      <AppText variant="label" color={colors.textMuted}>
        {title}
      </AppText>
      {items.map((t, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }}>
          <Ionicons name={icon} size={18} color={colors.pink} style={{ marginTop: 2 }} />
          <AppText style={{ flex: 1 }}>{t}</AppText>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.lg, gap: space.lg },
  hero: { alignItems: 'center', gap: space.xs, paddingBottom: space.sm },
  scoreRow: { flexDirection: 'row', alignItems: 'baseline' },
  score: { fontFamily: fonts.brandBlack, fontSize: 84, lineHeight: 96, color: colors.text, textShadowColor: 'rgba(255,77,166,0.7)', textShadowRadius: 24 },
  scoreOf: { fontFamily: fonts.brand, fontSize: 30, color: colors.pink, marginLeft: 4 },
  metaRow: { flexDirection: 'row', gap: space.xs, marginTop: space.xs },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.pinkLine, backgroundColor: 'rgba(255,77,166,0.08)' },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  tip: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  tipIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.pinkSoft, borderWidth: 1, borderColor: colors.pinkLine },
});
