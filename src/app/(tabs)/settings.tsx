import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Button, Card, Chip, Divider, SectionLabel, Tappable, ToggleRow } from '@/components/ui';
import { GlowBackground, LogoMark } from '@/components/visuals';
import { useHealth } from '@/hooks/useHealth';
import { API_BASE_URL, api } from '@/lib/api';
import { DURATIONS } from '@/lib/durations';
import type { ProviderPreference } from '@/lib/types';
import { useAppStore } from '@/store/useAppStore';
import { colors, fonts, radius, space } from '@/theme/tokens';

const PROVIDERS: { id: ProviderPreference; label: string; desc: string }[] = [
  { id: 'auto', label: 'Auto', desc: 'Server primary (OpenAI) with automatic failover' },
  { id: 'openai', label: 'OpenAI', desc: 'Official OpenAI API' },
  { id: 'trustedrouter', label: 'TrustedRouter', desc: 'NYTE TrustedRouter: pick any model below' },
];

function StatusRow({ label, state, detail }: { label: string; state: 'on' | 'off' | 'partial' | 'loading'; detail: string }) {
  const color = state === 'on' ? colors.success : state === 'partial' ? colors.warning : state === 'loading' ? colors.textMuted : colors.textMuted;
  return (
    <View style={styles.statusRow}>
      {state === 'loading' ? <ActivityIndicator size="small" color={colors.textMuted} /> : <View style={[styles.dot, { backgroundColor: color }]} />}
      <AppText variant="bodyStrong" style={{ width: 112 }} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </AppText>
      <AppText variant="small" color={colors.textDim} style={{ flex: 1 }}>
        {detail}
      </AppText>
    </View>
  );
}

