import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  AVATAR_PRESETS,
  AvatarBadge,
} from '@/components/profile/AvatarBadge';
import { useTheme } from '@/context/ThemeContext';
import { Radii, Spacing, Typography } from '@/theme/tokens';

interface AvatarSelectorProps {
  avatarUrl: string;
  initials: string;
  onChangeAvatarUrl: (value: string) => void;
}

/**
 * Allows selecting curated eco-themed avatar icons, clearing back to initials,
 * or providing an HTTPS avatar URL.
 */
export function AvatarSelector({
  avatarUrl,
  initials,
  onChangeAvatarUrl,
}: AvatarSelectorProps) {
  const { colors } = useTheme();
  const isInitials = avatarUrl.trim() === '';

  return (
    <View style={styles.field}>
      <Text style={[Typography.caption, { color: colors.textMuted }]}>
        Profile Avatar Preset or HTTPS Image URL
      </Text>
      <View style={styles.avatarPreviewRow}>
        <AvatarBadge avatarUrl={avatarUrl} initials={initials} size={44} />
        <TextInput
          value={avatarUrl}
          onChangeText={onChangeAvatarUrl}
          placeholder="preset:leaf or https://..."
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          accessibilityLabel="Avatar preset or HTTPS image URL"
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
          onPress={() => onChangeAvatarUrl('')}
          accessibilityRole="tab"
          accessibilityState={{ selected: isInitials }}
          accessibilityLabel="Use initials avatar"
          style={[
            styles.chip,
            {
              backgroundColor: isInitials
                ? colors.primarySoft
                : colors.backgroundSecondary,
              borderColor: isInitials ? colors.primary : colors.border,
            },
          ]}
        >
          <Text
            style={[
              Typography.caption,
              { color: isInitials ? colors.primary : colors.text },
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
              onPress={() => onChangeAvatarUrl(preset.value)}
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
  );
}

const styles = StyleSheet.create({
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
});
