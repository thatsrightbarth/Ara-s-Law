import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { YANASPEAK_THEME as theme, getCalmColor } from '../styles/yanaspeak-theme';

type MirrorCardProps = {
  visible: boolean;
  userMessage: string;
  userCalmScore: number;
  opponentMessage?: string;
  opponentCalmScore?: number;
  softerSuggestion?: string;
  aiSofterVersion?: string;
  onEdit: (newText: string) => void;
  onLeaveIt: () => void;
  onClose: () => void;
};

export default function MirrorCard({
  visible,
  userMessage,
  userCalmScore,
  opponentMessage,
  opponentCalmScore,
  softerSuggestion,
  aiSofterVersion,
  onEdit,
  onLeaveIt,
  onClose,
}: MirrorCardProps) {
  const userColor = getCalmColor(userCalmScore);
  const opponentColor = opponentCalmScore ? getCalmColor(opponentCalmScore) : theme.colors.textSecondary;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.iconContainer}>
              <Ionicons name="git-compare" size={24} color={theme.colors.primaryGold} />
            </View>
            <View style={styles.headerText}>
              <Text style={styles.title}>Mirror</Text>
              <Text style={styles.subtitle}>See how this landed?</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Side-by-side messages */}
          <View style={styles.messagesRow}>
            {/* Your message */}
            <View style={styles.messageCol}>
              <Text style={styles.colLabel}>You said:</Text>
              <View style={[styles.messageBubble, { borderColor: userColor }]}>
                <Text style={styles.messageText}>{userMessage}</Text>
                <View style={[styles.scoreBadge, { backgroundColor: userColor + '20' }]}>
                  <Ionicons name="heart" size={12} color={userColor} />
                  <Text style={[styles.scoreText, { color: userColor }]}>{userCalmScore}</Text>
                </View>
              </View>
            </View>

            {/* Their message (if provided) */}
            {opponentMessage && (
              <View style={styles.messageCol}>
                <Text style={styles.colLabel}>They said:</Text>
                <View style={[styles.messageBubble, styles.opponentBubble, { borderColor: opponentColor }]}>
                  <Text style={styles.messageText}>{opponentMessage}</Text>
                  {opponentCalmScore && (
                    <View style={[styles.scoreBadge, { backgroundColor: opponentColor + '20' }]}>
                      <Ionicons name="heart" size={12} color={opponentColor} />
                      <Text style={[styles.scoreText, { color: opponentColor }]}>{opponentCalmScore}</Text>
                    </View>
                  )}
                </View>
              </View>
            )}
          </View>

          {/* Softer suggestion */}
          {(softerSuggestion || aiSofterVersion) && (
            <View style={styles.suggestionBox}>
              <View style={styles.suggestionHeader}>
                <Ionicons name="sparkles" size={16} color={theme.colors.primaryGold} />
                <Text style={styles.suggestionTitle}>A gentler way</Text>
              </View>
              <Text style={styles.suggestionText}>
                "{aiSofterVersion || softerSuggestion}"
              </Text>
            </View>
          )}

          {/* Reflection prompt */}
          <View style={styles.reflectionBox}>
            <Ionicons name="bulb" size={18} color={theme.colors.info} />
            <Text style={styles.reflectionText}>
              You're doing great. This is just a nudge—no judgment.
            </Text>
          </View>

          {/* Actions */}
          <View style={styles.actions}>
            <TouchableOpacity 
              style={styles.editBtn} 
              onPress={() => onEdit(aiSofterVersion || softerSuggestion || userMessage)}
            >
              <Ionicons name="create" size={18} color={theme.colors.textOnGold} />
              <Text style={styles.editBtnText}>Edit & Resend</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.leaveBtn} onPress={onLeaveIt}>
              <Text style={styles.leaveBtnText}>Leave it</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(253, 248, 240, 0.95)',
    justifyContent: 'flex-end',
    padding: 16,
  },
  card: {
    backgroundColor: theme.colors.card,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: theme.colors.borderGold,
    ...theme.shadows.medium,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.lightGold + '30',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerText: {
    flex: 1,
    marginLeft: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  messagesRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  messageCol: {
    flex: 1,
  },
  colLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  messageBubble: {
    backgroundColor: theme.colors.background,
    padding: 12,
    borderRadius: 12,
    borderWidth: 2,
  },
  opponentBubble: {
    backgroundColor: theme.colors.errorLight,
  },
  messageText: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
  },
  scoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  scoreText: {
    fontSize: 12,
    fontWeight: '700',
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
  reflectionBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.infoLight,
    padding: 12,
    borderRadius: 10,
    gap: 10,
    marginBottom: 16,
  },
  reflectionText: {
    flex: 1,
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontStyle: 'italic',
  },
  actions: {
    gap: 10,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.colors.primaryGold,
    paddingVertical: 14,
    borderRadius: 12,
  },
  editBtnText: {
    color: theme.colors.textOnGold,
    fontWeight: '700',
    fontSize: 15,
  },
  leaveBtn: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  leaveBtnText: {
    color: theme.colors.textSecondary,
    fontWeight: '600',
    fontSize: 14,
  },
});
