import { router } from 'expo-router';
import { Lock, Mail, User } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { Radii, Spacing, Typography } from '@/theme/tokens';

export default function SignupScreen() {
  const { colors } = useTheme();
  const { signUp } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSignup = async () => {
    if (!email.trim() || password.length < 6) {
      setErrorMsg('Enter a valid email and a password of at least 6 characters.');
      return;
    }
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    const res = await signUp(email, password, displayName);
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? 'Could not create account.');
      return;
    }

    if (res.needsEmailConfirmation) {
      setInfoMsg(
        'Account created! Check your email inbox to confirm your address before signing in.'
      );
      return;
    }

    router.replace('/(tabs)/profile');
  };

  return (
    <ScreenContainer>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.wrapper}
      >
        <Text style={[Typography.title, { color: colors.text }]}>
          Create your account
        </Text>
        <Text
          style={[
            Typography.body,
            { color: colors.textSecondary, marginTop: Spacing.xs },
          ]}
        >
          Your profile, preferences, and challenge streaks stay isolated under
          Supabase Row Level Security.
        </Text>

        <Card variant="elevated" style={styles.formCard}>
          {errorMsg ? (
            <View
              style={[
                styles.alertBox,
                { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
              ]}
            >
              <Text style={[Typography.caption, { color: colors.danger }]}>
                {errorMsg}
              </Text>
            </View>
          ) : null}

          {infoMsg ? (
            <View
              style={[
                styles.alertBox,
                { backgroundColor: colors.successSoft, borderColor: colors.success },
              ]}
            >
              <Text style={[Typography.caption, { color: colors.text }]}>
                {infoMsg}
              </Text>
            </View>
          ) : null}

          <View style={styles.field}>
            <Text style={[Typography.caption, { color: colors.textMuted }]}>
              Display Name
            </Text>
            <View
              style={[
                styles.inputWrap,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
            >
              <User size={16} color={colors.textMuted} />
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="e.g., Aarav Sharma"
                placeholderTextColor={colors.textMuted}
                accessibilityLabel="Display name"
                style={[styles.input, { color: colors.text }]}
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={[Typography.caption, { color: colors.textMuted }]}>
              Email
            </Text>
            <View
              style={[
                styles.inputWrap,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
            >
              <Mail size={16} color={colors.textMuted} />
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                keyboardType="email-address"
                accessibilityLabel="Email address"
                style={[styles.input, { color: colors.text }]}
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={[Typography.caption, { color: colors.textMuted }]}>
              Password (min 6 chars)
            </Text>
            <View
              style={[
                styles.inputWrap,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
            >
              <Lock size={16} color={colors.textMuted} />
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Create a strong password"
                placeholderTextColor={colors.textMuted}
                secureTextEntry
                accessibilityLabel="Password (minimum 6 characters)"
                style={[styles.input, { color: colors.text }]}
              />
            </View>
          </View>

          <Button
            label="Create Account"
            onPress={() => void handleSignup()}
            loading={submitting}
            style={{ marginTop: Spacing.sm }}
          />
        </Card>

        <View style={styles.footerRow}>
          <Text style={[Typography.body, { color: colors.textSecondary }]}>
            Already have an account?
          </Text>
          <Pressable
            onPress={() => router.replace('/(auth)/login')}
            accessibilityRole="link"
            accessibilityLabel="Sign in to existing account"
          >
            <Text style={[Typography.subheading, { color: colors.primary }]}>
              Sign In
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingTop: Spacing.md,
  },
  formCard: {
    marginTop: Spacing.lg,
    gap: Spacing.md,
  },
  alertBox: {
    padding: Spacing.md,
    borderRadius: Radii.sm,
    borderWidth: 1,
  },
  field: {
    gap: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderWidth: 1,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.md,
    minHeight: 46,
  },
  input: {
    flex: 1,
    fontSize: 15,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: Spacing.xl,
  },
});
