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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:8001';
const BURTON_PIN = '2424';

// Current user (would come from auth in production)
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
        
        // Update stats
        setUserStats(prev => ({
          ...prev,
          streak: result.streak,
          points: prev.points + (result.analysis.calm_score || 0)
        }));
        
        // Show badge notification
        if (result.badge_earned) {
          Alert.alert(
            '🏆 Badge Earned!',
            `Congratulations! You earned the "${result.badge_earned.name}" badge (+${result.badge_earned.points} points)`,
            [{ text: 'Nice!', style: 'default' }]
          );
        }
        
        // Reload messages
        loadMessages(activeThread._id);
      }
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setSending(false);
    }
  };

  const getScoreColor = (score: number, type: 'calm' | 'escalation') => {
    if (type === 'calm') {
      return score >= 7 ? '#4CAF50' : score >= 4 ? '#FFA500' : '#FF6B6B';
    } else {
      return score <= 3 ? '#4CAF50' : score <= 6 ? '#FFA500' : '#FF6B6B';
    }
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const renderMessage = (msg: Message) => {
    const isMe = msg.sender_email === CURRENT_USER.email;
    
    return (
      <View key={msg._id} style={[styles.messageRow, isMe ? styles.myMessageRow : styles.theirMessageRow]}>
        <View style={[styles.messageBubble, isMe ? styles.myBubble : styles.theirBubble]}>
          {!isMe && <Text style={styles.senderName}>{msg.sender_email.split('@')[0]}</Text>}
          <Text style={styles.messageText}>{msg.text}</Text>
          <View style={styles.messageFooter}>
            <Text style={styles.timestamp}>{formatTime(msg.timestamp)}</Text>
            <View style={styles.scoreIndicator}>
              <Text style={[styles.scoreText, { color: getScoreColor(msg.calm_score, 'calm') }]}>
                ☮️{msg.calm_score}
              </Text>
            </View>
          </View>
          {msg.flags && msg.flags.length > 0 && (
            <View style={styles.flagsRow}>
              {msg.flags.map((flag, i) => (
                <View key={i} style={styles.flagBadge}>
                  <Ionicons name="warning" size={10} color="#FF6B6B" />
                  <Text style={styles.flagText}>{flag.replace('_', ' ')}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>YanaSpeak</Text>
          <Text style={styles.headerSubtitle}>Court-Proof Messaging</Text>
        </View>
        <View style={styles.statsRow}>
          <View style={styles.statBadge}>
            <Ionicons name="flame" size={14} color="#D4AF37" />
            <Text style={styles.statText}>{userStats.streak} streak</Text>
          </View>
          <View style={styles.statBadge}>
            <Ionicons name="star" size={14} color="#D4AF37" />
            <Text style={styles.statText}>{userStats.points} pts</Text>
          </View>
        </View>
      </View>

      {/* Thread Tabs */}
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
              size={16} 
              color={activeThread?._id === thread._id ? '#000' : '#888'} 
            />
            <Text style={[styles.threadTabText, activeThread?._id === thread._id && styles.activeThreadTabText]}>
              {thread.thread_type === 'family' ? 'Family' : 'Counsel'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Messages */}
      <ScrollView 
        ref={scrollViewRef}
        style={styles.messagesContainer}
        contentContainerStyle={styles.messagesContent}
      >
        {loading ? (
          <ActivityIndicator size="large" color="#D4AF37" />
        ) : messages.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="chatbubbles-outline" size={60} color="#333" />
            <Text style={styles.emptyText}>No messages yet</Text>
            <Text style={styles.emptySubtext}>Start a conversation. Every message is scored and logged.</Text>
          </View>
        ) : (
          messages.map(renderMessage)
        )}
      </ScrollView>

      {/* Pre-Send Analysis Modal */}
      {showAnalysis && preSendAnalysis && (
        <View style={styles.analysisOverlay}>
          <View style={styles.analysisCard}>
            <View style={styles.analysisHeader}>
              <Text style={styles.analysisTitle}>Message Analysis</Text>
              <TouchableOpacity onPress={() => setShowAnalysis(false)}>
                <Ionicons name="close" size={24} color="#888" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.scoresRow}>
              <View style={[styles.scoreBox, { borderColor: getScoreColor(preSendAnalysis.calm_score, 'calm') }]}>
                <Text style={styles.scoreLabel}>CALM</Text>
                <Text style={[styles.scoreBig, { color: getScoreColor(preSendAnalysis.calm_score, 'calm') }]}>
                  {preSendAnalysis.calm_score}/10
                </Text>
              </View>
              <View style={[styles.scoreBox, { borderColor: getScoreColor(preSendAnalysis.escalation_score, 'escalation') }]}>
                <Text style={styles.scoreLabel}>HEAT</Text>
                <Text style={[styles.scoreBig, { color: getScoreColor(preSendAnalysis.escalation_score, 'escalation') }]}>
                  {preSendAnalysis.escalation_score}/10
                </Text>
              </View>
            </View>

            {preSendAnalysis.flags.length > 0 && (
              <View style={styles.flagsSection}>
                <Text style={styles.flagsTitle}>⚠️ Flags:</Text>
                {preSendAnalysis.flags.map((flag, i) => (
                  <Text key={i} style={styles.flagItem}>• {flag.replace('_', ' ')}</Text>
                ))}
              </View>
            )}

            {preSendAnalysis.ai_rewrite && (
              <View style={styles.rewriteSection}>
                <Text style={styles.rewriteTitle}>✨ Suggested rewrite:</Text>
                <Text style={styles.rewriteText}>{preSendAnalysis.ai_rewrite}</Text>
                <TouchableOpacity 
                  style={styles.useRewriteBtn}
                  onPress={() => {
                    setMessageInput(preSendAnalysis.ai_rewrite || '');
                    setShowAnalysis(false);
                  }}
                >
                  <Text style={styles.useRewriteText}>Use This Instead</Text>
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.analysisActions}>
              <TouchableOpacity 
                style={[styles.actionBtn, preSendAnalysis.should_reconsider && styles.actionBtnWarning]}
                onPress={() => sendMessage()}
              >
                <Text style={styles.actionBtnText}>
                  {preSendAnalysis.should_reconsider ? 'Send Anyway' : 'Send'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.actionBtn, styles.actionBtnSecondary]}
                onPress={() => setShowAnalysis(false)}
              >
                <Text style={styles.actionBtnTextSecondary}>Edit</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Input Area */}
      <View style={styles.inputArea}>
        <TextInput
          style={styles.textInput}
          value={messageInput}
          onChangeText={setMessageInput}
          placeholder="Type a message..."
          placeholderTextColor="#666"
          multiline
          data-testid="message-input"
        />
        <TouchableOpacity 
          style={styles.analyzeBtn}
          onPress={analyzeBeforeSend}
          disabled={!messageInput.trim()}
        >
          <Ionicons name="shield-checkmark" size={20} color={messageInput.trim() ? '#D4AF37' : '#444'} />
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.sendBtn, (!messageInput.trim() || sending) && styles.sendBtnDisabled]}
          onPress={() => sendMessage()}
          disabled={!messageInput.trim() || sending}
          data-testid="send-message"
        >
          {sending ? (
            <ActivityIndicator size="small" color="#000" />
          ) : (
            <Ionicons name="send" size={20} color="#000" />
          )}
        </TouchableOpacity>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>All messages are timestamped, scored, and court-ready.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingTop: 40,
    backgroundColor: '#111',
    borderBottomWidth: 1,
    borderBottomColor: '#222',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#D4AF37',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#333',
  },
  statText: {
    color: '#D4AF37',
    fontSize: 12,
    fontWeight: '600',
  },
  threadTabs: {
    flexDirection: 'row',
    backgroundColor: '#111',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 10,
  },
  threadTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: '#333',
  },
  activeThreadTab: {
    backgroundColor: '#D4AF37',
    borderColor: '#D4AF37',
  },
  threadTabText: {
    color: '#888',
    fontSize: 13,
    fontWeight: '600',
  },
  activeThreadTabText: {
    color: '#000',
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    padding: 16,
    paddingBottom: 100,
  },
  emptyState: {
    alignItems: 'center',
    paddingTop: 60,
  },
  emptyText: {
    color: '#666',
    fontSize: 18,
    marginTop: 16,
  },
  emptySubtext: {
    color: '#444',
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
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
    padding: 12,
    borderRadius: 16,
  },
  myBubble: {
    backgroundColor: '#1A3A1A',
    borderBottomRightRadius: 4,
  },
  theirBubble: {
    backgroundColor: '#2A2A2A',
    borderBottomLeftRadius: 4,
  },
  senderName: {
    color: '#D4AF37',
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
    textTransform: 'capitalize',
  },
  messageText: {
    color: '#FFF',
    fontSize: 15,
    lineHeight: 20,
  },
  messageFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  timestamp: {
    color: '#666',
    fontSize: 10,
  },
  scoreIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scoreText: {
    fontSize: 11,
    fontWeight: '600',
  },
  flagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  flagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 107, 107, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  flagText: {
    color: '#FF6B6B',
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'lowercase',
  },
  analysisOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    zIndex: 100,
  },
  analysisCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    borderColor: '#333',
  },
  analysisHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  analysisTitle: {
    color: '#D4AF37',
    fontSize: 18,
    fontWeight: 'bold',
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
    borderRadius: 12,
    borderWidth: 2,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  scoreLabel: {
    color: '#888',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    marginBottom: 4,
  },
  scoreBig: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  flagsSection: {
    backgroundColor: 'rgba(255, 107, 107, 0.1)',
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
  },
  flagsTitle: {
    color: '#FF6B6B',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  flagItem: {
    color: '#FF9999',
    fontSize: 13,
    marginBottom: 4,
  },
  rewriteSection: {
    backgroundColor: 'rgba(212, 175, 55, 0.1)',
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
  },
  rewriteTitle: {
    color: '#D4AF37',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  rewriteText: {
    color: '#EEE',
    fontSize: 14,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  useRewriteBtn: {
    marginTop: 12,
    backgroundColor: '#D4AF37',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  useRewriteText: {
    color: '#000',
    fontWeight: '600',
    fontSize: 13,
  },
  analysisActions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    backgroundColor: '#4CAF50',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  actionBtnWarning: {
    backgroundColor: '#FFA500',
  },
  actionBtnSecondary: {
    backgroundColor: '#333',
  },
  actionBtnText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 15,
  },
  actionBtnTextSecondary: {
    color: '#888',
    fontWeight: '700',
    fontSize: 15,
  },
  inputArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 12,
    paddingBottom: 20,
    backgroundColor: '#111',
    borderTopWidth: 1,
    borderTopColor: '#222',
    gap: 10,
  },
  textInput: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    color: '#FFF',
    fontSize: 15,
    maxHeight: 100,
    borderWidth: 1,
    borderColor: '#333',
  },
  analyzeBtn: {
    padding: 10,
  },
  sendBtn: {
    backgroundColor: '#D4AF37',
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#333',
  },
  footer: {
    backgroundColor: '#111',
    paddingVertical: 8,
    alignItems: 'center',
  },
  footerText: {
    color: '#444',
    fontSize: 10,
  },
});
