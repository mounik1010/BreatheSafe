import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AssistantModal } from '@/components/assistant/AssistantModal';
import { FloatingAssistantButton } from '@/components/assistant/FloatingAssistantButton';
import { AssistantProvider } from '@/context/AssistantContext';
import { AuthProvider } from '@/context/AuthContext';
import { ConnectivityProvider } from '@/context/ConnectivityContext';
import { EnvironmentProvider } from '@/context/EnvironmentContext';
import { LocationProvider } from '@/context/LocationContext';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

function RootShell() {
  const { resolvedTheme, colors } = useTheme();

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => undefined);
  }, []);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style={resolvedTheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="(auth)"
          options={{ headerShown: false, presentation: 'modal' }}
        />
      </Stack>
      <FloatingAssistantButton />
      <AssistantModal />
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ConnectivityProvider>
          <AuthProvider>
            <LocationProvider>
              <EnvironmentProvider>
                <AssistantProvider>
                  <RootShell />
                </AssistantProvider>
              </EnvironmentProvider>
            </LocationProvider>
          </AuthProvider>
        </ConnectivityProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
