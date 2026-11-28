import { Check, MapPin, Trash2, X } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { useTheme } from '@/context/ThemeContext';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import type { KinKithConnection } from '@/types/social';

interface ConnectionItemCardProps {
  connection: KinKithConnection;
  onRespond: (connectionId: string, status: 'accepted' | 'declined') => void;
  onToggleLocationShare: (connectionId: string, nextValue: boolean) => void;
  onRemove: (connectionId: string) => void;
}

/**
 * Displays a single Kin/Kith connection entry with accessible accept, decline,
 * optional city-sharing toggle, and removal actions.
 */
export function ConnectionItemCard({
  connection,
  onRespond,
  onToggleLocationShare,
  onRemove,
}: ConnectionItemCardProps) {
  const { colors } = useTheme();

  return (
    <Card variant="default" padding="md">
      <View style={styles.connTop}>
        <View style={{ flex: 1 }}>
          <Text style={[Typography.subheading, { color: colors.text }]}>
            {connection.display_name}
          </Text>
          <Text style={[Typography.caption, { color: colors.textMuted }]}>
            {connection.relationship_type.toUpperCase()} · {connection.status}
            {connection.status === 'accepted'
              ? ` · ${connection.total_points} pts · ${connection.current_streak}d streak`
              : ''}
          </Text>
          {connection.peer_city ? (
            <Text style={[Typography.caption, { color: colors.accent }]}>
              Shared city: {connection.peer_city}
            </Text>
          ) : null}
        </View>
        <Badge
          label={connection.relationship_type.toUpperCase()}
          tone={connection.relationship_type === 'kin' ? 'primary' : 'info'}
        />
      </View>

      <View style={styles.connActions}>
        {connection.status === 'pending' &&
        connection.direction === 'incoming' ? (
          <>
            <Pressable
              onPress={() => onRespond(connection.connection_id, 'accepted')}
              accessibilityRole="button"
              accessibilityLabel={`Accept ${connection.display_name}`}
              style={[styles.actionChip, { backgroundColor: colors.successSoft }]}
            >
              <Check size={14} color={colors.success} />
              <Text style={[Typography.caption, { color: colors.success }]}>
                Accept
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onRespond(connection.connection_id, 'declined')}
              accessibilityRole="button"
              accessibilityLabel={`Decline ${connection.display_name}`}
              style={[styles.actionChip, { backgroundColor: colors.dangerSoft }]}
            >
              <X size={14} color={colors.danger} />
              <Text style={[Typography.caption, { color: colors.danger }]}>
                Decline
              </Text>
            </Pressable>
          </>
        ) : null}

        {connection.status === 'accepted' ? (
          <Pressable
            onPress={() =>
              onToggleLocationShare(
                connection.connection_id,
                !connection.share_location
              )
            }
            accessibilityRole="switch"
            accessibilityState={{ checked: connection.share_location }}
            accessibilityLabel={`Share city with ${connection.display_name}`}
            style={[
              styles.actionChip,
              {
                backgroundColor: connection.share_location
                  ? colors.primarySoft
                  : colors.backgroundSecondary,
              },
            ]}
          >
            <MapPin
              size={14}
              color={
                connection.share_location ? colors.primary : colors.textMuted
              }
            />
            <Text
              style={[
                Typography.caption,
                {
                  color: connection.share_location
                    ? colors.primary
                    : colors.textSecondary,
                },
              ]}
            >
              {connection.share_location ? 'City Shared' : 'City Hidden'}
            </Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={() => onRemove(connection.connection_id)}
          accessibilityRole="button"
          accessibilityLabel={`Remove connection ${connection.display_name}`}
          style={[
            styles.actionChip,
            { backgroundColor: colors.backgroundSecondary },
          ]}
        >
          <Trash2 size={14} color={colors.textMuted} />
          <Text style={[Typography.caption, { color: colors.textMuted }]}>
            Remove
          </Text>
        </Pressable>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  connTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  connActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
});
