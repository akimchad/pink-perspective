import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInUp, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Composer } from '@/components/Composer';
import { MessageBubble } from '@/components/MessageBubble';
import { AppText, Badge, Button, Tappable } from '@/components/ui';
import { Avatar, GlowBackground, TypingDots } from '@/components/visuals';
import { useVoice } from '@/hooks/useVoice';
import { api, ApiError } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { OPPONENTS } from '@/lib/opponents';
import type { Message } from '@/lib/types';
import { providerOpts, useAppStore } from '@/store/useAppStore';
import { colors, fonts, radius, space } from '@/theme/tokens';

export default function DebateScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const debate = useAppStore((s) => s.debates[id]);
  const addMessage = useAppStore((s) => s.addMessage);
  const setStatus = useAppStore((s) => s.setStatus);
  const inputMode = useAppStore((s) => s.settings.inputMode);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const insets = useSafeAreaInsets();
  const voice = useVoice();

  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const listRef = useRef<FlatList<Message>>(null);
  const inFlight = useRef(false);

  const requestTurn = useCallback(async () => {
    const d = useAppStore.getState().debates[id];
    if (!d || inFlight.current) return;
    inFlight.current = true;
    setThinking(true);
    setError(null);
    try {
      const res = await api.turn({
        ...providerOpts(useAppStore.getState().settings),
        topic: d.topic,
        userSide: d.userSide,
        opponentId: d.opponentId,
        totalRounds: d.totalRounds,
        evidenceMode: d.evidenceMode,
        messages: d.messages,
      });
      addMessage(id, {
        role: 'opponent',
        content: res.reply,
        sources: res.sources,
        evidenceStatus: res.evidence.status,
        provider: res.meta.provider,
        model: res.meta.model,
        failover: res.meta.failover,
      });
      haptic.tap();
      if (res.isClosing) setStatus(id, 'closing');
      if (d.voiceMode && useAppStore.getState().settings.autoplayVoice) {
        const last = useAppStore.getState().debates[id]?.messages.at(-1);
        if (last) voice.speak(last.id, last.content, d.opponentId).catch(() => {});
      }
    } catch (e) {
      haptic.error();
      setError(e instanceof ApiError ? e.message : 'Something went wrong.');
    } finally {
      inFlight.current = false;
      setThinking(false);
    }
  }, [id, addMessage, setStatus, voice]);

  // Opening statement, or recover if the app was closed while waiting for a reply.
  const last = debate?.messages.at(-1);
  const needsReply = !!debate && debate.status === 'active' && (!last || last.role === 'user');
  useEffect(() => {
    // Network fetch on mount: thinking/error state is set as part of starting that request.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (needsReply) requestTurn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(t);
  }, [debate?.messages.length, thinking]);

  // Stop audio when leaving the screen.
  useEffect(() => () => voice.stopPlayback(), []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!debate) {
    return (
      <View style={styles.center}>
        <AppText color={colors.textDim}>This debate no longer exists.</AppText>
        <Button label="Back to Arena" variant="ghost" size="md" onPress={() => router.replace('/')} />
      </View>
    );
  }

  const o = OPPONENTS[debate.opponentId];
  const userTurns = debate.messages.filter((m) => m.role === 'user').length;
  const round = Math.min(userTurns + 1, debate.totalRounds);
  const progress = debate.status === 'active' ? userTurns / debate.totalRounds : 1;
  const yourTurn = debate.status === 'active' && !thinking && last?.role === 'opponent';

  const send = (text: string, viaVoice = false) => {
    if (!text.trim() || !yourTurn) return;
    voice.stopPlayback();
    addMessage(id, { role: 'user', content: text.trim(), viaVoice });
    setDraft('');
    requestTurn();
  };

  const onMicStart = async () => {
    try {
      await voice.startRecording();
    } catch {
      Alert.alert('Microphone unavailable', 'Could not start recording on this device.');
    }
  };

  const onMicStop = async () => {
    try {
      const text = await voice.stopAndTranscribe();
      if (!text) {
        Alert.alert("Didn't catch that", 'Try again a little closer to the microphone.');
        return;
      }
      if (debate.voiceMode) send(text, true);
      else setDraft(draft ? `${draft} ${text}` : text);
    } catch (e) {
      Alert.alert('Voice unavailable', e instanceof ApiError ? e.message : 'Could not transcribe your recording.');
    }
  };

  const endEarly = () => {
    if (userTurns === 0) {
      Alert.alert('Make an argument first', 'You need at least one turn to be scored.');
      return;
    }
    Alert.alert('End debate and get scored?', 'Your opponent rests its case.', [
      { text: 'Keep debating', style: 'cancel' },
      {
        text: 'Score me',
        onPress: () => {
          setStatus(id, 'closing');
          router.replace({ pathname: '/results/[id]', params: { id } });
        },
      },
    ]);
  };

  const lastOpponent = [...debate.messages].reverse().find((m) => m.role === 'opponent');
  const replay = lastOpponent
    ? () => voice.speak(lastOpponent.id, lastOpponent.content, debate.opponentId).catch((e) => Alert.alert('Voice unavailable', e instanceof ApiError ? e.message : 'Could not play audio.'))
    : undefined;
  const subtitle = thinking
    ? debate.evidenceMode
      ? 'Researching…'
      : 'Thinking…'
    : debate.status !== 'active'
      ? 'Closing statements are in'
      : yourTurn
        ? userTurns === 0
          ? 'Let’s hear your take…'
          : `Round ${round} of ${debate.totalRounds} · your move`
        : `Round ${round} of ${debate.totalRounds}`;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <GlowBackground />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.header, { paddingTop: insets.top + 4 }]}>
          <View style={styles.headerRow}>
            <Tappable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityLabel="Close debate" style={styles.close} hitSlop={8}>
              <Ionicons name="close" size={22} color={colors.text} />
            </Tappable>
            <View style={styles.headerCenter}>
              <Avatar id={debate.opponentId} size={46} pulse={thinking} />
              <AppText style={styles.oppName} numberOfLines={1}>
                {o.short}
              </AppText>
              <AppText variant="small" color={colors.textDim} numberOfLines={1}>
                {subtitle}
              </AppText>
            </View>
            {debate.status === 'active' ? (
              <Tappable onPress={endEarly} accessibilityLabel="End debate and get scored" hitSlop={10} style={styles.endBtn}>
                <AppText variant="small" color={colors.pink} style={{ fontFamily: fonts.bodySemi }}>
                  End
                </AppText>
              </Tappable>
            ) : (
              <View style={{ width: 44 }} />
            )}
          </View>
          <ProgressBar value={progress} />
        </View>

        <FlatList
          ref={listRef}
          data={debate.messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <View style={styles.motion}>
              <AppText variant="label" color={colors.textMuted}>
                Motion
              </AppText>
              <AppText variant="h3" style={{ textAlign: 'center' }}>
                “{debate.topic}”
              </AppText>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
                <Badge label={`You: ${debate.userSide === 'pro' ? 'FOR' : 'AGAINST'}`} tone="pink" />
                {debate.evidenceMode && <Badge label="Evidence Mode" tone="neutral" icon="library" />}
                {debate.voiceMode && <Badge label="Voice" tone="neutral" icon="mic" />}
              </View>
            </View>
          }
          renderItem={({ item }) => (
            <MessageBubble
              message={item}
              opponentId={debate.opponentId}
              speaking={voice.speakingId === item.id || voice.loadingSpeechId === item.id}
              onSpeak={(m) => voice.speak(m.id, m.content, debate.opponentId).catch((e) => Alert.alert('Voice unavailable', e instanceof ApiError ? e.message : 'Could not play audio.'))}
            />
          )}
          ListFooterComponent={
            <>
              {thinking && (
                <Animated.View entering={FadeIn} style={styles.thinking}>
                  <Avatar id={debate.opponentId} size={34} ring={false} />
                  <View style={{ gap: 4 }}>
                    <View style={styles.thinkingBubble}>
                      <TypingDots />
                    </View>
                    <AppText variant="small" color={colors.textMuted}>
                      {debate.evidenceMode ? 'Researching sources & building a rebuttal' : 'Building a rebuttal'}
                    </AppText>
                  </View>
                </Animated.View>
              )}
              {error && (
                <Animated.View entering={FadeInUp} style={styles.error}>
                  <Ionicons name="alert-circle" size={18} color={colors.danger} />
                  <AppText variant="small" color={colors.textDim} style={{ flex: 1 }}>
                    {error}
                  </AppText>
                  <Tappable onPress={requestTurn} accessibilityLabel="Retry" style={styles.retry}>
                    <AppText variant="small" color={colors.onPink}>
                      Retry
                    </AppText>
                  </Tappable>
                </Animated.View>
              )}
            </>
          }
        />

        <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, space.sm) }]}>
          {debate.status !== 'active' ? (
            <Animated.View entering={FadeInUp} style={{ paddingHorizontal: space.lg, paddingTop: space.sm }}>
              <Button label="See your verdict" icon="trophy" onPress={() => router.replace({ pathname: '/results/[id]', params: { id } })} disabled={thinking} />
            </Animated.View>
          ) : (
            <Composer
              disabled={!yourTurn}
              keyboardMode={inputMode === 'keyboard'}
              setKeyboardMode={(k) => updateSettings({ inputMode: k ? 'keyboard' : 'voice' })}
              isRecording={voice.isRecording}
              durationMs={voice.durationMs}
              transcribing={voice.transcribing}
              onSend={(t) => send(t)}
              onMicStart={onMicStart}
              onMicStop={onMicStop}
              onMicCancel={voice.cancelRecording}
              onReplay={voice.speakingId ? voice.stopPlayback : replay}
              replaying={!!voice.speakingId || !!voice.loadingSpeechId}
              draft={draft}
              setDraft={setDraft}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function ProgressBar({ value }: { value: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(withTiming(Math.max(0.04, Math.min(1, value)), { duration: 500 }));
  }, [value, v]);
  const s = useAnimatedStyle(() => ({ width: `${v.get() * 100}%` }));
  return (
    <View style={styles.progressTrack}>
      <Animated.View style={[styles.progressFill, s]} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, backgroundColor: colors.bg },
  header: { backgroundColor: 'rgba(18,6,15,0.82)', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md, paddingBottom: space.sm },
  headerCenter: { flex: 1, alignItems: 'center', gap: 2, marginHorizontal: space.sm },
  oppName: { fontFamily: fonts.display, fontSize: 18, lineHeight: 22, color: colors.text, marginTop: 4 },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  endBtn: { width: 44, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.pinkLine },
  progressTrack: { height: 2, backgroundColor: 'rgba(255,255,255,0.06)' },
  progressFill: { height: 2, backgroundColor: colors.pink, shadowColor: colors.pink, shadowOpacity: 0.9, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
  list: { padding: space.md, paddingBottom: space.lg },
  motion: { alignItems: 'center', gap: space.xs, paddingVertical: space.lg, paddingHorizontal: space.md, marginBottom: space.lg, borderRadius: radius.lg, backgroundColor: 'rgba(255,77,166,0.08)', borderWidth: 1, borderColor: colors.line },
  thinking: { flexDirection: 'row', gap: space.xs, alignItems: 'flex-start', marginBottom: space.md },
  thinkingBubble: { alignSelf: 'flex-start', paddingHorizontal: 18, paddingVertical: 14, borderRadius: radius.lg, borderTopLeftRadius: 6, backgroundColor: 'rgba(40,10,32,0.78)', borderWidth: 1, borderColor: colors.lineStrong },
  error: { flexDirection: 'row', alignItems: 'center', gap: space.xs, padding: space.sm, borderRadius: radius.md, backgroundColor: 'rgba(255,107,154,0.08)', borderWidth: 1, borderColor: 'rgba(255,107,154,0.25)' },
  retry: { backgroundColor: colors.pink, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill },
  bottom: { backgroundColor: 'rgba(18,6,15,0.9)', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
});
