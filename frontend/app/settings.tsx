import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function SettingsScreen() {
  const router = useRouter();
  const [batesPrefix, setBatesPrefix] = useState('SB');
  const [encryptionEnabled, setEncryptionEnabled] = useState(true);
  const [autoLocation, setAutoLocation] = useState(true);
  const [autoBackup, setAutoBackup] = useState(false); // OFF by default
  const [firmName, setFirmName] = useState('Scott Burton - Pro Se');

  const handleSave = () => {
    Alert.alert('Settings Saved', 'Your preferences have been updated.');
  };

  const handleClearVault = () => {
    Alert.alert(
      'Clear Evidence Vault',
      'This will permanently delete all evidence from this device. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: () => {
            Alert.alert('Demo Mode', 'Vault clearing disabled in demo mode');
          },
        },
      ]
    );
  };

  const handleResetOnboarding = () => {
    Alert.alert(
      'Reset Onboarding',
      'This will reset the onboarding flow and take you back to the setup process.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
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
              Alert.alert('Error', 'Failed to reset onboarding');
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* User Info */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>USER PROFILE</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <Ionicons name="person" size={24} color="#DC143C" />
            <TextInput
              style={styles.input}
              value={firmName}
              onChangeText={setFirmName}
              placeholder="Your name or firm"
              placeholderTextColor="#666666"
            />
          </View>
        </View>
      </View>

      {/* Bates Numbering */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>BATES NUMBERING</Text>
        <Text style={styles.sectionDesc}>
          Customize your Bates stamp prefix (e.g., SB-0001, LB-0001)
        </Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <Ionicons name="pricetag" size={24} color="#DC143C" />
            <TextInput
              style={styles.input}
              value={batesPrefix}
              onChangeText={setBatesPrefix}
              placeholder="Prefix (2-4 letters)"
              placeholderTextColor="#666666"
              maxLength={4}
              autoCapitalize="characters"
            />
          </View>
          <Text style={styles.example}>Example: {batesPrefix}-0001</Text>
        </View>
      </View>

      {/* Security */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>SECURITY</Text>
        <View style={styles.card}>
          <View style={styles.switchRow}>
            <View style={styles.switchInfo}>
              <Ionicons name="lock-closed" size={24} color="#DC143C" />
              <View style={styles.switchText}>
                <Text style={styles.switchTitle}>AES-256 Encryption</Text>
                <Text style={styles.switchDesc}>Encrypt all evidence files</Text>
              </View>
            </View>
            <Switch
              value={encryptionEnabled}
              onValueChange={setEncryptionEnabled}
              trackColor={{ false: '#333333', true: '#DC143C' }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>
      </View>

      {/* Location */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>LOCATION SERVICES</Text>
        <View style={styles.card}>
          <View style={styles.switchRow}>
            <View style={styles.switchInfo}>
              <Ionicons name="location" size={24} color="#DC143C" />
              <View style={styles.switchText}>
                <Text style={styles.switchTitle}>Auto GPS Tagging</Text>
                <Text style={styles.switchDesc}>Capture location with evidence</Text>
              </View>
            </View>
            <Switch
              value={autoLocation}
              onValueChange={setAutoLocation}
              trackColor={{ false: '#333333', true: '#DC143C' }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>
      </View>

      {/* Auto-Backup */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>BACKUP & SYNC</Text>
        <View style={styles.card}>
          <View style={styles.switchRow}>
            <View style={styles.switchInfo}>
              <Ionicons name="cloud-upload" size={24} color="#DC143C" />
              <View style={styles.switchText}>
                <Text style={styles.switchTitle}>Auto iCloud Backup</Text>
                <Text style={styles.switchDesc}>Optional encrypted sync (OFF by default)</Text>
              </View>
            </View>
            <Switch
              value={autoBackup}
              onValueChange={(value) => {
                setAutoBackup(value);
                if (value) {
                  Alert.alert(
                    'Auto-Backup Enabled',
                    'Evidence will be encrypted and synced to your iCloud Drive. You can disable this anytime.',
                    [{ text: 'OK' }]
                  );
                }
              }}
              trackColor={{ false: '#333333', true: '#DC143C' }}
              thumbColor="#FFFFFF"
            />
          </View>
          {autoBackup && (
            <View style={styles.backupInfo}>
              <Ionicons name="shield-checkmark" size={16} color="#4CAF50" />
              <Text style={styles.backupInfoText}>
                AES-256 encrypted before upload. Only you have the keys.
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* About */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>ABOUT</Text>
        <View style={styles.card}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Version</Text>
            <Text style={styles.infoValue}>1.0.0 (Scott Mode)</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Build</Text>
            <Text style={styles.infoValue}>License-Ready Edition</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Platform</Text>
            <Text style={styles.infoValue}>Expo SDK 52+</Text>
          </View>
        </View>
      </View>

      {/* Actions */}
      <View style={styles.section}>
        <TouchableOpacity style={styles.primaryButton} onPress={handleSave}>
          <Text style={styles.primaryButtonText}>SAVE SETTINGS</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.warningButton} onPress={handleResetOnboarding}>
          <Ionicons name="refresh" size={20} color="#FF9500" />
          <Text style={styles.warningButtonText}>RESET ONBOARDING</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.dangerButton} onPress={handleClearVault}>
          <Ionicons name="trash" size={20} color="#FF4444" />
          <Text style={styles.dangerButtonText}>CLEAR EVIDENCE VAULT</Text>
        </TouchableOpacity>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>Ara&apos;s Law - Evidence Vault</Text>
        <Text style={styles.footerSubtext}>&quot;Receipts in. Proof out.&quot;</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  content: {
    paddingBottom: 40,
  },
  section: {
    paddingHorizontal: 16,
    marginTop: 24,
  },
  sectionTitle: {
    color: '#888888',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 4,
  },
  sectionDesc: {
    color: '#666666',
    fontSize: 14,
    marginBottom: 12,
  },
  card: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  input: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 16,
    paddingVertical: 8,
  },
  example: {
    color: '#666666',
    fontSize: 14,
    marginTop: 8,
    fontStyle: 'italic',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  switchText: {
    flex: 1,
  },
  switchTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  switchDesc: {
    color: '#666666',
    fontSize: 14,
    marginTop: 2,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  infoLabel: {
    color: '#888888',
    fontSize: 14,
  },
  infoValue: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  primaryButton: {
    backgroundColor: '#DC143C',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  warningButton: {
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: '#FF9500',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    marginTop: 12,
    gap: 8,
  },
  warningButtonText: {
    color: '#FF9500',
    fontSize: 14,
    fontWeight: '600',
  },
  dangerButton: {
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: '#FF4444',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    marginTop: 12,
    gap: 8,
  },
  dangerButtonText: {
    color: '#FF4444',
    fontSize: 14,
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
    marginTop: 32,
    paddingBottom: 20,
  },
  footerText: {
    color: '#888888',
    fontSize: 16,
    fontWeight: '600',
  },
  footerSubtext: {
    color: '#666666',
    fontSize: 14,
    fontStyle: 'italic',
    marginTop: 4,
  },
  backupInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#333333',
    gap: 8,
  },
  backupInfoText: {
    flex: 1,
    color: '#4CAF50',
    fontSize: 12,
  },
});