import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Animated,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import Constants from 'expo-constants';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

type RecordingState = 'idle' | 'listening' | 'recording' | 'processing' | 'success' | 'error';

export default function VoiceCaptureScreen() {
  const router = useRouter();
  const [state, setState] = useState<RecordingState>('idle');
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [transcript, setTranscript] = useState('');
  const [savedEvidence, setSavedEvidence] = useState<any>(null);
  const [errorMessage, setErrorMessage] = useState('');
  
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Pulse animation for recording state
    if (state === 'recording') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.3, duration: 800, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [state]);

  useEffect(() => {
    // Fade in animation
    Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }).start();
  }, []);

  const startRecording = async () => {
    try {
      // Request permissions
      const { granted } = await Audio.requestPermissionsAsync();
      if (!granted) {
        Alert.alert('Permission Denied', 'Microphone access is required for voice capture.');
        return;
      }

      // Configure audio
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      setState('recording');

      // Start recording
      const { recording: newRecording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(newRecording);
    } catch (error) {
      console.error('Failed to start recording:', error);
      setState('error');
      setErrorMessage('Failed to start recording. Please try again.');
    }
  };

  const stopRecording = async () => {
    if (!recording) return;

    setState('processing');

    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      setRecording(null);

      if (uri) {
        await transcribeAndSave(uri);
      }
    } catch (error) {
      console.error('Failed to stop recording:', error);
      setState('error');
      setErrorMessage('Failed to process recording.');
    }
  };

  const transcribeAndSave = async (audioUri: string) => {
    try {
      // Create form data with audio file
      const formData = new FormData();
      
      // Get file info
      const filename = audioUri.split('/').pop() || 'recording.m4a';
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `audio/${match[1]}` : 'audio/m4a';

      if (Platform.OS === 'web') {
        // For web, fetch the blob
        const response = await fetch(audioUri);
        const blob = await response.blob();
        formData.append('audio', blob, filename);
      } else {
        // For native
        formData.append('audio', {
          uri: audioUri,
          name: filename,
          type: type,
        } as any);
      }

      // Send to transcription endpoint
      const response = await fetch(`${BACKEND_URL}/api/voice/transcribe-and-save`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Transcription failed');
      }

      const result = await response.json();
      setTranscript(result.transcript);
      setSavedEvidence(result.evidence);
      setState('success');
    } catch (error: any) {
      console.error('Transcription error:', error);
      setState('error');
      setErrorMessage(error.message || 'Failed to transcribe audio.');
    }
  };

  const reset = () => {
    setState('idle');
    setTranscript('');
    setSavedEvidence(null);
    setErrorMessage('');
  };

  const viewEvidence = () => {
    if (savedEvidence?._id) {
      router.push(`/evidence/${savedEvidence._id}`);
    }
  };

  const renderContent = () => {
    switch (state) {
      case 'idle':
        return (
          <View style={styles.centerContent}>
            <TouchableOpacity style={styles.bigMicButton} onPress={startRecording}>
              <Ionicons name="mic" size={80} color="#FFFFFF" />
            </TouchableOpacity>
            <Text style={styles.instructionText}>Tap to start recording</Text>
            <Text style={styles.exampleText}>"Emily missed the brace again"</Text>
            <Text style={styles.exampleText}>"Kids were late for school"</Text>
            <Text style={styles.exampleText}>"Venmo payment sent $500"</Text>
          </View>
        );

      case 'recording':
        return (
          <View style={styles.centerContent}>
            <Animated.View style={[styles.recordingCircle, { transform: [{ scale: pulseAnim }] }]}>
              <TouchableOpacity style={styles.stopButton} onPress={stopRecording}>
                <Ionicons name="stop" size={60} color="#FFFFFF" />
              </TouchableOpacity>
            </Animated.View>
            <Text style={styles.recordingText}>Recording...</Text>
            <Text style={styles.recordingHint}>Tap to stop</Text>
          </View>
        );

      case 'processing':
        return (
          <View style={styles.centerContent}>
            <ActivityIndicator size="large" color="#DC143C" />
            <Text style={styles.processingText}>Transcribing...</Text>
            <Text style={styles.processingHint}>Ara is listening</Text>
          </View>
        );

      case 'success':
        return (
          <View style={styles.successContent}>
            <View style={styles.successHeader}>
              <Ionicons name="checkmark-circle" size={64} color="#4CAF50" />
              <Text style={styles.successTitle}>Logged!</Text>
            </View>

            {/* Evidence Card Preview */}
            <View style={styles.evidenceCard}>
              <View style={styles.evidenceHeader}>
                <View style={styles.batesBox}>
                  <Text style={styles.batesText}>{savedEvidence?.bates_number || 'SB-XXXX'}</Text>
                </View>
                <View style={styles.alrBadge}>
                  <Text style={styles.alrText}>ALR</Text>
                </View>
              </View>
              
              <Text style={styles.transcriptText}>"{transcript}"</Text>
              
              <View style={styles.tagsRow}>
                {savedEvidence?.tags?.slice(0, 4).map((tag: string, idx: number) => (
                  <View key={idx} style={styles.tag}>
                    <Text style={styles.tagText}>{tag}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.actionButtons}>
              <TouchableOpacity style={styles.viewButton} onPress={viewEvidence}>
                <Ionicons name="eye" size={20} color="#FFFFFF" />
                <Text style={styles.viewButtonText}>View in Vault</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.newButton} onPress={reset}>
                <Ionicons name="mic" size={20} color="#DC143C" />
                <Text style={styles.newButtonText}>New Recording</Text>
              </TouchableOpacity>
            </View>
          </View>
        );

      case 'error':
        return (
          <View style={styles.centerContent}>
            <Ionicons name="alert-circle" size={64} color="#DC143C" />
            <Text style={styles.errorTitle}>Something went wrong</Text>
            <Text style={styles.errorMessage}>{errorMessage}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={reset}>
              <Text style={styles.retryText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        );
    }
  };

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={28} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Hey Ara</Text>
          <Text style={styles.headerSubtitle}>Voice Capture</Text>
        </View>
        <View style={styles.headerRight} />
      </View>

      {/* Content */}
      <View style={styles.content}>
        {renderContent()}
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Ionicons name="shield-checkmark" size={16} color="#4CAF50" />
        <Text style={styles.footerText}>
          Encrypted • Auto-tagged • Bates stamped
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  backButton: {
    padding: 8,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#DC143C',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#888888',
    marginTop: 4,
  },
  headerRight: {
    width: 44,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  centerContent: {
    alignItems: 'center',
  },
  bigMicButton: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: '#DC143C',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
    shadowColor: '#DC143C',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  instructionText: {
    fontSize: 18,
    color: '#FFFFFF',
    marginBottom: 24,
  },
  exampleText: {
    fontSize: 14,
    color: '#666666',
    fontStyle: 'italic',
    marginTop: 8,
  },
  recordingCircle: {
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(220, 20, 60, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
  },
  stopButton: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: '#DC143C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordingText: {
    fontSize: 24,
    fontWeight: '700',
    color: '#DC143C',
    marginBottom: 8,
  },
  recordingHint: {
    fontSize: 14,
    color: '#888888',
  },
  processingText: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 24,
    marginBottom: 8,
  },
  processingHint: {
    fontSize: 14,
    color: '#888888',
  },
  successContent: {
    flex: 1,
    paddingTop: 40,
  },
  successHeader: {
    alignItems: 'center',
    marginBottom: 32,
  },
  successTitle: {
    fontSize: 32,
    fontWeight: '700',
    color: '#4CAF50',
    marginTop: 16,
  },
  evidenceCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
  },
  evidenceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  batesBox: {
    backgroundColor: '#DC143C',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  batesText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  alrBadge: {
    backgroundColor: '#D4AF37',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
  },
  alrText: {
    color: '#000000',
    fontSize: 12,
    fontWeight: '800',
  },
  transcriptText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontStyle: 'italic',
    lineHeight: 24,
    marginBottom: 16,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    backgroundColor: '#2A2A2A',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 4,
  },
  tagText: {
    color: '#888888',
    fontSize: 12,
  },
  actionButtons: {
    gap: 12,
  },
  viewButton: {
    backgroundColor: '#DC143C',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  viewButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  newButton: {
    backgroundColor: '#1A1A1A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  newButtonText: {
    color: '#DC143C',
    fontSize: 16,
    fontWeight: '600',
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 16,
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 14,
    color: '#888888',
    textAlign: 'center',
    marginBottom: 24,
  },
  retryButton: {
    backgroundColor: '#DC143C',
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 8,
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  footerText: {
    color: '#4CAF50',
    fontSize: 12,
  },
});