export default function SettingsScreen() {
  const settings = useAppStore((s) => s.settings);
  const update = useAppStore((s) => s.updateSettings);
  const clearAll = useAppStore((s) => s.clearAll);
  const { health, error, loading, refresh } = useHealth();
  const [models, setModels] = useState<{ id: string; label: string }[]>([]);

  useEffect(() => {
    if (settings.provider === 'trustedrouter' && !models.length) {
      api
        .models()
        .then((r) => setModels(r.trustedrouter))
        .catch(() => setModels([{ id: 'trustedrouter/auto', label: 'Auto (failover)' }]));
    }
  }, [settings.provider, models.length]);

  const st = (b: boolean | undefined) => (loading ? 'loading' : b ? 'on' : 'off');

  return (
    <View style={{ flex: 1 }}>
      <GlowBackground />
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic" showsVerticalScrollIndicator={false}>
          <AppText variant="title">Settings</AppText>

          <Card highlight style={styles.profile}>
            <LogoMark size={44} />
            <View style={{ flex: 1 }}>
              <AppText variant="label" color={colors.textMuted}>
                Your name
              </AppText>
              <TextInput
                value={settings.profileName}
                onChangeText={(t) => update({ profileName: t.slice(0, 24) })}
                placeholder="Debater"
                placeholderTextColor={colors.textMuted}
                style={styles.nameInput}
                selectionColor={colors.pink}
                returnKeyType="done"
                autoCorrect={false}
                accessibilityLabel="Your name"
              />
            </View>
            <Ionicons name="pencil" size={16} color={colors.pink} />
          </Card>

          <View>
            <SectionLabel
              right={
                <Tappable onPress={refresh} hitSlop={10} accessibilityLabel="Refresh status" style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                  <Ionicons name="refresh" size={14} color={colors.pink} />
                  <AppText variant="small" color={colors.pink}>
                    Refresh
                  </AppText>
                </Tappable>
              }>
              Integrations
            </SectionLabel>
            <Card style={{ gap: 2 }}>
              <StatusRow label="Server" state={loading ? 'loading' : error ? 'off' : 'on'} detail={error ? 'Unreachable' : health?.demoMode ? 'Online · demo mode (no AI key)' : 'Online'} />
              <StatusRow label="OpenAI" state={st(health?.providers.openai.configured)} detail={health?.providers.openai.configured ? `Configured${health.primary === 'openai' ? ' · primary' : ''}` : 'Not set · needs server key'} />
              <StatusRow label="TrustedRouter" state={st(health?.providers.trustedrouter.configured)} detail={health?.providers.trustedrouter.configured ? 'Configured · failover ready' : 'Not set · needs server key'} />
              <StatusRow
                label="Context.dev"
                state={loading ? 'loading' : health?.evidence.enabled ? (health.evidence.keyed ? 'on' : 'partial') : 'off'}
                detail={health?.evidence.enabled ? (health.evidence.keyed ? 'Evidence Mode · keyed' : 'Evidence Mode · keyless basic search') : 'Off'}
              />
              <StatusRow label="Voice" state={st(health?.voice.available)} detail={health?.voice.available ? 'OpenAI speech in/out' : 'Needs OpenAI key on server'} />
              <Divider />
              <AppText variant="small" color={colors.textMuted} selectable>
                API: {API_BASE_URL}
              </AppText>
            </Card>
          </View>

          <View>
            <SectionLabel>AI provider</SectionLabel>
            <Card style={{ gap: space.sm }}>
              {PROVIDERS.map((p) => {
                const sel = settings.provider === p.id;
                return (
                  <Tappable key={p.id} hapticStyle="select" onPress={() => update({ provider: p.id })} style={[styles.provider, sel && styles.providerSel]} accessibilityLabel={p.label}>
                    <Ionicons name={sel ? 'radio-button-on' : 'radio-button-off'} size={20} color={sel ? colors.pink : colors.textMuted} />
                    <View style={{ flex: 1 }}>
                      <AppText variant="bodyStrong" color={sel ? colors.pink : colors.text}>
                        {p.label}
                      </AppText>
                      <AppText variant="small" color={colors.textMuted}>
                        {p.desc}
                      </AppText>
                    </View>
                  </Tappable>
                );
              })}
              {settings.provider === 'trustedrouter' && (
                <View style={{ gap: space.xs }}>
                  <AppText variant="label" color={colors.textMuted}>
                    TrustedRouter model
                  </AppText>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {(models.length ? models : [{ id: settings.trustedRouterModel, label: settings.trustedRouterModel }]).map((m) => (
                      <Chip key={m.id} label={m.label} selected={settings.trustedRouterModel === m.id} onPress={() => update({ trustedRouterModel: m.id })} />
                    ))}
                  </View>
                </View>
              )}
              <AppText variant="small" color={colors.textMuted}>
                Switching providers keeps all your debates: history is stored on this phone in a provider-neutral format.
              </AppText>
            </Card>
          </View>

          <View>
            <SectionLabel>Experience</SectionLabel>
            <Card style={{ gap: 4 }}>
              <ToggleRow icon="library-outline" title="Evidence Mode by default" value={settings.evidenceDefault} onValueChange={(v) => update({ evidenceDefault: v })} />
              <ToggleRow icon="volume-high-outline" title="Auto-play replies in voice debates" value={settings.autoplayVoice} onValueChange={(v) => update({ autoplayVoice: v })} />
              <ToggleRow icon="pulse-outline" title="Haptics" value={settings.haptics} onValueChange={(v) => update({ haptics: v })} />
              <ToggleRow icon="mic-outline" title="Voice-first input" subtitle="Start each debate on the big mic" value={settings.inputMode === 'voice'} onValueChange={(v) => update({ inputMode: v ? 'voice' : 'keyboard' })} />
              <View style={styles.roundsRow}>
                <AppText variant="bodyStrong" style={{ flex: 1 }}>
                  Default length
                </AppText>
                {DURATIONS.map((d) => (
                  <Chip key={d.minutes} label={`${d.minutes}m`} selected={settings.minutes === d.minutes} onPress={() => update({ minutes: d.minutes })} style={{ minWidth: 44, justifyContent: 'center' }} />
                ))}
              </View>
            </Card>
          </View>

          <Button
            label="Delete all debates"
            variant="danger"
            size="md"
            icon="trash-outline"
            onPress={() =>
              Alert.alert('Delete all debates?', 'This removes your history and scores from this phone. It cannot be undone.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: clearAll },
              ])
            }
          />

          <AppText variant="small" color={colors.textMuted} style={{ textAlign: 'center' }}>
            Pink Perspective 1.0 · Built for the Draki Pink Hackathon{'\n'}Avatars generated with Runware · Research by Context.dev
          </AppText>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, paddingBottom: 120, gap: space.xl },
  profile: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  nameInput: { color: colors.text, fontFamily: fonts.display, fontSize: 20, paddingVertical: 4 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 7 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  provider: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm, borderRadius: radius.md, borderWidth: 1, borderColor: 'transparent' },
  providerSel: { borderColor: colors.pinkLine, backgroundColor: colors.pinkSoft },
  roundsRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingTop: space.xs },
});
