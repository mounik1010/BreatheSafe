import { X } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  AVATAR_PRESETS,
  AvatarBadge,
} from '@/components/profile/AvatarBadge';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import {
  CommuteMode,
  RouteStyle,
  SensitivityLevel,
} from '@/types/database';

interface PreferencesModalProps {
  visible: boolean;
  onClose: () => void;
}

const SENSITIVITIES: { key: SensitivityLevel; label: string }[] = [
  { key: 'standard', label: 'Standard' },
  { key: 'sensitive', label: 'Sensitive' },
  { key: 'asthma_respiratory', label: 'Asthma / Respiratory' },
  { key: 'elderly_child', label: 'Child / Older Adult' },
];

const COMMUTE_MODES: CommuteMode[] = ['transit', 'walk', 'run', 'drive'];
const ROUTE_STYLES: RouteStyle[] = ['fast', 'balanced', 'peaceful'];

export function PreferencesModal({ visible, onClose }: PreferencesModalProps) {
  const { colors } = useTheme();
  const { profile, preferences, updateProfile, updatePreferences } = useAuth();

  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [homeCity, setHomeCity] = useState(profile?.home_city ?? '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? '');
  const [locationSharing, setLocationSharing] = useState(
    profile?.location_sharing_enabled ?? false
  );
  const [leaderboardOptIn, setLeaderboardOptIn] = useState(
    profile?.leaderboard_opt_in ?? true
  );
  const [sensitivity, setSensitivity] = useState<SensitivityLevel>(
    preferences?.sensitivity_level ?? 'standard'
  );
  const [commuteMode, setCommuteMode] = useState<CommuteMode>(
    preferences?.preferred_commute_mode ?? 'transit'
  );
  const [routeStyle, setRouteStyle] = useState<RouteStyle>(
    preferences?.preferred_route_style ?? 'balanced'
  );
  const [purifier, setPurifier] = useState(
    preferences?.indoor_purifier_available ?? false
  );
  const [aqiThreshold, setAqiThreshold] = useState(
    String(preferences?.aqi_alert_threshold ?? 101)
  );
  const [saving, setSaving] = useState(false);

  const initials = (displayName.trim() || 'BreatheSafe')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s.charAt(0).toUpperCase())
    .join('');

  const handleSave = async () => {
    setSaving(true);
    const parsedThreshold = Math.min(
      500,
      Math.max(25, Number(aqiThreshold) || 101)
    );
    const trimmedAvatar = avatarUrl.trim();
    const validAvatar =
      trimmedAvatar.startsWith('preset:') || /^https:\/\//i.test(trimmedAvatar)
        ? trimmedAvatar
        : null;

    const [pRes, prefRes] = await Promise.all([
      updateProfile({
        display_name: displayName.trim() || 'BreatheSafe Member',
        home_city: homeCity.trim() || null,
        avatar_url: validAvatar,
        location_sharing_enabled: locationSharing,
        leaderboard_opt_in: leaderboardOptIn,
      }),
      updatePreferences({
        sensitivity_level: sensitivity,
        preferred_commute_mode: commuteMode,
        preferred_route_style: routeStyle,
        indoor_purifier_available: purifier,
        aqi_alert_threshold: parsedThreshold,
      }),
    ]);
    setSaving(false);

    if (!pRes.ok || !prefRes.ok) {
      Alert.alert(
        'Save Failed',
        pRes.error ?? prefRes.error ?? 'Could not save preferences.'
      );
      return;
    }
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.header}>
            <Text style={[Typography.heading, { color: colors.text }]}>
              Profile, Lifestyle & Privacy
            </Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={[
                styles.closeBtn,
                { backgroundColor: colors.backgroundSecondary },
              ]}
            >
              <X size={18} color={colors.text} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            <View style={styles.field}>
              <Text style={[Typography.caption, { color: colors.textMuted }]}>
                Display Name
              </Text>
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Your display name"
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  {
                    color: colors.text,
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[Typography.caption, { color: colors.textMuted }]}>
                Profile Avatar Preset or HTTPS Image URL
              </Text>
              <View style={styles.avatarPreviewRow}>
                <AvatarBadge avatarUrl={avatarUrl} initials={initials} size={44} />
                <TextInput
                  value={avatarUrl}
                  onChangeText={setAvatarUrl}
                  placeholder="preset:leaf or https://..."
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  accessibilityLabel="Avatar preset or image URL"
                  style={[
                    styles.input,
                    {
                      flex: 1,
                      color: colors.text,
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                />
              </View>
              <View style={styles.chipGrid}>
                <Pressable
                  onPress={() => setAvatarUrl('')}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: avatarUrl.trim() === '' }}
                  accessibilityLabel="Use initials avatar"
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        avatarUrl.trim() === ''
                          ? colors.primarySoft
                          : colors.backgroundSecondary,
                      borderColor:
                        avatarUrl.trim() === '' ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      Typography.caption,
                      {
                        color:
                          avatarUrl.trim() === '' ? colors.primary : colors.text,
                      },
                    ]}
                  >
                    Initials
                  </Text>
                </Pressable>
                {AVATAR_PRESETS.map((preset) => {
                  const active = avatarUrl === preset.value;
                  return (
                    <Pressable
                      key={preset.value}
                      onPress={() => setAvatarUrl(preset.value)}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`Select ${preset.label} avatar`}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active
                            ? colors.primarySoft
                            : colors.backgroundSecondary,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          Typography.caption,
                          { color: active ? colors.primary : colors.text },
                        ]}
                      >
                        {preset.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={[Typography.caption, { color: colors.textMuted }]}>
                Preferred Home City
              </Text>
              <TextInput
                value={homeCity}
                onChangeText={setHomeCity}
                placeholder="e.g., New Delhi"
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  {
                    color: colors.text,
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[Typography.caption, { color: colors.textMuted }]}>
                Respiratory Sensitivity
              </Text>
              <View style={styles.chipGrid}>
                {SENSITIVITIES.map((s) => {
                  const active = sensitivity === s.key;
                  return (
                    <Pressable
                      key={s.key}
                      onPress={() => setSensitivity(s.key)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active
                            ? colors.primarySoft
                            : colors.backgroundSecondary,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          Typography.caption,
                          { color: active ? colors.primary : colors.text },
                        ]}
                      >
                        {s.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={[Typography.caption, { color: colors.textMuted }]}>
                Preferred Commute Mode
              </Text>
              <View style={styles.chipGrid}>
                {COMMUTE_MODES.map((m) => {
                  const active = commuteMode === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setCommuteMode(m)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active
                            ? colors.primarySoft
                            : colors.backgroundSecondary,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          Typography.caption,
                          { color: active ? colors.primary : colors.text },
                        ]}
                      >
                        {m.toUpperCase()}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={[Typography.caption, { color: colors.textMuted }]}>
                Default Route Priority
              </Text>
              <View style={styles.chipGrid}>
                {ROUTE_STYLES.map((styleOpt) => {
                  const active = routeStyle === styleOpt;
                  return (
                    <Pressable
                      key={styleOpt}
                      onPress={() => setRouteStyle(styleOpt)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active
                            ? colors.primarySoft
                            : colors.backgroundSecondary,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          Typography.caption,
                          { color: active ? colors.primary : colors.text },
                        ]}
                      >
                        {styleOpt.toUpperCase()}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={[Typography.caption, { color: colors.textMuted }]}>
                Personal AQI Alert Threshold (25–500)
              </Text>
              <TextInput
                value={aqiThreshold}
                onChangeText={setAqiThreshold}
                keyboardType="numeric"
                style={[
                  styles.input,
                  {
                    color: colors.text,
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              />
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={[Typography.body, { color: colors.text }]}>
                  Indoor HEPA Purifier Available
                </Text>
                <Text style={[Typography.caption, { color: colors.textMuted }]}>
                  Tailors indoor air quality guidance
                </Text>
              </View>
              <Switch value={purifier} onValueChange={setPurifier} />
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={[Typography.body, { color: colors.text }]}>
                  Participate in Leaderboards
                </Text>
                <Text style={[Typography.caption, { color: colors.textMuted }]}>
                  Display name & points only; coordinates never exposed
                </Text>
              </View>
              <Switch
                value={leaderboardOptIn}
                onValueChange={setLeaderboardOptIn}
              />
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={[Typography.body, { color: colors.text }]}>
                  Allow Optional City Sharing (Kin/Kith)
                </Text>
                <Text style={[Typography.caption, { color: colors.textMuted }]}>
                  Independent of leaderboards; only shared with approved connections
                </Text>
              </View>
              <Switch
                value={locationSharing}
                onValueChange={setLocationSharing}
              />
            </View>

            <Button
              label="Save Settings"
              onPress={() => void handleSave()}
              loading={saving}
              style={{ marginTop: Spacing.sm }}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: Radii.lg,
    borderTopRightRadius: Radii.lg,
    borderTopWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    gap: Spacing.md,
    paddingBottom: 24,
  },
  field: {
    gap: 6,
  },
  avatarPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  input: {
    minHeight: 44,
    borderRadius: Radii.sm,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    fontSize: 14,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 3,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
});
