import { Sparkles } from 'lucide-react-native';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAssistant } from '@/context/AssistantContext';
import { useTheme } from '@/context/ThemeContext';
import { Radii, Spacing, Typography } from '@/theme/tokens';

export function FloatingAssistantButton() {
  const { isOpen, openAssistant } = useAssistant();
  const { colors, resolvedTheme } = useTheme();
  const insets = useSafeAreaInsets();

  if (isOpen) return null;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        {
          bottom: Math.max(insets.bottom, 8) + 70,
        },
      ]}
    >
      <Pressable
        onPress={() => openAssistant()}
        accessibilityRole="button"
        accessibilityLabel="Open AI Pollution Assistant"
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: colors.primary,
            borderColor:
              resolvedTheme === 'dark'
                ? 'rgba(255,255,255,0.16)'
                : 'rgba(15,31,28,0.08)',
          },
          Platform.select({
            ios: {
              shadowColor: '#000',
              shadowOpacity: 0.22,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 4 },
            },
            android: {
              elevation: 6,
            },
            default: {},
          }),
          pressed ? styles.pressed : null,
        ]}
      >
        <Sparkles size={18} color={colors.primaryText} />
        <Text style={[styles.label, { color: colors.primaryText }]}>
          Ask AI
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    right: Spacing.lg,
    zIndex: 50,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md + 4,
    paddingVertical: Spacing.sm + 4,
    borderRadius: Radii.pill,
    borderWidth: 1,
    gap: 6,
  },
  label: {
    ...Typography.subheading,
    fontSize: 14,
  },
  pressed: {
    transform: [{ scale: 0.97 }],
    opacity: 0.92,
  },
});
