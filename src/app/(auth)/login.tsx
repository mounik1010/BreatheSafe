import { router } from 'expo-router';
import { Lock, Mail } from 'lucide-react-native';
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

export default function LoginScreen() {
  const { colors } = useTheme();
  const { signIn, isConfigured } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setErrorMsg('Please enter both email and password.');
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    const res = await signIn(email, password);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Unable to sign in.');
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
          Welcome back
        </Text>
        <Text
          style={[
            Typography.body,
            { color: colors.textSecondary, marginTop: Spacing.xs },
          ]}
        >
          Sign in to sync your challenges, Kin/Kith connections, and impact
          stats.
        </Text>

        <Card variant="elevated" style={styles.formCard}>
          {!isConfigured ? (
            <View
              style={[
                styles.alertBox,
                { backgroundColor: colors.warningSoft, borderColor: colors.warning },
              ]}
            >
              <Text style={[Typography.caption, { color: colors.text }]}>
                Supabase environment variables are missing. Add
                EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
                in .env.
              </Text>
            </View>
          ) : null}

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
              Password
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
                placeholder="Enter your password"
                placeholderTextColor={colors.textMuted}
                secureTextEntry
                accessibilityLabel="Password"
                style={[styles.input, { color: colors.text }]}
              />
            </View>
          </View>

          <Button
            label="Sign In"
            onPress={() => void handleLogin()}
            loading={submitting}
            style={{ marginTop: Spacing.sm }}
          />
        </Card>

        <View style={styles.footerRow}>
          <Text style={[Typography.body, { color: colors.textSecondary }]}>
            New to BreatheSafe?
          </Text>
          <Pressable
            onPress={() => router.replace('/(auth)/signup')}
            accessibilityRole="link"
            accessibilityLabel="Create a new account"
          >
            <Text style={[Typography.subheading, { color: colors.primary }]}>
              Create an account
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
