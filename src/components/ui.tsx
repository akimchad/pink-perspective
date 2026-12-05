import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { haptic } from '@/lib/haptics';
import { colors, fonts, glow, gradients, radius, space, type as typeScale } from '@/theme/tokens';

export type IconName = ComponentProps<typeof Ionicons>['name'];

// ───────────────────────── Text ─────────────────────────
type Variant = keyof typeof typeScale;
export function AppText({
  variant = 'body',
  color = colors.text,
  style,
  ...rest
}: TextProps & { variant?: Variant; color?: string; style?: StyleProp<TextStyle> }) {
  return <Text {...rest} maxFontSizeMultiplier={1.4} style={[typeScale[variant], { color }, style]} />;
}

// ───────────────────────── Pressable with spring scale ─────────────────────────
const APressable = Animated.createAnimatedComponent(Pressable);
export function Tappable({
  children,
  onPress,
  disabled,
  style,
  scaleTo = 0.97,
  hapticStyle = 'tap',
  accessibilityLabel,
  hitSlop,
}: {
  children: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  hapticStyle?: 'tap' | 'press' | 'select' | 'none';
  accessibilityLabel?: string;
  hitSlop?: number;
}) {
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <APressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      hitSlop={hitSlop}
      disabled={disabled}
      onPressIn={() => {
        scale.set(withSpring(scaleTo, { damping: 18, stiffness: 400 }));
      }}
      onPressOut={() => {
        scale.set(withSpring(1, { damping: 14, stiffness: 300 }));
      }}
      onPress={() => {
        if (hapticStyle !== 'none') haptic[hapticStyle]();
        onPress?.();
      }}
      style={[style, anim, disabled && { opacity: 0.45 }]}>
      {children}
    </APressable>
  );
}

// ───────────────────────── Buttons ─────────────────────────
export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  style,
  size = 'lg',
  chevron,
  caps,
}: {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  size?: 'lg' | 'md';
  /** Trailing chevron, like the home screen CTAs. */
  chevron?: boolean;
  /** Uppercase, tracked label. */
  caps?: boolean;
}) {
  const isPrimary = variant === 'primary';
  const fg = isPrimary ? colors.onPink : variant === 'danger' ? colors.danger : variant === 'ghost' ? colors.pink : colors.text;
  const height = size === 'lg' ? 58 : 46;
  const inner = (
    <View style={[styles.btnInner, { height }, chevron && { justifyContent: 'space-between' }]}>
      {loading ? (
        <ActivityIndicator color={fg} style={{ flex: 1 }} />
      ) : (
        <>
          <View style={styles.btnLead}>
            {icon && <Ionicons name={icon} size={size === 'lg' ? 20 : 17} color={fg} />}
            <Text style={[styles.btnLabel, { color: fg, fontSize: size === 'lg' ? 16 : 15 }, caps && styles.btnCaps]} numberOfLines={1}>
              {label}
            </Text>
          </View>
          {chevron && <Ionicons name="chevron-forward" size={18} color={fg} />}
        </>
      )}
    </View>
  );
  return (
    <Tappable
      onPress={onPress}
      disabled={disabled || loading}
      hapticStyle="press"
      accessibilityLabel={label}
      style={[
        styles.btn,
        isPrimary && glow(colors.hot, 18, 0.55),
        variant === 'secondary' && styles.btnSecondary,
        variant === 'danger' && styles.btnDanger,
        variant === 'ghost' && styles.btnGhost,
        style,
      ]}>
      {isPrimary ? (
        <LinearGradient colors={[...gradients.primary]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnGradient}>
          {inner}
        </LinearGradient>
      ) : (
        inner
      )}
    </Tappable>
  );
}

export function IconButton({ icon, onPress, label, active, size = 44 }: { icon: IconName; onPress?: () => void; label: string; active?: boolean; size?: number }) {
  return (
    <Tappable
      onPress={onPress}
      accessibilityLabel={label}
      hitSlop={8}
      style={[
        styles.iconBtn,
        { width: size, height: size, borderRadius: size / 2 },
        active && { backgroundColor: colors.pinkSoft, borderColor: colors.pinkLine },
      ]}>
      <Ionicons name={icon} size={size * 0.45} color={active ? colors.pink : colors.text} />
    </Tappable>
  );
}

// ───────────────────────── Surfaces ─────────────────────────
export function Card({ children, style, highlight }: { children: ReactNode; style?: StyleProp<ViewStyle>; highlight?: boolean }) {
  return <View style={[styles.card, highlight && styles.cardHighlight, style]}>{children}</View>;
}

