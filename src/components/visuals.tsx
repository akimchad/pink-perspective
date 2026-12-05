import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Path, Polygon, RadialGradient, Stop, LinearGradient as SvgGradient } from 'react-native-svg';
import { OPPONENTS } from '@/lib/opponents';
import type { OpponentId } from '@/lib/types';
import { LOGO } from '@/theme/logo';
import { colors, fonts, glow, gradients } from '@/theme/tokens';
import { AppText } from './ui';

// ───────────────────────── Background ─────────────────────────
/**
 * Plum-black canvas with flowing magenta waves and a neon edge line, like the brand mockups.
 * `variant="hero"` makes the top wave taller for the home screen.
 */
export function GlowBackground({ variant = 'subtle' }: { variant?: 'hero' | 'subtle' }) {
  const drift = useSharedValue(0);
  useEffect(() => {
    drift.set(withRepeat(withTiming(1, { duration: 10000, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [drift]);
  const waveStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -12 + drift.get() * 24 }, { translateY: -6 + drift.get() * 12 }] }));
  const top = variant === 'hero' ? 330 : 210;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]} />
      <Animated.View style={[StyleSheet.absoluteFill, waveStyle, { left: -20, right: -20 }]}>
        <Svg width="100%" height="100%" viewBox="0 0 400 860" preserveAspectRatio="xMidYMin slice">
          <Defs>
            <SvgGradient id="wTop" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FF4DA6" stopOpacity="0.42" />
              <Stop offset="0.55" stopColor="#9E1263" stopOpacity="0.28" />
              <Stop offset="1" stopColor="#3B0A2A" stopOpacity="0.05" />
            </SvgGradient>
            <SvgGradient id="wTop2" x1="1" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#FFBAFF" stopOpacity="0.22" />
              <Stop offset="1" stopColor="#FF4DA6" stopOpacity="0" />
            </SvgGradient>
            <SvgGradient id="wBot" x1="0" y1="1" x2="1" y2="0">
              <Stop offset="0" stopColor="#C2187A" stopOpacity="0.32" />
              <Stop offset="1" stopColor="#3B0A2A" stopOpacity="0.02" />
            </SvgGradient>
            <SvgGradient id="edge" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#FF4DA6" stopOpacity="0" />
              <Stop offset="0.5" stopColor="#FFBAFF" stopOpacity="0.7" />
              <Stop offset="1" stopColor="#FF4DA6" stopOpacity="0.1" />
            </SvgGradient>
          </Defs>
          <Path d={`M0 0 H400 V${top - 40} C330 ${top + 10} 270 ${top - 120} 180 ${top - 80} C100 ${top - 46} 50 ${top + 40} 0 ${top} Z`} fill="url(#wTop)" />
          <Path d={`M120 0 H400 V${top - 120} C350 ${top - 70} 300 ${top - 190} 220 ${top - 170} C170 ${top - 158} 150 ${top - 230} 120 0 Z`} fill="url(#wTop2)" />
          <Path d={`M0 ${top} C50 ${top + 40} 100 ${top - 46} 180 ${top - 80} C270 ${top - 120} 330 ${top + 10} 400 ${top - 40}`} stroke="url(#edge)" strokeWidth="1.4" fill="none" />
          <Path d="M0 690 C90 640 170 740 270 700 C340 672 375 630 400 640 V860 H0 Z" fill="url(#wBot)" />
          <Path d="M0 690 C90 640 170 740 270 700 C340 672 375 630 400 640" stroke="url(#edge)" strokeWidth="1" strokeOpacity="0.5" fill="none" />
        </Svg>
      </Animated.View>
    </View>
  );
}

// ───────────────────────── Brand ─────────────────────────
/**
 * iOS/Android shadows follow the SVG's alpha; on web a box-shadow would draw a square,
 * so use a CSS drop-shadow that traces the letter instead.
 */
const logoGlow = (size: number): ViewStyle =>
  Platform.OS === 'web' ? { filter: `drop-shadow(0 0 ${Math.round(size / 8)}px rgba(255,77,166,0.75))` } : glow(colors.hot, size / 5, 0.7);

/** Bold italic "P" built like a question mark (open counter), hot-pink gradient + neon glow. */
export function LogoMark({ size = 96 }: { size?: number }) {
  return (
    <View style={[{ width: size, height: size }, logoGlow(size)]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <SvgGradient id="logoG" gradientUnits="userSpaceOnUse" x1="10" y1="0" x2="90" y2="100">
            <Stop offset="0" stopColor={LOGO.stops[0]} />
            <Stop offset="0.5" stopColor={LOGO.stops[1]} />
            <Stop offset="1" stopColor={LOGO.stops[2]} />
          </SvgGradient>
        </Defs>
        <G transform={LOGO.transform}>
          <Path d={LOGO.path} fill="url(#logoG)" />
        </G>
      </Svg>
    </View>
  );
}

/** "PINK PERSPECTIVE" heavy italic wordmark. */
export function Wordmark({ size = 34 }: { size?: number }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <AppText style={[styles.wordmark, { fontSize: size, lineHeight: size * 1.1 }]} color={colors.hot}>
        PINK
      </AppText>
      <AppText style={[styles.wordmark, { fontSize: size, lineHeight: size * 1.1 }]} color={colors.pink}>
        PERSPECTIVE
      </AppText>
    </View>
  );
}

