import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity, Modal, StyleSheet, Linking, Dimensions } from 'react-native';
import { UserProvider } from '../contexts/UserContext';
import { Ionicons } from '@expo/vector-icons';

// Brand Colors - Black, White, Gold, Red
const COLORS = {
  background: '#000000',
  text: '#FFFFFF',
  gold: '#FFD700',
  red: '#FF0000',
  darkCard: '#0A0A0A',
};

// YanaSpeak Logo from Dropbox
const YANASPEAK_LOGO = require('../assets/images/yanaspeak-logo.jpg');

function YanaSpeakModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          
          <Image 
            source={{ uri: YANASPEAK_LOGO }} 
            style={styles.modalLogo}
            resizeMode="contain"
          />
          
          <Text style={styles.modalTitle}>What is YANAspeak?</Text>
          <Text style={styles.modalText}>
            YANAspeak connects you with others who understand your journey. 
            You are not alone. Share, listen, and heal together in safe audio rooms.
          </Text>
          
          <TouchableOpacity 
            style={styles.modalButton}
            onPress={() => {
              // Link to audio rooms - placeholder
              Linking.openURL('https://yanaspeak.com/rooms');
              onClose();
            }}
          >
            <Ionicons name="headset" size={20} color="#000000" />
            <Text style={styles.modalButtonText}>Join Audio Rooms</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.modalButton, styles.mutedButton]}
            onPress={onClose}
          >
            <Ionicons name="volume-mute" size={20} color="#FFFFFF" />
            <Text style={[styles.modalButtonText, styles.mutedButtonText]}>Mute / Leave</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

export default function RootLayout() {
  const [showYanaModal, setShowYanaModal] = useState(false);

  return (
    <UserProvider>
      <View style={styles.container}>
        {/* YANAspeak Header Logo - Gold on Black, centered */}
        <View style={styles.headerContainer}>
          <Image 
            source={{ uri: YANASPEAK_LOGO }} 
            style={styles.headerLogo}
            resizeMode="contain"
          />
        </View>
        
        {/* Main App Content */}
        <View style={styles.mainContent}>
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
            <Stack.Screen name="capture" options={{ title: 'Capture Evidence (Legacy)' }} />
            <Stack.Screen name="log-evidence" options={{ title: 'Log Evidence' }} />
            <Stack.Screen name="opponent-discovery" options={{ title: 'Opponent Discovery' }} />
            <Stack.Screen name="court-filing" options={{ title: 'File to Court' }} />
            <Stack.Screen name="burton-vault" options={{ title: 'Burton Case Vault' }} />
            <Stack.Screen name="playbook" options={{ title: 'Playbook', headerShown: false }} />
            <Stack.Screen name="yanaspeak" options={{ title: 'YanaSpeak', headerShown: false }} />
            <Stack.Screen name="vault" options={{ title: 'Evidence Vault' }} />
            <Stack.Screen name="export" options={{ title: 'Export Binder' }} />
            <Stack.Screen name="settings" options={{ title: 'Settings' }} />
            <Stack.Screen name="evidence/[id]" options={{ title: 'Evidence Detail' }} />
          </Stack>
        </View>
        
        {/* YANAspeak Footer - White text, 12pt, tappable */}
        <TouchableOpacity 
          style={styles.footerContainer}
          onPress={() => setShowYanaModal(true)}
          activeOpacity={0.7}
        >
          <Text style={styles.footerText}>Powered by YANAspeak</Text>
          <Text style={styles.footerTagline}>You are not alone. Speak.</Text>
        </TouchableOpacity>
        
        {/* YANAspeak Modal */}
        <YanaSpeakModal 
          visible={showYanaModal} 
          onClose={() => setShowYanaModal(false)} 
        />
      </View>
    </UserProvider>
  );
}

const { width } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  headerContainer: {
    backgroundColor: COLORS.background,
    alignItems: 'center',
    paddingTop: 50,
    paddingBottom: 10,
  },
  headerLogo: {
    width: 120,
    height: 36,
  },
  mainContent: {
    flex: 1,
  },
  footerContainer: {
    backgroundColor: COLORS.background,
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: 2,
    borderTopColor: COLORS.gold,
  },
  footerText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '500',
  },
  footerTagline: {
    color: COLORS.gold,
    fontSize: 10,
    fontStyle: 'italic',
    marginTop: 2,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: COLORS.darkCard,
    borderRadius: 16,
    padding: 24,
    width: width - 48,
    maxWidth: 400,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.gold,
  },
  closeButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    padding: 4,
  },
  modalLogo: {
    width: 160,
    height: 48,
    marginBottom: 20,
  },
  modalTitle: {
    color: COLORS.gold,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 12,
  },
  modalText: {
    color: COLORS.text,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  modalButton: {
    backgroundColor: COLORS.gold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 8,
    width: '100%',
    gap: 10,
    marginBottom: 12,
  },
  modalButtonText: {
    color: COLORS.background,
    fontSize: 16,
    fontWeight: '700',
  },
  mutedButton: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: COLORS.text,
  },
  mutedButtonText: {
    color: COLORS.text,
  },
});