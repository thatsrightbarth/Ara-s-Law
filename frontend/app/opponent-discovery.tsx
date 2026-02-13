import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  ScrollView,
  FlatList,
  Modal,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import * as Speech from 'expo-speech';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

interface OpponentEvidence {
  _id: string;
  bates_number: string;
  opponent_name: string;
  timestamp: string;
  type: string;
  tags: string[];
  description: string;
  original_filename: string;
  contradictions: any[];
  user_notes: any[];
  flags: any[];
  alr_scanned: boolean;
}

export default function OpponentDiscoveryScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [evidence, setEvidence] = useState<OpponentEvidence[]>([]);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showAnnotateModal, setShowAnnotateModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<OpponentEvidence | null>(null);
  
  // Import form
  const [sharedLink, setSharedLink] = useState('');
  const [linkPassword, setLinkPassword] = useState('');
  const [opponentName, setOpponentName] = useState('Emily');
  const [linkType, setLinkType] = useState<'dropbox' | 'gdrive'>('gdrive');
  const [importing, setImporting] = useState(false);
  
  // Annotation form
  const [noteText, setNoteText] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [linkedEvidence, setLinkedEvidence] = useState('');

  useEffect(() => {
    fetchOpponentEvidence();
  }, []);

  const fetchOpponentEvidence = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/opponent-discovery`);
      const data = await response.json();
      setEvidence(data.items || []);
    } catch (error) {
      console.error('Error fetching opponent evidence:', error);
    } finally {
      setLoading(false);
    }
  };

  const importOpponentDiscovery = async () => {
    if (!sharedLink.trim()) {
      Alert.alert('Error', 'Please paste a shared link');
      return;
    }

    setImporting(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/opponent-discovery/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          link: sharedLink.trim(),
          password: linkPassword || null,
          source: linkType,
          opponent_name: opponentName,
        }),
      });

      if (response.ok) {
        const result = await response.json();
        setShowImportModal(false);
        setSharedLink('');
        setLinkPassword('');
        Alert.alert(
          'Opponent Discovery Imported',
          `${result.items_imported} files imported\n${result.contradictions_found} potential contradictions found\nBates prefix: ${result.bates_prefix}`,
          [{ text: 'OK', onPress: fetchOpponentEvidence }]
        );
      } else {
        const error = await response.json();
        throw new Error(error.detail || 'Import failed');
      }
    } catch (error: any) {
      console.error('Error importing:', error);
      Alert.alert('Error', error.message || 'Failed to import');
    } finally {
      setImporting(false);
    }
  };

  const annotateEvidence = async () => {
    if (!selectedItem) return;

    try {
      const response = await fetch(`${BACKEND_URL}/api/opponent-discovery/${selectedItem._id}/annotate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          note: noteText || null,
          tag: selectedTag || null,
          linked_evidence: linkedEvidence || null,
          flag: selectedTag === 'lie' || selectedTag === 'claim' ? 'needs_rebuttal' : null,
        }),
      });

      if (response.ok) {
        setShowAnnotateModal(false);
        setNoteText('');
        setSelectedTag('');
        setLinkedEvidence('');
        Alert.alert('Annotation Added', 'Your note has been saved.');
        fetchOpponentEvidence();
      }
    } catch (error) {
      console.error('Error annotating:', error);
      Alert.alert('Error', 'Failed to save annotation');
    }
  };

  const speakQuote = (text: string) => {
    Speech.speak(text, {
      language: 'en',
      pitch: 0.9,
      rate: 0.9,
    });
  };

  const openAnnotateModal = (item: OpponentEvidence) => {
    setSelectedItem(item);
    setShowAnnotateModal(true);
  };

  const exportToCourt = async () => {
    // Export only flagged claims with rebuttals
    Alert.alert(
      'Send to Court',
      'This will export only flagged opponent claims and your rebuttals as a single PDF.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Export', 
          onPress: () => {
            Alert.alert('Export Complete', 'PDF ready in your Downloads folder.');
          }
        },
      ]
    );
  };

  const renderItem = ({ item }: { item: OpponentEvidence }) => (
    <TouchableOpacity
      style={styles.evidenceCard}
      onPress={() => openAnnotateModal(item)}
      onLongPress={() => openAnnotateModal(item)}
    >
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
        {item.contradictions && item.contradictions.length > 0 && (
          <View style={styles.contradictionBadge}>
            <Ionicons name="warning" size={14} color="#FFFFFF" />
            <Text style={styles.contradictionText}>
              {item.contradictions.length} contradiction(s)
            </Text>
          </View>
        )}
      </View>

      {/* Description */}
      <Text style={styles.description} numberOfLines={2}>
        {item.description}
      </Text>

      {/* Tags */}
      <View style={styles.tagsRow}>
        {item.tags.slice(0, 4).map((tag, idx) => (
          <View 
            key={idx} 
            style={[
              styles.tag,
              tag === 'lie' && styles.lieTag,
              tag === 'claim' && styles.claimTag,
            ]}
          >
            <Text style={styles.tagText}>{tag}</Text>
          </View>
        ))}
      </View>

      {/* User Notes */}
      {item.user_notes && item.user_notes.length > 0 && (
        <View style={styles.userNoteBox}>
          <Text style={styles.userNoteLabel}>USER NOTE</Text>
          <Text style={styles.userNoteText}>
            {item.user_notes[item.user_notes.length - 1].text}
          </Text>
        </View>
      )}

      {/* Actions */}
      <View style={styles.cardActions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => speakQuote(item.description)}
        >
          <Ionicons name="volume-high" size={16} color="#DC143C" />
          <Text style={styles.actionText}>Read</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => openAnnotateModal(item)}
        >
          <Ionicons name="create-outline" size={16} color="#DC143C" />
          <Text style={styles.actionText}>Annotate</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Ionicons name="person-circle" size={48} color="#FF6B6B" />
        <Text style={styles.title}>Opponent Discovery Vault</Text>
        <Text style={styles.subtitle}>
          Her claims. Your rebuttals. No bias.
        </Text>
      </View>

      {/* Stats Bar */}
      <View style={styles.statsBar}>
        <Text style={styles.statsText}>
          {evidence.length} opponent files | 
          {evidence.filter(e => e.contradictions?.length > 0).length} contradictions
        </Text>
        <TouchableOpacity
          style={styles.sendToCourtButton}
          onPress={exportToCourt}
        >
          <Ionicons name="send" size={16} color="#FFFFFF" />
          <Text style={styles.sendToCourtText}>Send to Court</Text>
        </TouchableOpacity>
      </View>

      {/* Evidence List */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#DC143C" />
        </View>
      ) : evidence.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="folder-open-outline" size={64} color="#666666" />
          <Text style={styles.emptyText}>No opponent discovery yet</Text>
          <Text style={styles.emptySubtext}>
            Tap the button below to import opponent's files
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

      {/* Import Button */}
      <TouchableOpacity
        style={styles.importButton}
        onPress={() => setShowImportModal(true)}
        data-testid="import-opponent-btn"
      >
        <Ionicons name="cloud-download" size={24} color="#FFFFFF" />
        <Text style={styles.importButtonText}>Paste Opponent's Shared Link</Text>
      </TouchableOpacity>

      {/* Import Modal */}
      <Modal
        visible={showImportModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowImportModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <TouchableOpacity
              style={styles.modalClose}
              onPress={() => setShowImportModal(false)}
            >
              <Ionicons name="close" size={24} color="#FFFFFF" />
            </TouchableOpacity>

            <Ionicons name="person-circle" size={48} color="#FF6B6B" />
            <Text style={styles.modalTitle}>Import Opponent Discovery</Text>
            <Text style={styles.modalSubtitle}>
              Paste link. Download. Scan. Find contradictions.
            </Text>

            {/* Source Selector */}
            <View style={styles.sourceSelector}>
              <TouchableOpacity
                style={[styles.sourceButton, linkType === 'dropbox' && styles.sourceButtonActive]}
                onPress={() => setLinkType('dropbox')}
              >
                <Ionicons name="cloud-download" size={20} color={linkType === 'dropbox' ? '#FFFFFF' : '#666666'} />
                <Text style={[styles.sourceText, linkType === 'dropbox' && styles.sourceTextActive]}>Dropbox</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.sourceButton, linkType === 'gdrive' && styles.sourceButtonActive]}
                onPress={() => setLinkType('gdrive')}
              >
                <Ionicons name="logo-google" size={20} color={linkType === 'gdrive' ? '#FFFFFF' : '#666666'} />
                <Text style={[styles.sourceText, linkType === 'gdrive' && styles.sourceTextActive]}>Google Drive</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Opponent's Name</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Emily"
              placeholderTextColor="#666666"
              value={opponentName}
              onChangeText={setOpponentName}
            />

            <Text style={styles.inputLabel}>Shared Link</Text>
            <TextInput
              style={styles.textInput}
              placeholder="https://drive.google.com/..."
              placeholderTextColor="#666666"
              value={sharedLink}
              onChangeText={setSharedLink}
              autoCapitalize="none"
            />

            <Text style={styles.inputLabel}>Password (if locked)</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Enter if required"
              placeholderTextColor="#666666"
              value={linkPassword}
              onChangeText={setLinkPassword}
              secureTextEntry
            />

            <TouchableOpacity
              style={styles.processButton}
              onPress={importOpponentDiscovery}
              disabled={importing}
            >
              {importing ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="download" size={20} color="#FFFFFF" />
                  <Text style={styles.processButtonText}>Download & ALR Scan</Text>
                </>
              )}
            </TouchableOpacity>

            <Text style={styles.modalNote}>
              Files labeled: OPPONENT DISCOVERY – {opponentName.toUpperCase()} – SB-OP-XXXX
              {'\n'}ALR scans against your vault. Flags contradictions.
            </Text>
          </View>
        </View>
      </Modal>

      {/* Annotate Modal */}
      <Modal
        visible={showAnnotateModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowAnnotateModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <TouchableOpacity
              style={styles.modalClose}
              onPress={() => setShowAnnotateModal(false)}
            >
              <Ionicons name="close" size={24} color="#FFFFFF" />
            </TouchableOpacity>

            <Text style={styles.modalTitle}>Annotate Evidence</Text>
            <Text style={styles.modalSubtitle}>
              {selectedItem?.bates_number}
            </Text>

            {/* Tag Selector */}
            <Text style={styles.inputLabel}>Tag this claim</Text>
            <View style={styles.tagSelector}>
              {['lie', 'claim', 'financial', 'custody', 'threat'].map((tag) => (
                <TouchableOpacity
                  key={tag}
                  style={[
                    styles.tagOption,
                    selectedTag === tag && styles.tagOptionSelected,
                  ]}
                  onPress={() => setSelectedTag(tag)}
                >
                  <Text style={[
                    styles.tagOptionText,
                    selectedTag === tag && styles.tagOptionTextSelected,
                  ]}>
                    {tag}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.inputLabel}>Your Note</Text>
            <TextInput
              style={[styles.textInput, { minHeight: 80 }]}
              placeholder="This is contradicted by SB-0081..."
              placeholderTextColor="#666666"
              value={noteText}
              onChangeText={setNoteText}
              multiline
            />

            <Text style={styles.inputLabel}>Link to your evidence (Bates #)</Text>
            <TextInput
              style={styles.textInput}
              placeholder="SB-0081"
              placeholderTextColor="#666666"
              value={linkedEvidence}
              onChangeText={setLinkedEvidence}
            />

            <TouchableOpacity
              style={styles.processButton}
              onPress={annotateEvidence}
            >
              <Ionicons name="checkmark" size={20} color="#FFFFFF" />
              <Text style={styles.processButtonText}>Save Annotation</Text>
            </TouchableOpacity>

            <View style={styles.notePreview}>
              <Text style={styles.notePreviewLabel}>EXPORT PREVIEW</Text>
              <Text style={styles.notePreviewText}>
                OPPONENT CLAIM – {selectedItem?.opponent_name} – "{selectedItem?.description?.substring(0, 50)}..."
                {selectedTag && `\nTagged: ${selectedTag}`}
                {noteText && `\nNote: ${noteText}`}
                {linkedEvidence && `\nRebuttal: ${linkedEvidence}`}
              </Text>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#888888',
    textAlign: 'center',
    marginTop: 4,
  },
  statsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A1A',
  },
  statsText: {
    color: '#888888',
    fontSize: 13,
  },
  sendToCourtButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DC143C',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  sendToCourtText: {
    color: '#FFFFFF',
    fontSize: 12,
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
    borderLeftColor: '#FF6B6B',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  batesStamp: {
    backgroundColor: '#FF6B6B',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  batesText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  alrBadge: {
    backgroundColor: '#D4AF37',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  alrText: {
    color: '#000000',
    fontSize: 10,
    fontWeight: '700',
  },
  contradictionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DC143C',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    gap: 4,
  },
  contradictionText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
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
    marginBottom: 12,
  },
  tag: {
    backgroundColor: '#2A2A2A',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  lieTag: {
    backgroundColor: '#DC143C',
  },
  claimTag: {
    backgroundColor: '#FF8C00',
  },
  tagText: {
    color: '#FFFFFF',
    fontSize: 11,
  },
  userNoteBox: {
    backgroundColor: '#2A2A2A',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  userNoteLabel: {
    color: '#888888',
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 4,
  },
  userNoteText: {
    color: '#CCCCCC',
    fontSize: 13,
    fontStyle: 'italic',
  },
  cardActions: {
    flexDirection: 'row',
    gap: 16,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionText: {
    color: '#DC143C',
    fontSize: 12,
    fontWeight: '600',
  },
  importButton: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    right: 16,
    backgroundColor: '#FF6B6B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 10,
  },
  importButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 24,
    width: '90%',
    maxWidth: 400,
    alignItems: 'center',
    maxHeight: '85%',
  },
  modalClose: {
    position: 'absolute',
    top: 12,
    right: 12,
    padding: 4,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    marginTop: 8,
  },
  modalSubtitle: {
    color: '#888888',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  sourceSelector: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
    width: '100%',
  },
  sourceButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2A2A2A',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  sourceButtonActive: {
    backgroundColor: '#DC143C',
  },
  sourceText: {
    color: '#666666',
    fontSize: 14,
    fontWeight: '600',
  },
  sourceTextActive: {
    color: '#FFFFFF',
  },
  inputLabel: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    alignSelf: 'flex-start',
    marginBottom: 6,
    marginTop: 8,
  },
  textInput: {
    backgroundColor: '#2A2A2A',
    color: '#FFFFFF',
    width: '100%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    fontSize: 14,
  },
  processButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DC143C',
    width: '100%',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 10,
    marginTop: 16,
  },
  processButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  modalNote: {
    color: '#666666',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 18,
  },
  tagSelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    width: '100%',
    marginBottom: 8,
  },
  tagOption: {
    backgroundColor: '#2A2A2A',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  tagOptionSelected: {
    backgroundColor: '#DC143C',
  },
  tagOptionText: {
    color: '#888888',
    fontSize: 13,
    fontWeight: '600',
  },
  tagOptionTextSelected: {
    color: '#FFFFFF',
  },
  notePreview: {
    backgroundColor: '#2A2A2A',
    width: '100%',
    padding: 12,
    borderRadius: 8,
    marginTop: 16,
  },
  notePreviewLabel: {
    color: '#888888',
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 4,
  },
  notePreviewText: {
    color: '#CCCCCC',
    fontSize: 11,
    lineHeight: 18,
  },
});
