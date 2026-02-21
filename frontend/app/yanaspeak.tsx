import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { YANASPEAK_THEME as theme, getCalmColor } from '../styles/yanaspeak-theme';
import VoiceRecorder from '../components/VoiceRecorder';
import JesusModeModal from '../components/JesusModeModal';
import MirrorCard from '../components/MirrorCard';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:8001';
const BURTON_PIN = '2424';

const CURRENT_USER = {
  email: 'scott@burton.com',
  name: 'Scott Burton',
  role: 'pro_se'
};

type Message = {
  _id: string;
  sender_email: string;
  text: string;
  timestamp: string;
  calm_score: number;
  is_voice?: boolean;
  tone?: string;
  escalation_score: number;
  flags: string[];
  category: string;
};

type Thread = {
  _id: string;
  name: string;
  thread_type: string;
  members: string[];
  message_count: number;
};

type PreSendAnalysis = {
  calm_score: number;
  escalation_score: number;
  flags: string[];
  suggestions: string[];
  ai_rewrite: string | null;
  should_reconsider: boolean;
};

export default function YanaSpeakScreen() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [activeThread, setActiveThread] = useState<Thread | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageInput, setMessageInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [preSendAnalysis, setPreSendAnalysis] = useState<PreSendAnalysis | null>(null);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [userStats, setUserStats] = useState<{streak: number; points: number; badges: string[]}>({
    streak: 0, points: 0, badges: []
  });
  
  // Jesus Mode & Mirror states
  const [showJesusMode, setShowJesusMode] = useState(false);
  const [showMirror, setShowMirror] = useState(false);
  const [mirrorData, setMirrorData] = useState<{
    userMessage: string;
    userCalmScore: number;
    softerSuggestion?: string;
    aiSofterVersion?: string;
  } | null>(null);
  
  const scrollViewRef = useRef<ScrollView>(null);

  useEffect(() => {
    loadThreads();
    loadUserStats();
  }, []);

  useEffect(() => {
    if (activeThread) {
      loadMessages(activeThread._id);
    }
  }, [activeThread]);

  const loadThreads = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/yanaspeak/threads?pin=${BURTON_PIN}&user_email=${CURRENT_USER.email}`);
      if (response.ok) {
        const data = await response.json();
        setThreads(data.threads);
        if (data.threads.length > 0 && !activeThread) {
          setActiveThread(data.threads[0]);
        }
      }
    } catch (error) {
      console.error('Error loading threads:', error);
    }
  };

  const loadUserStats = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/yanaspeak/users?pin=${BURTON_PIN}`);
      if (response.ok) {
        const data = await response.json();
        const user = data.users.find((u: any) => u.email === CURRENT_USER.email);
        if (user) {
          setUserStats({
            streak: user.current_streak || 0,
            points: user.calm_points || 0,
            badges: user.badges || []
          });
        }
      }
    } catch (error) {
      console.error('Error loading user stats:', error);
    }
  };

  const loadMessages = async (threadId: string) => {
    setLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/yanaspeak/messages/${threadId}?pin=${BURTON_PIN}`);
      if (response.ok) {
        const data = await response.json();
        setMessages(data.messages);
        setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
      }
    } catch (error) {
      console.error('Error loading messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const analyzeBeforeSend = async () => {
    if (!messageInput.trim()) return;
    
    try {
      const response = await fetch(`${BACKEND_URL}/api/yanaspeak/analyze-before-send?pin=${BURTON_PIN}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: messageInput.trim(),
          sender_email: CURRENT_USER.email
        })
      });
      
      if (response.ok) {
        const analysis = await response.json();
        setPreSendAnalysis(analysis);
        setShowAnalysis(true);
      }
    } catch (error) {
      console.error('Error analyzing message:', error);
    }
  };

  const sendMessage = async (text?: string) => {
    const messageToSend = text || messageInput.trim();
    if (!messageToSend || !activeThread) return;
    
    setSending(true);
    setShowAnalysis(false);
    
    try {
      const response = await fetch(`${BACKEND_URL}/api/yanaspeak/messages?pin=${BURTON_PIN}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          thread_id: activeThread._id,
          sender_email: CURRENT_USER.email,
          text: messageToSend
        })
      });
      
      if (response.ok) {
        const result = await response.json();
        setMessageInput('');
        setPreSendAnalysis(null);
        
        setUserStats(prev => ({
          ...prev,
          streak: result.streak,
          points: prev.points + (result.analysis.calm_score || 0)
        }));
        
        if (result.badge_earned) {
          Alert.alert(
            '🏆 Badge Earned!',
            `Congratulations! You earned the "${result.badge_earned.name}" badge (+${result.badge_earned.points} points)`,
            [{ text: 'Wonderful!', style: 'default' }]
          );
        }
        
        loadMessages(activeThread._id);
      }
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setSending(false);
    }
  };

  // Send voice note
  const sendVoiceNote = async (transcript: string, location?: { lat: number; lng: number }) => {
    if (!activeThread) return;
    
    setSending(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/yanaspeak/voice/send?pin=${BURTON_PIN}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          thread_id: activeThread._id,
          sender_email: CURRENT_USER.email,
          transcript,
          location
        })
      });
      
      if (response.ok) {
        const result = await response.json();
        
        setUserStats(prev => ({
          ...prev,
          streak: result.streak,
          points: prev.points + (result.analysis.calm_score || 0) + (result.voice_bonus || 0)
        }));
        
        if (result.badge_earned) {
          Alert.alert(
            '🏆 Badge Earned!',
            `You earned "${result.badge_earned.name}" (+${result.badge_earned.points} pts) with voice!`,
            [{ text: 'Wonderful!', style: 'default' }]
          );
        }
        
        loadMessages(activeThread._id);
      }
    } catch (error) {
      console.error('Error sending voice note:', error);
      Alert.alert('Error', 'Failed to send voice note. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const renderMessage = (msg: Message) => {
    const isMe = msg.sender_email === CURRENT_USER.email;
    const calmColor = getCalmColor(msg.calm_score);
    
    return (
      <View key={msg._id} style={[styles.messageRow, isMe ? styles.myMessageRow : styles.theirMessageRow]}>
        <View style={[styles.messageBubble, isMe ? styles.myBubble : styles.theirBubble]}>
          {!isMe && (
            <View style={styles.senderRow}>
              <View style={styles.avatarSmall}>
                <Ionicons name="person" size={12} color={theme.colors.primaryGold} />
              </View>
              <Text style={styles.senderName}>{msg.sender_email.split('@')[0]}</Text>
            </View>
          )}
          {/* Voice note indicator */}
          {msg.is_voice && (
            <View style={styles.voiceIndicator}>
              <Ionicons name="mic" size={12} color={theme.colors.primaryGold} />
              <Text style={styles.voiceText}>Voice note</Text>
            </View>
          )}
          <Text style={styles.messageText}>{msg.text}</Text>
          <View style={styles.messageFooter}>
            <Text style={styles.timestamp}>{formatTime(msg.timestamp)}</Text>
            <View style={[styles.calmBadge, { backgroundColor: calmColor + '20' }]}>
              <Ionicons name="heart" size={10} color={calmColor} />
              <Text style={[styles.calmText, { color: calmColor }]}>{msg.calm_score}</Text>
              {msg.is_voice && <Text style={[styles.calmText, { color: calmColor }]}>+2</Text>}
            </View>
          </View>
          {msg.flags && msg.flags.length > 0 && (
            <View style={styles.flagsRow}>
              {msg.flags.map((flag, i) => (
                <View key={i} style={styles.flagBadge}>
                  <Ionicons name="alert-circle" size={10} color={theme.colors.error} />
                  <Text style={styles.flagText}>{flag.replace('_', ' ').toLowerCase()}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Warm Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.logoContainer}>
            <Ionicons name="heart-circle" size={32} color={theme.colors.primaryGold} />
          </View>
          <View>
            <Text style={styles.headerTitle}>YanaSpeak</Text>
            <Text style={styles.headerSubtitle}>Safe space to communicate</Text>
          </View>
        </View>
        <View style={styles.statsRow}>
          {/* Jesus Mode Button */}
          <TouchableOpacity 
            style={styles.jesusBtn}
            onPress={() => setShowJesusMode(true)}
            data-testid="jesus-mode-btn"
          >
            <Ionicons name="add" size={18} color={theme.colors.primaryGold} style={{ transform: [{ rotate: '45deg' }] }} />
          </TouchableOpacity>
          <View style={styles.statBadge}>
            <Ionicons name="flame" size={14} color={theme.colors.warning} />
            <Text style={styles.statText}>{userStats.streak}</Text>
          </View>
          <View style={styles.statBadge}>
            <Ionicons name="star" size={14} color={theme.colors.primaryGold} />
            <Text style={styles.statText}>{userStats.points}</Text>
          </View>
        </View>
      </View>

      {/* Thread Tabs - Warm, rounded */}
      <View style={styles.threadTabs}>
        {threads.map((thread) => (
          <TouchableOpacity
            key={thread._id}
            style={[styles.threadTab, activeThread?._id === thread._id && styles.activeThreadTab]}
            onPress={() => setActiveThread(thread)}
            data-testid={`thread-${thread.thread_type}`}
          >
            <Ionicons 
              name={thread.thread_type === 'family' ? 'people' : 'briefcase'} 
              size={18} 
              color={activeThread?._id === thread._id ? theme.colors.textOnGold : theme.colors.textSecondary} 
            />
            <Text style={[styles.threadTabText, activeThread?._id === thread._id && styles.activeThreadTabText]}>
              {thread.thread_type === 'family' ? 'Family' : 'Counsel'}
            </Text>
            {activeThread?._id === thread._id && <View style={styles.activeIndicator} />}
          </TouchableOpacity>
        ))}
      </View>

      {/* Calm reminder card */}
      <View style={styles.reminderCard}>
        <Ionicons name="leaf" size={16} color={theme.colors.success} />
        <Text style={styles.reminderText}>Take a breath. Speak with kindness. You've got this.</Text>
      </View>

      {/* Messages */}
      <ScrollView 
        ref={scrollViewRef}
        style={styles.messagesContainer}
        contentContainerStyle={styles.messagesContent}
      >
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={theme.colors.primaryGold} />
            <Text style={styles.loadingText}>Loading messages...</Text>
          </View>
        ) : messages.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Ionicons name="chatbubbles-outline" size={48} color={theme.colors.lightGold} />
            </View>
            <Text style={styles.emptyText}>Start a conversation</Text>
            <Text style={styles.emptySubtext}>Every message is scored for calm communication.</Text>
            <Text style={styles.emptySubtext}>You're building a record of peace.</Text>
          </View>
        ) : (
          messages.map(renderMessage)
        )}
      </ScrollView>

      {/* Pre-Send Analysis Modal - Warm overlay */}
      {showAnalysis && preSendAnalysis && (
        <View style={styles.analysisOverlay}>
          <View style={styles.analysisCard}>
            <View style={styles.analysisHeader}>
              <View style={styles.analysisIconContainer}>
                <Ionicons name="shield-checkmark" size={24} color={theme.colors.primaryGold} />
              </View>
              <Text style={styles.analysisTitle}>Before you send...</Text>
              <TouchableOpacity onPress={() => setShowAnalysis(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>
            
            <View style={styles.scoresRow}>
              <View style={[styles.scoreBox, { backgroundColor: getCalmColor(preSendAnalysis.calm_score) + '15' }]}>
                <Ionicons name="heart" size={20} color={getCalmColor(preSendAnalysis.calm_score)} />
                <Text style={styles.scoreLabel}>Calm</Text>
                <Text style={[styles.scoreBig, { color: getCalmColor(preSendAnalysis.calm_score) }]}>
                  {preSendAnalysis.calm_score}/10
                </Text>
              </View>
              <View style={[styles.scoreBox, { backgroundColor: preSendAnalysis.escalation_score > 5 ? theme.colors.errorLight : theme.colors.successLight }]}>
                <Ionicons name="thermometer" size={20} color={preSendAnalysis.escalation_score > 5 ? theme.colors.error : theme.colors.success} />
                <Text style={styles.scoreLabel}>Heat</Text>
                <Text style={[styles.scoreBig, { color: preSendAnalysis.escalation_score > 5 ? theme.colors.error : theme.colors.success }]}>
                  {preSendAnalysis.escalation_score}/10
                </Text>
              </View>
            </View>

            {preSendAnalysis.flags.length > 0 && (
              <View style={styles.flagsSection}>
                <View style={styles.flagsHeader}>
                  <Ionicons name="alert-circle" size={16} color={theme.colors.warning} />
                  <Text style={styles.flagsTitle}>Heads up</Text>
                </View>
                {preSendAnalysis.flags.map((flag, i) => (
                  <Text key={i} style={styles.flagItem}>• {flag.replace('_', ' ').toLowerCase()}</Text>
                ))}
              </View>
            )}

            {preSendAnalysis.ai_rewrite && (
              <View style={styles.rewriteSection}>
                <View style={styles.rewriteHeader}>
                  <Ionicons name="sparkles" size={16} color={theme.colors.primaryGold} />
                  <Text style={styles.rewriteTitle}>A gentler way to say it</Text>
                </View>
                <Text style={styles.rewriteText}>"{preSendAnalysis.ai_rewrite}"</Text>
                <TouchableOpacity 
                  style={styles.useRewriteBtn}
                  onPress={() => {
                    setMessageInput(preSendAnalysis.ai_rewrite || '');
                    setShowAnalysis(false);
                  }}
                >
                  <Ionicons name="checkmark-circle" size={18} color={theme.colors.textOnGold} />
                  <Text style={styles.useRewriteText}>Use this instead</Text>
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.analysisActions}>
              <TouchableOpacity 
                style={[styles.actionBtn, preSendAnalysis.should_reconsider ? styles.actionBtnWarning : styles.actionBtnPrimary]}
                onPress={() => sendMessage()}
              >
                <Text style={styles.actionBtnText}>
                  {preSendAnalysis.should_reconsider ? 'Send anyway' : 'Send message'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.actionBtnSecondary}
                onPress={() => setShowAnalysis(false)}
              >
                <Text style={styles.actionBtnTextSecondary}>Edit message</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Input Area - Warm, inviting */}
      <View style={styles.inputArea}>
        <TextInput
          style={styles.textInput}
          value={messageInput}
          onChangeText={setMessageInput}
          placeholder="Type a message with care..."
          placeholderTextColor={theme.colors.textMuted}
          multiline
          data-testid="message-input"
        />
        {/* Voice Recorder */}
        {activeThread && (
          <VoiceRecorder
            senderEmail={CURRENT_USER.email}
            threadId={activeThread._id}
            onTranscriptionComplete={(data) => {
              console.log('Transcription complete:', data);
            }}
            onSendVoice={sendVoiceNote}
            disabled={sending}
          />
        )}
        <TouchableOpacity 
          style={styles.analyzeBtn}
          onPress={analyzeBeforeSend}
          disabled={!messageInput.trim()}
        >
          <Ionicons 
            name="shield-checkmark" 
            size={22} 
            color={messageInput.trim() ? theme.colors.primaryGold : theme.colors.textMuted} 
          />
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.sendBtn, (!messageInput.trim() || sending) && styles.sendBtnDisabled]}
          onPress={() => sendMessage()}
          disabled={!messageInput.trim() || sending}
          data-testid="send-message"
        >
          {sending ? (
            <ActivityIndicator size="small" color={theme.colors.textOnGold} />
          ) : (
            <Ionicons name="send" size={18} color={theme.colors.textOnGold} />
          )}
        </TouchableOpacity>
      </View>

      {/* Footer - Soft, reassuring */}
      <View style={styles.footer}>
        <Ionicons name="lock-closed" size={12} color={theme.colors.textMuted} />
        <Text style={styles.footerText}>Safe • Timestamped • Court-ready</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingTop: 12,
    backgroundColor: theme.colors.card,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.lightGold + '30',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: theme.colors.primaryGold,
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.background,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.colors.divider,
  },
  statText: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  threadTabs: {
    flexDirection: 'row',
    backgroundColor: theme.colors.card,
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 12,
  },
  threadTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 25,
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.divider,
    position: 'relative',
  },
  activeThreadTab: {
    backgroundColor: theme.colors.secondaryGold,
    borderColor: theme.colors.primaryGold,
    ...theme.shadows.soft,
  },
  activeIndicator: {
    position: 'absolute',
    bottom: -8,
    left: '50%',
    marginLeft: -3,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.primaryGold,
  },
  threadTabText: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  activeThreadTabText: {
    color: theme.colors.textOnGold,
  },
  reminderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: theme.colors.successLight,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.success + '30',
  },
  reminderText: {
    flex: 1,
    color: theme.colors.textPrimary,
    fontSize: 13,
    lineHeight: 18,
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    padding: 16,
    paddingBottom: 20,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingTop: 60,
  },
  loadingText: {
    color: theme.colors.textSecondary,
    marginTop: 12,
    fontSize: 14,
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: 60,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: theme.colors.lightGold + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyText: {
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptySubtext: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  messageRow: {
    marginBottom: 12,
  },
  myMessageRow: {
    alignItems: 'flex-end',
  },
  theirMessageRow: {
    alignItems: 'flex-start',
  },
  messageBubble: {
    maxWidth: '80%',
    padding: 14,
    borderRadius: 18,
    ...theme.shadows.soft,
  },
  myBubble: {
    backgroundColor: theme.colors.lightGold + '40',
    borderBottomRightRadius: 6,
    borderWidth: 1,
    borderColor: theme.colors.secondaryGold,
  },
  theirBubble: {
    backgroundColor: theme.colors.card,
    borderBottomLeftRadius: 6,
    borderWidth: 1,
    borderColor: theme.colors.divider,
  },
  senderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  avatarSmall: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: theme.colors.lightGold + '30',
    justifyContent: 'center',
    alignItems: 'center',
  },
  senderName: {
    color: theme.colors.primaryGold,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  messageText: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    lineHeight: 21,
  },
  messageFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  timestamp: {
    color: theme.colors.textMuted,
    fontSize: 11,
  },
  calmBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  calmText: {
    fontSize: 11,
    fontWeight: '700',
  },
  flagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  flagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.errorLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  flagText: {
    color: theme.colors.error,
    fontSize: 10,
    fontWeight: '600',
  },
  analysisOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(253, 248, 240, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    zIndex: 100,
  },
  analysisCard: {
    backgroundColor: theme.colors.card,
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    borderColor: theme.colors.borderGold,
    ...theme.shadows.medium,
  },
  analysisHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    gap: 12,
  },
  analysisIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.lightGold + '30',
    justifyContent: 'center',
    alignItems: 'center',
  },
  analysisTitle: {
    flex: 1,
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 4,
  },
  scoresRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  scoreBox: {
    flex: 1,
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
    fontSize: 24,
    fontWeight: '800',
  },
  flagsSection: {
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
  rewriteSection: {
    backgroundColor: theme.colors.lightGold + '20',
    padding: 14,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: theme.colors.secondaryGold,
  },
  rewriteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  rewriteTitle: {
    color: theme.colors.primaryGold,
    fontSize: 14,
    fontWeight: '700',
  },
  rewriteText: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    lineHeight: 20,
    fontStyle: 'italic',
    marginBottom: 12,
  },
  useRewriteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.colors.secondaryGold,
    paddingVertical: 10,
    borderRadius: 10,
  },
  useRewriteText: {
    color: theme.colors.textOnGold,
    fontWeight: '700',
    fontSize: 14,
  },
  analysisActions: {
    gap: 10,
  },
  actionBtn: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  actionBtnPrimary: {
    backgroundColor: theme.colors.success,
  },
  actionBtnWarning: {
    backgroundColor: theme.colors.warning,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  actionBtnSecondary: {
    backgroundColor: theme.colors.background,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.divider,
  },
  actionBtnTextSecondary: {
    color: theme.colors.textSecondary,
    fontWeight: '600',
    fontSize: 14,
  },
  inputArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 12,
    paddingBottom: 8,
    backgroundColor: theme.colors.card,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
    gap: 10,
  },
  textInput: {
    flex: 1,
    backgroundColor: theme.colors.background,
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 12,
    color: theme.colors.textPrimary,
    fontSize: 15,
    maxHeight: 100,
    borderWidth: 1,
    borderColor: theme.colors.divider,
  },
  analyzeBtn: {
    padding: 10,
  },
  sendBtn: {
    backgroundColor: theme.colors.primaryGold,
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    ...theme.shadows.soft,
  },
  sendBtnDisabled: {
    backgroundColor: theme.colors.divider,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: theme.colors.card,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  footerText: {
    color: theme.colors.textMuted,
    fontSize: 11,
  },
  voiceIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: theme.colors.lightGold + '20',
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  voiceText: {
    color: theme.colors.primaryGold,
    fontSize: 10,
    fontWeight: '600',
  },
});
