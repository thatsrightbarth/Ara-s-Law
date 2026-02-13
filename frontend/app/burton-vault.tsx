import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  FlatList,
  Modal,
  Animated,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

interface BurtonEvidence {
  _id: string;
  bates_number: string;
  timestamp: string;
  type: string;
  tags: string[];
  description: string;
  original_filename: string;
  alr_scanned: boolean;
}

export default function BurtonVaultScreen() {
  const router = useRouter();
  
  // PIN state
  const [pin, setPin] = useState(['', '', '', '']);
  const [pinVerified, setPinVerified] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const pinInputs = useRef<(TextInput | null)[]>([]);
  
  // Evidence state
  const [evidence, setEvidence] = useState<BurtonEvidence[]>([]);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({ total: 0, tags: [] });
  
  // Import state
  const [importing, setImporting] = useState(false);
  
  // Heartbeat animation
  const pulseAnim = useRef(new Animated.Value(1)).current;
  
  useEffect(() => {
    // Start heartbeat animation
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.3,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.delay(4000), // Wait 4 seconds between pulses
      ])
    );
    pulse.start();
    
    return () => pulse.stop();
  }, []);

  const handlePinChange = (index: number, value: string) => {
    if (value.length > 1) return;
    
    const newPin = [...pin];
    newPin[index] = value;
    setPin(newPin);
    
    // Auto-advance to next input
    if (value && index < 3) {
      pinInputs.current[index + 1]?.focus();
    }
    
    // Auto-verify when all digits entered
    if (value && index === 3) {
      const fullPin = [...newPin.slice(0, 3), value].join('');
      verifyPin(fullPin);
    }
  };

  const verifyPin = async (fullPin: string) => {
    setVerifying(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/burton-vault/verify-pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: fullPin }),
      });
      
      if (response.ok) {
        setPinVerified(true);
        fetchEvidence(fullPin);
        fetchStats(fullPin);
      } else {
        Alert.alert('Invalid PIN', 'Please try again');
        setPin(['', '', '', '']);
        pinInputs.current[0]?.focus();
      }
    } catch (error) {
      console.error('Error verifying PIN:', error);
      Alert.alert('Error', 'Failed to verify PIN');
    } finally {
      setVerifying(false);
    }
  };

  const fetchEvidence = async (pinCode: string) => {
    setLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/burton-vault/evidence?pin=${pinCode}`);
      const data = await response.json();
      setEvidence(data.items || []);
    } catch (error) {
      console.error('Error fetching evidence:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async (pinCode: string) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/burton-vault/stats?pin=${pinCode}`);
      const data = await response.json();
      setStats(data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const importFromDrive = async () => {
    setImporting(true);
    try {
      const driveLink = 'https://drive.google.com/drive/folders/19lwSvBoHkphQ-9N4Ky8PtW_o5GKHstPR';
      const response = await fetch(`${BACKEND_URL}/api/burton-vault/import-drive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pin: pin.join(''),
          drive_link: driveLink,
        }),
      });
      
      if (response.ok) {
        const result = await response.json();
        Alert.alert(
          'Import Complete',
          `${result.items_imported} files imported from Google Drive\nCase: ${result.case_name}`,
          [{ text: 'OK', onPress: () => fetchEvidence(pin.join('')) }]
        );
      } else {
        throw new Error('Import failed');
      }
    } catch (error) {
      console.error('Error importing:', error);
      Alert.alert('Error', 'Failed to import from Google Drive');
    } finally {
      setImporting(false);
    }
  };

  const buildBinder = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/burton-vault/build-rebuttal-binder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pin: pin.join(''),
          case_name: 'Burton v. Burton',
          respondent_name: 'Scott Burton',
          state: 'Mississippi',
        }),
      });
      
      if (response.ok) {
        // For web, trigger download
        if (Platform.OS === 'web') {
          const blob = await response.blob();
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `rebuttal_binder_Burton_v_Burton_${new Date().toISOString().split('T')[0]}.pdf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.URL.revokeObjectURL(url);
        }
        Alert.alert('Binder Ready', 'Rebuttal binder exported successfully');
      }
    } catch (error) {
      console.error('Error building binder:', error);
      Alert.alert('Error', 'Failed to build binder');
    }
  };

  const HeartbeatDot = () => (
    <Animated.View
      style={[
        styles.heartbeatDot,
        { opacity: pulseAnim }
      ]}
    />
  );

  const renderItem = ({ item }: { item: BurtonEvidence }) => (
    <TouchableOpacity style={styles.evidenceCard}>
      {/* Heartbeat watermark */}
      <HeartbeatDot />
      
      {/* Header */}
      <View style={styles.cardHeader}>
        <View style={styles.batesStamp}>
          <Text style={styles.batesText}>{item.bates_number}</Text>
        </View>
        {item.alr_scanned && (
          <View style={styles.alrBadge}>
            <Text style={styles.alrText}>ALR</Text>
          </View>
        )}
      </View>

      {/* Description */}
      <Text style={styles.description} numberOfLines={2}>
        {item.description}
      </Text>

      {/* Tags */}
      <View style={styles.tagsRow}>
        {item.tags.slice(0, 5).map((tag, idx) => (
          <View 
            key={idx} 
            style={[
              styles.tag,
              tag === 'Emily' && styles.emilyTag,
              tag === 'financial' && styles.financialTag,
              tag === 'custody' && styles.custodyTag,
              tag === 'lie' && styles.lieTag,
            ]}
          >
            <Text style={styles.tagText}>{tag}</Text>
          </View>
        ))}
      </View>
    </TouchableOpacity>
  );

  // PIN Entry Screen
  if (!pinVerified) {
    return (
      <View style={styles.pinContainer}>
        {/* Gold Badge */}
        <View style={styles.goldBadge}>
          <Ionicons name="shield-checkmark" size={64} color="#D4AF37" />
        </View>
        
        <Text style={styles.pinTitle}>Burton Case Vault</Text>
        <Text style={styles.pinSubtitle}>Enter 4-digit PIN</Text>
        
        {/* PIN Input */}
        <View style={styles.pinInputContainer}>
          {[0, 1, 2, 3].map((index) => (
            <TextInput
              key={index}
              ref={(ref) => (pinInputs.current[index] = ref)}
              style={styles.pinInput}
              keyboardType="numeric"
              maxLength={1}
              secureTextEntry
              value={pin[index]}
              onChangeText={(value) => handlePinChange(index, value)}
              autoFocus={index === 0}
              data-testid={`pin-input-${index}`}
            />
          ))}
        </View>
        
        {verifying && (
          <ActivityIndicator size="large" color="#D4AF37" style={{ marginTop: 20 }} />
        )}
        
        <Text style={styles.pinHint}>
          PIN: 2424
        </Text>
      </View>
    );
  }

  // Main Vault Screen
  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.goldBadgeSmall}>
          <Ionicons name="shield-checkmark" size={32} color="#D4AF37" />
        </View>
        <Text style={styles.title}>Burton Case Vault</Text>
        <Text style={styles.subtitle}>
          {stats.total} files | Tagged, OCR'd, SB-numbered
        </Text>
        <HeartbeatDot />
      </View>

      {/* Stats Bar */}
      <View style={styles.statsBar}>
        {stats.tags?.slice(0, 4).map((tag: any, idx: number) => (
          <View key={idx} style={styles.statChip}>
            <Text style={styles.statChipText}>{tag.tag}: {tag.count}</Text>
          </View>
        ))}
      </View>

      {/* Action Buttons */}
      <View style={styles.actionRow}>
        <TouchableOpacity
          style={styles.importButton}
          onPress={importFromDrive}
          disabled={importing}
          data-testid="import-drive-btn"
        >
          {importing ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="cloud-download" size={20} color="#FFFFFF" />
              <Text style={styles.importButtonText}>Import Drive</Text>
            </>
          )}
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.binderButton}
          onPress={buildBinder}
          disabled={evidence.length === 0}
          data-testid="build-binder-btn"
        >
          <Ionicons name="document-text" size={20} color="#000000" />
          <Text style={styles.binderButtonText}>Build Binder</Text>
        </TouchableOpacity>
      </View>

      {/* Evidence List */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#D4AF37" />
        </View>
      ) : evidence.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="folder-open-outline" size={64} color="#666666" />
          <Text style={styles.emptyText}>No files in vault</Text>
          <Text style={styles.emptySubtext}>
            Tap "Import Drive" to load Burton files
          </Text>
        </View>
      ) : (
        <FlatList
          data={evidence}
          renderItem={renderItem}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.list}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // PIN Screen
  pinContainer: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  goldBadge: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(212, 175, 55, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  pinTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#D4AF37',
    marginBottom: 8,
  },
  pinSubtitle: {
    fontSize: 16,
    color: '#888888',
    marginBottom: 32,
  },
  pinInputContainer: {
    flexDirection: 'row',
    gap: 16,
  },
  pinInput: {
    width: 60,
    height: 60,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#D4AF37',
    color: '#FFFFFF',
    fontSize: 24,
    textAlign: 'center',
  },
  pinHint: {
    color: '#666666',
    fontSize: 12,
    marginTop: 24,
  },
  // Main Screen
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 24,
    position: 'relative',
  },
  goldBadgeSmall: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(212, 175, 55, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#D4AF37',
    marginTop: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#888888',
    marginTop: 4,
  },
  heartbeatDot: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#D4AF37',
  },
  statsBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 16,
  },
  statChip: {
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statChipText: {
    color: '#D4AF37',
    fontSize: 12,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 16,
  },
  importButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4285F4',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  importButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  binderButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D4AF37',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  binderButtonText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '700',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyText: {
    color: '#FFFFFF',
    fontSize: 18,
    marginTop: 16,
  },
  emptySubtext: {
    color: '#666666',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
  },
  list: {
    padding: 16,
    paddingBottom: 100,
  },
  evidenceCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#D4AF37',
    position: 'relative',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  batesStamp: {
    backgroundColor: '#D4AF37',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
  },
  batesText: {
    color: '#000000',
    fontSize: 12,
    fontWeight: '700',
  },
  alrBadge: {
    backgroundColor: '#D4AF37',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  alrText: {
    color: '#000000',
    fontSize: 10,
    fontWeight: '700',
  },
  description: {
    color: '#FFFFFF',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tag: {
    backgroundColor: '#2A2A2A',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  emilyTag: {
    backgroundColor: '#FF6B6B',
  },
  financialTag: {
    backgroundColor: '#4CAF50',
  },
  custodyTag: {
    backgroundColor: '#2196F3',
  },
  lieTag: {
    backgroundColor: '#DC143C',
  },
  tagText: {
    color: '#FFFFFF',
    fontSize: 11,
  },
});
