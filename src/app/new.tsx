import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Tappable } from '@/components/ui';
import { GlowBackground } from '@/components/visuals';
import { CATEGORIES } from '@/lib/categories';
import { OPPONENT_LIST } from '@/lib/opponents';
import { colors, glow, radius, space } from '@/theme/tokens';

/** Step 1: choose a category (or let fate decide). */
export default function CategoryScreen() {
  const { minutes } = useLocalSearchParams<{ minutes?: string }>();
  const insets = useSafeAreaInsets();

  const go = (category: string) => router.push({ pathname: '/setup', params: { category, minutes: minutes ?? '' } });

  // Randomness lives in the tap handler (never during render).
  const surprise = () => {
    const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)]!;
    router.push({
      pathname: '/setup',
      params: { category: pick(CATEGORIES).id, minutes: minutes ?? '', surprise: '1', side: pick(['pro', 'con'] as const), opponent: pick(OPPONENT_LIST).id },
    });
  };

  return (
    <View style={{ flex: 1 }}>
      <GlowBackground />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]} showsVerticalScrollIndicator={false}>
        <View style={styles.grid}>
          {CATEGORIES.map((c, i) => (
            <Animated.View key={c.id} entering={FadeInDown.delay(i * 60).duration(400)} style={styles.cell}>
              <Tappable onPress={() => go(c.id)} accessibilityLabel={`${c.label}: ${c.sample}`} hapticStyle="select" style={styles.card}>
                <View style={styles.iconWrap}>
                  <MaterialCommunityIcons name={c.icon as never} size={40} color={colors.pink} />
                </View>
                <AppText variant="h3" style={{ textAlign: 'center' }}>
                  {c.label}
                </AppText>
                <AppText variant="small" color={colors.textDim} style={{ textAlign: 'center' }} numberOfLines={2}>
                  {c.sample}
                </AppText>
              </Tappable>
            </Animated.View>
          ))}
        </View>

        <Animated.View entering={FadeInDown.delay(420).duration(400)}>
          <Tappable
            onPress={surprise}
            accessibilityLabel="Surprise me with a random debate"
            hapticStyle="press"
            style={styles.surprise}>
            <Ionicons name="cube-outline" size={20} color={colors.pink} />
            <AppText variant="bodyStrong">Surprise Me</AppText>
          </Tappable>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.md },
  cell: { width: '48%' },
  card: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: space.lg,
    paddingHorizontal: space.sm,
    minHeight: 168,
    justifyContent: 'center',
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,77,166,0.10)',
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    ...glow(colors.hot, 10, 0.2),
  },
  iconWrap: { marginBottom: 4, ...glow(colors.hot, 10, 0.6) },
  surprise: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,77,166,0.10)',
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
  },
});
