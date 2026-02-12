import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Modal,
  ScrollView,
  Platform,
  Dimensions,
  Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Audio } from 'expo-av';
import * as Speech from 'expo-speech';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;
const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface EvidenceItem {
  _id: string;
  bates_number: string;
  timestamp: string;
  type: string;
  tags: string[];
  description: string;
  file_data: string;
  badge?: string;
  title?: string;
  user_note?: string;
}

interface TagCount {
  tag: string;
  count: number;
}

export default function VaultScreen() {
  const router = useRouter();
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [allTags, setAllTags] = useState<TagCount[]>([]);
  const [showTagFilter, setShowTagFilter] = useState(false);
  const [exporting, setExporting] = useState(false);
  
  // Preview state
  const [showPreview, setShowPreview] = useState(false);
  const [previewItems, setPreviewItems] = useState<EvidenceItem[]>([]);
  const [selectedPreviewItem, setSelectedPreviewItem] = useState<EvidenceItem | null>(null);
  
  // Voice recording state (floating mic)
  const [isRecording, setIsRecording] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [voiceProcessing, setVoiceProcessing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  
  // Read Aloud state
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const fetchEvidence = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/evidence?limit=50`);
      const data = await response.json();
      setEvidence(data.items || []);
    } catch (error) {
      console.error('Error fetching evidence:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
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

  useEffect(() => {
    fetchEvidence();
    fetchTags();
  }, []);

  // Pulse animation for recording
  useEffect(() => {
    if (isRecording) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.4, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isRecording]);

  // Toast auto-hide
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  // ========== FLOATING MIC - VOICE RECORDING ==========
  const startQuickRecording = async () => {
    try {
      const { granted } = await Audio.requestPermissionsAsync();
      if (!granted) {
        Alert.alert('Permission Required', 'Microphone access is needed for voice capture.');
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording: newRecording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(newRecording);
      setIsRecording(true);
    } catch (error) {
      console.error('Recording error:', error);
      Alert.alert('Error', 'Failed to start recording');
    }
  };

  const stopQuickRecording = async () => {
    if (!recording) return;

    setIsRecording(false);
    setVoiceProcessing(true);

    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      setRecording(null);

      if (uri) {
        // Send to backend for transcription
        const formData = new FormData();
        const filename = uri.split('/').pop() || 'recording.m4a';
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `audio/${match[1]}` : 'audio/m4a';

        if (Platform.OS === 'web') {
          const response = await fetch(uri);
          const blob = await response.blob();
          formData.append('audio', blob, filename);
        } else {
          formData.append('audio', { uri, name: filename, type } as any);
        }

        const response = await fetch(`${BACKEND_URL}/api/voice/transcribe-and-save`, {
          method: 'POST',
          body: formData,
        });

        if (!response.ok) throw new Error('Transcription failed');

        const result = await response.json();
        setToast(`${result.evidence.bates_number} saved`);
        fetchEvidence(); // Refresh the list
      }
    } catch (error) {
      console.error('Voice processing error:', error);
      setToast('Failed to save');
    } finally {
      setVoiceProcessing(false);
    }
  };

  const handleMicPress = () => {
    if (isRecording) {
      stopQuickRecording();
    } else {
      startQuickRecording();
    }
  };

  // ========== READ ALOUD ==========
  const speakEvidence = (item: EvidenceItem) => {
    // If already speaking this item, stop it
    if (speakingId === item._id) {
      Speech.stop();
      setSpeakingId(null);
      return;
    }

    // Stop any current speech
    Speech.stop();

    // Build the text to speak
    const dateStr = item.timestamp ? new Date(item.timestamp).toLocaleDateString() : '';
    const textToSpeak = `${item.bates_number}. ${dateStr}. ${item.description}`;

    setSpeakingId(item._id);

    Speech.speak(textToSpeak, {
      language: 'en-US',
      pitch: 0.9,       // Slightly lower pitch for flat/serious tone
      rate: 0.85,       // Slower for legal clarity
      onDone: () => setSpeakingId(null),
      onStopped: () => setSpeakingId(null),
      onError: () => setSpeakingId(null),
    });
  };

  const toggleTag = (tag: string) => {
    setSelectedTags(prev => 
      prev.includes(tag) 
        ? prev.filter(t => t !== tag)
        : [...prev, tag]
    );
  };

  // Open preview instead of exporting directly
  const openPreview = () => {
    if (filteredEvidence.length === 0) {
      Alert.alert('No Evidence', 'Please select evidence to export.');
      return;
    }
    setPreviewItems([...filteredEvidence]);
    setShowPreview(true);
  };

  // Remove item from preview
  const removeFromPreview = (itemId: string) => {
    setPreviewItems(prev => prev.filter(item => item._id !== itemId));
  };

  // Export the binder with current preview items
  const exportBinder = async () => {
    if (previewItems.length === 0) {
      Alert.alert('No Evidence', 'Add some evidence to the binder first.');
      return;
    }

    setExporting(true);
    setShowPreview(false);
    setSelectedPreviewItem(null);
    
    try {
      const evidenceIds = previewItems.map(e => e._id);
      
      const response = await fetch(`${BACKEND_URL}/api/export/binder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          evidence_ids: evidenceIds,
        }),
      });

      if (!response.ok) {
        throw new Error('Export failed');
      }

      // For web, create a download link
      if (Platform.OS === 'web') {
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Aras_Law_Burton_v_Burton_Evidence_Binder.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        Alert.alert(
          'Binder Exported!',
          `${previewItems.length} evidence cards exported as PDF.\n\nTitle: Ara's Law – Burton v Burton – Evidence Binder`,
          [{ text: 'OK' }]
        );
      } else {
        // For native, save and share
        const blob = await response.blob();
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64data = reader.result as string;
          const base64 = base64data.split(',')[1];
          const fileUri = FileSystem.documentDirectory + 'Evidence_Binder.pdf';
          await FileSystem.writeAsStringAsync(fileUri, base64, {
            encoding: FileSystem.EncodingType.Base64,
          });
          await Sharing.shareAsync(fileUri);
        };
        reader.readAsDataURL(blob);
        
        Alert.alert(
          'Binder Exported!',
          `${previewItems.length} evidence cards exported.`,
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      console.error('Export error:', error);
      Alert.alert('Export Failed', 'Unable to generate binder. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchEvidence();
  };

  const analyzeForCourt = async () => {
    setAnalyzing(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/analyze/court/report`, {
        method: 'POST',
      });
      
      if (response.ok) {
        // Download the PDF
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        
        Alert.alert(
          'Analysis Complete',
          'Court Risk Report generated successfully. Report shows:\n\n' +
          '• Alienation patterns\n' +
          '• Threat analysis\n' +
          '• Evidence strength ratings\n' +
          '• Exhibit readiness\n\n' +
          'Download ready for sharing.',
          [
            { text: 'OK', style: 'default' }
          ]
        );
      } else {
        throw new Error('Analysis failed');
      }
    } catch (error) {
      console.error('Error analyzing:', error);
      Alert.alert('Error', 'Failed to generate Court Risk Report. Please try again.');
    } finally {
      setAnalyzing(false);
    }
  };

  const filteredEvidence = evidence.filter(item => {
    const matchesSearch = 
      item.bates_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesTags = selectedTags.length === 0 || 
      selectedTags.some(tag => item.tags.includes(tag));
    
    return matchesSearch && matchesTags;
  });

  const renderItem = ({ item }: { item: EvidenceItem }) => {
    const isTranscript = item.type === 'hearing-transcript';
    const isSpeaking = speakingId === item._id;
    
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => router.push(`/evidence/${item._id}`)}
      >
        {/* Play/Speaker Button */}
        <TouchableOpacity 
          style={[styles.playButton, isSpeaking && styles.playButtonActive]}
          onPress={(e) => {
            e.stopPropagation();
            speakEvidence(item);
          }}
        >
          <Ionicons 
            name={isSpeaking ? "stop" : "volume-medium"} 
            size={16} 
            color={isSpeaking ? "#FFFFFF" : "#DC143C"} 
          />
        </TouchableOpacity>

        {/* Bates Stamp */}
        <View style={styles.batesStamp}>
          <Text style={styles.batesText}>{item.bates_number}</Text>
          <Text style={styles.dateText}>
            {new Date(item.timestamp).toLocaleDateString()}
          </Text>
        </View>

        {/* Thumbnail or Transcript Icon */}
        <View style={styles.thumbnailContainer}>
          {isTranscript ? (
            <View style={styles.transcriptIcon}>
              <Ionicons name="document-text" size={28} color="#D4AF37" />
            </View>
          ) : item.file_data ? (
            <Image
              source={{ uri: item.file_data }}
              style={styles.thumbnail}
              resizeMode="cover"
            />
          ) : null}
        </View>

        {/* Info */}
        <View style={styles.info}>
          <Text style={styles.description} numberOfLines={2}>
            {isTranscript ? `"${item.description}"` : item.description}
          </Text>
          <View style={styles.tagsRow}>
            {/* ALR Badge */}
            {item.badge === 'ALR' && (
              <View style={styles.alrBadgeMini}>
                <Text style={styles.alrBadgeMiniText}>ALR</Text>
              </View>
            )}
            <View style={styles.tagsContainer}>
              {item.tags.slice(0, 2).map((tag, idx) => (
                <View key={idx} style={styles.tag}>
                  <Text style={styles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        <Ionicons name="chevron-forward" size={20} color="#666666" />
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#DC143C" />
        <Text style={styles.loadingText}>Loading evidence vault...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#666666" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by Bates, tags, or description..."
          placeholderTextColor="#666666"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={20} color="#666666" />
          </TouchableOpacity>
        )}
      </View>

      {/* Stats + Actions */}
      <View style={styles.statsBar}>
        <View style={styles.statsLeft}>
          <Text style={styles.statsText}>
            Showing {filteredEvidence.length} of {evidence.length} items
          </Text>
          {selectedTags.length > 0 && (
            <TouchableOpacity 
              style={styles.clearTagsBtn}
              onPress={() => setSelectedTags([])}
            >
              <Text style={styles.clearTagsText}>Clear filters</Text>
            </TouchableOpacity>
          )}
        </View>
        <View style={styles.actionButtons}>
          <TouchableOpacity 
            style={styles.filterButton}
            onPress={() => setShowTagFilter(true)}
          >
            <Ionicons name="filter" size={18} color="#DC143C" />
            <Text style={styles.filterText}>
              Filter{selectedTags.length > 0 ? ` (${selectedTags.length})` : ''}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.exportButton, exporting && styles.exportButtonDisabled]}
            onPress={openPreview}
            disabled={exporting || filteredEvidence.length === 0}
          >
            <Ionicons name="document" size={16} color="#FFFFFF" />
            <Text style={styles.exportText}>
              {exporting ? 'Exporting...' : 'Export Binder'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Selected Tags Display */}
      {selectedTags.length > 0 && (
        <ScrollView 
          horizontal 
          style={styles.selectedTagsContainer}
          showsHorizontalScrollIndicator={false}
        >
          {selectedTags.map((tag, idx) => (
            <TouchableOpacity 
              key={idx} 
              style={styles.selectedTag}
              onPress={() => toggleTag(tag)}
            >
              <Text style={styles.selectedTagText}>{tag}</Text>
              <Ionicons name="close" size={14} color="#FFFFFF" />
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* Tag Filter Modal */}
      <Modal
        visible={showTagFilter}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowTagFilter(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filter by Tags</Text>
              <TouchableOpacity onPress={() => setShowTagFilter(false)}>
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSubtitle}>
              Select tags to filter evidence. Selected items will be included in the binder export.
            </Text>
            <ScrollView style={styles.tagsList}>
              {allTags.map((tagItem, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={[
                    styles.tagFilterItem,
                    selectedTags.includes(tagItem.tag) && styles.tagFilterItemSelected
                  ]}
                  onPress={() => toggleTag(tagItem.tag)}
                >
                  <View style={styles.tagFilterLeft}>
                    <Ionicons 
                      name={selectedTags.includes(tagItem.tag) ? "checkbox" : "square-outline"} 
                      size={20} 
                      color={selectedTags.includes(tagItem.tag) ? "#DC143C" : "#666666"} 
                    />
                    <Text style={[
                      styles.tagFilterText,
                      selectedTags.includes(tagItem.tag) && styles.tagFilterTextSelected
                    ]}>
                      {tagItem.tag}
                    </Text>
                  </View>
                  <Text style={styles.tagFilterCount}>{tagItem.count}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <View style={styles.modalFooter}>
              <TouchableOpacity 
                style={styles.modalClearBtn}
                onPress={() => setSelectedTags([])}
              >
                <Text style={styles.modalClearText}>Clear All</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.modalApplyBtn}
                onPress={() => setShowTagFilter(false)}
              >
                <Text style={styles.modalApplyText}>Apply Filter</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Binder Preview Modal */}
      <Modal
        visible={showPreview}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowPreview(false)}
      >
        <View style={styles.previewOverlay}>
          <View style={styles.previewContent}>
            {/* Header */}
            <View style={styles.previewHeader}>
              <View>
                <Text style={styles.previewTitle}>Binder Preview</Text>
                <Text style={styles.previewSubtitle}>
                  {previewItems.length} pages • Tap to view, swipe to remove
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowPreview(false)}>
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {/* Thumbnail Grid */}
            <ScrollView style={styles.previewGrid} contentContainerStyle={styles.previewGridContent}>
              {/* Title Page Card */}
              <View style={styles.titlePageCard}>
                <View style={styles.titlePageInner}>
                  <Text style={styles.titlePageTitle}>Ara's Law</Text>
                  <Text style={styles.titlePageSubtitle}>Burton v Burton</Text>
                  <Text style={styles.titlePageSubtitle}>Evidence Binder</Text>
                  <Text style={styles.titlePageCount}>{previewItems.length} items</Text>
                </View>
                <Text style={styles.pageNumber}>Page 1</Text>
              </View>

              {/* Evidence Thumbnails */}
              {previewItems.map((item, index) => (
                <TouchableOpacity
                  key={item._id}
                  style={styles.thumbnailCard}
                  onPress={() => setSelectedPreviewItem(item)}
                >
                  {/* Remove Button */}
                  <TouchableOpacity
                    style={styles.removeBtn}
                    onPress={() => removeFromPreview(item._id)}
                  >
                    <Ionicons name="close-circle" size={22} color="#DC143C" />
                  </TouchableOpacity>

                  {/* Thumbnail Content */}
                  <View style={styles.thumbnailInner}>
                    <View style={styles.thumbnailBates}>
                      <Text style={styles.thumbnailBatesText}>{item.bates_number}</Text>
                    </View>
                    {item.badge === 'ALR' && (
                      <View style={styles.thumbnailALR}>
                        <Text style={styles.thumbnailALRText}>ALR</Text>
                      </View>
                    )}
                    <Text style={styles.thumbnailDesc} numberOfLines={3}>
                      {item.description}
                    </Text>
                  </View>
                  <Text style={styles.pageNumber}>Page {index + 2}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Export Button */}
            <TouchableOpacity
              style={[styles.exportBinderBtn, previewItems.length === 0 && styles.exportBinderBtnDisabled]}
              onPress={exportBinder}
              disabled={previewItems.length === 0 || exporting}
            >
              <Ionicons name="download" size={20} color="#FFFFFF" />
              <Text style={styles.exportBinderText}>
                {exporting ? 'Generating PDF...' : `Export ${previewItems.length + 1} Pages`}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Full-size Preview Detail Modal */}
      <Modal
        visible={selectedPreviewItem !== null}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setSelectedPreviewItem(null)}
      >
        <TouchableOpacity 
          style={styles.detailOverlay}
          activeOpacity={1}
          onPress={() => setSelectedPreviewItem(null)}
        >
          <View style={styles.detailCard}>
            {selectedPreviewItem && (
              <>
                {/* Bates Header */}
                <View style={styles.detailHeader}>
                  <Text style={styles.detailBates}>{selectedPreviewItem.bates_number}</Text>
                  {selectedPreviewItem.badge === 'ALR' && (
                    <View style={styles.detailALR}>
                      <Text style={styles.detailALRText}>ALR</Text>
                    </View>
                  )}
                </View>

                {/* Type & Date */}
                <Text style={styles.detailMeta}>
                  {selectedPreviewItem.type.replace('-', ' ').toUpperCase()} • {selectedPreviewItem.timestamp?.slice(0, 10)}
                </Text>

                {/* Claim/Description */}
                <Text style={styles.detailLabel}>CLAIM / TESTIMONY</Text>
                <View style={styles.detailQuoteBox}>
                  <Text style={styles.detailQuote}>"{selectedPreviewItem.description}"</Text>
                </View>

                {/* User Note */}
                {selectedPreviewItem.user_note && (
                  <>
                    <Text style={styles.detailLabel}>MY NOTE</Text>
                    <Text style={styles.detailNote}>{selectedPreviewItem.user_note}</Text>
                  </>
                )}

                {/* Tags */}
                <View style={styles.detailTags}>
                  {selectedPreviewItem.tags.slice(0, 5).map((tag, idx) => (
                    <View key={idx} style={styles.detailTag}>
                      <Text style={styles.detailTagText}>{tag}</Text>
                    </View>
                  ))}
                </View>

                {/* Footer */}
                <Text style={styles.detailFooter}>
                  Scott Burton, Pro Se Respondent – Verified
                </Text>

                {/* Remove Button */}
                <TouchableOpacity
                  style={styles.detailRemoveBtn}
                  onPress={() => {
                    removeFromPreview(selectedPreviewItem._id);
                    setSelectedPreviewItem(null);
                  }}
                >
                  <Ionicons name="trash" size={18} color="#FFFFFF" />
                  <Text style={styles.detailRemoveText}>Remove from Binder</Text>
                </TouchableOpacity>

                <Text style={styles.detailTapHint}>Tap anywhere to close</Text>
              </>
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Evidence List */}
      <FlatList
        data={filteredEvidence}
        renderItem={renderItem}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#DC143C"
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="folder-open-outline" size={64} color="#666666" />
            <Text style={styles.emptyText}>No evidence found</Text>
            <Text style={styles.emptySubtext}>Try adjusting your search</Text>
          </View>
        }
      />

      {/* Floating Mic Button */}
      <Animated.View style={[
        styles.floatingMicContainer,
        { transform: [{ scale: isRecording ? pulseAnim : 1 }] }
      ]}>
        <TouchableOpacity
          style={[
            styles.floatingMic,
            isRecording && styles.floatingMicRecording,
            voiceProcessing && styles.floatingMicProcessing
          ]}
          onPress={handleMicPress}
          disabled={voiceProcessing}
        >
          {voiceProcessing ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons 
              name={isRecording ? "stop" : "mic"} 
              size={28} 
              color="#FFFFFF" 
            />
          )}
        </TouchableOpacity>
        {isRecording && (
          <Text style={styles.floatingMicLabel}>Recording...</Text>
        )}
      </Animated.View>

      {/* Toast */}
      {toast && (
        <Animated.View style={styles.toast}>
          <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
          <Text style={styles.toastText}>{toast}</Text>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  centerContainer: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#FFFFFF',
    marginTop: 16,
    fontSize: 16,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    marginHorizontal: 16,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 12,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 16,
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  statsText: {
    color: '#888888',
    fontSize: 14,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterText: {
    color: '#DC143C',
    fontSize: 14,
    fontWeight: '600',
  },
  analyzeButton: {
    backgroundColor: '#DC143C',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  analyzeText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  card: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  batesStamp: {
    backgroundColor: '#DC143C',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    minWidth: 80,
  },
  batesText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  dateText: {
    color: '#FFFFFF',
    fontSize: 10,
    marginTop: 2,
  },
  thumbnailContainer: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: '#2A2A2A',
    overflow: 'hidden',
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  info: {
    flex: 1,
    gap: 6,
  },
  description: {
    color: '#FFFFFF',
    fontSize: 14,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tag: {
    backgroundColor: '#2A2A2A',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  tagText: {
    color: '#888888',
    fontSize: 11,
  },
  transcriptIcon: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1A1A1A',
  },
  alrBadgeMini: {
    backgroundColor: '#D4AF37',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
  },
  alrBadgeMiniText: {
    color: '#000000',
    fontSize: 9,
    fontWeight: '800',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingTop: 60,
  },
  emptyText: {
    color: '#FFFFFF',
    fontSize: 18,
    marginTop: 16,
  },
  emptySubtext: {
    color: '#666666',
    fontSize: 14,
    marginTop: 8,
  },
  // New styles for filter and export
  statsLeft: {
    flex: 1,
  },
  clearTagsBtn: {
    marginTop: 4,
  },
  clearTagsText: {
    color: '#DC143C',
    fontSize: 12,
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  exportButton: {
    backgroundColor: '#D4AF37',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  exportButtonDisabled: {
    opacity: 0.5,
  },
  exportText: {
    color: '#000000',
    fontSize: 13,
    fontWeight: '700',
  },
  selectedTagsContainer: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    maxHeight: 40,
  },
  selectedTag: {
    backgroundColor: '#DC143C',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
    gap: 4,
  },
  selectedTagText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1A1A1A',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 20,
    paddingBottom: 40,
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  modalSubtitle: {
    color: '#888888',
    fontSize: 13,
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  tagsList: {
    paddingHorizontal: 20,
  },
  tagFilterItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2A2A2A',
  },
  tagFilterItemSelected: {
    backgroundColor: 'rgba(220, 20, 60, 0.1)',
    marginHorizontal: -20,
    paddingHorizontal: 20,
  },
  tagFilterLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tagFilterText: {
    color: '#FFFFFF',
    fontSize: 15,
  },
  tagFilterTextSelected: {
    color: '#DC143C',
    fontWeight: '600',
  },
  tagFilterCount: {
    color: '#666666',
    fontSize: 13,
  },
  modalFooter: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 12,
  },
  modalClearBtn: {
    flex: 1,
    backgroundColor: '#2A2A2A',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalClearText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  modalApplyBtn: {
    flex: 2,
    backgroundColor: '#DC143C',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalApplyText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  // Preview Modal Styles
  previewOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
  },
  previewContent: {
    flex: 1,
    paddingTop: 60,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#2A2A2A',
  },
  previewTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '700',
  },
  previewSubtitle: {
    color: '#888888',
    fontSize: 13,
    marginTop: 4,
  },
  previewGrid: {
    flex: 1,
  },
  previewGridContent: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
    gap: 12,
  },
  titlePageCard: {
    width: (SCREEN_WIDTH - 48) / 3,
    height: 160,
    backgroundColor: '#DC143C',
    borderRadius: 8,
    padding: 10,
    justifyContent: 'space-between',
  },
  titlePageInner: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  titlePageTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  titlePageSubtitle: {
    color: '#FFFFFF',
    fontSize: 10,
    opacity: 0.9,
  },
  titlePageCount: {
    color: '#FFFFFF',
    fontSize: 9,
    marginTop: 8,
    opacity: 0.7,
  },
  thumbnailCard: {
    width: (SCREEN_WIDTH - 48) / 3,
    height: 160,
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    padding: 8,
    justifyContent: 'space-between',
    position: 'relative',
  },
  removeBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    zIndex: 10,
    backgroundColor: '#000000',
    borderRadius: 11,
  },
  thumbnailInner: {
    flex: 1,
    gap: 6,
  },
  thumbnailBates: {
    backgroundColor: '#DC143C',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  thumbnailBatesText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
  thumbnailALR: {
    backgroundColor: '#D4AF37',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 3,
    alignSelf: 'flex-start',
  },
  thumbnailALRText: {
    color: '#000000',
    fontSize: 7,
    fontWeight: '800',
  },
  thumbnailDesc: {
    color: '#AAAAAA',
    fontSize: 9,
    lineHeight: 12,
  },
  pageNumber: {
    color: '#666666',
    fontSize: 9,
    textAlign: 'center',
  },
  exportBinderBtn: {
    backgroundColor: '#DC143C',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 20,
    marginBottom: 40,
    paddingVertical: 16,
    borderRadius: 12,
    gap: 10,
  },
  exportBinderBtnDisabled: {
    opacity: 0.5,
  },
  exportBinderText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  // Detail Modal Styles
  detailOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  detailCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 500,
    maxHeight: '80%',
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  detailBates: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
  },
  detailALR: {
    backgroundColor: '#D4AF37',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  detailALRText: {
    color: '#000000',
    fontSize: 12,
    fontWeight: '800',
  },
  detailMeta: {
    color: '#888888',
    fontSize: 12,
    marginBottom: 16,
  },
  detailLabel: {
    color: '#DC143C',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 6,
    letterSpacing: 1,
  },
  detailQuoteBox: {
    backgroundColor: '#0A0A0A',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  detailQuote: {
    color: '#FFFFFF',
    fontSize: 14,
    fontStyle: 'italic',
    lineHeight: 20,
  },
  detailNote: {
    color: '#AAAAAA',
    fontSize: 13,
    marginBottom: 16,
    lineHeight: 18,
  },
  detailTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 16,
  },
  detailTag: {
    backgroundColor: '#2A2A2A',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  detailTagText: {
    color: '#888888',
    fontSize: 11,
  },
  detailFooter: {
    color: '#666666',
    fontSize: 11,
    fontStyle: 'italic',
    marginBottom: 16,
  },
  detailRemoveBtn: {
    backgroundColor: '#DC143C',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
    marginBottom: 12,
  },
  detailRemoveText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  detailTapHint: {
    color: '#666666',
    fontSize: 11,
    textAlign: 'center',
  },
  // Play button on each card
  playButton: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(220, 20, 60, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  playButtonActive: {
    backgroundColor: '#DC143C',
  },
  // Floating Mic Button
  floatingMicContainer: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    alignItems: 'center',
  },
  floatingMic: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#DC143C',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#DC143C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  floatingMicRecording: {
    backgroundColor: '#FF4444',
  },
  floatingMicProcessing: {
    backgroundColor: '#666666',
  },
  floatingMicLabel: {
    color: '#DC143C',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 6,
  },
  // Toast
  toast: {
    position: 'absolute',
    bottom: 100,
    alignSelf: 'center',
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});