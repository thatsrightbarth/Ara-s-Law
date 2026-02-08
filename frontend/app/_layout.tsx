import { Stack } from 'expo-router';
import React from 'react';

export default function RootLayout() {
  return (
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
      <Stack.Screen name="capture" options={{ title: 'Capture Evidence' }} />
      <Stack.Screen name="vault" options={{ title: 'Evidence Vault' }} />
      <Stack.Screen name="export" options={{ title: 'Export Binder' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      <Stack.Screen name="evidence/[id]" options={{ title: 'Evidence Detail' }} />
    </Stack>
  );
}