/** Four-point sparkle used for AI moments. */
export function Sparkle({ size = 22, color = colors.pink }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 1 C13 8 16 11 23 12 C16 13 13 16 12 23 C11 16 8 13 1 12 C8 11 11 8 12 1 Z" fill={color} />
    </Svg>
  );
}

/** Sparkle inside a glowing circle (opponent header, results hero). */
export function SparkleOrb({ size = 56 }: { size?: number }) {
  return (
    <View style={[styles.orb, { width: size, height: size, borderRadius: size / 2 }, glow(colors.hot, size / 4, 0.6)]}>
      <Sparkle size={size * 0.45} />
    </View>
  );
}

// ───────────────────────── Avatars ─────────────────────────
/** Opponent portrait (Runware art) with a neon ring. */
export function Avatar({ id, size = 56, ring = true, pulse = false }: { id: OpponentId; size?: number; ring?: boolean; pulse?: boolean }) {
  const o = OPPONENTS[id];
  const p = useSharedValue(0);
  useEffect(() => {
    if (pulse) p.set(withRepeat(withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }), -1, false));
    else p.set(0);
  }, [pulse, p]);
  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulse ? 0.7 * (1 - p.get()) : 0, transform: [{ scale: 1 + p.get() * 0.35 }] }));
  const pad = ring ? 2.5 : 0;
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, borderWidth: 2, borderColor: colors.hot }, pulseStyle]} />
      <LinearGradient
        colors={ring ? [colors.pink, colors.hot, colors.magenta] : ['transparent', 'transparent']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[{ width: size, height: size, borderRadius: size / 2, padding: pad }, ring && glow(colors.hot, size / 6, 0.45)]}>
        <Image source={o.avatar} style={{ flex: 1, borderRadius: size / 2, backgroundColor: colors.surfaceSolid }} contentFit="cover" transition={200} accessibilityLabel={o.name} />
      </LinearGradient>
    </View>
  );
}

// ───────────────────────── Motion ─────────────────────────
/** Three bouncing dots while the opponent thinks. */
export function TypingDots({ color = colors.pink }: { color?: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6, paddingVertical: 6 }}>
      {[0, 1, 2].map((i) => (
        <Dot key={i} delay={i * 150} color={color} />
      ))}
    </View>
  );
}

function Dot({ delay, color }: { delay: number; color: string }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 320 }), withTiming(0, { duration: 320 })), -1, false)));
  }, [delay, v]);
  const s = useAnimatedStyle(() => ({ opacity: 0.35 + v.get() * 0.65, transform: [{ translateY: -4 * v.get() }] }));
  return <Animated.View style={[{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }, s]} />;
}

/** Animated count-up number for scores. */
export function useCountUp(target: number, duration = 1200, delay = 200) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(withDelay(delay, withTiming(target, { duration, easing: Easing.out(Easing.cubic) })));
  }, [target, duration, delay, v]);
  return v;
}

const ACircle = Animated.createAnimatedComponent(Circle);

/** Animated score ring (0-100). */
export function ScoreRing({ value, size = 180, stroke = 12, label = 'score' }: { value: number; size?: number; stroke?: number; label?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withDelay(250, withTiming(Math.max(0, Math.min(100, value)) / 100, { duration: 1400, easing: Easing.out(Easing.cubic) })));
  }, [value, progress]);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - progress.get()) }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={`${label} ${value} out of 100`}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <SvgGradient id="ring" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.pink} />
            <Stop offset="1" stopColor={colors.hot} />
          </SvgGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.07)" strokeWidth={stroke} fill="none" />
        <ACircle cx={size / 2} cy={size / 2} r={r} stroke="url(#ring)" strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={`${c} ${c}`} animatedProps={animatedProps} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </Svg>
      <AppText style={{ fontFamily: fonts.brand, fontSize: size * 0.3, lineHeight: size * 0.36 }}>{value}</AppText>
      <AppText variant="label" color={colors.textMuted}>
        {label}
      </AppText>
    </View>
  );
}

