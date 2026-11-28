import { Tabs } from 'expo-router';
import {
  Navigation,
  Trophy,
  User,
  Users,
  Wind,
} from 'lucide-react-native';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAssistant } from '@/context/AssistantContext';
import { useTheme } from '@/context/ThemeContext';
import { AppTabKey } from '@/types/app';

export default function TabLayout() {
  const { colors } = useTheme();
  const { setActiveTab } = useAssistant();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);

  const bindTabFocus = (tab: AppTabKey) => ({
    focus: () => setActiveTab(tab),
  });

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.tabBarBorder,
          borderTopWidth: 1,
          height: 58 + bottomInset,
          paddingTop: 6,
          paddingBottom: bottomInset,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        listeners={bindTabFocus('home')}
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Wind size={size - 2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="challenges"
        listeners={bindTabFocus('challenges')}
        options={{
          title: 'Challenges',
          tabBarIcon: ({ color, size }) => (
            <Trophy size={size - 2} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="drive"
        listeners={bindTabFocus('drive')}
        options={{
          title: 'Drive',
          tabBarIcon: ({ color, size }) => (
            <Navigation size={size - 2} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="leaderboards"
        listeners={bindTabFocus('leaderboards')}
        options={{
          title: 'Leaderboards',
          tabBarIcon: ({ color, size }) => (
            <Users size={size - 2} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        listeners={bindTabFocus('profile')}
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => <User size={size - 2} color={color} />,
        }}
      />
    </Tabs>
  );
}
