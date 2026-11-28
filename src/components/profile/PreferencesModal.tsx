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
  AvatarSelector,
} from '@/components/profile/AvatarSelector';
import { OptionChipGroup } from '@/components/profile/OptionChipGroup';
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

const COMMUTE_OPTIONS: { key: CommuteMode; label: string }[] = [
  { key: 'transit', label: 'TRANSIT' },
  { key: 'walk', label: 'WALK' },
  { key: 'run', label: 'RUN' },
  { key: 'drive', label: 'DRIVE' },
];

const ROUTE_STYLE_OPTIONS: { key: RouteStyle; label: string }[] = [
  { key: 'fast', label: 'FAST' },
  { key: 'balanced', label: 'BALANCED' },
  { key: 'peaceful', label: 'PEACEFUL' },
];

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
              accessibilityRole="button"
              accessibilityLabel="Close preferences modal"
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
                accessibilityLabel="Display name"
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

            <AvatarSelector
              avatarUrl={avatarUrl}
              initials={initials}
              onChangeAvatarUrl={setAvatarUrl}
            />

            <View style={styles.field}>
              <Text style={[Typography.caption, { color: colors.textMuted }]}>
                Preferred Home City
              </Text>
              <TextInput
                value={homeCity}
                onChangeText={setHomeCity}
                placeholder="e.g., New Delhi"
                placeholderTextColor={colors.textMuted}
                accessibilityLabel="Preferred home city"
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

            <OptionChipGroup
              label="Respiratory Sensitivity"
              options={SENSITIVITIES}
              value={sensitivity}
              onChange={setSensitivity}
            />

            <OptionChipGroup
              label="Preferred Commute Mode"
              options={COMMUTE_OPTIONS}
              value={commuteMode}
              onChange={setCommuteMode}
            />

            <OptionChipGroup
              label="Default Route Priority"
              options={ROUTE_STYLE_OPTIONS}
              value={routeStyle}
              onChange={setRouteStyle}
            />

            <View style={styles.field}>
              <Text style={[Typography.caption, { color: colors.textMuted }]}>
                Personal AQI Alert Threshold (25–500)
              </Text>
              <TextInput
                value={aqiThreshold}
                onChangeText={setAqiThreshold}
                keyboardType="numeric"
                accessibilityLabel="Personal AQI alert threshold between 25 and 500"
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
              <Switch
                value={purifier}
                onValueChange={setPurifier}
                accessibilityLabel="Indoor HEPA purifier available"
              />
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
                accessibilityLabel="Participate in leaderboards"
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
                accessibilityLabel="Allow optional city sharing with Kin and Kith"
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
  input: {
    minHeight: 44,
    borderRadius: Radii.sm,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    fontSize: 14,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
});
