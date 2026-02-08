import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as IntentLauncher from 'expo-intent-launcher';

export default function VoiceShortcutsScreen() {
  const [araLogEnabled, setAraLogEnabled] = useState(false);
  const [jesusLayerEnabled, setJesusLayerEnabled] = useState(false);

  const setupSiriShortcut = async (phrase: string) => {
    if (Platform.OS === 'ios') {
      Alert.alert(
        'Setup Siri Shortcut',
        `To enable "${phrase}", follow these steps:\n\n1. Open Settings app\n2. Go to Siri & Search\n3. Tap "All Shortcuts"\n4. Find Ara\'s Law\n5. Tap "+" and record: "${phrase}"`,
        [
          { text: 'Open Settings', onPress: () => Linking.openURL('App-prefs://') },
          { text: 'Done', style: 'cancel' }
        ]
      );
    } else {
      Alert.alert(
        'Setup Voice Command',
        `To enable "${phrase}", follow these steps:\n\n1. Open Google Assistant settings\n2. Go to Routines\n3. Create new routine\n4. Starter: When you say "${phrase}"\n5. Action: Open Ara\'s Law`,
        [{ text: 'OK' }]
      );
    }
  };

  const enableAraLog = async () => {
    await AsyncStorage.setItem('ara_log_shortcut', 'true');
    setAraLogEnabled(true);
    setupSiriShortcut('Ara log');
  };

  const enableJesusLayer = async () => {
    await AsyncStorage.setItem('jesus_layer_shortcut', 'true');
    setJesusLayerEnabled(true);
    setupSiriShortcut('Not today Jesus');
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Ionicons name="mic" size={64} color="#DC143C" />
        <Text style={styles.title}>Voice Commands</Text>
        <Text style={styles.subtitle}>Log without opening the app</Text>
      </View>

      {/* Ara Log Shortcut */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Ionicons name="mic-circle" size={40} color="#DC143C" />
          <View style={styles.cardInfo}>
            <Text style={styles.cardTitle}>Ara Log</Text>
            <Text style={styles.cardDesc}>Quick voice logging anytime</Text>
          </View>
        </View>

        <View style={styles.exampleBox}>
          <Text style={styles.exampleLabel}>Say:</Text>
          <Text style={styles.exampleText}>"Hey Siri, Ara log"</Text>
          <Text style={styles.exampleLabel}>Then:</Text>
          <Text style={styles.exampleText}>"Emily let me stay. Kids ate pizza."</Text>
        </View>

        <TouchableOpacity
          style={[styles.setupButton, araLogEnabled && styles.setupButtonActive]}
          onPress={enableAraLog}
          disabled={araLogEnabled}
        >
          <Text style={styles.setupButtonText}>
            {araLogEnabled ? '✓ Enabled' : 'Setup Now'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Jesus Layer */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Ionicons name="shield-checkmark" size={40} color="#DC143C" />
          <View style={styles.cardInfo}>
            <Text style={styles.cardTitle}>Jesus Layer (Optional)</Text>
            <Text style={styles.cardDesc}>Emergency phrase activation</Text>
          </View>
        </View>

        <View style={styles.exampleBox}>
          <Text style={styles.exampleLabel}>Say:</Text>
          <Text style={styles.exampleText}>"Not today, Jesus"</Text>
          <Text style={styles.exampleLabel}>Result:</Text>
          <Text style={styles.exampleText}>5-min audio starts. Silent. Encrypted.</Text>
        </View>

        <TouchableOpacity
          style={[styles.setupButton, jesusLayerEnabled && styles.setupButtonActive]}
          onPress={enableJesusLayer}
          disabled={jesusLayerEnabled}
        >
          <Text style={styles.setupButtonText}>
            {jesusLayerEnabled ? '✓ Enabled' : 'Setup Now'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* How It Works */}
      <View style={styles.infoBox}>
        <Text style={styles.infoTitle}>How It Works:</Text>
        <Text style={styles.infoText}>
          1. Say the phrase to Siri/Google Assistant{'\n'}
          2. App opens in background{'\n'}
          3. Mic listens for 10 seconds{'\n'}
          4. Auto-logs with GPS, timestamp, Bates stamp{'\n'}
          5. Whispers back: "Logged. You're covered."
        </Text>
      </View>

      {/* Privacy Note */}
      <View style={styles.privacyBox}>
        <Ionicons name="lock-closed" size={16} color="#4CAF50" />
        <Text style={styles.privacyText}>
          No one sees the app open. No screen flash. 100% offline. Encrypted.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
    padding: 16,
  },
  header: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 16,
  },
  subtitle: {
    fontSize: 14,
    color: '#888888',
    marginTop: 8,
  },
  card: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  cardInfo: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cardDesc: {
    fontSize: 14,
    color: '#888888',
    marginTop: 4,
  },
  exampleBox: {
    backgroundColor: '#0A0A0A',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  exampleLabel: {
    fontSize: 12,
    color: '#666666',
    marginTop: 8,
  },
  exampleText: {
    fontSize: 14,
    color: '#DC143C',
    fontStyle: 'italic',
    marginTop: 4,
  },
  setupButton: {
    backgroundColor: '#DC143C',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  setupButtonActive: {
    backgroundColor: '#4CAF50',
  },
  setupButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  infoBox: {
    backgroundColor: '#1A1A1A',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#888888',
    lineHeight: 22,
  },
  privacyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0A0A0A',
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  privacyText: {
    flex: 1,
    fontSize: 12,
    color: '#4CAF50',
  },
});