export function SectionLabel({ children, right }: { children: string; right?: ReactNode }) {
  return (
    <View style={styles.sectionRow}>
      <AppText variant="label" color={colors.textMuted}>
        {children}
      </AppText>
      {right}
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  icon,
  style,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Tappable onPress={onPress} hapticStyle="select" accessibilityLabel={label} style={[styles.chip, selected && styles.chipSelected, style]}>
      {icon && <Ionicons name={icon} size={14} color={selected ? colors.onPink : colors.textDim} />}
      <Text style={[styles.chipLabel, { color: selected ? colors.onPink : colors.textDim }]}>{label}</Text>
    </Tappable>
  );
}

export function Badge({ label, tone = 'pink', icon }: { label: string; tone?: 'pink' | 'neutral' | 'warning' | 'success' | 'danger'; icon?: IconName }) {
  const map = {
    pink: [colors.pinkSoft, colors.pink],
    neutral: ['rgba(255,255,255,0.06)', colors.textDim],
    warning: ['rgba(255,211,138,0.12)', colors.warning],
    success: ['rgba(124,255,184,0.12)', colors.success],
    danger: ['rgba(255,107,154,0.12)', colors.danger],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      {icon && <Ionicons name={icon} size={11} color={fg} />}
      <Text style={[styles.badgeLabel, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function ToggleRow({
  icon,
  title,
  subtitle,
  value,
  onValueChange,
  disabled,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <View style={[styles.toggleRow, disabled && { opacity: 0.5 }]}>
      <View style={[styles.toggleIcon, value && { backgroundColor: colors.pinkSoft }]}>
        <Ionicons name={icon} size={18} color={value ? colors.pink : colors.textDim} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="bodyStrong">{title}</AppText>
        {subtitle ? (
          <AppText variant="small" color={colors.textMuted}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={(v) => {
          haptic.select();
          onValueChange(v);
        }}
        trackColor={{ false: colors.surfaceHigh, true: colors.pink }}
        thumbColor="#FFFFFF"
        ios_backgroundColor={colors.surfaceHigh}
        accessibilityLabel={title}
      />
    </View>
  );
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginVertical: space.sm }} />;
}

export function Banner({ icon, title, body, tone = 'warning', action }: { icon: IconName; title: string; body?: string; tone?: 'warning' | 'pink' | 'danger'; action?: ReactNode }) {
  const fg = tone === 'warning' ? colors.warning : tone === 'danger' ? colors.danger : colors.pink;
  return (
    <View style={[styles.banner, { borderColor: fg + '40', backgroundColor: fg + '12' }]}>
      <Ionicons name={icon} size={18} color={fg} style={{ marginTop: 2 }} />
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="bodyStrong" color={fg}>
          {title}
        </AppText>
        {body ? (
          <AppText variant="small" color={colors.textDim}>
            {body}
          </AppText>
        ) : null}
        {action}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { borderRadius: radius.pill, overflow: 'visible' },
  btnGradient: { borderRadius: radius.pill },
  btnInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs, paddingHorizontal: space.xl },
  btnLead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1 },
  btnLabel: { fontFamily: fonts.bodySemi, letterSpacing: 0.1 },
  btnCaps: { textTransform: 'uppercase', letterSpacing: 1.2, fontFamily: fonts.bodySemi },
  btnSecondary: { backgroundColor: 'rgba(255,77,166,0.06)', borderWidth: 1.5, borderColor: colors.lineStrong },
  btnGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.pinkLine },
  btnDanger: { backgroundColor: 'rgba(255,107,154,0.08)', borderWidth: 1, borderColor: 'rgba(255,107,154,0.3)' },
  iconBtn: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: colors.line },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: space.md },
  cardHighlight: { borderColor: colors.lineStrong, backgroundColor: 'rgba(255,77,166,0.12)' },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipSelected: { backgroundColor: colors.pink, borderColor: colors.pink },
  chipLabel: { fontFamily: fonts.bodySemi, fontSize: 14 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, alignSelf: 'flex-start' },
  badgeLabel: { fontFamily: fonts.bodySemi, fontSize: 11, letterSpacing: 0.3 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.xs },
  toggleIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.05)' },
  banner: { flexDirection: 'row', gap: space.sm, padding: space.md, borderRadius: radius.md, borderWidth: 1 },
});
