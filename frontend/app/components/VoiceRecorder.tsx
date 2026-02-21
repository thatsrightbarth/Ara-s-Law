import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Animated,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import Constants from 'expo-constants';
import { THEME } from '../theme';

const { width } = Dimensions.get('window');
const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

const MIN_DURATION = 3; // 3 seconds minimum
const MAX_DURATION = 60; // 60 seconds maximum

interface VoiceNote {
  uri: string;
  transcript: string;
  toneScore: number;
  toneAnalysis: string;
  isWitty: boolean;
  calmDelta: number;
  timestamp: string;
  location: string | null;
  canSend: boolean;
  nudgeMessage: string | null;
  audioBase64: string;
}

interface VoiceRecorderProps {
  onVoiceNoteSent: (note: VoiceNote) => void;
  onCalmUpdate: (delta: number) => void;
}

export default function VoiceRecorder({ onVoiceNoteSent, onCalmUpdate }: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showPreSend, setShowPreSend] = useState(false);
  const [pendingNote, setPendingNote] = useState<VoiceNote | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const recordingRef = useRef<Audio.Recording | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  // eslint-disable-next-line react-hooks/refs
  const pulseAnim = useRef(new Animated.Value(1)).current;
  
  // Pulse animation while recording
  useEffect(() => {
    if (isRecording) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.2,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    }
  }, [isRecording, pulseAnim]);

  // Start recording
  const startRecording = async () => {
    try {
      setError(null);
      
      // Request permissions
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        setError('Microphone permission needed');
        return;
      }

      // Configure audio
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
      });

      // Create recording
      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      await recording.startAsync();
      
      recordingRef.current = recording;
      setIsRecording(true);
      setRecordingDuration(0);
      
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      // Start timer
      timerRef.current = setInterval(() => {
        setRecordingDuration(prev => {
          if (prev >= MAX_DURATION - 1) {
            stopRecording();
            return MAX_DURATION;
          }
          return prev + 1;
        });
      }, 1000);

    } catch (err) {
      console.error('Recording error:', err);
      setError('Failed to start recording');
    }
  };

  // Stop recording
  const stopRecording = async () => {
    if (!recordingRef.current || !isRecording) return;
    
    try {
      // Clear timer
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }

      // Check minimum duration
      if (recordingDuration < MIN_DURATION) {
        setError(`Record at least ${MIN_DURATION} seconds`);
        await recordingRef.current.stopAndUnloadAsync();
        recordingRef.current = null;
        setIsRecording(false);
        return;
      }

      setIsRecording(false);
      setIsProcessing(true);
      
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      // Stop recording
      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();
      recordingRef.current = null;

      if (!uri) {
        setError('No audio recorded');
        setIsProcessing(false);
        return;
      }

      // Get location
      let latitude: number | null = null;
      let longitude: number | null = null;
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const location = await Location.getCurrentPositionAsync({});
          latitude = location.coords.latitude;
          longitude = location.coords.longitude;
        }
      } catch (locErr) {
        console.log('Location error:', locErr);
      }

      // Read audio file and convert to base64
      const response = await fetch(uri);
      const blob = await response.blob();
      const reader = new FileReader();
      
      const audioBase64 = await new Promise<string>((resolve, reject) => {
        reader.onloadend = () => {
          const base64 = (reader.result as string).split(',')[1];
          resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });

      // Send to backend for transcription
      const transcribeResponse = await fetch(`${BACKEND_URL}/api/yanaspeak/transcribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audio_base64: audioBase64,
          latitude,
          longitude,
        }),
      });

      if (!transcribeResponse.ok) {
        throw new Error('Transcription failed');
      }

      const result = await transcribeResponse.json();

      // Create voice note
      const voiceNote: VoiceNote = {
        uri,
        transcript: result.transcript,
        toneScore: result.tone_score,
        toneAnalysis: result.tone_analysis,
        isWitty: result.is_witty,
        calmDelta: result.calm_delta,
        timestamp: result.timestamp,
        location: result.location,
        canSend: result.can_send,
        nudgeMessage: result.nudge_message,
        audioBase64,
      };

      setPendingNote(voiceNote);
      setShowPreSend(true);
      setIsProcessing(false);

    } catch (err) {
      console.error('Stop recording error:', err);
      setError('Failed to process recording');
      setIsProcessing(false);
    }
  };

  // Handle send
  const handleSend = () => {
    if (!pendingNote) return;
    
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onVoiceNoteSent(pendingNote);
    onCalmUpdate(pendingNote.calmDelta);
    
    setShowPreSend(false);
    setPendingNote(null);
  };

  // Handle re-record
  const handleReRecord = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowPreSend(false);
    setPendingNote(null);
  };

  // Format duration
  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Get tone color
  const getToneColor = (score: number) => {
    if (score >= 7) return THEME.sage;
    if (score >= 5) return '#FFB74D'; // Peach/orange
    return THEME.danger;
  };

  return (
    <View style={styles.container}>
      {/* Record Button */}
      <TouchableOpacity
        style={[
          styles.recordButton,
          isRecording && styles.recordButtonActive,
        ]}
        onPress={isRecording ? stopRecording : startRecording}
        disabled={isProcessing}
        data-testid="voice-record-btn"
      >
        {isProcessing ? (
          <ActivityIndicator color={THEME.textLight} size="small" />
        ) : isRecording ? (
          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            <Ionicons name="stop" size={24} color={THEME.textLight} />
          </Animated.View>
        ) : (
          <Ionicons name="mic" size={24} color={THEME.textLight} />
        )}
      </TouchableOpacity>

      {/* Recording Duration */}
      {isRecording && (
        <View style={styles.durationContainer}>
          <View style={styles.recordingIndicator} />
          <Text style={styles.durationText}>{formatDuration(recordingDuration)}</Text>
        </View>
      )}

      {/* Error Message */}
      {error && (
        <Text style={styles.errorText}>{error}</Text>
      )}

      {/* Pre-Send Modal */}
      <Modal
        visible={showPreSend}
        transparent
        animationType="fade"
        onRequestClose={handleReRecord}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.preSendCard}>
            {/* Header */}
            <View style={styles.preSendHeader}>
              <Text style={styles.preSendTitle}>Voice Note Ready</Text>
              <TouchableOpacity onPress={handleReRecord} style={styles.closeButton}>
                <Ionicons name="close" size={24} color={THEME.textSecondary} />
              </TouchableOpacity>
            </View>

            {pendingNote && (
              <>
                {/* Tone Score */}
                <View style={[
                  styles.toneScoreBox,
                  { borderColor: getToneColor(pendingNote.toneScore) }
                ]}>
                  <Text style={styles.toneLabel}>Your tone</Text>
                  <View style={styles.toneScoreRow}>
                    <Text style={styles.toneEmoji}>❤️</Text>
                    <Text style={[
                      styles.toneScore,
                      { color: getToneColor(pendingNote.toneScore) }
                    ]}>
                      {pendingNote.toneScore}
                    </Text>
                  </View>
                  <Text style={styles.toneAnalysis}>{pendingNote.toneAnalysis}</Text>
                  {pendingNote.isWitty && (
                    <Text style={styles.wittyTag}>Joke detected - no flag!</Text>
                  )}
                </View>

                {/* Transcript Preview */}
                <View style={styles.transcriptBox}>
                  <Text style={styles.transcriptLabel}>Transcript</Text>
                  <Text style={styles.transcriptText}>
                    {pendingNote.transcript.length > 100 
                      ? pendingNote.transcript.substring(0, 100) + '...'
                      : pendingNote.transcript}
                  </Text>
                </View>

                {/* Nudge Message */}
                {pendingNote.nudgeMessage && (
                  <View style={styles.nudgeBox}>
                    <Ionicons name="leaf" size={16} color={THEME.sage} />
                    <Text style={styles.nudgeText}>{pendingNote.nudgeMessage}</Text>
                  </View>
                )}

                {/* Actions */}
                <View style={styles.preSendActions}>
                  <TouchableOpacity
                    style={styles.reRecordButton}
                    onPress={handleReRecord}
                  >
                    <Ionicons name="refresh" size={18} color={THEME.textSecondary} />
                    <Text style={styles.reRecordText}>Re-record</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.sendButton,
                      !pendingNote.canSend && styles.sendButtonDisabled
                    ]}
                    onPress={handleSend}
                    disabled={!pendingNote.canSend}
                  >
                    <Ionicons 
                      name={pendingNote.canSend ? "send" : "pencil"} 
                      size={18} 
                      color={THEME.textLight} 
                    />
                    <Text style={styles.sendText}>
                      {pendingNote.canSend ? 'Send' : 'Edit Required'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  recordButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: THEME.sage,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: THEME.sage,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  recordButtonActive: {
    backgroundColor: THEME.danger,
  },
  durationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recordingIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: THEME.danger,
  },
  durationText: {
    fontSize: 14,
    color: THEME.textPrimary,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  errorText: {
    fontSize: 12,
    color: THEME.danger,
    marginTop: 4,
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(58, 58, 58, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  preSendCard: {
    backgroundColor: THEME.card,
    borderRadius: THEME.borderRadius.large,
    padding: 24,
    width: width - 40,
    maxWidth: 400,
    borderWidth: 2,
    borderColor: THEME.sageBorder,
  },
  preSendHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  preSendTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: THEME.textPrimary,
  },
  closeButton: {
    padding: 4,
  },
  toneScoreBox: {
    backgroundColor: THEME.background,
    borderRadius: THEME.borderRadius.medium,
    padding: 16,
    alignItems: 'center',
    borderWidth: 2,
    marginBottom: 16,
  },
  toneLabel: {
    fontSize: 12,
    color: THEME.textMuted,
    marginBottom: 8,
  },
  toneScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toneEmoji: {
    fontSize: 24,
  },
  toneScore: {
    fontSize: 40,
    fontWeight: '700',
  },
  toneAnalysis: {
    fontSize: 14,
    color: THEME.textSecondary,
    marginTop: 8,
    textAlign: 'center',
  },
  wittyTag: {
    fontSize: 12,
    color: THEME.sage,
    marginTop: 8,
    fontWeight: '600',
  },
  transcriptBox: {
    backgroundColor: THEME.background,
    borderRadius: THEME.borderRadius.medium,
    padding: 14,
    marginBottom: 16,
  },
  transcriptLabel: {
    fontSize: 12,
    color: THEME.textMuted,
    marginBottom: 6,
  },
  transcriptText: {
    fontSize: 14,
    color: THEME.textPrimary,
    lineHeight: 20,
  },
  nudgeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(168, 202, 186, 0.15)',
    borderRadius: THEME.borderRadius.medium,
    padding: 12,
    marginBottom: 20,
  },
  nudgeText: {
    flex: 1,
    fontSize: 13,
    color: THEME.textSecondary,
    fontStyle: 'italic',
  },
  preSendActions: {
    flexDirection: 'row',
    gap: 12,
  },
  reRecordButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: THEME.borderRadius.medium,
    borderWidth: 1,
    borderColor: THEME.textMuted,
  },
  reRecordText: {
    fontSize: 14,
    color: THEME.textSecondary,
    fontWeight: '500',
  },
  sendButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: THEME.borderRadius.medium,
    backgroundColor: THEME.sage,
  },
  sendButtonDisabled: {
    backgroundColor: '#FFB74D', // Peach
  },
  sendText: {
    fontSize: 14,
    color: THEME.textLight,
    fontWeight: '700',
  },
});
