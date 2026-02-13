import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  Modal,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

const US_STATES = [
  "Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut",
  "Delaware", "Florida", "Georgia", "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa",
  "Kansas", "Kentucky", "Louisiana", "Maine", "Maryland", "Massachusetts", "Michigan",
  "Minnesota", "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire",
  "New Jersey", "New Mexico", "New York", "North Carolina", "North Dakota", "Ohio",
  "Oklahoma", "Oregon", "Pennsylvania", "Rhode Island", "South Carolina", "South Dakota",
  "Tennessee", "Texas", "Utah", "Vermont", "Virginia", "Washington", "West Virginia",
  "Wisconsin", "Wyoming"
];

const STATE_CODES: Record<string, string> = {
  "Mississippi": "Mississippi Code 13-1-5",
  "Texas": "Texas Family Code",
  "Louisiana": "Louisiana Civil Code",
  "California": "California Evidence Code",
  "Florida": "Florida Statutes",
};

export default function ExportScreen() {
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({ total: 0, byTag: {} });
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [allTags, setAllTags] = useState<any[]>([]);
  
  // Export settings (saved once)
  const [respondentName, setRespondentName] = useState('Scott Burton');
  const [selectedState, setSelectedState] = useState('Mississippi');
  const [showSettings, setShowSettings] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    loadSettings();
    fetchStats();
    fetchTags();
  }, []);

  const loadSettings = async () => {
    try {
      const saved = await AsyncStorage.getItem('export_settings');
      if (saved) {
        const settings = JSON.parse(saved);
        setRespondentName(settings.respondentName || 'Scott Burton');
        setSelectedState(settings.state || 'Mississippi');
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    } finally {
      setSettingsLoaded(true);
    }
  };

  const saveSettings = async () => {
    try {
      await AsyncStorage.setItem('export_settings', JSON.stringify({
        respondentName,
        state: selectedState,
      }));
      setShowSettings(false);
      Alert.alert('Saved', 'Export settings saved. They will be used for all future exports.');
    } catch (error) {
      console.error('Error saving settings:', error);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/stats`);
      const data = await response.json();
      setStats({
        total: data.total_evidence || 0,
        byTag: {},
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const fetchTags = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/tags`);
      const data = await response.json();
      setAllTags(data || []);
    } catch (error) {
      console.error('Error fetching tags:', error);
    }
  };

  const toggleTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      setSelectedTags(selectedTags.filter(t => t !== tag));
    } else {
      setSelectedTags([...selectedTags, tag]);
    }
  };

  const getDeviceInfo = () => {
    if (Platform.OS === 'web') {
      const ua = navigator.userAgent;
      if (ua.includes('Windows')) return 'Windows Desktop';
      if (ua.includes('Mac')) return 'Mac Desktop';
      if (ua.includes('Linux')) return 'Linux Desktop';
      return 'Web Browser';
    }
    return Platform.OS === 'ios' ? 'iOS Device' : 'Android Device';
  };

  // ONE TAP EXPORT - Works on web AND mobile
  const exportBinder = async () => {
    setLoading(true);
    setShowPreview(false);
    
    try {
      const requestBody = {
        tags: selectedTags.length > 0 ? selectedTags : null,
        respondent_name: respondentName,
        state: selectedState,
        device_info: getDeviceInfo(),
      };

      if (Platform.OS === 'web') {
        // WEB: Direct blob download
        const response = await fetch(`${BACKEND_URL}/api/export/pdf`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
        });

        if (!response.ok) {
          throw new Error('Export failed');
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `evidence_binder_${new Date().toISOString().split('T')[0]}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        
        Alert.alert('Export Complete', 'PDF downloaded to your Downloads folder.');
      } else {
        // MOBILE: Download to device, then share/save
        const filename = `evidence_binder_${Date.now()}.pdf`;
        const fileUri = FileSystem.documentDirectory + filename;
        
        // Download the PDF
        const downloadResult = await FileSystem.downloadAsync(
          `${BACKEND_URL}/api/export/pdf`,
          fileUri,
          {
            headers: { 'Content-Type': 'application/json' },
            httpMethod: 'POST',
            // Note: expo-file-system doesn't support body in downloadAsync
            // So we need to use a different approach for mobile
          }
        );

        // For mobile, we need to make a separate fetch then write
        const response = await fetch(`${BACKEND_URL}/api/export/pdf`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
        });

        if (!response.ok) {
          throw new Error('Export failed');
        }

        const blob = await response.blob();
        const reader = new FileReader();
        
        reader.onloadend = async () => {
          const base64data = reader.result as string;
          const base64 = base64data.split(',')[1];
          
          await FileSystem.writeAsStringAsync(fileUri, base64, {
            encoding: FileSystem.EncodingType.Base64,
          });
          
          // Check if sharing is available
          const canShare = await Sharing.isAvailableAsync();
          if (canShare) {
            await Sharing.shareAsync(fileUri, {
              mimeType: 'application/pdf',
              dialogTitle: 'Save Evidence Binder',
            });
          } else {
            Alert.alert('Export Complete', `PDF saved to: ${fileUri}`);
          }
        };
        
        reader.readAsDataURL(blob);
      }
    } catch (error) {
      console.error('Export error:', error);
      Alert.alert('Export Failed', 'Unable to generate PDF. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <Ionicons name="document-text" size={64} color="#DC143C" />
        <Text style={styles.title}>Export Evidence Binder</Text>
        <Text style={styles.subtitle}>
          One tap. PDF drops. Court-ready.
        </Text>
      </View>

      {/* Stats & Settings */}
      <View style={styles.statsCard}>
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Total Evidence Items:</Text>
          <Text style={styles.statValue}>{stats.total}</Text>
        </View>
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Respondent:</Text>
          <Text style={styles.statValue}>{respondentName}</Text>
        </View>
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Jurisdiction:</Text>
          <Text style={styles.statValue}>{selectedState}</Text>
        </View>
        <TouchableOpacity 
          style={styles.settingsButton}
          onPress={() => setShowSettings(true)}
        >
          <Ionicons name="settings-outline" size={16} color="#DC143C" />
          <Text style={styles.settingsButtonText}>Change Settings</Text>
        </TouchableOpacity>
      </View>

      {/* Filter by Tags */}
      {allTags.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>FILTER BY TAGS (OPTIONAL)</Text>
          <Text style={styles.sectionSubtitle}>
            Leave empty for all evidence
          </Text>
          <View style={styles.tagsContainer}>
            {allTags.slice(0, 10).map((tagData, idx) => {
              const isSelected = selectedTags.includes(tagData.tag);
              return (
                <TouchableOpacity
                  key={idx}
                  style={[
                    styles.tagButton,
                    isSelected && styles.tagButtonSelected,
                  ]}
                  onPress={() => toggleTag(tagData.tag)}
                  data-testid={`tag-filter-${tagData.tag}`}
                >
                  <Text
                    style={[
                      styles.tagButtonText,
                      isSelected && styles.tagButtonTextSelected,
                    ]}
                  >
                    {tagData.tag} ({tagData.count})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      {/* Legal Footer Preview */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>LEGAL FOOTER ON EVERY PAGE</Text>
        <View style={styles.footerPreview}>
          <Text style={styles.footerPreviewText}>
            Exported: [Date in words], [Time] CST.{'\n'}
            Device: {getDeviceInfo()}.{'\n'}
            No edits. No deletions.{'\n'}
            {respondentName}, Pro Se Respondent.{'\n'}
            Under penalty of perjury, {STATE_CODES[selectedState] || `${selectedState} Code`}, this evidence is true and correct.
          </Text>
        </View>
      </View>

      {/* ONE TAP EXPORT BUTTON */}
      <TouchableOpacity
        style={[styles.exportButton, loading && styles.exportButtonDisabled]}
        onPress={exportBinder}
        disabled={loading || stats.total === 0}
        data-testid="export-binder-btn"
      >
        {loading ? (
          <>
            <ActivityIndicator color="#FFFFFF" />
            <Text style={styles.exportButtonText}>GENERATING...</Text>
          </>
        ) : (
          <>
            <Ionicons name="download" size={24} color="#FFFFFF" />
            <Text style={styles.exportButtonText}>EXPORT BINDER</Text>
          </>
        )}
      </TouchableOpacity>

      {stats.total === 0 && (
        <Text style={styles.noEvidenceText}>
          No evidence in vault. Add evidence first.
        </Text>
      )}

      {/* Info */}
      <View style={styles.infoBox}>
        <Ionicons name="information-circle" size={20} color="#888888" />
        <Text style={styles.infoText}>
          Works the same on phone and desktop. PDF downloads to:{'\n'}
          - Phone: Files app (iOS) or Downloads (Android){'\n'}
          - Desktop: Browser downloads folder
        </Text>
      </View>

      {/* Settings Modal */}
      <Modal
        visible={showSettings}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowSettings(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Export Settings</Text>
            <Text style={styles.modalSubtitle}>Set once. Stays forever.</Text>
            
            <Text style={styles.inputLabel}>Your Name (Pro Se Respondent)</Text>
            <TextInput
              style={styles.textInput}
              value={respondentName}
              onChangeText={setRespondentName}
              placeholder="Your full name"
              placeholderTextColor="#666666"
              data-testid="respondent-name-input"
            />
            
            <Text style={styles.inputLabel}>State / Jurisdiction</Text>
            <ScrollView style={styles.stateList} nestedScrollEnabled>
              {US_STATES.map((state) => (
                <TouchableOpacity
                  key={state}
                  style={[
                    styles.stateOption,
                    selectedState === state && styles.stateOptionSelected,
                  ]}
                  onPress={() => setSelectedState(state)}
                  data-testid={`state-option-${state}`}
                >
                  <Text
                    style={[
                      styles.stateOptionText,
                      selectedState === state && styles.stateOptionTextSelected,
                    ]}
                  >
                    {state}
                  </Text>
                  {selectedState === state && (
                    <Ionicons name="checkmark" size={20} color="#DC143C" />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
            
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setShowSettings(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveButton}
                onPress={saveSettings}
                data-testid="save-settings-btn"
              >
                <Text style={styles.saveButtonText}>Save Settings</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  header: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 16,
  },
  subtitle: {
    fontSize: 16,
    color: '#FFD700',
    textAlign: 'center',
    marginTop: 8,
    fontWeight: '600',
  },
  statsCard: {
    backgroundColor: '#0A0A0A',
    marginHorizontal: 16,
    marginBottom: 24,
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  statLabel: {
    color: '#888888',
    fontSize: 14,
  },
  statValue: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  settingsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    paddingVertical: 8,
    gap: 6,
  },
  settingsButtonText: {
    color: '#FFD700',
    fontSize: 14,
    fontWeight: '600',
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  sectionTitle: {
    color: '#888888',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 4,
  },
  sectionSubtitle: {
    color: '#666666',
    fontSize: 14,
    marginBottom: 12,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#333333',
    gap: 6,
  },
  tagButtonSelected: {
    backgroundColor: '#FFD700',
    borderColor: '#FFD700',
  },
  tagButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
  },
  tagButtonTextSelected: {
    color: '#000000',
    fontWeight: '600',
  },
  footerPreview: {
    backgroundColor: '#0A0A0A',
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#FFD700',
  },
  footerPreviewText: {
    color: '#CCCCCC',
    fontSize: 12,
    lineHeight: 20,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  exportButton: {
    backgroundColor: '#FF0000',
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    borderRadius: 12,
    gap: 12,
    marginBottom: 16,
  },
  exportButtonDisabled: {
    opacity: 0.6,
  },
  exportButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  noEvidenceText: {
    color: '#888888',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: '#1A1A1A',
    marginHorizontal: 16,
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  infoText: {
    flex: 1,
    color: '#888888',
    fontSize: 13,
    lineHeight: 20,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 24,
    width: '90%',
    maxWidth: 400,
    maxHeight: '80%',
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  modalSubtitle: {
    color: '#888888',
    fontSize: 14,
    marginBottom: 20,
  },
  inputLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: '#2A2A2A',
    borderRadius: 8,
    padding: 12,
    color: '#FFFFFF',
    fontSize: 16,
    marginBottom: 20,
  },
  stateList: {
    maxHeight: 200,
    marginBottom: 20,
  },
  stateOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  stateOptionSelected: {
    backgroundColor: '#2A2A2A',
  },
  stateOptionText: {
    color: '#888888',
    fontSize: 16,
  },
  stateOptionTextSelected: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    backgroundColor: '#2A2A2A',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#888888',
    fontSize: 16,
    fontWeight: '600',
  },
  saveButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    backgroundColor: '#DC143C',
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
