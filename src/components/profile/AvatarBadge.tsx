import { Compass, Leaf, Shield, Sparkles, Sun, Wind } from 'lucide-react-native';
import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/context/ThemeContext';
import { Typography } from '@/theme/tokens';

export interface AvatarPreset {
  value: string;
  label: string;
  icon: typeof Leaf;
  tint: string;
  soft: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  { value: 'preset:leaf', label: 'Eco Leaf', icon: Leaf, tint: '#16A34A', soft: '#DCFCE7' },
  { value: 'preset:wind', label: 'Clean Breeze', icon: Wind, tint: '#0284C7', soft: '#E0F2FE' },
  { value: 'preset:sun', label: 'Solar', icon: Sun, tint: '#D97706', soft: '#FEF3C7' },
  { value: 'preset:compass', label: 'Explorer', icon: Compass, tint: '#7C3AED', soft: '#EDE9FE' },
  { value: 'preset:sparkles', label: 'Spark', icon: Sparkles, tint: '#DB2777', soft: '#FCE7F3' },
  { value: 'preset:shield', label: 'Guardian', icon: Shield, tint: '#0D9488', soft: '#CCFBF1' },
];

interface AvatarBadgeProps {
  avatarUrl: string | null | undefined;
  initials: string;
  size?: number;
}

/**
 * Renders a user's avatar from either a curated `preset:*` token, a remote
 * HTTPS image URL, or their initials fallback.
 */
export function AvatarBadge({ avatarUrl, initials, size = 52 }: AvatarBadgeProps) {
  const { colors } = useTheme();
  const radius = size / 2;

  const preset = AVATAR_PRESETS.find((p) => p.value === avatarUrl);
  if (preset) {
    const Icon = preset.icon;
    return (
      <View
        accessibilityLabel={`${preset.label} avatar`}
        style={[
          styles.avatar,
          { width: size, height: size, borderRadius: radius, backgroundColor: preset.soft },
        ]}
      >
        <Icon size={Math.round(size * 0.44)} color={preset.tint} />
      </View>
    );
  }

  if (avatarUrl && /^https:\/\//i.test(avatarUrl.trim())) {
    return (
      <Image
        source={{ uri: avatarUrl.trim() }}
        accessibilityLabel="Profile avatar image"
        style={{ width: size, height: size, borderRadius: radius }}
      />
    );
  }

  return (
    <View
      accessibilityLabel={`Initials avatar ${initials || 'BS'}`}
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: colors.primarySoft,
        },
      ]}
    >
      <Text style={[Typography.heading, { color: colors.primary }]}>
        {initials || 'BS'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
