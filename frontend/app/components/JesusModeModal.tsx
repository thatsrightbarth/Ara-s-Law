import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  Animated,
  Easing,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME, SCRIPTURES, detectEmotion } from '../theme';

const { width } = Dimensions.get('window');

interface JesusModeModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function JesusModeModal({ visible, onClose }: JesusModeModalProps) {
  const [input, setInput] = useState('');
  const [currentScripture, setCurrentScripture] = useState(SCRIPTURES.default);
  const [breathPhase, setBreathPhase] = useState<'inhale' | 'hold' | 'exhale'>('inhale');
  const [isBreathing, setIsBreathing] = useState(false);
  const [showScripture, setShowScripture] = useState(false);
  
  // eslint-disable-next-line react-hooks/refs
  const breathScale = useRef(new Animated.Value(1)).current;
  // eslint-disable-next-line react-hooks/refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const breathInterval = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (visible) {
      fadeAnim.setValue(0);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, fadeAnim]);

  const handleSubmit = () => {
    if (!input.trim()) return;
    
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    const emotion = detectEmotion(input);
    setCurrentScripture(SCRIPTURES[emotion]);
    setShowScripture(true);
    startBreathingExercise();
  };

  const startBreathingExercise = () => {
    setIsBreathing(true);
    setBreathPhase('inhale');
    
    // Breathing animation cycle
    const breathCycle = () => {
      // Inhale (4 seconds)
      setBreathPhase('inhale');
      Animated.timing(breathScale, {
        toValue: 1.4,
        duration: 4000,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }).start(() => {
        // Hold (2 seconds)
        setBreathPhase('hold');
        setTimeout(() => {
          // Exhale (4 seconds)
          setBreathPhase('exhale');
          Animated.timing(breathScale, {
            toValue: 1,
            duration: 4000,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }).start();
        }, 2000);
      });
    };

    breathCycle();
    breathInterval.current = setInterval(breathCycle, 10000);
  };

  const handleClose = () => {
    if (breathInterval.current) {
      clearInterval(breathInterval.current);
    }
    setIsBreathing(false);
    setShowScripture(false);
    setInput('');
    breathScale.setValue(1);
    onClose();
  };

  const handleReset = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (breathInterval.current) {
      clearInterval(breathInterval.current);
    }
    setIsBreathing(false);
    setShowScripture(false);
    breathScale.setValue(1);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={handleClose}
    >
      <Animated.View style={[styles.overlay, { opacity: fadeAnim }]}>
        <View style={styles.container}>
          {/* Close Button */}
          <TouchableOpacity 
            style={styles.closeButton} 
            onPress={handleClose}
            data-testid="jesus-mode-close"
          >
            <Ionicons name="close" size={28} color={THEME.textSecondary} />
          </TouchableOpacity>

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.crossIcon}>
              <Ionicons name="add" size={32} color={THEME.gold} />
            </View>
            <Text style={styles.title}>Jesus Mode</Text>
            <Text style={styles.subtitle}>Find peace in His presence</Text>
          </View>

          {!showScripture ? (
            /* Input Section */
            <View style={styles.inputSection}>
              <Text style={styles.prompt}>How are you feeling?</Text>
              <TextInput
                style={styles.input}
                value={input}
                onChangeText={setInput}
                placeholder="I'm feeling angry... / I'm anxious about..."
                placeholderTextColor={THEME.textMuted}
                multiline
                data-testid="jesus-mode-input"
              />
              <TouchableOpacity 
                style={[styles.submitButton, !input.trim() && styles.submitButtonDisabled]}
                onPress={handleSubmit}
                disabled={!input.trim()}
                data-testid="jesus-mode-submit"
              >
                <Ionicons name="heart" size={20} color={THEME.textLight} />
                <Text style={styles.submitButtonText}>Find Peace</Text>
              </TouchableOpacity>

              {/* Quick Emotions */}
              <View style={styles.quickEmotions}>
                <Text style={styles.quickLabel}>Quick select:</Text>
                <View style={styles.emotionTags}>
                  {['Angry?', 'Anxious?', 'Sad?', 'Afraid?', 'Lonely?'].map((emotion) => (
                    <TouchableOpacity
                      key={emotion}
                      style={styles.emotionTag}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setInput(`I'm feeling ${emotion.toLowerCase().replace('?', '')}`);
                      }}
                    >
                      <Text style={styles.emotionTagText}>{emotion}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>
          ) : (
            /* Scripture & Breathing Section */
            <View style={styles.scriptureSection}>
              {/* Breathing Circle */}
              <View style={styles.breathContainer}>
                <Animated.View 
                  style={[
                    styles.breathCircle,
                    { transform: [{ scale: breathScale }] }
                  ]}
                >
                  <Ionicons name="heart" size={40} color={THEME.gold} />
                </Animated.View>
                <Text style={styles.breathText}>
                  {breathPhase === 'inhale' && 'Breathe in...'}
                  {breathPhase === 'hold' && 'Hold...'}
                  {breathPhase === 'exhale' && 'Breathe out...'}
                </Text>
                <Text style={styles.breathInstruction}>
                  {currentScripture.breath}
                </Text>
              </View>

              {/* Scripture Card */}
              <View style={styles.scriptureCard}>
                <Text style={styles.scriptureVerse}>&quot;{currentScripture.verse}&quot;</Text>
                <Text style={styles.scriptureReference}>— {currentScripture.reference}</Text>
              </View>

              {/* Affirmation */}
              <View style={styles.affirmationBox}>
                <Ionicons name="sparkles" size={16} color={THEME.gold} />
                <Text style={styles.affirmationText}>{currentScripture.affirmation}</Text>
              </View>

              {/* Action Buttons */}
              <View style={styles.actionButtons}>
                <TouchableOpacity 
                  style={styles.resetButton}
                  onPress={handleReset}
                >
                  <Ionicons name="refresh" size={18} color={THEME.textSecondary} />
                  <Text style={styles.resetButtonText}>Try Another</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={styles.doneButton}
                  onPress={handleClose}
                >
                  <Ionicons name="checkmark-circle" size={18} color={THEME.textLight} />
                  <Text style={styles.doneButtonText}>{"I'm at Peace"}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(44, 36, 22, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  container: {
    backgroundColor: THEME.card,
    borderRadius: THEME.borderRadius.large,
    width: width - 40,
    maxWidth: 400,
    padding: 24,
    borderWidth: 2,
    borderColor: THEME.goldBorder,
    shadowColor: THEME.gold,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  closeButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    padding: 8,
    zIndex: 10,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  crossIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(201, 169, 110, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: THEME.textPrimary,
  },
  subtitle: {
    fontSize: 14,
    color: THEME.textMuted,
    marginTop: 4,
  },
  // Input Section
  inputSection: {
    gap: 16,
  },
  prompt: {
    fontSize: 16,
    fontWeight: '600',
    color: THEME.textPrimary,
    textAlign: 'center',
  },
  input: {
    backgroundColor: THEME.background,
    borderRadius: THEME.borderRadius.medium,
    padding: 16,
    fontSize: 16,
    color: THEME.textPrimary,
    minHeight: 100,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: 'rgba(201, 169, 110, 0.3)',
  },
  submitButton: {
    backgroundColor: THEME.gold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: THEME.borderRadius.medium,
    gap: 8,
  },
  submitButtonDisabled: {
    backgroundColor: THEME.textMuted,
    opacity: 0.6,
  },
  submitButtonText: {
    color: THEME.textLight,
    fontSize: 16,
    fontWeight: '700',
  },
  quickEmotions: {
    marginTop: 8,
  },
  quickLabel: {
    fontSize: 12,
    color: THEME.textMuted,
    marginBottom: 8,
    textAlign: 'center',
  },
  emotionTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  emotionTag: {
    backgroundColor: THEME.background,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.goldBorder,
  },
  emotionTagText: {
    fontSize: 12,
    color: THEME.gold,
    fontWeight: '500',
  },
  // Scripture Section
  scriptureSection: {
    alignItems: 'center',
    gap: 20,
  },
  breathContainer: {
    alignItems: 'center',
    marginBottom: 8,
  },
  breathCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(201, 169, 110, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  breathText: {
    fontSize: 18,
    fontWeight: '600',
    color: THEME.textPrimary,
  },
  breathInstruction: {
    fontSize: 14,
    color: THEME.gold,
    fontStyle: 'italic',
    marginTop: 4,
    textAlign: 'center',
  },
  scriptureCard: {
    backgroundColor: THEME.background,
    borderRadius: THEME.borderRadius.medium,
    padding: 20,
    width: '100%',
    borderLeftWidth: 3,
    borderLeftColor: THEME.gold,
  },
  scriptureVerse: {
    fontSize: 16,
    color: THEME.textPrimary,
    fontStyle: 'italic',
    lineHeight: 24,
    marginBottom: 12,
  },
  scriptureReference: {
    fontSize: 14,
    color: THEME.gold,
    fontWeight: '600',
    textAlign: 'right',
  },
  affirmationBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(201, 169, 110, 0.1)',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: THEME.borderRadius.medium,
  },
  affirmationText: {
    fontSize: 14,
    color: THEME.textPrimary,
    fontWeight: '500',
    flex: 1,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    marginTop: 8,
  },
  resetButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: THEME.borderRadius.medium,
    borderWidth: 1,
    borderColor: THEME.textMuted,
    gap: 6,
  },
  resetButtonText: {
    fontSize: 14,
    color: THEME.textSecondary,
    fontWeight: '500',
  },
  doneButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: THEME.borderRadius.medium,
    backgroundColor: THEME.gold,
    gap: 6,
  },
  doneButtonText: {
    fontSize: 14,
    color: THEME.textLight,
    fontWeight: '700',
  },
});
