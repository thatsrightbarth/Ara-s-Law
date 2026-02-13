import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  ScrollView,
  Platform,
  Modal,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

// Allowed file extensions
const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.heic'];
const VIDEO_EXTENSIONS = ['.mp4', '.mov', '.avi', '.mkv', '.webm'];
const AUDIO_EXTENSIONS = ['.wav', '.mp3', '.m4a', '.aac', '.ogg', '.flac'];
const DOCUMENT_EXTENSIONS = ['.pdf', '.doc', '.docx', '.txt', '.rtf'];

export default function LogEvidenceScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [loadingType, setLoadingType] = useState<string>('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [description, setDescription] = useState('');
  
  // Discovery link modal
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkType, setLinkType] = useState<'dropbox' | 'gdrive'>('dropbox');
  const [sharedLink, setSharedLink] = useState('');
  const [linkPassword, setLinkPassword] = useState('');
  const [processingLink, setProcessingLink] = useState(false);

  const addTag = () => {
    if (tagInput.trim() && !tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
      setTagInput('');
    }
  };

  const removeTag = (tag: string) => {
    setTags(tags.filter(t => t !== tag));
  };

  const saveEvidence = async (fileData: string, type: string, desc: string, fileName?: string) => {
    try {
      const evidence = {
        prefix: 'SB',
        timestamp: new Date().toISOString(),
        type,
        file_data: fileData,
        tags,
        description: desc,
        location: null,
        metadata: {
          device: Platform.OS === 'web' ? 'Web Browser' : Platform.OS === 'ios' ? 'iOS Device' : 'Android Device',
          user: 'Scott Burton',
          fileName: fileName || 'uploaded_file',
        },
        encrypted: false,
      };

      const response = await fetch(`${BACKEND_URL}/api/evidence`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(evidence),
      });

      if (response.ok) {
        const result = await response.json();
        return result;
      } else {
        throw new Error('Failed to save evidence');
      }
    } catch (error) {
      console.error('Error saving evidence:', error);
      throw error;
    }
  };

  // Upload Image
  const uploadImage = async () => {
    setLoading(true);
    setLoadingType('image');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        if (asset.base64) {
          const mimeType = asset.mimeType || 'image/jpeg';
          const saved = await saveEvidence(
            `data:${mimeType};base64,${asset.base64}`,
            'photo',
            description || 'Image uploaded',
            asset.fileName
          );
          Alert.alert('Evidence Logged', `${saved.bates_number} saved`, [
            { text: 'View Vault', onPress: () => router.push('/vault') },
            { text: 'Log More', style: 'cancel' },
          ]);
          setTags([]);
          setDescription('');
        }
      }
    } catch (error) {
      console.error('Error uploading image:', error);
      Alert.alert('Error', 'Failed to upload image');
    } finally {
      setLoading(false);
      setLoadingType('');
    }
  };

  // Upload File (Documents)
  const uploadFile = async () => {
    setLoading(true);
    setLoadingType('file');
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        // For documents, we store the URI reference
        const saved = await saveEvidence(
          asset.uri,
          'document',
          description || `Document: ${asset.name}`,
          asset.name
        );
        Alert.alert('Evidence Logged', `${saved.bates_number} saved`, [
          { text: 'View Vault', onPress: () => router.push('/vault') },
          { text: 'Log More', style: 'cancel' },
        ]);
        setTags([]);
        setDescription('');
      }
    } catch (error) {
      console.error('Error uploading file:', error);
      Alert.alert('Error', 'Failed to upload file');
    } finally {
      setLoading(false);
      setLoadingType('');
    }
  };

  // Upload Audio
  const uploadAudio = async () => {
    setLoading(true);
    setLoadingType('audio');
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['audio/*'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        const saved = await saveEvidence(
          asset.uri,
          'audio',
          description || `Audio: ${asset.name}`,
          asset.name
        );
        Alert.alert('Evidence Logged', `${saved.bates_number} saved`, [
          { text: 'View Vault', onPress: () => router.push('/vault') },
          { text: 'Log More', style: 'cancel' },
        ]);
        setTags([]);
        setDescription('');
      }
    } catch (error) {
      console.error('Error uploading audio:', error);
      Alert.alert('Error', 'Failed to upload audio');
    } finally {
      setLoading(false);
      setLoadingType('');
    }
  };

  // Upload Video
  const uploadVideo = async () => {
    setLoading(true);
    setLoadingType('video');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        quality: 0.7,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        const saved = await saveEvidence(
          asset.uri,
          'video',
          description || 'Video uploaded',
          asset.fileName
        );
        Alert.alert('Evidence Logged', `${saved.bates_number} saved`, [
          { text: 'View Vault', onPress: () => router.push('/vault') },
          { text: 'Log More', style: 'cancel' },
        ]);
        setTags([]);
        setDescription('');
      }
    } catch (error) {
      console.error('Error uploading video:', error);
      Alert.alert('Error', 'Failed to upload video');
    } finally {
      setLoading(false);
      setLoadingType('');
    }
  };

  // Open Discovery Link Modal
  const openDiscoveryModal = (type: 'dropbox' | 'gdrive') => {
    setLinkType(type);
    setSharedLink('');
    setLinkPassword('');
    setShowLinkModal(true);
  };

  // Process Discovery Link
  const processDiscoveryLink = async () => {
    if (!sharedLink.trim()) {
      Alert.alert('Error', 'Please paste a shared link');
      return;
    }

    setProcessingLink(true);
    try {
      // Send to backend for processing
      const response = await fetch(`${BACKEND_URL}/api/discovery/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          link: sharedLink.trim(),
          password: linkPassword || null,
          source: linkType,
          prefix: 'SB',
        }),
      });

      if (response.ok) {
        const result = await response.json();
        setShowLinkModal(false);
        Alert.alert(
          'Discovery Import Complete',
          `${result.items_imported || 0} files imported\n${result.items_tagged || 0} auto-tagged`,
          [
            { text: 'View Vault', onPress: () => router.push('/vault') },
            { text: 'OK', style: 'cancel' },
          ]
        );
      } else {
        const error = await response.json();
        if (error.detail?.includes('password')) {
          Alert.alert('Link Locked', 'This link requires a password. Please enter it below.');
        } else {
          throw new Error(error.detail || 'Import failed');
        }
      }
    } catch (error: any) {
      console.error('Error processing discovery link:', error);
      Alert.alert('Error', error.message || 'Failed to import discovery files');
    } finally {
      setProcessingLink(false);
    }
  };

  const UploadButton = ({ 
    icon, 
    title, 
    subtitle, 
    onPress, 
    color = '#DC143C',
    isLoading = false,
  }: {
    icon: string;
    title: string;
    subtitle: string;
    onPress: () => void;
    color?: string;
    isLoading?: boolean;
  }) => (
    <TouchableOpacity
      style={[styles.uploadButton, { borderColor: color }]}
      onPress={onPress}
      disabled={loading}
      data-testid={`upload-${title.toLowerCase().replace(' ', '-')}-btn`}
    >
      {isLoading ? (
        <ActivityIndicator size="large" color={color} />
      ) : (
        <Ionicons name={icon as any} size={40} color={color} />
      )}
      <Text style={[styles.uploadButtonTitle, { color }]}>{title}</Text>
      <Text style={styles.uploadButtonSubtitle}>{subtitle}</Text>
    </TouchableOpacity>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <Ionicons name="folder-open" size={48} color="#DC143C" />
        <Text style={styles.title}>Log Evidence</Text>
        <Text style={styles.subtitle}>
          Upload files. No camera. No permissions.
        </Text>
      </View>

      {/* Upload Buttons Grid */}
      <View style={styles.buttonGrid}>
        <UploadButton
          icon="image"
          title="Upload Image"
          subtitle=".jpg, .png, .gif"
          onPress={uploadImage}
          isLoading={loadingType === 'image'}
        />
        <UploadButton
          icon="document-text"
          title="Upload File"
          subtitle=".pdf, .doc, .txt"
          onPress={uploadFile}
          isLoading={loadingType === 'file'}
        />
        <UploadButton
          icon="musical-notes"
          title="Upload Audio"
          subtitle=".mp3, .wav, .m4a"
          onPress={uploadAudio}
          isLoading={loadingType === 'audio'}
        />
        <UploadButton
          icon="videocam"
          title="Upload Video"
          subtitle=".mp4, .mov"
          onPress={uploadVideo}
          isLoading={loadingType === 'video'}
        />
      </View>

      {/* Discovery Section */}
      <View style={styles.discoverySection}>
        <Text style={styles.sectionTitle}>DISCOVERY IMPORT</Text>
        <Text style={styles.sectionSubtitle}>
          Paste shared links. Download everything. Auto-tag.
        </Text>
        
        <View style={styles.discoveryButtons}>
          <TouchableOpacity
            style={styles.discoveryButton}
            onPress={() => openDiscoveryModal('dropbox')}
            disabled={loading}
            data-testid="dropbox-discovery-btn"
          >
            <Ionicons name="cloud-download" size={32} color="#0061FF" />
            <Text style={[styles.discoveryButtonTitle, { color: '#0061FF' }]}>
              Dropbox Discovery
            </Text>
            <Text style={styles.discoveryButtonSubtitle}>Paste shared link</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={styles.discoveryButton}
            onPress={() => openDiscoveryModal('gdrive')}
            disabled={loading}
            data-testid="gdrive-discovery-btn"
          >
            <Ionicons name="logo-google" size={32} color="#4285F4" />
            <Text style={[styles.discoveryButtonTitle, { color: '#4285F4' }]}>
              Google Drive Discovery
            </Text>
            <Text style={styles.discoveryButtonSubtitle}>Paste shared link</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Tags Input */}
      <View style={styles.section}>
        <Text style={styles.label}>TAGS (Optional)</Text>
        <View style={styles.tagInputContainer}>
          <TextInput
            style={styles.tagInput}
            placeholder="Add tag (e.g., custody, Emily, late)"
            placeholderTextColor="#666666"
            value={tagInput}
            onChangeText={setTagInput}
            onSubmitEditing={addTag}
          />
          <TouchableOpacity onPress={addTag} style={styles.addTagButton}>
            <Ionicons name="add-circle" size={28} color="#DC143C" />
          </TouchableOpacity>
        </View>
        {tags.length > 0 && (
          <View style={styles.tagsContainer}>
            {tags.map((tag, idx) => (
              <View key={idx} style={styles.tagChip}>
                <Text style={styles.tagChipText}>{tag}</Text>
                <TouchableOpacity onPress={() => removeTag(tag)}>
                  <Ionicons name="close-circle" size={18} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Description */}
      <View style={styles.section}>
        <Text style={styles.label}>DESCRIPTION (Optional)</Text>
        <TextInput
          style={styles.descriptionInput}
          placeholder="Add notes about this evidence..."
          placeholderTextColor="#666666"
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={3}
        />
      </View>

      {/* Info Box */}
      <View style={styles.infoBox}>
        <Ionicons name="shield-checkmark" size={20} color="#4CAF50" />
        <Text style={styles.infoText}>
          Every upload gets: Bates stamp, chain-of-custody, ALR scan, perjury stamp.
          Court-ready. No bias.
        </Text>
      </View>

      {/* Discovery Link Modal */}
      <Modal
        visible={showLinkModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowLinkModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <TouchableOpacity
              style={styles.modalClose}
              onPress={() => setShowLinkModal(false)}
            >
              <Ionicons name="close" size={24} color="#FFFFFF" />
            </TouchableOpacity>

            <Ionicons 
              name={linkType === 'dropbox' ? 'cloud-download' : 'logo-google'} 
              size={48} 
              color={linkType === 'dropbox' ? '#0061FF' : '#4285F4'} 
            />
            <Text style={styles.modalTitle}>
              {linkType === 'dropbox' ? 'Dropbox' : 'Google Drive'} Discovery
            </Text>
            <Text style={styles.modalSubtitle}>
              Paste the shared link. App downloads, scans, tags.
            </Text>

            <Text style={styles.inputLabel}>Shared Link</Text>
            <TextInput
              style={styles.linkInput}
              placeholder={linkType === 'dropbox' 
                ? 'https://www.dropbox.com/s/...' 
                : 'https://drive.google.com/...'
              }
              placeholderTextColor="#666666"
              value={sharedLink}
              onChangeText={setSharedLink}
              autoCapitalize="none"
              autoCorrect={false}
              data-testid="discovery-link-input"
            />

            <Text style={styles.inputLabel}>Password (if locked)</Text>
            <TextInput
              style={styles.linkInput}
              placeholder="Enter password if required"
              placeholderTextColor="#666666"
              value={linkPassword}
              onChangeText={setLinkPassword}
              secureTextEntry
              data-testid="discovery-password-input"
            />

            <TouchableOpacity
              style={[
                styles.processButton,
                { backgroundColor: linkType === 'dropbox' ? '#0061FF' : '#4285F4' }
              ]}
              onPress={processDiscoveryLink}
              disabled={processingLink}
              data-testid="process-discovery-btn"
            >
              {processingLink ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="download" size={20} color="#FFFFFF" />
                  <Text style={styles.processButtonText}>Download & Scan</Text>
                </>
              )}
            </TouchableOpacity>

            <Text style={styles.modalNote}>
              Every file will be: OCR'd, auto-tagged, Bates-stamped (SB-XXXX),
              ALR scanned, chain-of-custody logged.
            </Text>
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
    paddingVertical: 24,
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 12,
  },
  subtitle: {
    fontSize: 14,
    color: '#888888',
    textAlign: 'center',
    marginTop: 4,
  },
  buttonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    gap: 12,
  },
  uploadButton: {
    width: '47%',
    backgroundColor: '#1A1A1A',
    borderWidth: 2,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  uploadButtonTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  uploadButtonSubtitle: {
    fontSize: 11,
    color: '#666666',
  },
  discoverySection: {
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
  sectionSubtitle: {
    color: '#666666',
    fontSize: 14,
    marginBottom: 16,
  },
  discoveryButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  discoveryButton: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  discoveryButtonTitle: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  discoveryButtonSubtitle: {
    fontSize: 11,
    color: '#666666',
  },
  section: {
    padding: 16,
  },
  label: {
    color: '#888888',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
    letterSpacing: 1,
  },
  tagInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tagInput: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    color: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    fontSize: 16,
  },
  addTagButton: {
    padding: 4,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DC143C',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  tagChipText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  descriptionInput: {
    backgroundColor: '#1A1A1A',
    color: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    fontSize: 16,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: '#1A1A1A',
    marginHorizontal: 16,
    padding: 16,
    borderRadius: 12,
    gap: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#4CAF50',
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
    marginTop: 12,
  },
  modalSubtitle: {
    color: '#888888',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 20,
  },
  inputLabel: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  linkInput: {
    backgroundColor: '#2A2A2A',
    color: '#FFFFFF',
    width: '100%',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 8,
    fontSize: 14,
    marginBottom: 16,
  },
  processButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 10,
    marginTop: 8,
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
    marginTop: 16,
    lineHeight: 18,
  },
});
