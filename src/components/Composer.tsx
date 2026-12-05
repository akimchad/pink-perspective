import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { colors, fonts, glow, gradients, radius, space } from '@/theme/tokens';
import { AppText, Tappable } from './ui';

function fmt(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Big glowing gradient mic, the centrepiece of the voice bar. */
function MicButton({ onPress, disabled, recording, busy, label }: { onPress: () => void; disabled?: boolean; recording?: boolean; busy?: boolean; label: string }) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (recording) pulse.set(withRepeat(withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }), -1, false));
    else {
      cancelAnimation(pulse);
      pulse.set(0);
    }
  }, [recording, pulse]);
  const ring = useAnimatedStyle(() => ({ opacity: recording ? 0.7 * (1 - pulse.get()) : 0, transform: [{ scale: 1 + pulse.get() * 0.55 }] }));

  return (
    <View style={styles.micWrap}>
      <Animated.View pointerEvents="none" style={[styles.micRing, ring]} />
      <View pointerEvents="none" style={[styles.micHalo, disabled && { opacity: 0.3 }]} />
      <Tappable onPress={onPress} disabled={disabled} accessibilityLabel={label} hapticStyle="press" scaleTo={0.92} style={[styles.mic, !disabled && glow(colors.hot, 24, 0.75)]}>
        <LinearGradient colors={[...gradients.primary]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={styles.micFill}>
          {busy ? <ActivityIndicator color={colors.onPink} /> : <Ionicons name={recording ? 'arrow-up' : 'mic'} size={34} color={colors.onPink} />}
        </LinearGradient>
      </Tappable>
    </View>
  );
}

/**
 * Bottom input. Voice-first (waveform replay · glowing mic · keyboard toggle) or keyboard
 * (text field + send). The chosen mode is persisted by the parent.
 */
export function Composer({
  disabled,
  keyboardMode,
  setKeyboardMode,
  isRecording,
  durationMs,
  transcribing,
  onSend,
  onMicStart,
  onMicStop,
  onMicCancel,
  onReplay,
  replaying,
  draft,
  setDraft,
}: {
  disabled: boolean;
  keyboardMode: boolean;
  setKeyboardMode: (v: boolean) => void;
  isRecording: boolean;
  durationMs: number;
  transcribing: boolean;
  onSend: (text: string) => void;
  onMicStart: () => void;
  onMicStop: () => void;
  onMicCancel: () => void;
  /** Replay the opponent's last reply aloud. */
  onReplay?: () => void;
  replaying?: boolean;
  draft: string;
  setDraft: (s: string) => void;
}) {
  const canSend = draft.trim().length > 0 && !disabled;
  const live = isRecording || transcribing;

  if (keyboardMode && !live) {
    return (
      <View style={styles.bar}>
        <Tappable onPress={() => setKeyboardMode(false)} accessibilityLabel="Switch to voice" style={styles.side} hitSlop={6}>
          <Ionicons name="mic" size={20} color={colors.pink} />
        </Tappable>
        <View style={styles.inputWrap}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={disabled ? 'Opponent is thinking…' : 'Make your argument…'}
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            multiline
            maxLength={1200}
            editable={!disabled}
            selectionColor={colors.pink}
            accessibilityLabel="Your argument"
          />
        </View>
        <Tappable onPress={() => canSend && onSend(draft.trim())} disabled={!canSend} hapticStyle="press" accessibilityLabel="Send argument" style={[styles.send, canSend && glow(colors.hot, 12, 0.6)]}>
          <LinearGradient colors={[...gradients.primary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.sendFill}>
            <Ionicons name="arrow-up" size={22} color={colors.onPink} />
          </LinearGradient>
        </Tappable>
      </View>
    );
  }

  const hint = transcribing ? 'Transcribing…' : isRecording ? `${fmt(durationMs)} · tap to send` : disabled ? 'Wait for your turn' : draft ? 'Tap to add more' : 'Tap to speak';

  return (
    <View style={styles.voiceBar}>
      {live ? (
        <Tappable onPress={onMicCancel} disabled={transcribing} accessibilityLabel="Cancel recording" style={styles.side}>
          <Ionicons name="close" size={24} color={colors.textDim} />
        </Tappable>
      ) : (
        <Tappable onPress={onReplay} disabled={!onReplay} accessibilityLabel={replaying ? 'Stop audio' : 'Replay last reply'} style={[styles.side, replaying && styles.sideActive]}>
          <MaterialCommunityIcons name={replaying ? 'stop' : 'waveform'} size={24} color={replaying ? colors.pink : colors.textDim} />
        </Tappable>
      )}

      <View style={{ alignItems: 'center', gap: 6 }}>
        <MicButton
          onPress={isRecording ? onMicStop : onMicStart}
          disabled={transcribing || (!isRecording && disabled)}
          recording={isRecording}
          busy={transcribing}
          label={isRecording ? 'Stop and send recording' : 'Start speaking'}
        />
        <AppText variant="small" color={isRecording ? colors.pink : colors.textMuted} style={{ fontFamily: fonts.bodyMedium }}>
          {hint}
        </AppText>
      </View>

      {draft && !live ? (
        <Tappable onPress={() => canSend && onSend(draft.trim())} disabled={!canSend} accessibilityLabel="Send dictated argument" style={[styles.side, styles.sideActive]}>
          <Ionicons name="arrow-up" size={22} color={colors.pink} />
        </Tappable>
      ) : (
        <Tappable onPress={() => setKeyboardMode(true)} disabled={live} accessibilityLabel="Type instead" style={styles.side}>
          <MaterialCommunityIcons name="keyboard-outline" size={24} color={colors.textDim} />
        </Tappable>
      )}
    </View>
  );
}

const MIC = 78;
const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'flex-end', gap: space.xs, paddingHorizontal: space.md, paddingTop: space.sm },
  inputWrap: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.lineStrong, paddingHorizontal: space.md, minHeight: 48, justifyContent: 'center' },
  input: { color: colors.text, fontFamily: fonts.body, fontSize: 16, lineHeight: 21, paddingTop: 13, paddingBottom: 13, maxHeight: 120 },
  send: { width: 48, height: 48, borderRadius: 24 },
  sendFill: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  voiceBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.xl, paddingTop: space.md },
  side: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  sideActive: { borderColor: colors.pinkLine, backgroundColor: colors.pinkSoft },
  micWrap: { width: MIC + 24, height: MIC + 24, alignItems: 'center', justifyContent: 'center' },
  micHalo: { position: 'absolute', width: MIC + 24, height: MIC + 24, borderRadius: (MIC + 24) / 2, backgroundColor: 'rgba(255,77,166,0.12)', borderWidth: 1, borderColor: 'rgba(255,110,190,0.25)' },
  micRing: { position: 'absolute', width: MIC, height: MIC, borderRadius: MIC / 2, borderWidth: 2, borderColor: colors.pink },
  mic: { width: MIC, height: MIC, borderRadius: MIC / 2 },
  micFill: { width: MIC, height: MIC, borderRadius: MIC / 2, alignItems: 'center', justifyContent: 'center' },
});
