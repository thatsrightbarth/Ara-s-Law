import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Share,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME } from './theme';
import Constants from 'expo-constants';

const SHARE_PIN = '2424';
const APP_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

interface VibeItem {
  id: string;
  label: string;
  icon: string;
  value: string;
  editable?: boolean;
}

export default function ProfileScreen() {
  const [vibes, setVibes] = useState<VibeItem[]>([
    { id: '1', label: 'Morning mood', icon: 'sunny', value: 'Witty mornings', editable: true },
    { id: '2', label: 'Calm source', icon: 'heart', value: 'Prayer calm', editable: true },
    { id: '3', label: 'Favorite time', icon: 'moon', value: 'Quiet evenings', editable: true },
    { id: '4', label: 'Speaks most about', icon: 'chatbubble', value: 'Gratitude', editable: true },
  ]);
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [calmStreak, setCalmStreak] = useState(5);
  const [totalSessions, setTotalSessions] = useState(23);

  const handleEdit = (item: VibeItem) => {
    Haptics.selectionAsync();
    setEditingId(item.id);
    setEditValue(item.value);
  };

  const handleSave = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setVibes(vibes.map(v => v.id === id ? { ...v, value: editValue } : v));
    setEditingId(null);
    setEditValue('');
  };

  const handleInvite = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    try {
      const shareMessage = `Join me on YanaSpeak - a space where you're never alone. 🤍\n\nUse my invite code: ${SHARE_PIN}\n\n${APP_URL}`;
      
      await Share.share({
        message: shareMessage,
        title: 'Join YanaSpeak',
      });
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  const handleEmailInvite = () => {
    Haptics.selectionAsync();
    Alert.alert(
      'Invite via Email',
      `Share your invite code: ${SHARE_PIN}`,
      [{ text: 'OK' }]
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Profile Header */}
      <View style={styles.header}>
        <View style={styles.avatarContainer}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={40} color={THEME.gold} />
          </View>
          <View style={styles.avatarBadge}>
            <Ionicons name="heart" size={12} color={THEME.textLight} />
          </View>
        </View>
        <Text style={styles.name}>Your Journey</Text>
        <Text style={styles.subtitle}>Finding peace, one breath at a time</Text>
      </View>

      {/* Stats */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{calmStreak}</Text>
          <Text style={styles.statLabel}>Day Streak</Text>
        </View>
        <View style={[styles.statCard, styles.statCardHighlight]}>
          <Ionicons name="flame" size={24} color={THEME.gold} />
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{totalSessions}</Text>
          <Text style={styles.statLabel}>Sessions</Text>
        </View>
      </View>

      {/* Your Vibe Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Your Vibe</Text>
        <Text style={styles.sectionSubtitle}>What makes you, you</Text>
        
        {vibes.map((item) => (
          <View key={item.id} style={styles.vibeCard}>
            <View style={styles.vibeIcon}>
              <Ionicons name={item.icon as any} size={20} color={THEME.gold} />
            </View>
            <View style={styles.vibeContent}>
              <Text style={styles.vibeLabel}>{item.label}</Text>
              {editingId === item.id ? (
                <TextInput
                  style={styles.vibeInput}
                  value={editValue}
                  onChangeText={setEditValue}
                  onBlur={() => handleSave(item.id)}
                  onSubmitEditing={() => handleSave(item.id)}
                  autoFocus
                  data-testid={`vibe-edit-${item.id}`}
                />
              ) : (
                <Text style={styles.vibeValue}>{item.value}</Text>
              )}
            </View>
            {item.editable && editingId !== item.id && (
              <TouchableOpacity 
                style={styles.editButton}
                onPress={() => handleEdit(item)}
                data-testid={`vibe-edit-btn-${item.id}`}
              >
                <Ionicons name="pencil" size={16} color={THEME.textMuted} />
              </TouchableOpacity>
            )}
          </View>
        ))}
      </View>

      {/* Invite Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Invite Friends</Text>
        <Text style={styles.sectionSubtitle}>Share the calm</Text>
        
        <View style={styles.inviteCard}>
          <View style={styles.inviteCodeContainer}>
            <Text style={styles.inviteCodeLabel}>Your invite code</Text>
            <Text style={styles.inviteCode}>{SHARE_PIN}</Text>
          </View>
          
          <TouchableOpacity 
            style={styles.inviteButton}
            onPress={handleInvite}
            data-testid="share-invite-btn"
          >
            <Ionicons name="share-social" size={20} color={THEME.textLight} />
            <Text style={styles.inviteButtonText}>Share Link</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.emailButton}
            onPress={handleEmailInvite}
            data-testid="email-invite-btn"
          >
            <Ionicons name="mail" size={20} color={THEME.gold} />
            <Text style={styles.emailButtonText}>Email Invite</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Settings Links */}
      <View style={styles.settingsSection}>
        <TouchableOpacity style={styles.settingsItem}>
          <Ionicons name="notifications-outline" size={22} color={THEME.textSecondary} />
          <Text style={styles.settingsText}>Notifications</Text>
          <Ionicons name="chevron-forward" size={18} color={THEME.textMuted} />
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.settingsItem}>
          <Ionicons name="shield-checkmark-outline" size={22} color={THEME.textSecondary} />
          <Text style={styles.settingsText}>Privacy</Text>
          <Ionicons name="chevron-forward" size={18} color={THEME.textMuted} />
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.settingsItem}>
          <Ionicons name="help-circle-outline" size={22} color={THEME.textSecondary} />
          <Text style={styles.settingsText}>Help & Support</Text>
          <Ionicons name="chevron-forward" size={18} color={THEME.textMuted} />
        </TouchableOpacity>
      </View>

      {/* Footer */}
      <Text style={styles.footer}>YanaSpeak v2.0</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  // Header
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 12,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(201, 169, 110, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: THEME.gold,
  },
  avatarBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: THEME.gold,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: THEME.background,
  },
  name: {
    fontSize: 22,
    fontWeight: '700',
    color: THEME.textPrimary,
  },
  subtitle: {
    fontSize: 14,
    color: THEME.textMuted,
    marginTop: 4,
  },
  // Stats
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    backgroundColor: THEME.card,
    borderRadius: THEME.borderRadius.medium,
    padding: 16,
    alignItems: 'center',
    minWidth: 90,
    borderWidth: 1,
    borderColor: 'rgba(201, 169, 110, 0.2)',
  },
  statCardHighlight: {
    backgroundColor: 'rgba(201, 169, 110, 0.1)',
    borderColor: THEME.gold,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: THEME.gold,
  },
  statLabel: {
    fontSize: 12,
    color: THEME.textMuted,
    marginTop: 4,
  },
  // Sections
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: THEME.textPrimary,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: THEME.textMuted,
    marginBottom: 16,
  },
  // Vibe Cards
  vibeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.card,
    borderRadius: THEME.borderRadius.medium,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(201, 169, 110, 0.15)',
  },
  vibeIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(201, 169, 110, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  vibeContent: {
    flex: 1,
  },
  vibeLabel: {
    fontSize: 12,
    color: THEME.textMuted,
  },
  vibeValue: {
    fontSize: 15,
    fontWeight: '600',
    color: THEME.textPrimary,
    marginTop: 2,
  },
  vibeInput: {
    fontSize: 15,
    fontWeight: '600',
    color: THEME.textPrimary,
    marginTop: 2,
    padding: 0,
    borderBottomWidth: 1,
    borderBottomColor: THEME.gold,
  },
  editButton: {
    padding: 8,
  },
  // Invite Card
  inviteCard: {
    backgroundColor: THEME.card,
    borderRadius: THEME.borderRadius.large,
    padding: 20,
    borderWidth: 1,
    borderColor: THEME.goldBorder,
  },
  inviteCodeContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  inviteCodeLabel: {
    fontSize: 13,
    color: THEME.textMuted,
    marginBottom: 6,
  },
  inviteCode: {
    fontSize: 32,
    fontWeight: '700',
    color: THEME.gold,
    letterSpacing: 4,
  },
  inviteButton: {
    backgroundColor: THEME.gold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: THEME.borderRadius.medium,
    gap: 8,
    marginBottom: 10,
  },
  inviteButtonText: {
    color: THEME.textLight,
    fontSize: 16,
    fontWeight: '700',
  },
  emailButton: {
    backgroundColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: THEME.borderRadius.medium,
    gap: 8,
    borderWidth: 1,
    borderColor: THEME.gold,
  },
  emailButtonText: {
    color: THEME.gold,
    fontSize: 15,
    fontWeight: '600',
  },
  // Settings
  settingsSection: {
    backgroundColor: THEME.card,
    borderRadius: THEME.borderRadius.medium,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: 'rgba(201, 169, 110, 0.15)',
  },
  settingsItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(201, 169, 110, 0.1)',
  },
  settingsText: {
    flex: 1,
    fontSize: 15,
    color: THEME.textPrimary,
    marginLeft: 12,
  },
  footer: {
    textAlign: 'center',
    fontSize: 12,
    color: THEME.textMuted,
  },
});
