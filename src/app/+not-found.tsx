import { Link, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/context/ThemeContext';
import { Spacing, Typography } from '@/theme/tokens';

export default function NotFoundScreen() {
  const { colors } = useTheme();

  return (
    <>
      <Stack.Screen options={{ title: 'Not Found' }} />
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text style={[Typography.title, { color: colors.text }]}>
          Screen not found
        </Text>
        <Link href="/" style={styles.link}>
          <Text style={[Typography.subheading, { color: colors.primary }]}>
            Return to Home
          </Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  link: {
    marginTop: Spacing.md,
    paddingVertical: Spacing.sm,
  },
});
