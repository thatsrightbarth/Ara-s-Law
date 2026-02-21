import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { YANASPEAK_THEME as theme } from '../styles/yanaspeak-theme';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:8001';
const BURTON_PIN = '2424';

type JesusModeProps = {
  userEmail: string;
  context?: string;  // Current situation/text being written
  onClose?: () => void;
  visible: boolean;
};

type SupportData = {
  mood_detected: string;
  type: string;
  scripture?: {
    verse: string;
    text: string;
    prayer: string;
  };
  affirmation?: string;
  breathing: {
    name: string;
    duration: number;
    instructions: string;
  };
  nudge: string;
};

export default function JesusModeModal({ userEmail, context, onClose, visible }: JesusModeProps) {
  const [loading, setLoading] = useState(false);
  const [support, setSupport] = useState<SupportData | null>(null);
  const [showBreathing, setShowBreathing] = useState(false);
  const [breathCount, setBreathCount] = useState(0);

  useEffect(() => {
    if (visible && context) {
      fetchSupport();
    }
  }, [visible, context]);

  const fetchSupport = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/yanaspeak/jesus-mode?pin=${BURTON_PIN}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context: context || 'I need a moment of peace',
          user_email: userEmail,
          faith_enabled: true,
        }),
      });
      
      if (response.ok) {
        const data = await response.json();
        setSupport(data);
      }
    } catch (error) {
      console.error('Error fetching Jesus Mode support:', error);
    } finally {
      setLoading(false);
    }
  };

  const startBreathing = () => {
    setShowBreathing(true);
    setBreathCount(0);
    
    // Simple breathing timer
    const interval = setInterval(() => {
      setBreathCount(prev => {
        if (prev >= 4) {
          clearInterval(interval);
          return prev;
        }
        return prev + 1;
      });
    }, 4000);
  };

  const getMoodIcon = (mood: string) => {
    const icons: Record<string, string> = {
      angry: 'flame',
      anxious: 'pulse',
      low_mood: 'cloudy-night',
      parenting: 'heart',
      strength: 'fitness',
      witty: 'happy',
      neutral: 'leaf',
    };
    return icons[mood] || 'leaf';
  };

  const getMoodColor = (mood: string) => {
    const colors: Record<string, string> = {
      angry: theme.colors.error,
      anxious: theme.colors.warning,
      low_mood: theme.colors.info,
      parenting: theme.colors.primaryGold,
      strength: theme.colors.success,
      witty: theme.colors.primaryGold,
      neutral: theme.colors.success,
    };
    return colors[mood] || theme.colors.success;
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modal}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.crossContainer}>
              <Ionicons name="add" size={28} color={theme.colors.primaryGold} />
            </View>
            <Text style={styles.title}>Jesus Mode</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={theme.colors.primaryGold} />
              <Text style={styles.loadingText}>Finding peace for you...</Text>
            </View>
          ) : support ? (
            <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
              {/* Mood detected */}
              <View style={[styles.moodCard, { backgroundColor: getMoodColor(support.mood_detected) + '15' }]}>
                <Ionicons name={getMoodIcon(support.mood_detected) as any} size={24} color={getMoodColor(support.mood_detected)} />
                <View style={styles.moodTextContainer}>
                  <Text style={styles.moodLabel}>Mood Detected</Text>
                  <Text style={[styles.moodText, { color: getMoodColor(support.mood_detected) }]}>
                    {support.mood_detected.replace('_', ' ')}
                  </Text>
                </View>
              </View>

              {/* Nudge */}
              <View style={styles.nudgeCard}>
                <Ionicons name="leaf" size={18} color={theme.colors.success} />
                <Text style={styles.nudgeText}>{support.nudge}</Text>
              </View>

              {/* Scripture or Affirmation */}
              {support.scripture ? (
                <View style={styles.scriptureCard}>
                  <View style={styles.verseHeader}>
                    <Ionicons name="book" size={18} color={theme.colors.primaryGold} />
                    <Text style={styles.verseRef}>{support.scripture.verse}</Text>
                  </View>
                  <Text style={styles.verseText}>"{support.scripture.text}"</Text>
                  <View style={styles.prayerContainer}>
                    <Ionicons name="heart" size={14} color={theme.colors.textSecondary} />
                    <Text style={styles.prayerText}>{support.scripture.prayer}</Text>
                  </View>
                </View>
              ) : support.affirmation ? (
                <View style={styles.affirmationCard}>
                  <Ionicons name="sparkles" size={18} color={theme.colors.primaryGold} />
                  <Text style={styles.affirmationText}>{support.affirmation}</Text>
                </View>
              ) : null}

              {/* Breathing Exercise */}
              <View style={styles.breathingCard}>
                <View style={styles.breathingHeader}>
                  <Ionicons name="cloudy" size={18} color={theme.colors.info} />
                  <Text style={styles.breathingTitle}>{support.breathing.name}</Text>
                </View>
                
                {showBreathing ? (
                  <View style={styles.breathingActive}>
                    <View style={[styles.breathCircle, breathCount % 2 === 0 ? styles.breathIn : styles.breathOut]}>
                      <Text style={styles.breathPhase}>
                        {breathCount % 2 === 0 ? 'Breathe In' : 'Breathe Out'}
                      </Text>
                    </View>
                    <Text style={styles.breathCounter}>{breathCount + 1}/4</Text>
                  </View>
                ) : (
                  <>
                    <Text style={styles.breathingInstructions}>{support.breathing.instructions}</Text>
                    <TouchableOpacity style={styles.startBreathBtn} onPress={startBreathing}>
                      <Ionicons name="play-circle" size={20} color={theme.colors.textOnGold} />
                      <Text style={styles.startBreathText}>Start Breathing</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>

              {/* Action buttons */}
              <View style={styles.actions}>
                <TouchableOpacity style={styles.doneBtn} onPress={onClose}>
                  <Ionicons name="checkmark-circle" size={20} color={theme.colors.textOnGold} />
                  <Text style={styles.doneBtnText}>I feel better</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.anotherBtn} onPress={fetchSupport}>
                  <Text style={styles.anotherBtnText}>Another verse</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="leaf" size={48} color={theme.colors.lightGold} />
              <Text style={styles.emptyText}>Tap the cross anytime you need peace</Text>
              <TouchableOpacity style={styles.fetchBtn} onPress={fetchSupport}>
                <Text style={styles.fetchBtnText}>Get a verse</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(253, 248, 240, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modal: {
    backgroundColor: theme.colors.card,
    borderRadius: 24,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    maxHeight: '85%',
    borderWidth: 1,
    borderColor: theme.colors.borderGold,
    ...theme.shadows.medium,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  crossContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.lightGold + '30',
    justifyContent: 'center',
    alignItems: 'center',
    transform: [{ rotate: '45deg' }],
  },
  title: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    color: theme.colors.primaryGold,
    marginLeft: 12,
  },
  closeBtn: {
    padding: 4,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    color: theme.colors.textSecondary,
    marginTop: 12,
    fontSize: 14,
  },
  content: {
    maxHeight: 500,
  },
  moodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
    marginBottom: 16,
    gap: 12,
  },
  moodTextContainer: {
    flex: 1,
  },
  moodLabel: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  moodText: {
    fontSize: 16,
    fontWeight: '700',
    textTransform: 'capitalize',
    marginTop: 2,
  },
  nudgeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: theme.colors.successLight,
    padding: 14,
    borderRadius: 12,
    marginBottom: 16,
    gap: 10,
  },
  nudgeText: {
    flex: 1,
    color: theme.colors.textPrimary,
    fontSize: 14,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  scriptureCard: {
    backgroundColor: theme.colors.lightGold + '15',
    padding: 16,
    borderRadius: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: theme.colors.secondaryGold,
  },
  verseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  verseRef: {
    color: theme.colors.primaryGold,
    fontSize: 14,
    fontWeight: '700',
  },
  verseText: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    lineHeight: 24,
    fontStyle: 'italic',
    marginBottom: 12,
  },
  prayerContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: theme.colors.secondaryGold + '50',
  },
  prayerText: {
    flex: 1,
    color: theme.colors.textSecondary,
    fontSize: 13,
    fontStyle: 'italic',
  },
  affirmationCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: theme.colors.lightGold + '15',
    padding: 16,
    borderRadius: 14,
    marginBottom: 16,
    gap: 12,
  },
  affirmationText: {
    flex: 1,
    color: theme.colors.textPrimary,
    fontSize: 16,
    lineHeight: 24,
    fontStyle: 'italic',
  },
  breathingCard: {
    backgroundColor: theme.colors.infoLight,
    padding: 16,
    borderRadius: 14,
    marginBottom: 20,
  },
  breathingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  breathingTitle: {
    color: theme.colors.info,
    fontSize: 14,
    fontWeight: '700',
  },
  breathingInstructions: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 12,
  },
  startBreathBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.colors.info,
    paddingVertical: 10,
    borderRadius: 10,
  },
  startBreathText: {
    color: '#FFF',
    fontWeight: '600',
    fontSize: 14,
  },
  breathingActive: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  breathCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  breathIn: {
    backgroundColor: theme.colors.info + '40',
    transform: [{ scale: 1.2 }],
  },
  breathOut: {
    backgroundColor: theme.colors.info + '20',
    transform: [{ scale: 0.9 }],
  },
  breathPhase: {
    color: theme.colors.info,
    fontSize: 16,
    fontWeight: '700',
  },
  breathCounter: {
    color: theme.colors.textSecondary,
    fontSize: 14,
  },
  actions: {
    gap: 10,
  },
  doneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.colors.success,
    paddingVertical: 14,
    borderRadius: 12,
  },
  doneBtnText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 15,
  },
  anotherBtn: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  anotherBtnText: {
    color: theme.colors.textSecondary,
    fontWeight: '600',
    fontSize: 14,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 20,
  },
  fetchBtn: {
    backgroundColor: theme.colors.primaryGold,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 20,
  },
  fetchBtnText: {
    color: theme.colors.textOnGold,
    fontWeight: '700',
    fontSize: 14,
  },
});
