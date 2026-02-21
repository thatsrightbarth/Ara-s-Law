import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function HomeScreen() {
  const router = useRouter();

  // Reset onboarding state for testing
  const resetOnboarding = async () => {
    try {
      await AsyncStorage.multiRemove([
        'onboarding_complete',
        'onboarding_skipped',
        'user_profile',
        'user_goals'
      ]);
      router.replace('/onboarding');
    } catch (error) {
      console.log('Error resetting onboarding:', error);
    }
  };

  // Check if onboarding is complete
  React.useEffect(() => {
    const checkOnboarding = async () => {
      try {
        const completed = await AsyncStorage.getItem('onboarding_complete');
        if (!completed) {
          router.replace('/onboarding');
        }
      } catch (error) {
        console.log('Error checking onboarding:', error);
      }
    };
    checkOnboarding();
  }, []);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.logo}>ARA'S LAW</Text>
        <Text style={styles.tagline}>Evidence Vault - Court Proof</Text>
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <Ionicons name="shield-checkmark" size={100} color="#DC143C" />
        </View>
        
        <Text style={styles.title}>Ready. Capture?</Text>
        <Text style={styles.subtitle}>Your evidence vault is active</Text>
        
        {/* FIX 7: Demo Badge with Quick Print */}
        <TouchableOpacity 
          style={styles.demoBadge}
          onPress={() => router.push('/export')}
        >
          <Ionicons name="flash" size={16} color="#FFFFFF" />
          <Text style={styles.demoText}>SCOTT MODE: 50 items | TAP TO PRINT</Text>
        </TouchableOpacity>
      </View>

      {/* Action Buttons */}
      <View style={styles.actions}>
        <TouchableOpacity 
          style={styles.playbookButton}
          onPress={() => router.push('/playbook')}
          data-testid="playbook-btn"
        >
          <Ionicons name="book" size={24} color="#000000" />
          <Text style={styles.playbookButtonText}>PLAYBOOK</Text>
        </TouchableOpacity>

        {/* YanaSpeak Button */}
        <TouchableOpacity 
          style={styles.yanaspeakButton}
          onPress={() => router.push('/yanaspeak')}
          data-testid="yanaspeak-btn"
        >
          <View style={styles.yanaspeakIconContainer}>
            <Ionicons name="chatbubbles" size={24} color="#000000" />
          </View>
          <View style={styles.yanaspeakTextContainer}>
            <Text style={styles.yanaspeakButtonTitle}>YANASPEAK</Text>
            <Text style={styles.yanaspeakButtonSubtitle}>Court-Proof Messaging</Text>
          </View>
          <View style={styles.yanaspeakBadge}>
            <Text style={styles.yanaspeakBadgeText}>NEW</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.primaryButton}
          onPress={() => router.push('/capture')}
        >
          <Ionicons name="camera" size={24} color="#FFFFFF" />
          <Text style={styles.primaryButtonText}>CAPTURE EVIDENCE</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.secondaryButton}
          onPress={() => router.push('/vault')}
        >
          <Ionicons name="folder-open" size={24} color="#DC143C" />
          <Text style={styles.secondaryButtonText}>VIEW VAULT (50)</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.secondaryButton}
          onPress={() => router.push('/export')}
        >
          <Ionicons name="document-text" size={24} color="#DC143C" />
          <Text style={styles.secondaryButtonText}>EXPORT BINDER</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.textButton}
          onPress={() => router.push('/settings')}
        >
          <Text style={styles.textButtonText}>Settings</Text>
        </TouchableOpacity>
      </View>

      {/* Footer */}
      <Text style={styles.footer}>Receipts in. Proof out.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    paddingTop: 60,
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  logo: {
    fontSize: 32,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 2,
  },
  tagline: {
    fontSize: 14,
    color: '#888888',
    marginTop: 4,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  iconContainer: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#888888',
    marginBottom: 24,
  },
  demoBadge: {
    backgroundColor: '#DC143C',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 8,
  },
  demoText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  actions: {
    paddingHorizontal: 24,
    paddingBottom: 40,
    gap: 12,
  },
  playbookButton: {
    backgroundColor: '#D4AF37',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    borderRadius: 12,
    gap: 12,
  },
  playbookButtonText: {
    color: '#000000',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1,
  },
  yanaspeakButton: {
    backgroundColor: '#1A2F1A',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#4CAF50',
    gap: 12,
  },
  yanaspeakIconContainer: {
    backgroundColor: '#4CAF50',
    padding: 10,
    borderRadius: 10,
  },
  yanaspeakTextContainer: {
    flex: 1,
  },
  yanaspeakButtonTitle: {
    color: '#4CAF50',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1,
  },
  yanaspeakButtonSubtitle: {
    color: '#888888',
    fontSize: 12,
    marginTop: 2,
  },
  yanaspeakBadge: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  yanaspeakBadgeText: {
    color: '#000000',
    fontSize: 10,
    fontWeight: '900',
  },
  primaryButton: {
    backgroundColor: '#DC143C',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 12,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: '#DC143C',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 12,
  },
  secondaryButtonText: {
    color: '#DC143C',
    fontSize: 16,
    fontWeight: '700',
  },
  textButton: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  textButtonText: {
    color: '#888888',
    fontSize: 14,
  },
  footer: {
    textAlign: 'center',
    color: '#888888',
    fontSize: 14,
    fontStyle: 'italic',
    paddingBottom: 20,
  },
});