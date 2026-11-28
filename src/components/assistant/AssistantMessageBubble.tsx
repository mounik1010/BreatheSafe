import { router } from 'expo-router';
import { ArrowUpRight, Wrench } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { useTheme } from '@/context/ThemeContext';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import type { AppTabKey } from '@/types/app';
import type { AssistantMessage } from '@/types/assistant';

function tabToRoute(
  tab: AppTabKey
): '/(tabs)' | '/(tabs)/challenges' | '/(tabs)/drive' | '/(tabs)/leaderboards' | '/(tabs)/profile' {
  switch (tab) {
    case 'home':
      return '/(tabs)';
    case 'challenges':
      return '/(tabs)/challenges';
    case 'drive':
      return '/(tabs)/drive';
    case 'leaderboards':
      return '/(tabs)/leaderboards';
    case 'profile':
      return '/(tabs)/profile';
  }
}

interface AssistantMessageBubbleProps {
  message: AssistantMessage;
  onNavigate: () => void;
}

/**
 * Renders a single user or assistant chat bubble including source badges,
 * tools invoked, and an accessible tab shortcut action.
 */
export function AssistantMessageBubble({
  message,
  onNavigate,
}: AssistantMessageBubbleProps) {
  const { colors } = useTheme();
  const isUser = message.role === 'user';

  return (
    <View
      style={[
        styles.bubble,
        isUser
          ? [styles.userBubble, { backgroundColor: colors.primary }]
          : [
              styles.assistantBubble,
              {
                backgroundColor: colors.backgroundSecondary,
                borderColor: colors.border,
              },
            ],
      ]}
    >
      {!isUser ? (
        <View style={styles.metaBar}>
          <Badge
            label={
              message.source === 'gemini_ai' ? 'Gemini AI' : 'Live Data Fallback'
            }
            tone={message.source === 'gemini_ai' ? 'primary' : 'info'}
          />
          {message.toolsUsed && message.toolsUsed.length > 0 ? (
            <View style={styles.toolsRow}>
              <Wrench size={11} color={colors.textMuted} />
              <Text style={[Typography.micro, { color: colors.textMuted }]}>
                {message.toolsUsed.join(', ')}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <Text
        style={[
          Typography.body,
          { color: isUser ? colors.primaryText : colors.text },
        ]}
      >
        {message.text}
      </Text>

      {!isUser && message.suggestedTab && message.suggestedTabLabel ? (
        <Pressable
          onPress={() => {
            onNavigate();
            router.push(tabToRoute(message.suggestedTab!));
          }}
          accessibilityRole="button"
          accessibilityLabel={message.suggestedTabLabel}
          style={[
            styles.navChip,
            { backgroundColor: colors.surface, borderColor: colors.primary },
          ]}
        >
          <Text
            style={[
              Typography.caption,
              { color: colors.primary, fontWeight: '700' },
            ]}
          >
            {message.suggestedTabLabel}
          </Text>
          <ArrowUpRight size={14} color={colors.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    padding: Spacing.md,
    borderRadius: Radii.md,
    gap: Spacing.xs + 2,
  },
  userBubble: {
    alignSelf: 'flex-end',
    maxWidth: '84%',
  },
  assistantBubble: {
    alignSelf: 'stretch',
    borderWidth: 1,
  },
  metaBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  toolsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  navChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 4,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
});
