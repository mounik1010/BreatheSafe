import { Check, MapPin, Trash2, UserPlus, X } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useTheme } from '@/context/ThemeContext';
import {
  fetchKinKithConnections,
  removeConnection,
  respondToConnectionInvite,
  sendKinKithInvite,
  toggleConnectionLocationShare,
} from '@/services/social';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { KinKithConnection } from '@/types/social';

interface KinKithModalProps {
  visible: boolean;
  onClose: () => void;
  currentUserId?: string;
}

export function KinKithModal({
  visible,
  onClose,
  currentUserId,
}: KinKithModalProps) {
  const { colors } = useTheme();
  const [identifier, setIdentifier] = useState('');
  const [relType, setRelType] = useState<'kin' | 'kith'>('kin');
  const [connections, setConnections] = useState<KinKithConnection[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadConnections = useCallback(async () => {
    if (!currentUserId) return;
    setLoading(true);
    setErrorMsg(null);
    const res = await fetchKinKithConnections();
    if (res.error) setErrorMsg(res.error);
    setConnections(res.connections);
    setLoading(false);
  }, [currentUserId]);

  useEffect(() => {
    if (!visible || !currentUserId) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) return loadConnections();
      return undefined;
    });
    return () => {
      cancelled = true;
    };
  }, [visible, currentUserId, loadConnections]);

  const handleInvite = async () => {
    if (!identifier.trim()) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await sendKinKithInvite(identifier, relType);
      setIdentifier('');
      await loadConnections();
      Alert.alert('Invite Sent', `Sent a ${relType.toUpperCase()} connection request.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invite failed');
    } finally {
      setSubmitting(false);
    }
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
            <View>
              <Text style={[Typography.heading, { color: colors.text }]}>
                Kin & Kith Connections
              </Text>
              <Text style={[Typography.caption, { color: colors.textMuted }]}>
                Kin = family · Kith = friends
              </Text>
            </View>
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

          {currentUserId ? (
            <View
              style={[
                styles.idBox,
                { backgroundColor: colors.backgroundSecondary },
              ]}
            >
              <Text style={[Typography.caption, { color: colors.textMuted }]}>
                Your Member ID (shareable for invites):
              </Text>
              <Text
                selectable
                style={[Typography.micro, { color: colors.text, marginTop: 2 }]}
              >
                {currentUserId}
              </Text>
            </View>
          ) : null}

          <Card variant="tinted" padding="md" style={{ gap: Spacing.sm }}>
            <Text style={[Typography.subheading, { color: colors.text }]}>
              Add Family or Friend
            </Text>
            <View style={styles.typeRow}>
              {(['kin', 'kith'] as const).map((t) => {
                const active = relType === t;
                return (
                  <Pressable
                    key={t}
                    onPress={() => setRelType(t)}
                    style={[
                      styles.typeBtn,
                      {
                        backgroundColor: active
                          ? colors.primary
                          : colors.surface,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        Typography.caption,
                        {
                          color: active ? colors.primaryText : colors.text,
                          fontWeight: '700',
                        },
                      ]}
                    >
                      {t === 'kin' ? 'Kin (Family)' : 'Kith (Friend)'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.inviteRow}>
              <TextInput
                value={identifier}
                onChangeText={setIdentifier}
                placeholder="Email or Member UUID"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                style={[
                  styles.input,
                  {
                    color: colors.text,
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              />
              <Button
                label="Invite"
                onPress={() => void handleInvite()}
                loading={submitting}
                icon={<UserPlus size={15} color={colors.primaryText} />}
                style={{ minHeight: 42, paddingHorizontal: Spacing.md }}
              />
            </View>
          </Card>

          {errorMsg ? (
            <Text style={[Typography.caption, { color: colors.danger }]}>
              {errorMsg}
            </Text>
          ) : null}

          {loading ? (
            <ActivityIndicator color={colors.primary} style={{ marginVertical: 16 }} />
          ) : (
            <ScrollView
              style={{ marginTop: Spacing.xs }}
              contentContainerStyle={{ gap: Spacing.sm, paddingBottom: 20 }}
            >
              {connections.length === 0 ? (
                <Text
                  style={[
                    Typography.body,
                    { color: colors.textMuted, textAlign: 'center', marginTop: 12 },
                  ]}
                >
                  No Kin or Kith connections yet. Invite someone above!
                </Text>
              ) : (
                connections.map((conn) => (
                  <Card key={conn.connection_id} variant="default" padding="md">
                    <View style={styles.connTop}>
                      <View style={{ flex: 1 }}>
                        <Text style={[Typography.subheading, { color: colors.text }]}>
                          {conn.display_name}
                        </Text>
                        <Text style={[Typography.caption, { color: colors.textMuted }]}>
                          {conn.relationship_type.toUpperCase()} · {conn.status}
                          {conn.status === 'accepted'
                            ? ` · ${conn.total_points} pts · ${conn.current_streak}d streak`
                            : ''}
                        </Text>
                        {conn.peer_city ? (
                          <Text style={[Typography.caption, { color: colors.accent }]}>
                            Shared city: {conn.peer_city}
                          </Text>
                        ) : null}
                      </View>
                      <Badge
                        label={conn.relationship_type.toUpperCase()}
                        tone={conn.relationship_type === 'kin' ? 'primary' : 'info'}
                      />
                    </View>

                    <View style={styles.connActions}>
                      {conn.status === 'pending' &&
                      conn.direction === 'incoming' ? (
                        <>
                          <Pressable
                            onPress={() =>
                              void respondToConnectionInvite(
                                conn.connection_id,
                                'accepted'
                              ).then(loadConnections)
                            }
                            style={[
                              styles.actionChip,
                              { backgroundColor: colors.successSoft },
                            ]}
                          >
                            <Check size={14} color={colors.success} />
                            <Text style={[Typography.caption, { color: colors.success }]}>
                              Accept
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() =>
                              void respondToConnectionInvite(
                                conn.connection_id,
                                'declined'
                              ).then(loadConnections)
                            }
                            style={[
                              styles.actionChip,
                              { backgroundColor: colors.dangerSoft },
                            ]}
                          >
                            <X size={14} color={colors.danger} />
                            <Text style={[Typography.caption, { color: colors.danger }]}>
                              Decline
                            </Text>
                          </Pressable>
                        </>
                      ) : null}

                      {conn.status === 'accepted' ? (
                        <Pressable
                          onPress={() =>
                            void toggleConnectionLocationShare(
                              conn.connection_id,
                              !conn.share_location
                            ).then(loadConnections)
                          }
                          style={[
                            styles.actionChip,
                            {
                              backgroundColor: conn.share_location
                                ? colors.primarySoft
                                : colors.backgroundSecondary,
                            },
                          ]}
                        >
                          <MapPin
                            size={14}
                            color={
                              conn.share_location
                                ? colors.primary
                                : colors.textMuted
                            }
                          />
                          <Text
                            style={[
                              Typography.caption,
                              {
                                color: conn.share_location
                                  ? colors.primary
                                  : colors.textSecondary,
                              },
                            ]}
                          >
                            {conn.share_location
                              ? 'City Shared'
                              : 'City Hidden'}
                          </Text>
                        </Pressable>
                      ) : null}

                      <Pressable
                        onPress={() =>
                          void removeConnection(conn.connection_id).then(
                            loadConnections
                          )
                        }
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
                ))
              )}
            </ScrollView>
          )}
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
    maxHeight: '86%',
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
  idBox: {
    padding: Spacing.sm + 2,
    borderRadius: Radii.sm,
  },
  typeRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  typeBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.xs + 3,
    borderRadius: Radii.sm,
    borderWidth: 1,
  },
  inviteRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    minHeight: 42,
    borderRadius: Radii.sm,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    fontSize: 13,
  },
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