/** Gradient bar for a score. */
export function MeterBar({ value, max = 10, delay = 0, style, height = 8 }: { value: number; max?: number; delay?: number; style?: StyleProp<ViewStyle>; height?: number }) {
  const w = useSharedValue(0);
  useEffect(() => {
    w.set(withDelay(delay, withTiming(Math.max(0, Math.min(1, value / max)), { duration: 900, easing: Easing.out(Easing.cubic) })));
  }, [value, max, delay, w]);
  const s = useAnimatedStyle(() => ({ width: `${w.get() * 100}%` }));
  return (
    <View style={[{ height, borderRadius: height / 2, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden' }, style]}>
      <Animated.View style={[{ height: '100%', borderRadius: height / 2, overflow: 'hidden' }, s]}>
        <LinearGradient colors={[...gradients.bar]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

// ───────────────────────── Celebration ─────────────────────────
const CONFETTI_COLORS = [colors.pink, colors.hot, '#FF8FD0', colors.magenta, '#FFD6FF'];

/** Pink confetti burst for the results screen. */
export function Confetti({ count = 26, width = 393, height = 320 }: { count?: number; width?: number; height?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        key: i,
        x: (i * 97) % width,
        y: ((i * 53) % (height * 0.7)) + 10,
        rot: (i * 47) % 180,
        w: 4 + (i % 3) * 2,
        h: 10 + (i % 4) * 4,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length]!,
        delay: (i % 8) * 60,
      })),
    [count, width, height],
  );
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { height }]}>
      {pieces.map(({ key, ...p }) => (
        <ConfettiPiece key={key} {...p} />
      ))}
    </View>
  );
}

function ConfettiPiece({ x, y, rot, w, h, color, delay }: { x: number; y: number; rot: number; w: number; h: number; color: string; delay: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(withDelay(delay, withTiming(1, { duration: 900, easing: Easing.out(Easing.back(1.4)) })));
  }, [delay, v]);
  const s = useAnimatedStyle(() => ({
    opacity: v.get(),
    transform: [{ translateY: (1 - v.get()) * -40 }, { rotate: `${rot + v.get() * 40}deg` }, { scale: 0.6 + v.get() * 0.4 }],
  }));
  return <Animated.View style={[{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 2, backgroundColor: color }, s]} />;
}

// ───────────────────────── Badges & charts ─────────────────────────
/** Hexagon achievement badge. */
export function HexBadge({ size = 84, unlocked, children }: { size?: number; unlocked: boolean; children: React.ReactNode }) {
  const pts = [
    [50, 3],
    [92, 27],
    [92, 73],
    [50, 97],
    [8, 73],
    [8, 27],
  ]
    .map((p) => p.join(','))
    .join(' ');
  return (
    <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, unlocked && glow(colors.hot, 14, 0.5)]}>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Defs>
          <SvgGradient id="hexStroke" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.pink} />
            <Stop offset="1" stopColor={colors.hot} />
          </SvgGradient>
          <RadialGradient id="hexFill" cx="50%" cy="40%" r="60%">
            <Stop offset="0" stopColor="#FF4DA6" stopOpacity={unlocked ? 0.35 : 0.08} />
            <Stop offset="1" stopColor="#2A0820" stopOpacity="0.9" />
          </RadialGradient>
        </Defs>
        <Polygon points={pts} fill="url(#hexFill)" stroke={unlocked ? 'url(#hexStroke)' : 'rgba(255,110,190,0.25)'} strokeWidth={3} />
      </Svg>
      <View style={{ opacity: unlocked ? 1 : 0.35 }}>{children}</View>
    </View>
  );
}

/** Small area sparkline for score history. */
export function Sparkline({ values, width = 150, height = 70 }: { values: number[]; width?: number; height?: number }) {
  const data = values.length >= 2 ? values : values.length === 1 ? [values[0]! * 0.8, values[0]!] : [40, 55, 50, 68, 62, 80];
  const min = Math.min(...data) - 5;
  const max = Math.max(...data) + 5;
  const pts = data.map((v, i) => [(i / (data.length - 1)) * width, height - ((v - min) / (max - min || 1)) * (height - 6) - 3] as const);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = `${line} L${width} ${height} L0 ${height} Z`;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <SvgGradient id="spark" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FF4DA6" stopOpacity="0.55" />
          <Stop offset="1" stopColor="#FF4DA6" stopOpacity="0" />
        </SvgGradient>
      </Defs>
      <Path d={area} fill="url(#spark)" />
      <Path d={line} stroke={colors.pink} strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  wordmark: { fontFamily: fonts.brandBlack, letterSpacing: 0.5, textAlign: 'center', textShadowColor: 'rgba(255,77,166,0.6)', textShadowRadius: 18 },
  orb: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,77,166,0.18)', borderWidth: 1.5, borderColor: colors.lineStrong },
});
