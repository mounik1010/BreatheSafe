import React from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { useTheme } from '@/context/ThemeContext';
import { Radii, Spacing } from '@/theme/tokens';

type CardVariant = 'default' | 'elevated' | 'tinted' | 'outlined';

interface CardProps {
  children: React.ReactNode;
  variant?: CardVariant;
  style?: StyleProp<ViewStyle>;
  padding?: keyof typeof Spacing | number;
}

export function Card({
  children,
  variant = 'default',
  style,
  padding = 'lg',
}: CardProps) {
  const { colors, resolvedTheme } = useTheme();
  const padValue = typeof padding === 'number' ? padding : Spacing[padding];

  const variantStyle: ViewStyle =
    variant === 'tinted'
      ? {
          backgroundColor: colors.surfaceTinted,
          borderColor: colors.border,
          borderWidth: 1,
        }
      : variant === 'outlined'
        ? {
            backgroundColor: 'transparent',
            borderColor: colors.borderStrong,
            borderWidth: 1,
          }
        : variant === 'elevated'
          ? {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
              borderWidth: 1,
              ...Platform.select({
                ios: {
                  shadowColor: '#000',
                  shadowOpacity: resolvedTheme === 'dark' ? 0.35 : 0.08,
                  shadowRadius: 12,
                  shadowOffset: { width: 0, height: 4 },
                },
                android: {
                  elevation: 3,
                },
                default: {},
              }),
            }
          : {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
            };

  return (
    <View style={[styles.base, { padding: padValue }, variantStyle, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radii.md,
  },
});
