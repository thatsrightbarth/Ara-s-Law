import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import { YANASPEAK_THEME as theme, getCalmColor } from '../styles/yanaspeak-theme';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:8001';
const BURTON_PIN = '2424';

type VoiceRecorderProps = {
  senderEmail: string;
  threadId: string;
  onTranscriptionComplete: (data: TranscriptionResult) => void;
  onSendVoice: (transcript: string, location?: { lat: number; lng: number }) => void;
  disabled?: boolean;
};

type TranscriptionResult = {
  transcript: string;
  analysis: {
    calm_score: number;
    escalation_score: number;
    tone: string;
    flags: string[];
  };
  ai_suggestion?: string;
  should_reconsider: boolean;
  location?: { lat: number; lng: number };
};

export default function VoiceRecorder({
  senderEmail,
  threadId,
  onTranscriptionComplete,
  onSendVoice,
  disabled = false,
}: VoiceRecorderProps) {
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [duration, setDuration] = useState(0);
  const [transcription, setTranscription] = useState<TranscriptionResult | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const durationTimer = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (durationTimer.current) {
        clearInterval(durationTimer.current);
      }
    };
  }, []);

  useEffect(() => {
    if (isRecording) {
      // Pulse animation while recording
      Animated.loop(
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
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isRecording]);

  const startRecording = async () => {
    try {
      // Request permission
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        alert('Please enable microphone access to record voice notes.');
        return;
      }

      // Set audio mode
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      // Start recording
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      
      setRecording(recording);
      setIsRecording(true);
      setDuration(0);

      // Start duration timer
      durationTimer.current = setInterval(() => {
        setDuration((prev) => {
          if (prev >= 60) {
            stopRecording();
            return prev;
          }
          return prev + 1;
        });
      }, 1000);

    } catch (error) {
      console.error('Failed to start recording:', error);
      alert('Failed to start recording. Please try again.');
    }
  };

  const stopRecording = async () => {
    if (!recording) return;

    try {
      setIsRecording(false);
      if (durationTimer.current) {
        clearInterval(durationTimer.current);
      }

      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      setRecording(null);

      if (uri && duration >= 3) {
        await processRecording(uri);
      } else if (duration < 3) {
        alert('Voice note too short. Please record at least 3 seconds.');
      }

    } catch (error) {
      console.error('Failed to stop recording:', error);
    }
  };

  const processRecording = async (uri: string) => {
    setIsProcessing(true);

    try {
      // Get location (simplified - would use expo-location in production)
      const location = undefined; // Would fetch GPS here

      // Create form data for upload
      const formData = new FormData();
      formData.append('sender_email', senderEmail);
      formData.append('thread_id', threadId);
      
      // Fetch the audio file
      const response = await fetch(uri);
      const blob = await response.blob();
      formData.append('audio_file', blob, 'voice_note.webm');

      // Send to backend for transcription
      const transcribeResponse = await fetch(
        `${BACKEND_URL}/api/yanaspeak/voice/transcribe?pin=${BURTON_PIN}`,
        {
          method: 'POST',
          body: formData,
        }
      );

      if (transcribeResponse.ok) {
        const result = await transcribeResponse.json();
        setTranscription(result);
        setShowPreview(true);
        onTranscriptionComplete(result);
      } else {
        throw new Error('Transcription failed');
      }

    } catch (error) {
      console.error('Processing error:', error);
      alert('Failed to process voice note. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSend = () => {
    if (transcription) {
      onSendVoice(transcription.transcript, transcription.location);
      setShowPreview(false);
      setTranscription(null);
    }
  };

  const handleCancel = () => {
    setShowPreview(false);
    setTranscription(null);
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Preview modal
  if (showPreview && transcription) {
    const calmColor = getCalmColor(transcription.analysis.calm_score);
    
    return (
      <View style={styles.previewContainer}>
        <View style={styles.previewCard}>
          <View style={styles.previewHeader}>
            <View style={styles.voiceIconContainer}>
              <Ionicons name="mic" size={24} color={theme.colors.primaryGold} />
            </View>
            <View style={styles.previewHeaderText}>
              <Text style={styles.previewTitle}>Voice Note Preview</Text>
              <Text style={styles.previewSubtitle}>Take a breath before sending</Text>
            </View>
            <TouchableOpacity onPress={handleCancel} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Transcript */}
          <View style={styles.transcriptBox}>
            <Text style={styles.transcriptLabel}>What you said:</Text>
            <Text style={styles.transcriptText}>"{transcription.transcript}"</Text>
          </View>

          {/* Tone scores */}
          <View style={styles.scoresRow}>
            <View style={[styles.scoreBox, { backgroundColor: calmColor + '15' }]}>
              <Ionicons name="heart" size={20} color={calmColor} />
              <Text style={styles.scoreLabel}>Voice Calm</Text>
              <Text style={[styles.scoreBig, { color: calmColor }]}>
                {transcription.analysis.calm_score}/10
              </Text>
              <Text style={styles.toneText}>{transcription.analysis.tone}</Text>
            </View>
          </View>

          {/* Flags */}
          {transcription.analysis.flags.length > 0 && (
            <View style={styles.flagsBox}>
              <View style={styles.flagsHeader}>
                <Ionicons name="alert-circle" size={16} color={theme.colors.warning} />
                <Text style={styles.flagsTitle}>Heads up</Text>
              </View>
              {transcription.analysis.flags.map((flag, i) => (
                <Text key={i} style={styles.flagItem}>
                  • {flag.replace('_', ' ').toLowerCase()}
                </Text>
              ))}
            </View>
          )}

          {/* AI suggestion */}
          {transcription.ai_suggestion && (
            <View style={styles.suggestionBox}>
              <View style={styles.suggestionHeader}>
                <Ionicons name="sparkles" size={16} color={theme.colors.primaryGold} />
                <Text style={styles.suggestionTitle}>Gentler version</Text>
              </View>
              <Text style={styles.suggestionText}>"{transcription.ai_suggestion}"</Text>
            </View>
          )}

          {/* Actions */}
          <View style={styles.previewActions}>
            <TouchableOpacity
              style={[
                styles.sendButton,
                transcription.should_reconsider && styles.sendButtonWarning,
              ]}
              onPress={handleSend}
            >
              <Ionicons name="send" size={18} color="#FFF" />
              <Text style={styles.sendButtonText}>
                {transcription.should_reconsider ? 'Send anyway' : 'Send voice note'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.reRecordButton} onPress={handleCancel}>
              <Ionicons name="refresh" size={18} color={theme.colors.textSecondary} />
              <Text style={styles.reRecordText}>Re-record</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  // Recording button
  return (
    <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
      <TouchableOpacity
        style={[
          styles.micButton,
          isRecording && styles.micButtonRecording,
          (disabled || isProcessing) && styles.micButtonDisabled,
        ]}
        onPressIn={startRecording}
        onPressOut={stopRecording}
        disabled={disabled || isProcessing}
      >
        {isProcessing ? (
          <ActivityIndicator size="small" color={theme.colors.primaryGold} />
        ) : (
          <>
            <Ionicons
              name={isRecording ? 'stop' : 'mic'}
              size={22}
              color={isRecording ? '#FFF' : theme.colors.primaryGold}
            />
            {isRecording && (
              <View style={styles.durationBadge}>
                <Text style={styles.durationText}>{formatDuration(duration)}</Text>
              </View>
            )}
          </>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  micButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.lightGold + '30',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: theme.colors.primaryGold,
  },
  micButtonRecording: {
    backgroundColor: theme.colors.error,
    borderColor: theme.colors.error,
  },
  micButtonDisabled: {
    opacity: 0.5,
  },
  durationBadge: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: theme.colors.error,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  durationText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '700',
  },
  previewContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(253, 248, 240, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    zIndex: 200,
  },
  previewCard: {
    backgroundColor: theme.colors.card,
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    borderColor: theme.colors.borderGold,
    ...theme.shadows.medium,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    gap: 12,
  },
  voiceIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.lightGold + '30',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewHeaderText: {
    flex: 1,
  },
  previewTitle: {
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  previewSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  transcriptBox: {
    backgroundColor: theme.colors.background,
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: theme.colors.divider,
  },
  transcriptLabel: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginBottom: 8,
    fontWeight: '600',
  },
  transcriptText: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    lineHeight: 22,
    fontStyle: 'italic',
  },
  scoresRow: {
    marginBottom: 16,
  },
  scoreBox: {
    alignItems: 'center',
    padding: 16,
    borderRadius: 14,
  },
  scoreLabel: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 6,
    marginBottom: 4,
  },
  scoreBig: {
    fontSize: 28,
    fontWeight: '800',
  },
  toneText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    marginTop: 4,
    textTransform: 'capitalize',
  },
  flagsBox: {
    backgroundColor: theme.colors.warningLight,
    padding: 14,
    borderRadius: 12,
    marginBottom: 16,
  },
  flagsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  flagsTitle: {
    color: theme.colors.warning,
    fontSize: 14,
    fontWeight: '700',
  },
  flagItem: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    marginBottom: 4,
    paddingLeft: 4,
  },
  suggestionBox: {
    backgroundColor: theme.colors.lightGold + '20',
    padding: 14,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: theme.colors.secondaryGold,
  },
  suggestionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  suggestionTitle: {
    color: theme.colors.primaryGold,
    fontSize: 14,
    fontWeight: '700',
  },
  suggestionText: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  previewActions: {
    gap: 10,
  },
  sendButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.colors.success,
    paddingVertical: 14,
    borderRadius: 12,
  },
  sendButtonWarning: {
    backgroundColor: theme.colors.warning,
  },
  sendButtonText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 15,
  },
  reRecordButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.colors.background,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.divider,
  },
  reRecordText: {
    color: theme.colors.textSecondary,
    fontWeight: '600',
    fontSize: 14,
  },
});
