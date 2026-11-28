import { router } from 'expo-router';
import {
  ArrowUpRight,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react-native';
import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { useAssistant } from '@/context/AssistantContext';
import { useAuth } from '@/context/AuthContext';
import { useEnvironment } from '@/context/EnvironmentContext';
import { useLocationContext } from '@/context/LocationContext';
import { useTheme } from '@/context/ThemeContext';
import {
  askBreatheSafeAssistant,
  createUserAssistantMessage,
} from '@/services/assistant';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { AppTabKey } from '@/types/app';
import { AssistantMessage } from '@/types/assistant';

const TAB_SUGGESTIONS: Record<AppTabKey, string[]> = {
  home: [
    'Can I go running today?',
    'How can I improve my indoor air quality?',
    'Is walking advisable in my current location?',
  ],
  challenges: [
    'What challenges should I complete today?',
    'How can I reduce pollution exposure during my commute?',
  ],
  drive: [
    'Find me a 30-minute low-exposure running route',
    'How can I reduce pollution exposure during my commute?',
  ],
  leaderboards: [
    'Explain how my points and CO2 savings are calculated',
    'What challenges should I complete today?',
  ],
  profile: [
    'Summarize my current points and streak',
    'How can I improve my indoor air quality?',
  ],
};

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

export function AssistantModal() {
  const { isOpen, closeAssistant, activeTab, draftPrompt, setDraftPrompt } =
    useAssistant();
  const { colors } = useTheme();
  const { location } = useLocationContext();
  const { snapshot } = useEnvironment();
  const { profile, preferences } = useAuth();
  const insets = useSafeAreaInsets();

  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  const suggestions = useMemo(() => TAB_SUGGESTIONS[activeTab], [activeTab]);

  const handleSend = async (textOverride?: string) => {
    const query = (textOverride ?? draftPrompt).trim();
    if (!query || sending) return;

    const userMsg = createUserAssistantMessage(query);

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!textOverride) setDraftPrompt('');
    setSending(true);

    try {
      const reply = await askBreatheSafeAssistant({
        message: query,
        history: nextHistory,
        activeTab,
        location,
        snapshot,
        profile,
        preferences,
      });
      setMessages((prev) => [...prev, reply]);
    } finally {
      setSending(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    }
  };

  return (
    <Modal
      visible={isOpen}
      animationType="slide"
      transparent
      onRequestClose={closeAssistant}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.backdrop, { backgroundColor: colors.overlay }]}
      >
        <Pressable style={styles.dismissArea} onPress={closeAssistant} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              paddingBottom: Math.max(insets.bottom, Spacing.lg),
            },
          ]}
        >
          <View style={styles.handleRow}>
            <View
              style={[styles.handle, { backgroundColor: colors.borderStrong }]}
            />
          </View>

          <View style={styles.header}>
            <View style={styles.headerTitleGroup}>
              <View
                style={[styles.avatar, { backgroundColor: colors.primarySoft }]}
              >
                <Sparkles size={18} color={colors.primary} />
              </View>
              <View>
                <Text style={[Typography.heading, { color: colors.text }]}>
                  BreatheSafe AI Assistant
                </Text>
                <Text style={[Typography.caption, { color: colors.textMuted }]}>
                  {location ? location.label : 'Location unset'} ·{' '}
                  {snapshot?.aqi !== null && snapshot?.aqi !== undefined
                    ? `US AQI ${snapshot.aqi}`
                    : 'AQI pending'}
                </Text>
              </View>
            </View>
            <View style={styles.headerActions}>
              {messages.length > 0 ? (
                <Pressable
                  onPress={() => setMessages([])}
                  hitSlop={8}
                  accessibilityLabel="Reset chat"
                  style={[
                    styles.closeButton,
                    { backgroundColor: colors.backgroundSecondary },
                  ]}
                >
                  <RotateCcw size={16} color={colors.textSecondary} />
                </Pressable>
              ) : null}
              <Pressable
                onPress={closeAssistant}
                hitSlop={10}
                accessibilityLabel="Close AI Assistant"
                style={[
                  styles.closeButton,
                  { backgroundColor: colors.backgroundSecondary },
                ]}
              >
                <X size={18} color={colors.text} />
              </Pressable>
            </View>
          </View>

          <ScrollView
            ref={scrollRef}
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}
          >
            {messages.length === 0 ? (
              <>
                <Card variant="tinted" padding="md">
                  <Badge
                    label="Tool-Grounded Gemini Assistant"
                    tone="primary"
                    icon={<ShieldCheck size={12} color={colors.primary} />}
                  />
                  <Text
                    style={[
                      Typography.body,
                      { color: colors.textSecondary, marginTop: Spacing.xs },
                    ]}
                  >
                    Ask about outdoor running safety, indoor air quality,
                    low-exposure routes, or daily challenges. Answers pull live
                    Open-Meteo readings, backend routes, and your Supabase stats
                    via structured tool calls.
                  </Text>
                </Card>

                <Text
                  style={[
                    Typography.caption,
                    styles.sectionLabel,
                    { color: colors.textMuted },
                  ]}
                >
                  SUGGESTED QUESTIONS
                </Text>
                <View style={styles.suggestionsWrap}>
                  {suggestions.map((prompt) => (
                    <Pressable
                      key={prompt}
                      onPress={() => void handleSend(prompt)}
                      style={({ pressed }) => [
                        styles.suggestionChip,
                        {
                          backgroundColor: colors.backgroundSecondary,
                          borderColor: colors.border,
                        },
                        pressed ? { opacity: 0.75 } : null,
                      ]}
                    >
                      <Text style={[Typography.body, { color: colors.text }]}>
                        {prompt}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : (
              <View style={styles.chatList}>
                {messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <View
                      key={msg.id}
                      style={[
                        styles.bubble,
                        isUser
                          ? [
                              styles.userBubble,
                              { backgroundColor: colors.primary },
                            ]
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
                              msg.source === 'gemini_ai'
                                ? 'Gemini AI'
                                : 'Live Data Fallback'
                            }
                            tone={
                              msg.source === 'gemini_ai' ? 'primary' : 'info'
                            }
                          />
                          {msg.toolsUsed && msg.toolsUsed.length > 0 ? (
                            <View style={styles.toolsRow}>
                              <Wrench size={11} color={colors.textMuted} />
                              <Text
                                style={[
                                  Typography.micro,
                                  { color: colors.textMuted },
                                ]}
                              >
                                {msg.toolsUsed.join(', ')}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      ) : null}

                      <Text
                        style={[
                          Typography.body,
                          {
                            color: isUser ? colors.primaryText : colors.text,
                          },
                        ]}
                      >
                        {msg.text}
                      </Text>

                      {!isUser && msg.suggestedTab && msg.suggestedTabLabel ? (
                        <Pressable
                          onPress={() => {
                            closeAssistant();
                            router.push(tabToRoute(msg.suggestedTab!));
                          }}
                          style={[
                            styles.navChip,
                            {
                              backgroundColor: colors.surface,
                              borderColor: colors.primary,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              Typography.caption,
                              { color: colors.primary, fontWeight: '700' },
                            ]}
                          >
                            {msg.suggestedTabLabel}
                          </Text>
                          <ArrowUpRight size={14} color={colors.primary} />
                        </Pressable>
                      ) : null}
                    </View>
                  );
                })}
                {sending ? (
                  <View style={styles.typingRow}>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text style={[Typography.caption, { color: colors.textMuted }]}>
                      Checking live environmental & backend tools...
                    </Text>
                  </View>
                ) : null}
              </View>
            )}
          </ScrollView>

          <View
            style={[
              styles.inputRow,
              {
                borderTopColor: colors.border,
                backgroundColor: colors.surface,
              },
            ]}
          >
            <TextInput
              value={draftPrompt}
              onChangeText={setDraftPrompt}
              placeholder="Ask about AQI, safe workouts, or routes..."
              placeholderTextColor={colors.textMuted}
              returnKeyType="send"
              onSubmitEditing={() => void handleSend()}
              style={[
                styles.input,
                {
                  color: colors.text,
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            />
            <Pressable
              onPress={() => void handleSend()}
              disabled={sending}
              accessibilityLabel="Send question"
              style={[
                styles.sendButton,
                {
                  backgroundColor: draftPrompt.trim()
                    ? colors.primary
                    : colors.backgroundSecondary,
                },
              ]}
            >
              <Send
                size={18}
                color={
                  draftPrompt.trim() ? colors.primaryText : colors.textMuted
                }
              />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    height: '84%',
    borderTopLeftRadius: Radii.lg,
    borderTopRightRadius: Radii.lg,
    borderTopWidth: 1,
    paddingHorizontal: Spacing.lg,
  },
  handleRow: {
    alignItems: 'center',
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    gap: Spacing.xs + 2,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    marginTop: Spacing.xs,
  },
  bodyContent: {
    paddingBottom: Spacing.md,
  },
  sectionLabel: {
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
    letterSpacing: 0.7,
  },
  suggestionsWrap: {
    gap: Spacing.sm,
  },
  suggestionChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radii.sm + 2,
    borderWidth: 1,
  },
  chatList: {
    gap: Spacing.md,
  },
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
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: Spacing.md + 2,
    fontSize: 14,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
