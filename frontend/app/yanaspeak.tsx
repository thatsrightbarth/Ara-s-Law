import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { THEME } from './theme';
import JesusModeModal from './components/JesusModeModal';
import VoiceRecorder from './components/VoiceRecorder';
import VoiceBubble from './components/VoiceBubble';
import CourtPrepModal from './components/CourtPrepModal';

const { width } = Dimensions.get('window');

// Storage keys
const CALM_SCORE_KEY = 'yanaspeak_calm_score';
const CALM_HISTORY_KEY = 'yanaspeak_calm_history';
const VOICE_NOTES_KEY = 'yanaspeak_voice_notes';

interface CalmScoreEntry {
  date: string;
  score: number;
  timestamp: number;
}

interface VoiceNote {
  id: string;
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

export default function YanaSpeakScreen() {
  const router = useRouter();
  const [showJesusMode, setShowJesusMode] = useState(false);
  const [showCourtPrep, setShowCourtPrep] = useState(false);
  const [practiceScript, setPracticeScript] = useState<string | null>(null);
  const [calmScore, setCalmScore] = useState(7);
  const [isLoading, setIsLoading] = useState(true);
  const [voiceNotes, setVoiceNotes] = useState<VoiceNote[]>([]);
  
  // eslint-disable-next-line react-hooks/refs
  const heartPulse = useRef(new Animated.Value(1)).current;
  // eslint-disable-next-line react-hooks/refs
  const progressAnim = useRef(new Animated.Value(0)).current;

  // Get today's date string
  const getTodayKey = () => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  };

