import { Stack } from 'expo-router';
import React from 'react';
import { UserProvider } from '../contexts/UserContext';

export default function RootLayout() {
  return (
    <UserProvider>
      <Stack
        screenOptions={{
          headerStyle: {
            backgroundColor: '#000000',
          },
          headerTintColor: '#FFFFFF',
          headerTitleStyle: {
            fontWeight: '700',
          },
          contentStyle: {
            backgroundColor: '#000000',
          },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="goals" options={{ headerShown: false }} />
        <Stack.Screen name="voice-shortcuts" options={{ title: 'Voice Commands' }} />
        <Stack.Screen name="lawyer-ready" options={{ title: 'Lawyer Ready' }} />
        <Stack.Screen name="capture" options={{ title: 'Capture Evidence' }} />
        <Stack.Screen name="vault" options={{ title: 'Evidence Vault' }} />
        <Stack.Screen name="export" options={{ title: 'Export Binder' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="evidence/[id]" options={{ title: 'Evidence Detail' }} />
      </Stack>
    </UserProvider>
  );
}