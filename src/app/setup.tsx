import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Badge, Button, Card, SectionLabel, Tappable, ToggleRow } from '@/components/ui';
import { Avatar, GlowBackground } from '@/components/visuals';
import { api, ApiError } from '@/lib/api';
import { categoryById } from '@/lib/categories';
import { DURATIONS, durationFor } from '@/lib/durations';
import { OPPONENT_LIST } from '@/lib/opponents';
import type { OpponentId, Side, Topic } from '@/lib/types';
import { providerOpts, useAppStore } from '@/store/useAppStore';
import { colors, fonts, radius, space } from '@/theme/tokens';

// In-memory cache so reopening a category doesn't spend another API call.
const topicCache: Record<string, { topics: Topic[]; demo: boolean }> = {};

/** Step 2: pick the motion, your side, your opponent and options. */
export default function SetupScreen() {
  const params = useLocalSearchParams<{ category?: string; minutes?: string; surprise?: string; side?: Side; opponent?: OpponentId }>();
  const cat = categoryById(params.category);
  const surprise = params.surprise === '1';
  const insets = useSafeAreaInsets();
  const settings = useAppStore((s) => s.settings);
  const createDebate = useAppStore((s) => s.createDebate);

  const builtIn: Topic = { title: cat.motion, blurb: cat.sample, category: cat.label, heat: 2 };
  const cached = topicCache[cat.id];
  const [topics, setTopics] = useState<Topic[]>(cached?.topics ?? []);
  const [demo, setDemo] = useState(cached?.demo ?? false);
  const [loadingTopics, setLoadingTopics] = useState(!cached);
  const [topicsError, setTopicsError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string>(builtIn.title);
  const [custom, setCustom] = useState('');
  const [side, setSide] = useState<Side>(params.side === 'con' ? 'con' : 'pro');
  const [opponent, setOpponent] = useState<OpponentId>(params.opponent ?? 'challenger');
  const [evidence, setEvidence] = useState(settings.evidenceDefault);
  const [voice, setVoice] = useState(false);
  const [minutes, setMinutes] = useState(durationFor(params.minutes || settings.minutes).minutes);
  const duration = durationFor(minutes);

  /** Network part: only touches state after the request settles. */
  const fetchTopics = (refresh = false) =>
    api
      .topics({ ...providerOpts(settings), category: cat.id, exclude: refresh ? topics.map((t) => t.title) : [], refresh })
      .then(
        (res) => {
          topicCache[cat.id] = { topics: res.topics, demo: res.meta.provider === 'demo' };
          setTopics(res.topics);
          setDemo(res.meta.provider === 'demo');
          setLoadingTopics(false);
          if (surprise && res.topics[0]) setSelected(res.topics[Math.floor(Math.random() * res.topics.length)]!.title);
        },
        (e) => {
          setTopicsError(e instanceof ApiError ? e.message : 'Could not load more topics');
          setLoadingTopics(false);
        },
      );

  const refreshTopics = () => {
    setLoadingTopics(true);
    setTopicsError(null);
    fetchTopics(true);
  };

  useEffect(() => {
    if (!topicCache[cat.id]) fetchTopics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const allTopics = [builtIn, ...topics.filter((t) => t.title !== builtIn.title)];
  const motion = custom.trim() || selected;
  const canStart = motion.length >= 6;

  const start = () => {
    const id = createDebate({ topic: motion, userSide: side, opponentId: opponent, totalRounds: duration.rounds, durationSec: duration.minutes * 60, usedSec: 0, evidenceMode: evidence, voiceMode: voice });
    router.dismissAll();
    router.push({ pathname: '/debate/[id]', params: { id } });
  };

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: surprise ? 'Surprise debate' : cat.label }} />
      <GlowBackground />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
          {/* Motion */}
          <View>
            <SectionLabel
              right={
                <Tappable onPress={refreshTopics} accessibilityLabel="Generate new topics" hitSlop={10} style={styles.refresh}>
                  <Ionicons name="sparkles" size={14} color={colors.pink} />
                  <AppText variant="small" color={colors.pink}>
                    New ideas
                  </AppText>
                </Tappable>
              }>
              Pick a motion
            </SectionLabel>

            {demo && (
              <View style={{ marginBottom: space.xs }}>
                <Badge label="Demo topics: add an AI key on the server for fresh ones" tone="warning" icon="flask" />
              </View>
            )}

            <Animated.View layout={LinearTransition} style={{ gap: space.xs }}>
              {allTopics.map((t, i) => {
                const isSel = selected === t.title && !custom.trim();
                return (
                  <Animated.View key={t.title} entering={FadeInDown.delay(i * 40).duration(300)}>
                    <Tappable
                      hapticStyle="select"
                      onPress={() => {
                        setSelected(t.title);
                        setCustom('');
                      }}
                      accessibilityLabel={t.title}
                      style={[styles.topic, isSel && styles.topicSel]}>
                      {i === 0 && <MaterialCommunityIcons name={cat.icon as never} size={22} color={colors.pink} />}
                      <View style={{ flex: 1, gap: 2 }}>
                        <AppText variant="bodyStrong" color={isSel ? colors.pink : colors.text}>
                          {t.title}
                        </AppText>
                        <AppText variant="small" color={colors.textMuted} numberOfLines={2}>
                          {t.blurb}
                        </AppText>
                      </View>
                      <Ionicons name={isSel ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={isSel ? colors.pink : colors.textMuted} />
                    </Tappable>
                  </Animated.View>
                );
              })}
              {loadingTopics && (
                <Animated.View entering={FadeIn} style={styles.loadingRow}>
                  <ActivityIndicator color={colors.pink} />
                  <AppText variant="small" color={colors.textDim}>
                    AI is generating more motions…
                  </AppText>
                </Animated.View>
              )}
              {topicsError && (
                <AppText variant="small" color={colors.warning}>
                  {topicsError}
                </AppText>
              )}
            </Animated.View>

            <View style={[styles.inputWrap, custom.trim() ? { borderColor: colors.pink } : null]}>
              <Ionicons name="create-outline" size={18} color={custom.trim() ? colors.pink : colors.textMuted} />
              <TextInput
                value={custom}
                onChangeText={setCustom}
                placeholder="Or write your own motion…"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
                maxLength={200}
                returnKeyType="done"
                selectionColor={colors.pink}
                accessibilityLabel="Custom motion"
              />
            </View>
          </View>

          {/* Side */}
          <View>
            <SectionLabel>Your side</SectionLabel>
            <View style={styles.segment}>
              {(['pro', 'con'] as const).map((s) => (
                <Tappable key={s} hapticStyle="select" onPress={() => setSide(s)} style={[styles.segmentItem, side === s && styles.segmentSel]} accessibilityLabel={s === 'pro' ? 'Argue for' : 'Argue against'}>
                  <Ionicons name={s === 'pro' ? 'thumbs-up' : 'thumbs-down'} size={16} color={side === s ? colors.onPink : colors.textDim} />
                  <AppText variant="bodyStrong" color={side === s ? colors.onPink : colors.textDim}>
                    {s === 'pro' ? 'For' : 'Against'}
                  </AppText>
                </Tappable>
              ))}
            </View>
          </View>

          {/* Opponent */}
          <View>
            <SectionLabel>Opponent</SectionLabel>
            <View style={{ flexDirection: 'row', gap: space.xs }}>
              {OPPONENT_LIST.map((o) => {
                const sel = o.id === opponent;
                return (
                  <Tappable key={o.id} hapticStyle="select" onPress={() => setOpponent(o.id)} accessibilityLabel={o.name} style={[styles.opp, sel && styles.oppSel]}>
                    <Avatar id={o.id} size={64} ring={sel} />
                    <AppText variant="small" style={{ fontFamily: fonts.bodySemi, textAlign: 'center' }} color={sel ? colors.text : colors.textDim} numberOfLines={2}>
                      {o.short}
                    </AppText>
                  </Tappable>
                );
              })}
            </View>
            {(() => {
              const o = OPPONENT_LIST.find((x) => x.id === opponent);
              if (!o) return null;
              return (
                <View style={{ marginTop: space.xs, alignItems: 'center', gap: 2 }}>
                  <AppText variant="small" color={colors.pink} style={{ fontFamily: fonts.bodySemi }}>
                    {o.name} · {['', 'Easy', 'Medium', 'Hard'][o.difficulty]}
                  </AppText>
                  <AppText variant="small" color={colors.textDim} style={{ textAlign: 'center' }}>
                    {o.description}
                  </AppText>
                </View>
              );
            })()}
          </View>

          {/* Options */}
          <Card style={{ gap: 4 }}>
            <ToggleRow icon="library-outline" title="Evidence Mode" subtitle="Live web research + cited sources" value={evidence} onValueChange={setEvidence} />
            <ToggleRow icon="volume-high-outline" title="Voice replies" subtitle="Opponent speaks; your speech sends instantly" value={voice} onValueChange={setVoice} />
            <View style={{ gap: space.xs, paddingTop: space.xs }}>
              <AppText variant="bodyStrong">Debate length</AppText>
              <View style={styles.lengthRow}>
                {DURATIONS.map((d) => {
                  const sel = d.minutes === minutes;
                  return (
                    <Tappable key={d.minutes} hapticStyle="select" onPress={() => setMinutes(d.minutes)} accessibilityLabel={`${d.minutes} minutes, ${d.rounds} rounds`} style={[styles.length, sel && styles.lengthSel]}>
                      <AppText style={{ fontFamily: fonts.bodySemi, fontSize: 15 }} color={sel ? colors.onPink : colors.text}>
                        {d.minutes} min
                      </AppText>
                      <AppText variant="small" style={{ fontSize: 11 }} color={sel ? colors.onPink : colors.textMuted}>
                        {d.rounds} rounds
                      </AppText>
                    </Tappable>
                  );
                })}
              </View>
            </View>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
        <Button label={canStart ? `Start ${minutes} min debate` : 'Pick or write a motion'} icon="flash" caps chevron disabled={!canStart} onPress={start} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.xl, paddingBottom: 140 },
  refresh: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  loadingRow: { flexDirection: 'row', gap: space.sm, alignItems: 'center', padding: space.md },
  topic: { flexDirection: 'row', gap: space.sm, alignItems: 'center', padding: space.md, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  topicSel: { borderColor: colors.pink, backgroundColor: 'rgba(255,77,166,0.14)' },
  inputWrap: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: space.sm, paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  input: { flex: 1, color: colors.text, fontFamily: fonts.body, fontSize: 16, paddingVertical: 14 },
  segment: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.pill, padding: 4, borderWidth: 1, borderColor: colors.line },
  segmentItem: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', height: 44, borderRadius: radius.pill },
  segmentSel: { backgroundColor: colors.pink },
  opp: { flex: 1, alignItems: 'center', gap: space.xs, paddingVertical: space.md, paddingHorizontal: 4, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  oppSel: { borderColor: colors.pink, backgroundColor: 'rgba(255,77,166,0.14)' },
  lengthRow: { flexDirection: 'row', gap: 6 },
  length: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  lengthSel: { backgroundColor: colors.pink, borderColor: colors.pink },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.lg, paddingTop: space.sm, backgroundColor: 'rgba(18,6,15,0.94)', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
});