  // Load calm score from storage
  const loadCalmScore = useCallback(async () => {
    try {
      const todayKey = getTodayKey();
      const storedData = await AsyncStorage.getItem(CALM_SCORE_KEY);
      
      if (storedData) {
        const parsed = JSON.parse(storedData);
        // Check if it's today's score
        if (parsed.date === todayKey) {
          setCalmScore(parsed.score);
        } else {
          // New day - start fresh but keep history
          await saveCalmScore(7); // Default score for new day
        }
      } else {
        // First time user
        await saveCalmScore(7);
      }
      
      // Load voice notes
      const notesData = await AsyncStorage.getItem(VOICE_NOTES_KEY);
      if (notesData) {
        setVoiceNotes(JSON.parse(notesData));
      }
    } catch (error) {
      console.log('Error loading calm score:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Save calm score to storage
  const saveCalmScore = async (score: number) => {
    try {
      const todayKey = getTodayKey();
      const entry: CalmScoreEntry = {
        date: todayKey,
        score: score,
        timestamp: Date.now(),
      };
      
      // Save current score
      await AsyncStorage.setItem(CALM_SCORE_KEY, JSON.stringify(entry));
      
      // Also add to history
      const historyData = await AsyncStorage.getItem(CALM_HISTORY_KEY);
      let history: CalmScoreEntry[] = historyData ? JSON.parse(historyData) : [];
      
      // Update or add today's entry
      const existingIndex = history.findIndex(h => h.date === todayKey);
      if (existingIndex >= 0) {
        history[existingIndex] = entry;
      } else {
        history.push(entry);
      }
      
      // Keep only last 30 days
      history = history.slice(-30);
      await AsyncStorage.setItem(CALM_HISTORY_KEY, JSON.stringify(history));
      
      setCalmScore(score);
    } catch (error) {
      console.log('Error saving calm score:', error);
    }
  };

  // Handle voice note sent
  const handleVoiceNoteSent = async (note: any) => {
    const newNote: VoiceNote = {
      id: Date.now().toString(),
      ...note,
    };
    const updatedNotes = [newNote, ...voiceNotes].slice(0, 50); // Keep last 50
    setVoiceNotes(updatedNotes);
    await AsyncStorage.setItem(VOICE_NOTES_KEY, JSON.stringify(updatedNotes));
    
    // Log the voice note
    console.log(`Voice note sent: transcribed + tone ${note.toneAnalysis}. ❤️ ${note.toneScore}. ${note.location || 'No GPS'}. Timestamp: ${note.timestamp}.`);
  };

  // Update calm score (called after Jesus Mode or other calming activities)
  const updateCalmScore = async (delta: number) => {
    const newScore = Math.max(1, Math.min(10, calmScore + delta));
    await saveCalmScore(newScore);
    
    // Animate the progress
    Animated.timing(progressAnim, {
      toValue: newScore / 10,
      duration: 500,
      useNativeDriver: false,
    }).start();
    
    Haptics.notificationAsync(
      delta > 0 
        ? Haptics.NotificationFeedbackType.Success 
        : Haptics.NotificationFeedbackType.Warning
    );
  };

  useEffect(() => {
    loadCalmScore();
  }, [loadCalmScore]);

  useEffect(() => {
    // Pulse heart animation
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(heartPulse, {
          toValue: 1.1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(heartPulse, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();

    // Progress ring animation
    Animated.timing(progressAnim, {
      toValue: calmScore / 10,
      duration: 1500,
      useNativeDriver: false,
    }).start();

    return () => pulse.stop();
  }, [calmScore, heartPulse, progressAnim]);

  const handleJesusMode = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowJesusMode(true);
  };

  const handleJesusModeClose = async () => {
    setShowJesusMode(false);
    // Increase calm score after Jesus Mode session
    await updateCalmScore(1);
  };

  const handleQuickNudge = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    // Quick calm boost
    await updateCalmScore(0.5);
  };

  if (isLoading) {
    return (
      <View style={[styles.container, styles.loadingContainer]}>
        <Ionicons name="heart" size={40} color={THEME.gold} />
        <Text style={styles.loadingText}>Loading your calm...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header with Jesus Mode Button */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.greeting}>Good morning</Text>
          <Text style={styles.userName}>{"You're doing great"}</Text>
        </View>
        
        {/* Jesus Mode Button - Gold Cross */}
        <TouchableOpacity 
          style={styles.jesusButton}
          onPress={handleJesusMode}
          data-testid="jesus-mode-btn"
        >
          <Ionicons name="add" size={28} color={THEME.gold} />
        </TouchableOpacity>
      </View>

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Calm Score Card */}
        <View style={styles.calmScoreCard}>
          <View style={styles.calmScoreHeader}>
            <Text style={styles.calmScoreLabel}>{"Today's Calm Score"}</Text>
            <Animated.View style={{ transform: [{ scale: heartPulse }] }}>
              <Text style={styles.heartEmoji}>❤️</Text>
            </Animated.View>
          </View>
          
          {/* Progress Ring */}
          <View style={styles.progressContainer}>
            <View style={styles.progressRing}>
              <View style={styles.progressBackground} />
              <Animated.View 
                style={[
                  styles.progressFill,
                  {
                    transform: [
                      { rotate: progressAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0deg', '360deg'],
                      })},
                    ],
                  }
                ]}
              />
              <View style={styles.progressCenter}>
                <Text style={styles.calmScoreValue}>{Math.round(calmScore)}</Text>
                <Text style={styles.calmScoreMax}>/10</Text>
              </View>
            </View>
          </View>

          <Text style={styles.calmScoreMessage}>
            {calmScore >= 8 ? "You're feeling very peaceful today" :
             calmScore >= 6 ? "You're feeling peaceful today" :
             calmScore >= 4 ? "Let's work on finding more calm" :
             "Take a moment to breathe"}
          </Text>
          
          {/* Calm Score Actions */}
          <View style={styles.calmActions}>
            <TouchableOpacity 
              style={styles.calmActionBtn}
              onPress={() => updateCalmScore(-1)}
            >
              <Ionicons name="remove-circle-outline" size={24} color={THEME.danger} />
            </TouchableOpacity>
            <Text style={styles.calmActionLabel}>Adjust your calm</Text>
            <TouchableOpacity 
              style={styles.calmActionBtn}
              onPress={() => updateCalmScore(1)}
            >
              <Ionicons name="add-circle-outline" size={24} color={THEME.success} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Nudge Button */}
        <TouchableOpacity 
          style={styles.quickNudgeButton}
          onPress={handleQuickNudge}
          data-testid="quick-nudge-btn"
        >
          <View style={styles.nudgeIconContainer}>
            <Ionicons name="sparkles" size={24} color={THEME.textLight} />
          </View>
          <View style={styles.nudgeContent}>
            <Text style={styles.nudgeTitle}>Quick Nudge</Text>
            <Text style={styles.nudgeSubtitle}>Get a moment of calm</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={THEME.sage} />
        </TouchableOpacity>

        {/* Voice Recorder Section */}
        <View style={styles.voiceSection}>
          <View style={styles.voiceSectionHeader}>
            <Text style={styles.voiceSectionTitle}>Speak Your Mind</Text>
            <Text style={styles.voiceSectionSubtitle}>Record a voice note with tone check</Text>
          </View>
          <View style={styles.voiceRecorderRow}>
            <VoiceRecorder 
              onVoiceNoteSent={handleVoiceNoteSent}
              onCalmUpdate={updateCalmScore}
            />
            <Text style={styles.voiceHint}>Tap to record (3-60 sec)</Text>
          </View>
        </View>

        {/* Voice Notes */}
        {voiceNotes.length > 0 && (
          <View style={styles.voiceNotesSection}>
            <Text style={styles.voiceNotesTitle}>Recent Voice Notes</Text>
            {voiceNotes.slice(0, 5).map((note) => (
              <VoiceBubble
                key={note.id}
                transcript={note.transcript}
                toneScore={note.toneScore}
                audioBase64={note.audioBase64}
                timestamp={note.timestamp}
                location={note.location}
                isWitty={note.isWitty}
              />
            ))}
          </View>
        )}

        {/* Action Cards */}
        <View style={styles.actionGrid}>
          <TouchableOpacity 
            style={styles.actionCard}
            onPress={() => router.push('/playbook')}
          >
            <View style={[styles.actionIcon, { backgroundColor: 'rgba(168, 202, 186, 0.2)' }]}>
              <Ionicons name="book" size={24} color={THEME.sage} />
            </View>
            <Text style={styles.actionTitle}>Playbook</Text>
            <Text style={styles.actionSubtitle}>Your tools</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.actionCard}
            onPress={handleJesusMode}
          >
            <View style={[styles.actionIcon, { backgroundColor: 'rgba(143, 182, 156, 0.2)' }]}>
              <Ionicons name="heart" size={24} color={THEME.sageBright} />
            </View>
            <Text style={styles.actionTitle}>Pray</Text>
            <Text style={styles.actionSubtitle}>Find peace</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.actionCard}
            onPress={() => router.push('/profile')}
          >
            <View style={[styles.actionIcon, { backgroundColor: 'rgba(129, 212, 250, 0.15)' }]}>
              <Ionicons name="person" size={24} color={THEME.calmBlue} />
            </View>
            <Text style={styles.actionTitle}>Profile</Text>
            <Text style={styles.actionSubtitle}>Your vibe</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.actionCard}
            onPress={() => {}}
          >
            <View style={[styles.actionIcon, { backgroundColor: 'rgba(124, 179, 66, 0.15)' }]}>
              <Ionicons name="analytics" size={24} color={THEME.success} />
            </View>
            <Text style={styles.actionTitle}>Trends</Text>
            <Text style={styles.actionSubtitle}>Your calm</Text>
          </TouchableOpacity>
        </View>

        {/* Daily Affirmation */}
        <View style={styles.affirmationCard}>
          <Ionicons name="sunny" size={20} color={THEME.gold} />
          <Text style={styles.affirmationText}>
            &quot;You are not alone. Every breath is a fresh start.&quot;
          </Text>
        </View>
      </ScrollView>

      {/* Jesus Mode Modal */}
      <JesusModeModal 
        visible={showJesusMode}
        onClose={handleJesusModeClose}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 14,
    color: THEME.textMuted,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  headerLeft: {
    flex: 1,
  },
  greeting: {
    fontSize: 14,
    color: THEME.textMuted,
  },
  userName: {
    fontSize: 20,
    fontWeight: '700',
    color: THEME.textPrimary,
    marginTop: 2,
  },
  jesusButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: THEME.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: THEME.sage,
    shadowColor: THEME.sage,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  // Calm Score Card
  calmScoreCard: {
    backgroundColor: THEME.card,
    borderRadius: THEME.borderRadius.large,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.sageBorder,
    marginBottom: 16,
    shadowColor: THEME.shadowColor,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 4,
  },
  calmScoreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 20,
  },
  calmScoreLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: THEME.textPrimary,
  },
  heartEmoji: {
    fontSize: 20,
  },
  progressContainer: {
    marginBottom: 16,
  },
  progressRing: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  progressBackground: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 8,
    borderColor: 'rgba(168, 202, 186, 0.3)',
  },
  progressFill: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 8,
    borderColor: THEME.sage,
    borderTopColor: 'transparent',
    borderRightColor: 'transparent',
  },
  progressCenter: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  calmScoreValue: {
    fontSize: 40,
    fontWeight: '700',
    color: THEME.sage,
  },
  calmScoreMax: {
    fontSize: 16,
    color: THEME.textMuted,
    marginLeft: 2,
  },
  calmScoreMessage: {
    fontSize: 14,
    color: THEME.textSecondary,
    textAlign: 'center',
    marginBottom: 16,
  },
  calmActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  calmActionBtn: {
    padding: 8,
  },
  calmActionLabel: {
    fontSize: 12,
    color: THEME.textMuted,
  },
  // Voice Section
  voiceSection: {
    backgroundColor: THEME.card,
    borderRadius: THEME.borderRadius.large,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: THEME.sageBorder,
  },
  voiceSectionHeader: {
    marginBottom: 16,
  },
  voiceSectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: THEME.textPrimary,
  },
  voiceSectionSubtitle: {
    fontSize: 13,
    color: THEME.textMuted,
    marginTop: 4,
  },
  voiceRecorderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  voiceHint: {
    fontSize: 13,
    color: THEME.textMuted,
    flex: 1,
  },
  voiceNotesSection: {
    marginBottom: 20,
  },
  voiceNotesTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: THEME.textPrimary,
    marginBottom: 12,
  },
  // Quick Nudge
  quickNudgeButton: {
    backgroundColor: THEME.sage,
    borderRadius: THEME.borderRadius.large,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: THEME.sage,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  nudgeIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  nudgeContent: {
    flex: 1,
  },
  nudgeTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: THEME.textLight,
  },
  nudgeSubtitle: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 2,
  },
  // Action Grid
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  actionCard: {
    width: (width - 52) / 2,
    backgroundColor: THEME.card,
    borderRadius: THEME.borderRadius.medium,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(168, 202, 186, 0.3)',
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: THEME.textPrimary,
  },
  actionSubtitle: {
    fontSize: 12,
    color: THEME.textMuted,
    marginTop: 2,
  },
  // Affirmation
  affirmationCard: {
    backgroundColor: 'rgba(168, 202, 186, 0.15)',
    borderRadius: THEME.borderRadius.medium,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  affirmationText: {
    flex: 1,
    fontSize: 14,
    color: THEME.textPrimary,
    fontStyle: 'italic',
    lineHeight: 22,
  },
});
