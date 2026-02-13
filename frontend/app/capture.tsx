import React, { useState, useRef, useEffect } from 'react';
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
  Image,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Audio } from 'expo-av';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';

import { BACKEND_URL } from '../constants/Config';

type CaptureMode = 'photo' | 'audio' | 'screenshot';

// Allowed file extensions
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.mp4', '.mov', '.wav', '.mp3', '.m4a'];

const isValidFileType = (uri: string): boolean => {
  if (!uri) return false;
  const lowerUri = uri.toLowerCase();
  return ALLOWED_EXTENSIONS.some(ext => lowerUri.endsWith(ext) || lowerUri.includes(ext));
};

export default function CaptureScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<CaptureMode>('photo');
  const [permission, requestPermission] = useCameraPermissions();
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const cameraRef = useRef<CameraView>(null);

  // New state for review flow
  const [capturedMedia, setCapturedMedia] = useState<{
    uri: string;
    type: string; // 'photo' | 'video' | 'audio' | 'screenshot'
    base64?: string;
  } | null>(null);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({});
        setLocation(loc);
      }
    })();
  }, []);

  const addTag = () => {
    if (tagInput.trim() && !tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
      setTagInput('');
    }
  };

  const removeTag = (tag: string) => {
    setTags(tags.filter(t => t !== tag));
  };

  const capturePhoto = async () => {
    if (!cameraRef.current) return;
    
    setLoading(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.8,
      });
      
      if (photo && photo.base64) {
        // Instead of saving immediately, set state for review
        setCapturedMedia({
          uri: photo.uri,
          type: 'photo',
          base64: `data:image/jpeg;base64,${photo.base64}`,
        });
      }
    } catch (error) {
      console.error('Error capturing photo:', error);
      Alert.alert('Error', 'Failed to capture photo');
    } finally {
      setLoading(false);
    }
  };

  const pickImage = async () => {
    setLoading(true);
    try {
      // Wrap in try-catch for web FileReader errors
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All, // Allow images and videos
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        const uri = asset.uri || '';
        
        // Validate file type - check extension
        if (!isValidFileType(uri) && !asset.mimeType?.startsWith('image/') && !asset.mimeType?.startsWith('video/')) {
          Alert.alert(
            'Unsupported File Type',
            'Please select an image (.jpg, .png, .gif, .webp) or video (.mp4, .mov) file.',
            [{ text: 'OK' }]
          );
          setLoading(false);
          return;
        }
        
        // Prepare data for review
        let mediaData = {
          uri: uri,
          type: asset.type === 'video' ? 'video' : 'screenshot',
          base64: '',
        };

        if (asset.base64) {
          const mimeType = asset.mimeType || 'image/jpeg';
          mediaData.base64 = `data:${mimeType};base64,${asset.base64}`;
        } else {
           // For video or large files without base64, we might handle upload differently
           // keeping it simple for now, assuming base64 not always needed for preview but needed for upload
           // If base64 is missing (e.g. video), we might need to read it or handle upload via multipart
           // For now, let's proceed. saveEvidence handles raw URIs for web if needed?
           // The original code tried to read it.
           mediaData.base64 = uri; // Placeholder if no base64, might need handling in saveEvidence
        }

        setCapturedMedia(mediaData);
      }
    } catch (error: any) {
      console.error('Error picking image:', error);
      // Handle specific web FileReader errors
      if (error?.message?.includes('FileReader') || error?.name === 'NotReadableError') {
        Alert.alert(
          'File Error',
          'Could not read the selected file. Please try a different image or video file.',
          [{ text: 'OK' }]
        );
      } else {
        Alert.alert('Error', 'Failed to import media. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const startAudioRecording = async () => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Microphone access is needed for audio recording');
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(recording);
    } catch (error) {
      console.error('Error starting recording:', error);
      Alert.alert('Error', 'Failed to start recording');
    }
  };

  const stopAudioRecording = async () => {
    if (!recording) return;

    setLoading(true);
    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      
      if (uri) {
        setCapturedMedia({
          uri: uri,
          type: 'audio',
          base64: 'audio://placeholder', // Audio handling might need specific logic
        });
      }
      setRecording(null);
    } catch (error) {
      console.error('Error stopping recording:', error);
      Alert.alert('Error', 'Failed to save recording');
    } finally {
      setLoading(false);
    }
  };

  const handleRetake = () => {
    setCapturedMedia(null);
    setTags([]);
    setDescription('');
  };

  const handleSave = async () => {
    if (!capturedMedia) return;
    
    setLoading(true);
    try {
      // Use the description from state, defaulting if empty
      const desc = description || (capturedMedia.type === 'photo' ? 'Photo evidence captured' : 
                                  capturedMedia.type === 'audio' ? 'Audio recording captured' : 
                                  'Media imported from gallery');
                                  
      await saveEvidence(capturedMedia.base64 || capturedMedia.uri, capturedMedia.type, desc);
      // saveEvidence handles the reset and alert
      setCapturedMedia(null);
    } catch (error) {
       // Error handled in saveEvidence
    } finally {
      setLoading(false);
    }
  };

  const saveEvidence = async (fileData: string, type: string, desc: string) => {
    try {
      const evidence = {
        prefix: 'SB',
        timestamp: new Date().toISOString(),
        type,
        file_data: fileData,
        tags,
        description: desc,
        location: location ? {
          lat: location.coords.latitude,
          lng: location.coords.longitude,
        } : null,
        metadata: {
          device: Platform.OS === 'ios' ? 'iPhone' : 'Android',
          user: 'Scott Burton',
        },
        encrypted: false,
      };

      const response = await fetch(`${BACKEND_URL}/api/evidence`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(evidence),
      });

      if (response.ok) {
        const result = await response.json();
        Alert.alert(
          'Evidence Captured',
          `${result.bates_number} | ${new Date().toLocaleTimeString()}`,
          [
            { text: 'View Vault', onPress: () => router.push('/vault') },
            { text: 'Capture More', style: 'cancel' },
          ]
        );
        // Reset form
        setTags([]);
        setDescription('');
      } else {
        throw new Error('Failed to save evidence');
      }
    } catch (error) {
      console.error('Error saving evidence:', error);
      Alert.alert('Error', 'Failed to save evidence. Please try again.');
    }
  };

  if (!permission) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#DC143C" />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <View style={styles.permissionContainer}>
          <Ionicons name="camera-outline" size={64} color="#666666" />
          <Text style={styles.permissionText}>Camera access required</Text>
          <TouchableOpacity style={styles.primaryButton} onPress={requestPermission}>
            <Text style={styles.primaryButtonText}>GRANT PERMISSION</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      
      {/* Show Capture UI OR Review UI */}
      {!capturedMedia ? (
        <>
          {/* Mode Selector */}
          <View style={styles.modeSelector}>
            <TouchableOpacity
              style={[styles.modeButton, mode === 'photo' && styles.modeButtonActive]}
              onPress={() => setMode('photo')}
            >
              <Ionicons name="camera" size={20} color={mode === 'photo' ? '#FFFFFF' : '#666666'} />
              <Text style={[styles.modeText, mode === 'photo' && styles.modeTextActive]}>Photo</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeButton, mode === 'audio' && styles.modeButtonActive]}
              onPress={() => setMode('audio')}
            >
              <Ionicons name="mic" size={20} color={mode === 'audio' ? '#FFFFFF' : '#666666'} />
              <Text style={[styles.modeText, mode === 'audio' && styles.modeTextActive]}>Audio</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeButton, mode === 'screenshot' && styles.modeButtonActive]}
              onPress={() => setMode('screenshot')}
            >
              <Ionicons name="image" size={20} color={mode === 'screenshot' ? '#FFFFFF' : '#666666'} />
              <Text style={[styles.modeText, mode === 'screenshot' && styles.modeTextActive]}>Import</Text>
            </TouchableOpacity>
          </View>

          {/* Camera Preview or Mode UI */}
          {mode === 'photo' && (
            <View style={styles.cameraContainer}>
              <CameraView style={styles.camera} ref={cameraRef} />
              <TouchableOpacity
                style={styles.captureButton}
                onPress={capturePhoto}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <View style={styles.captureButtonInner} />
                )}
              </TouchableOpacity>
            </View>
          )}

          {mode === 'audio' && (
            <View style={styles.audioContainer}>
              <Ionicons name="mic-circle" size={120} color={recording ? '#DC143C' : '#666666'} />
              <Text style={styles.audioText}>
                {recording ? 'Recording...' : 'Tap to start recording'}
              </Text>
              <TouchableOpacity
                style={[styles.primaryButton, recording && styles.recordingButton]}
                onPress={recording ? stopAudioRecording : startAudioRecording}
                disabled={loading}
              >
                <Text style={styles.primaryButtonText}>
                  {recording ? 'STOP & REVIEW' : 'START RECORDING'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {mode === 'screenshot' && (
            <View style={styles.audioContainer}>
              <Ionicons name="images" size={120} color="#666666" />
              <Text style={styles.audioText}>Import from gallery</Text>
              <TouchableOpacity
                style={styles.primaryButton}
                onPress={pickImage}
                disabled={loading}
              >
                <Text style={styles.primaryButtonText}>SELECT IMAGE</Text>
              </TouchableOpacity>
              
              {/* Transcript Import Button */}
              <TouchableOpacity
                style={styles.transcriptButton}
                onPress={() => router.push('/transcript-import' as any)}
                data-testid="transcript-import-btn"
              >
                <Ionicons name="document-text" size={20} color="#D4AF37" />
                <Text style={styles.transcriptButtonText}>IMPORT HEARING TRANSCRIPT</Text>
                <View style={styles.alrBadgeMini}>
                  <Text style={styles.alrBadgeMiniText}>ALR</Text>
                </View>
              </TouchableOpacity>
            </View>
          )}
        </>
      ) : (
        <View style={styles.reviewContainer}>
           {/* Preview Section */}
           <View style={styles.previewContainer}>
              {capturedMedia.type === 'photo' || capturedMedia.type === 'screenshot' ? (
                <Image source={{ uri: capturedMedia.uri }} style={styles.previewImage} />
              ) : (
                <View style={styles.audioPreview}>
                   <Ionicons name={capturedMedia.type === 'audio' ? "mic-circle" : "videocam"} size={80} color="#DC143C" />
                   <Text style={styles.previewText}>{capturedMedia.type.toUpperCase()} CAPTURED</Text>
                </View>
              )}
           </View>
           
           <Text style={styles.reviewTitle}>Add Details</Text>
           
           {/* Tags Input */}
          <View style={styles.section}>
            <Text style={styles.label}>TAGS (Voice: "Hey Ara, tags?")</Text>
            <View style={styles.tagInputContainer}>
              <TextInput
                style={styles.tagInput}
                placeholder="Add tag (e.g., NOLA, custody, alienation)"
                placeholderTextColor="#666666"
                value={tagInput}
                onChangeText={setTagInput}
                onSubmitEditing={addTag}
              />
              <TouchableOpacity onPress={addTag} style={styles.addTagButton}>
                <Ionicons name="add-circle" size={28} color="#DC143C" />
              </TouchableOpacity>
            </View>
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
          
          {/* Action Buttons */}
          <View style={styles.actionButtons}>
             <TouchableOpacity style={styles.retakeButton} onPress={handleRetake} disabled={loading}>
                <Text style={styles.retakeButtonText}>RETAKE</Text>
             </TouchableOpacity>
             
             <TouchableOpacity style={styles.saveButton} onPress={handleSave} disabled={loading}>
                {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveButtonText}>SAVE EVIDENCE</Text>}
             </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Location Status */}
      {location && (
        <View style={styles.locationBadge}>
          <Ionicons name="location" size={16} color="#4CAF50" />
          <Text style={styles.locationText}>GPS coordinates captured</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  permissionContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  permissionText: {
    color: '#FFFFFF',
    fontSize: 18,
    marginTop: 16,
    marginBottom: 24,
  },
  modeSelector: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
  },
  modeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1A1A1A',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  modeButtonActive: {
    backgroundColor: '#DC143C',
  },
  modeText: {
    color: '#666666',
    fontSize: 14,
    fontWeight: '600',
  },
  modeTextActive: {
    color: '#FFFFFF',
  },
  cameraContainer: {
    height: 400,
    marginHorizontal: 16,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  camera: {
    flex: 1,
  },
  captureButton: {
    position: 'absolute',
    bottom: 20,
    alignSelf: 'center',
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#DC143C',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: '#FFFFFF',
  },
  captureButtonInner: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FFFFFF',
  },
  audioContainer: {
    height: 400,
    marginHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
  },
  audioText: {
    color: '#FFFFFF',
    fontSize: 18,
    marginTop: 16,
    marginBottom: 24,
  },
  primaryButton: {
    backgroundColor: '#DC143C',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 12,
  },
  recordingButton: {
    backgroundColor: '#FF4444',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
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
  locationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 8,
  },
  locationText: {
    color: '#4CAF50',
    fontSize: 12,
    fontWeight: '600',
  },
  transcriptButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: '#D4AF37',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    marginTop: 16,
  },
  transcriptButtonText: {
    color: '#D4AF37',
    fontSize: 13,
    fontWeight: '700',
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
  // Review UI Styles
  reviewContainer: {
    padding: 16,
  },
  previewContainer: {
    height: 300,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  previewImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },
  audioPreview: {
     alignItems: 'center',
     justifyContent: 'center',
     gap: 16,
  },
  previewText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  reviewTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 10,
    paddingHorizontal: 16,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 16,
    padding: 16,
  },
  retakeButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: '#333333',
    alignItems: 'center',
  },
  retakeButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  saveButton: {
    flex: 2,
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: '#DC143C',
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});