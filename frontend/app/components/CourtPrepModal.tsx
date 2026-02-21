import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME } from '../theme';

const { width } = Dimensions.get('window');

interface CourtPrepModalProps {
  visible: boolean;
  onClose: () => void;
  onStartPractice: (script: string) => void;
}

const COURT_SCRIPTS = [
  {
    id: 'opening',
    title: 'Opening Statement',
    description: 'Introduce yourself calmly to the judge',
    script: "Good morning, Your Honor. My name is [Your Name], and I'm here today representing myself. I appreciate the opportunity to present my case.",
    tips: ['Speak slowly', 'Make eye contact', 'Stay calm'],
  },
  {
    id: 'evidence',
    title: 'Presenting Evidence',
    description: 'Reference your evidence clearly',
    script: "Your Honor, I'd like to direct your attention to Exhibit A, which shows [description]. This evidence demonstrates [point].",
    tips: ['Be specific', 'Reference exhibit numbers', 'Stay factual'],
  },
  {
    id: 'response',
    title: 'Responding to Claims',
    description: 'Address opposing statements with calm',
    script: "I understand the opposing party's position, however, the evidence shows [fact]. I respectfully disagree because [reason].",
    tips: ['Don\'t interrupt', 'Stay respectful', 'Use facts, not emotions'],
  },
  {
    id: 'closing',
    title: 'Closing Statement',
    description: 'Summarize your case confidently',
    script: "In conclusion, Your Honor, the evidence presented today clearly shows [main point]. I respectfully ask the court to [requested outcome]. Thank you for your time.",
    tips: ['Summarize key points', 'Be grateful', 'State what you want'],
  },
];

export default function CourtPrepModal({ visible, onClose, onStartPractice }: CourtPrepModalProps) {
  const [selectedScript, setSelectedScript] = useState<typeof COURT_SCRIPTS[0] | null>(null);

  const handleSelectScript = (script: typeof COURT_SCRIPTS[0]) => {
    Haptics.selectionAsync();
    setSelectedScript(script);
  };

  const handlePractice = () => {
    if (!selectedScript) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onStartPractice(selectedScript.script);
    onClose();
  };

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedScript(null);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            {selectedScript ? (
              <TouchableOpacity onPress={handleBack} style={styles.backButton}>
                <Ionicons name="arrow-back" size={24} color={THEME.textPrimary} />
              </TouchableOpacity>
            ) : (
              <View style={styles.backButton} />
            )}
            <Text style={styles.title}>
              {selectedScript ? selectedScript.title : 'Court Prep'}
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={THEME.textSecondary} />
            </TouchableOpacity>
          </View>

          {!selectedScript ? (
            /* Script Selection */
            <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
              <Text style={styles.subtitle}>
                Practice voice notes for court. Stay calm, speak clearly.
              </Text>

              <View style={styles.scriptList}>
                {COURT_SCRIPTS.map((script) => (
                  <TouchableOpacity
                    key={script.id}
                    style={styles.scriptCard}
                    onPress={() => handleSelectScript(script)}
                  >
                    <View style={styles.scriptIcon}>
                      <Ionicons name="document-text" size={24} color={THEME.sage} />
                    </View>
                    <View style={styles.scriptContent}>
                      <Text style={styles.scriptTitle}>{script.title}</Text>
                      <Text style={styles.scriptDescription}>{script.description}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={THEME.textMuted} />
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.tipsBox}>
                <Ionicons name="bulb" size={18} color={THEME.sage} />
                <Text style={styles.tipsText}>
                  Record each script and check your tone. Aim for ❤️ 8+ for best impression.
                </Text>
              </View>
            </ScrollView>
          ) : (
            /* Script Detail */
            <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
              <View style={styles.scriptDetailCard}>
                <Text style={styles.scriptLabel}>Sample Script</Text>
                <Text style={styles.scriptText}>{selectedScript.script}</Text>
              </View>

              <View style={styles.tipsSection}>
                <Text style={styles.tipsTitle}>Tips for this statement</Text>
                {selectedScript.tips.map((tip, index) => (
                  <View key={index} style={styles.tipItem}>
                    <Ionicons name="checkmark-circle" size={18} color={THEME.sage} />
                    <Text style={styles.tipText}>{tip}</Text>
                  </View>
                ))}
              </View>

              <TouchableOpacity 
                style={styles.practiceButton}
                onPress={handlePractice}
              >
                <Ionicons name="mic" size={20} color={THEME.textLight} />
                <Text style={styles.practiceButtonText}>Practice This Script</Text>
              </TouchableOpacity>

              <Text style={styles.disclaimer}>
                Tip: After recording, your tone score should be 8+ for a calm, confident delivery.
              </Text>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(58, 58, 58, 0.9)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: THEME.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(168, 202, 186, 0.2)',
  },
  backButton: {
    width: 40,
    alignItems: 'flex-start',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: THEME.textPrimary,
    flex: 1,
    textAlign: 'center',
  },
  closeButton: {
    width: 40,
    alignItems: 'flex-end',
  },
  scrollView: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  subtitle: {
    fontSize: 14,
    color: THEME.textMuted,
    textAlign: 'center',
    marginBottom: 20,
  },
  scriptList: {
    gap: 12,
  },
  scriptCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.card,
    borderRadius: THEME.borderRadius.medium,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(168, 202, 186, 0.2)',
  },
  scriptIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(168, 202, 186, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  scriptContent: {
    flex: 1,
  },
  scriptTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: THEME.textPrimary,
  },
  scriptDescription: {
    fontSize: 13,
    color: THEME.textMuted,
    marginTop: 2,
  },
  tipsBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: 'rgba(168, 202, 186, 0.1)',
    borderRadius: THEME.borderRadius.medium,
    padding: 14,
    marginTop: 20,
  },
  tipsText: {
    flex: 1,
    fontSize: 13,
    color: THEME.textSecondary,
    lineHeight: 20,
  },
  // Script Detail
  scriptDetailCard: {
    backgroundColor: THEME.card,
    borderRadius: THEME.borderRadius.medium,
    padding: 20,
    borderLeftWidth: 3,
    borderLeftColor: THEME.sage,
    marginBottom: 20,
  },
  scriptLabel: {
    fontSize: 12,
    color: THEME.sage,
    fontWeight: '600',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  scriptText: {
    fontSize: 16,
    color: THEME.textPrimary,
    lineHeight: 26,
    fontStyle: 'italic',
  },
  tipsSection: {
    marginBottom: 24,
  },
  tipsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: THEME.textPrimary,
    marginBottom: 12,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  tipText: {
    fontSize: 14,
    color: THEME.textSecondary,
  },
  practiceButton: {
    backgroundColor: THEME.sage,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: THEME.borderRadius.medium,
    gap: 10,
    marginBottom: 16,
  },
  practiceButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: THEME.textLight,
  },
  disclaimer: {
    fontSize: 12,
    color: THEME.textMuted,
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
