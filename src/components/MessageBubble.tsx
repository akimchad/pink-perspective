import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { OPPONENTS } from '@/lib/opponents';
import type { Message, OpponentId, Source } from '@/lib/types';
import { colors, fonts, glow, gradients, radius, space } from '@/theme/tokens';
import { AppText, Badge, Tappable } from './ui';
import { Avatar } from './visuals';

function openSource(url: string) {
  WebBrowser.openBrowserAsync(url, {
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
    controlsColor: colors.pink,
    toolbarColor: colors.bg,
  }).catch(() => {});
}

/** Renders text with [n] citations highlighted in pink. */
function CitedText({ text, color, cite }: { text: string; color: string; cite?: string }) {
  const parts = text.split(/(\[\d+\])/g);
  return (
    <Text style={[styles.text, { color }]} maxFontSizeMultiplier={1.4} selectable>
      {parts.map((p, i) =>
        /^\[\d+\]$/.test(p) ? (
          <Text key={i} style={[styles.cite, cite ? { color: cite, textDecorationLine: 'underline' } : null]}>
            {p}
          </Text>
        ) : (
          p
        ),
      )}
    </Text>
  );
}

export function SourceCard({ s }: { s: Source }) {
  return (
    <Tappable onPress={() => openSource(s.url)} accessibilityLabel={`Open source ${s.n}: ${s.title}`} style={styles.source}>
      <View style={styles.sourceNum}>
        <Text style={styles.sourceNumText}>{s.n}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="small" numberOfLines={2} style={{ color: colors.text }}>
          {s.title}
        </AppText>
        <AppText variant="small" color={colors.textMuted} numberOfLines={1}>
          {s.domain}
        </AppText>
      </View>
      <Ionicons name="open-outline" size={16} color={colors.pink} />
    </Tappable>
  );
}

export const MessageBubble = memo(function MessageBubble({
  message,
  opponentId,
  onSpeak,
  speaking,
}: {
  message: Message;
  opponentId: OpponentId;
  onSpeak?: (m: Message) => void;
  speaking?: boolean;
}) {
  const mine = message.role === 'user';
  const o = OPPONENTS[opponentId];
  return (
    <Animated.View entering={FadeInDown.duration(320).springify().damping(18)} style={[styles.row, mine && styles.rowMine]}>
      {!mine && <Avatar id={opponentId} size={34} ring={false} />}
      <View style={[styles.col, mine && { alignItems: 'flex-end' }]}>
        {!mine && (
          <View style={styles.meta}>
            <AppText variant="small" color={colors.textDim} style={{ fontFamily: fonts.bodySemi }}>
              {o.short}
            </AppText>
            {message.provider === 'demo' && <Badge label="DEMO" tone="warning" />}
            {message.failover && <Badge label="FAILOVER" tone="neutral" icon="swap-horizontal" />}
          </View>
        )}
        {mine ? (
          <View style={[styles.mineShadow, glow(colors.hot, 14, 0.45)]}>
            <LinearGradient colors={[...gradients.bubble]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.bubble, styles.mine]}>
              <CitedText text={message.content} color="#FFFFFF" cite="#FFFFFF" />
              {message.viaVoice && (
                <View style={styles.voiceTag}>
                  <Ionicons name="mic" size={11} color="#FFFFFF" />
                  <Text style={styles.voiceTagText}>voice</Text>
                </View>
              )}
            </LinearGradient>
          </View>
        ) : (
          <View style={[styles.bubble, styles.theirs]}>
            <CitedText text={message.content} color={colors.text} />
          </View>
        )}
        {!mine && (message.sources?.length ?? 0) > 0 && (
          <View style={styles.sources}>
            <AppText variant="label" color={colors.textMuted}>
              Sources · Context.dev
            </AppText>
            {message.sources!.map((s) => (
              <SourceCard key={s.url} s={s} />
            ))}
          </View>
        )}
        {!mine && message.evidenceStatus === 'unavailable' && (
          <AppText variant="small" color={colors.textMuted} style={{ marginTop: 4 }}>
            Research unavailable this turn — argued from reasoning.
          </AppText>
        )}
        {!mine && onSpeak && (
          <Tappable onPress={() => onSpeak(message)} accessibilityLabel={speaking ? 'Stop audio' : 'Play reply aloud'} style={styles.speak} hitSlop={8}>
            <Ionicons name={speaking ? 'stop-circle' : 'volume-high-outline'} size={16} color={colors.pink} />
            <AppText variant="small" color={colors.pink}>
              {speaking ? 'Stop' : 'Listen'}
            </AppText>
          </Tappable>
        )}
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.xs, alignItems: 'flex-start', marginBottom: space.md, paddingRight: 32 },
  rowMine: { justifyContent: 'flex-end', paddingRight: 0, paddingLeft: 48 },
  col: { flexShrink: 1, gap: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 2 },
  bubble: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: radius.lg },
  mineShadow: { borderRadius: radius.lg, borderBottomRightRadius: 6 },
  mine: { borderBottomRightRadius: 6 },
  theirs: { backgroundColor: 'rgba(40,10,32,0.78)', borderWidth: 1, borderColor: colors.lineStrong, borderTopLeftRadius: 6 },
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  cite: { fontFamily: fonts.bodySemi, color: colors.pink, fontSize: 13 },
  voiceTag: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 4, opacity: 0.7, alignSelf: 'flex-end' },
  voiceTagText: { fontFamily: fonts.bodyMedium, fontSize: 11, color: '#FFFFFF' },
  sources: { gap: 6, marginTop: 4 },
  source: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.sm,
    borderRadius: radius.md,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  sourceNum: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.pinkSoft, alignItems: 'center', justifyContent: 'center' },
  sourceNumText: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.pink },
  speak: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingVertical: 4, paddingHorizontal: 2 },
});
