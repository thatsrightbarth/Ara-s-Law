import { Stack } from 'expo-router';
import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView, Dimensions, StatusBar } from 'react-native';
import { UserProvider } from '../contexts/UserContext';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME } from './theme';
import JesusModeModal from './components/JesusModeModal';

const { width } = Dimensions.get('window');

export default function RootLayout() {
  const [showJesusMode, setShowJesusMode] = useState(false);

  const handleJesusMode = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowJesusMode(true);
  };

  return (
    <UserProvider>
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={THEME.background} />
        
        {/* Warm Header with Jesus Mode Button */}
        <View style={styles.headerContainer}>
          <View style={styles.headerLeft}>
            <Text style={styles.brandText}>YanaSpeak</Text>
          </View>
          
          {/* Jesus Mode Button - Gold Cross */}
          <TouchableOpacity 
            style={styles.jesusButton}
            onPress={handleJesusMode}
            data-testid="jesus-mode-header-btn"
          >
            <Ionicons name="add" size={28} color={THEME.gold} />
          </TouchableOpacity>
        </View>
        
        {/* Main App Content */}
        <View style={styles.mainContent}>
          <Stack
            screenOptions={{
              headerStyle: {
                backgroundColor: THEME.background,
              },
              headerTintColor: THEME.textPrimary,
              headerTitleStyle: {
                fontWeight: '700',
                color: THEME.textPrimary,
              },
              contentStyle: {
                backgroundColor: THEME.background,
              },
            }}
          >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="splash" options={{ headerShown: false }} />
            <Stack.Screen name="yanaspeak" options={{ headerShown: false }} />
            <Stack.Screen name="profile" options={{ title: 'Profile', headerShown: false }} />
            <Stack.Screen name="onboarding" options={{ headerShown: false }} />
            <Stack.Screen name="goals" options={{ headerShown: false }} />
            <Stack.Screen name="voice-shortcuts" options={{ title: 'Voice Commands' }} />
            <Stack.Screen name="lawyer-ready" options={{ title: 'Lawyer Ready' }} />
            <Stack.Screen name="capture" options={{ title: 'Capture Evidence' }} />
            <Stack.Screen name="log-evidence" options={{ title: 'Log Evidence' }} />
            <Stack.Screen name="opponent-discovery" options={{ title: 'Discovery' }} />
            <Stack.Screen name="court-filing" options={{ title: 'File to Court' }} />
            <Stack.Screen name="burton-vault" options={{ title: 'Case Vault' }} />
            <Stack.Screen name="playbook" options={{ title: 'Playbook', headerShown: false }} />
            <Stack.Screen name="vault" options={{ title: 'Evidence Vault' }} />
            <Stack.Screen name="export" options={{ title: 'Export' }} />
            <Stack.Screen name="settings" options={{ title: 'Settings' }} />
            <Stack.Screen name="evidence/[id]" options={{ title: 'Evidence Detail' }} />
          </Stack>
        </View>
        
        {/* Warm Footer */}
        <View style={styles.footerContainer}>
          <Text style={styles.footerText}>You are not alone</Text>
          <Text style={styles.footerTagline}>Speak.</Text>
        </View>
        
        {/* Jesus Mode Modal */}
        <JesusModeModal 
          visible={showJesusMode}
          onClose={() => setShowJesusMode(false)}
        />
      </SafeAreaView>
    </UserProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: THEME.background,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(168, 202, 186, 0.3)',
  },
  headerLeft: {
    flex: 1,
  },
  brandText: {
    fontSize: 22,
    fontWeight: '700',
    color: THEME.sage,
    letterSpacing: 0.5,
  },
  jesusButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: THEME.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: THEME.sage,
    shadowColor: THEME.sage,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  mainContent: {
    flex: 1,
  },
  footerContainer: {
    backgroundColor: THEME.background,
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: THEME.goldBorder,
  },
  footerText: {
    color: THEME.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  footerTagline: {
    color: THEME.gold,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 2,
  },
});