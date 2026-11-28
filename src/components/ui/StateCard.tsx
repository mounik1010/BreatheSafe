import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useTheme } from '@/context/ThemeContext';
import { Spacing, Typography } from '@/theme/tokens';

interface StateCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  footerNote?: string;
}

export function StateCard({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  footerNote,
}: StateCardProps) {
  const { colors } = useTheme();

  return (
    <Card variant="default" style={styles.card}>
      <View
        style={[
          styles.iconWrap,
          { backgroundColor: colors.backgroundSecondary },
        ]}
      >
        {icon}
      </View>
      <Text style={[Typography.heading, styles.title, { color: colors.text }]}>
        {title}
      </Text>
      <Text
        style={[
          Typography.body,
          styles.description,
          { color: colors.textSecondary },
        ]}
      >
        {description}
      </Text>
      {footerNote ? (
        <Text
          style={[
            Typography.caption,
            styles.footerNote,
            { color: colors.textMuted },
          ]}
        >
          {footerNote}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <View style={styles.actionWrap}>
          <Button label={actionLabel} onPress={onAction} variant="secondary" />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  title: {
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  description: {
    textAlign: 'center',
    maxWidth: 320,
  },
  footerNote: {
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  actionWrap: {
    marginTop: Spacing.lg,
    width: '100%',
  },
});
