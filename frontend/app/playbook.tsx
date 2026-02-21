import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  FlatList,
  ScrollView,
  ActivityIndicator,
  Alert,
  Animated,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { THEME } from './theme';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;
const BURTON_PIN = '2424';

// Types
interface Witness {
  _id: string;
  name: string;
  notes: string;
  evidence: string;
}

interface Note {
  _id: string;
  text: string;
  display_text: string;
  for_judge: boolean;
  human_time: string;
}

interface TranscriptQuote {
  id: string;
  quote: string;
  page: string;
  speaker: string;
  category: string;
  rebuttal: string;
  receipt: string | null;
  cue: string;
  weak_spot: string | null;
}

interface RedFlag {
  id: string;
  issue: string;
  page: string;
  risk: string;
  prep: string;
  severity: string;
}

type TabType = 'ara' | 'quotes' | 'witnesses' | 'notes' | 'flags' | 'closer';

export default function PlaybookScreen() {
  const router = useRouter();
  
  // State
  const [activeTab, setActiveTab] = useState<TabType>('ara');
  const [loading, setLoading] = useState(true);
  const [playbook, setPlaybook] = useState<any>(null);
  
  // Ask Ara state
  const [araInput, setAraInput] = useState('');
  const [araResponse, setAraResponse] = useState<string | null>(null);
  const [araLoading, setAraLoading] = useState(false);
  
  // Witnesses state
  const [witnesses, setWitnesses] = useState<Witness[]>([]);
  const [newWitnessName, setNewWitnessName] = useState('');
  const [editingWitness, setEditingWitness] = useState<string | null>(null);
  
  // Notes state
  const [notes, setNotes] = useState<Note[]>([]);
  const [noteInput, setNoteInput] = useState('');
  const [forJudge, setForJudge] = useState(false);
  
  // Live advice state
  const [liveAdvice, setLiveAdvice] = useState<string | null>(null);
  const adviceOpacity = useRef(new Animated.Value(0)).current;
  
  // Debounce timer for live advice
  const adviceTimer = useRef<NodeJS.Timeout | null>(null);

  // Load playbook on mount
  useEffect(() => {
    loadPlaybook();
  }, []);

  const loadPlaybook = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${BACKEND_URL}/api/playbook?pin=${BURTON_PIN}`);
      if (response.ok) {
        const data = await response.json();
        setPlaybook(data);
        setWitnesses(data.witnesses || []);
        setNotes(data.notes || []);
      }
    } catch (error) {
      console.error('Error loading playbook:', error);
    } finally {
      setLoading(false);
    }
  };

  // Live advice - debounced
  const checkForAdvice = useCallback(async (text: string) => {
    if (text.length < 5) {
      setLiveAdvice(null);
      return;
    }
    
    try {
      const response = await fetch(`${BACKEND_URL}/api/playbook/live-advice?pin=${BURTON_PIN}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note_text: text }),
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.has_advice && data.advice) {
          setLiveAdvice(data.advice);
          // Fade in animation
          Animated.timing(adviceOpacity, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }).start();
        } else {
          // Fade out
          Animated.timing(adviceOpacity, {
            toValue: 0,
            duration: 200,
            useNativeDriver: true,
          }).start(() => setLiveAdvice(null));
        }
      }
    } catch (error) {
      console.error('Error getting advice:', error);
    }
  }, []);

  const handleNoteInputChange = (text: string) => {
    setNoteInput(text);
    
    // Check if "for judge" was typed
    if (text.toLowerCase().includes('for judge')) {
      setForJudge(true);
    }
    
    // Debounce live advice
    if (adviceTimer.current) {
      clearTimeout(adviceTimer.current);
    }
    adviceTimer.current = setTimeout(() => {
      checkForAdvice(text);
    }, 500);
  };

  // Create note
  const createNote = async () => {
    if (!noteInput.trim()) return;
    
    try {
      const response = await fetch(`${BACKEND_URL}/api/playbook/notes?pin=${BURTON_PIN}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: noteInput.trim(), for_judge: forJudge }),
      });
      
      if (response.ok) {
        const newNote = await response.json();
        setNotes(prev => [...prev, newNote]);
        setNoteInput('');
        setForJudge(false);
        setLiveAdvice(null);
      }
    } catch (error) {
      console.error('Error creating note:', error);
    }
  };

  // Delete note
  const deleteNote = async (noteId: string) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/playbook/notes/${noteId}?pin=${BURTON_PIN}`, {
        method: 'DELETE',
      });
      
      if (response.ok) {
        setNotes(prev => prev.filter(n => n._id !== noteId));
      }
    } catch (error) {
      console.error('Error deleting note:', error);
    }
  };

  // Create witness
  const createWitness = async () => {
    if (!newWitnessName.trim()) return;
    
    try {
      const response = await fetch(`${BACKEND_URL}/api/playbook/witnesses?pin=${BURTON_PIN}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newWitnessName.trim(), notes: '', evidence: '' }),
      });
      
      if (response.ok) {
        const newWitness = await response.json();
        setWitnesses(prev => [...prev, { ...newWitness, notes: '', evidence: '' }]);
        setNewWitnessName('');
      }
    } catch (error) {
      console.error('Error creating witness:', error);
    }
  };

  // Update witness
  const updateWitness = async (witnessId: string, field: 'notes' | 'evidence', value: string) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/playbook/witnesses/${witnessId}?pin=${BURTON_PIN}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: value }),
      });
      
      if (response.ok) {
        setWitnesses(prev => prev.map(w => 
          w._id === witnessId ? { ...w, [field]: value } : w
        ));
      }
    } catch (error) {
      console.error('Error updating witness:', error);
    }
  };

  // Delete witness
  const deleteWitness = async (witnessId: string) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/playbook/witnesses/${witnessId}?pin=${BURTON_PIN}`, {
        method: 'DELETE',
      });
      
      if (response.ok) {
        setWitnesses(prev => prev.filter(w => w._id !== witnessId));
      }
    } catch (error) {
      console.error('Error deleting witness:', error);
    }
  };

  // ASK ARA - Real-time court guidance
  const askAra = async () => {
    if (!araInput.trim()) return;
    
    setAraLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/playbook/ask-ara?pin=${BURTON_PIN}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: araInput.trim() }),
      });
      
      if (response.ok) {
        const data = await response.json();
        setAraResponse(data.response);
      }
    } catch (error) {
      console.error('Error asking Ara:', error);
      setAraResponse("Stay calm. Focus on facts. What receipt proves this wrong?");
    } finally {
      setAraLoading(false);
    }
  };

  // TABS
  const tabs: { key: TabType; label: string; icon: string }[] = [
    { key: 'ara', label: 'ASK ARA', icon: 'chatbubble-ellipses' },
    { key: 'quotes', label: 'LTRT', icon: 'document-text' },
    { key: 'witnesses', label: 'WITNESSES', icon: 'people' },
    { key: 'notes', label: 'NOTES', icon: 'pencil' },
    { key: 'flags', label: 'FLAGS', icon: 'flag' },
    { key: 'closer', label: 'CLOSER', icon: 'trophy' },
  ];

  // Render quote card
  const renderQuoteCard = ({ item }: { item: TranscriptQuote }) => (
    <View style={styles.quoteCard}>
      <View style={styles.quoteHeader}>
        <Text style={styles.quoteId}>{item.id}</Text>
        <Text style={styles.quotePage}>Page {item.page}</Text>
      </View>
      
      <Text style={styles.quoteText}>"{item.quote}"</Text>
      <Text style={styles.quoteSpeaker}>— {item.speaker}</Text>
      
      <View style={styles.rebuttalBox}>
        <Text style={styles.rebuttalLabel}>REBUTTAL:</Text>
        <Text style={styles.rebuttalText}>{item.rebuttal}</Text>
      </View>
      
      {item.receipt && (
        <View style={styles.receiptBox}>
          <Ionicons name="receipt" size={14} color="#D4AF37" />
          <Text style={styles.receiptText}>{item.receipt}</Text>
        </View>
      )}
      
      <Text style={styles.cueText}>Cue: {item.cue}</Text>
      
      {item.weak_spot && (
        <View style={styles.weakSpotBox}>
          <Ionicons name="warning" size={14} color="#FF6B6B" />
          <Text style={styles.weakSpotText}>{item.weak_spot}</Text>
        </View>
      )}
    </View>
  );

  // Render witness card
  const renderWitnessCard = ({ item }: { item: Witness }) => (
    <View style={styles.witnessCard}>
      <View style={styles.witnessHeader}>
        <Text style={styles.witnessName}>{item.name}</Text>
        <TouchableOpacity 
          onPress={() => deleteWitness(item._id)}
          style={styles.deleteBtn}
        >
          <Ionicons name="trash-outline" size={18} color="#FF6B6B" />
        </TouchableOpacity>
      </View>
      
      <View style={styles.witnessField}>
        <Text style={styles.fieldLabel}>Notes:</Text>
        <TextInput
          style={styles.witnessInput}
          value={item.notes}
          onChangeText={(text) => updateWitness(item._id, 'notes', text)}
          placeholder="Add notes..."
          placeholderTextColor="#666666"
          multiline
          data-testid={`witness-notes-${item._id}`}
        />
      </View>
      
      <View style={styles.witnessField}>
        <Text style={styles.fieldLabel}>Evidence:</Text>
        <TextInput
          style={styles.witnessInput}
          value={item.evidence}
          onChangeText={(text) => updateWitness(item._id, 'evidence', text)}
          placeholder="Link evidence..."
          placeholderTextColor="#666666"
          multiline
          data-testid={`witness-evidence-${item._id}`}
        />
      </View>
    </View>
  );

  // Render note item
  const renderNoteItem = ({ item }: { item: Note }) => (
    <View style={[styles.noteItem, item.for_judge && styles.noteForJudge]}>
      <Text style={styles.noteText}>{item.display_text}</Text>
      <TouchableOpacity 
        onPress={() => deleteNote(item._id)}
        style={styles.noteDeleteBtn}
      >
        <Ionicons name="close-circle" size={20} color="#666666" />
      </TouchableOpacity>
    </View>
  );

  // Render red flag
  const renderRedFlag = ({ item }: { item: RedFlag }) => (
    <View style={[
      styles.flagCard,
      item.severity === 'MEDIUM' && styles.flagMedium,
      item.severity === 'HIGH' && styles.flagHigh,
    ]}>
      <View style={styles.flagHeader}>
        <Text style={styles.flagId}>{item.id}</Text>
        <View style={[
          styles.severityBadge,
          item.severity === 'LOW' && styles.severityLow,
          item.severity === 'MEDIUM' && styles.severityMedium,
          item.severity === 'HIGH' && styles.severityHigh,
        ]}>
          <Text style={styles.severityText}>{item.severity}</Text>
        </View>
      </View>
      
      <Text style={styles.flagIssue}>{item.issue}</Text>
      
      <View style={styles.flagRiskBox}>
        <Text style={styles.flagRiskLabel}>RISK:</Text>
        <Text style={styles.flagRiskText}>{item.risk}</Text>
      </View>
      
      <View style={styles.flagPrepBox}>
        <Text style={styles.flagPrepLabel}>PREP:</Text>
        <Text style={styles.flagPrepText}>{item.prep}</Text>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#D4AF37" />
        <Text style={styles.loadingText}>Loading Playbook...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>GAME DAY PLAYBOOK</Text>
        <Text style={styles.subtitle}>Burton v. Burton | Tomorrow</Text>
      </View>

      {/* Tabs */}
      <View style={styles.tabBar}>
        {tabs.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, activeTab === tab.key && styles.activeTab]}
            onPress={() => setActiveTab(tab.key)}
            data-testid={`tab-${tab.key}`}
          >
            <Ionicons 
              name={tab.icon as any} 
              size={18} 
              color={activeTab === tab.key ? '#D4AF37' : '#666666'} 
            />
            <Text style={[styles.tabText, activeTab === tab.key && styles.activeTabText]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Content */}
      <View style={styles.content}>
        {/* ASK ARA Tab */}
        {activeTab === 'ara' && (
          <ScrollView style={styles.araContainer} contentContainerStyle={styles.araContent}>
            <View style={styles.araHeader}>
              <Ionicons name="chatbubble-ellipses" size={40} color="#D4AF37" />
              <Text style={styles.araTitle}>ASK ARA</Text>
              <Text style={styles.araSubtitle}>Type what's happening. Get instant guidance.</Text>
            </View>
            
            <View style={styles.araInputBox}>
              <TextInput
                style={styles.araInput}
                value={araInput}
                onChangeText={setAraInput}
                placeholder="She just said... / What do I say when... / How do I respond to..."
                placeholderTextColor="#666666"
                multiline
                data-testid="ara-input"
              />
              <TouchableOpacity 
                style={[styles.araButton, araLoading && styles.araButtonDisabled]}
                onPress={askAra}
                disabled={araLoading || !araInput.trim()}
                data-testid="ara-submit"
              >
                {araLoading ? (
                  <ActivityIndicator size="small" color="#000000" />
                ) : (
                  <Ionicons name="send" size={20} color="#000000" />
                )}
              </TouchableOpacity>
            </View>
            
            {araResponse && (
              <View style={styles.araResponseBox}>
                <View style={styles.araResponseHeader}>
                  <Ionicons name="bulb" size={20} color="#D4AF37" />
                  <Text style={styles.araResponseLabel}>ARA SAYS:</Text>
                </View>
                <Text style={styles.araResponseText}>{araResponse}</Text>
              </View>
            )}
            
            <View style={styles.araReminder}>
              <Text style={styles.araReminderTitle}>REMEMBER:</Text>
              <Text style={styles.araReminderText}>Mississippi § 93-5-1</Text>
              <Text style={styles.araReminderQuote}>"Cruel and inhuman treatment means endangerment of life, limb, or health."</Text>
              <Text style={styles.araReminderFact}>Poverty is not peril. Frustration is not cruelty.</Text>
              <Text style={styles.araReminderSober}>Sober since: September 19, 2018</Text>
            </View>
            
            <View style={styles.quickResponses}>
              <Text style={styles.quickTitle}>QUICK RESPONSES:</Text>
              <TouchableOpacity 
                style={styles.quickButton}
                onPress={() => {
                  setAraInput("She claims I was cruel");
                  setAraResponse("Say: 'Your Honor, the statute requires endangerment of life, limb, or health. What has been presented is frustration, not cruelty. Motion to dismiss.'");
                }}
              >
                <Text style={styles.quickButtonText}>"She claims I was cruel"</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.quickButton}
                onPress={() => {
                  setAraInput("She says I don't pay");
                  setAraResponse("Say: 'Your Honor, I have Venmo receipts showing every payment. May I present Exhibit SB-0081?' Then flip to your Venmo receipts.");
                }}
              >
                <Text style={styles.quickButtonText}>"She says I don't pay"</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.quickButton}
                onPress={() => {
                  setAraInput("She's crying");
                  setAraResponse("Don't react. Don't speak. Wait for the judge. If asked: 'Your Honor, that's theater, not testimony.'");
                }}
              >
                <Text style={styles.quickButtonText}>"She's crying"</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.quickButton}
                onPress={() => {
                  setAraInput("She says I pick up kids late");
                  setAraResponse("Say: 'Your Honor, I have Life360 data showing 100% on-time pickups and dropoffs. May I present Exhibit SB-0084?'");
                }}
              >
                <Text style={styles.quickButtonText}>"She says I pick up late"</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}

        {/* LTRT Quotes Tab */}
        {activeTab === 'quotes' && playbook?.quotes && (
          <FlatList
            data={playbook.quotes}
            renderItem={renderQuoteCard}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
          />
        )}

        {/* WITNESSES Tab */}
        {activeTab === 'witnesses' && (
          <View style={styles.witnessesContainer}>
            {/* Add Witness Input */}
            <View style={styles.addWitnessRow}>
              <TextInput
                style={styles.addWitnessInput}
                value={newWitnessName}
                onChangeText={setNewWitnessName}
                placeholder="Witness name..."
                placeholderTextColor="#666666"
                data-testid="new-witness-input"
              />
              <TouchableOpacity 
                style={styles.addWitnessBtn}
                onPress={createWitness}
                data-testid="add-witness-btn"
              >
                <Ionicons name="add" size={24} color="#000000" />
              </TouchableOpacity>
            </View>
            
            <FlatList
              data={witnesses}
              renderItem={renderWitnessCard}
              keyExtractor={(item) => item._id}
              contentContainerStyle={styles.listContent}
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <Ionicons name="people-outline" size={48} color="#666666" />
                  <Text style={styles.emptyText}>No witnesses added</Text>
                  <Text style={styles.emptySubtext}>Add witnesses to track notes and evidence</Text>
                </View>
              }
            />
          </View>
        )}

        {/* NOTES Tab */}
        {activeTab === 'notes' && (
          <View style={styles.notesContainer}>
            {/* Live Advice Whisper */}
            {liveAdvice && (
              <Animated.View style={[styles.adviceBox, { opacity: adviceOpacity }]}>
                <Ionicons name="bulb" size={16} color="#D4AF37" />
                <Text style={styles.adviceText}>{liveAdvice}</Text>
              </Animated.View>
            )}
            
            {/* Note Input */}
            <View style={styles.noteInputContainer}>
              <TextInput
                style={styles.noteInput}
                value={noteInput}
                onChangeText={handleNoteInputChange}
                placeholder="Type your note..."
                placeholderTextColor="#666666"
                multiline
                data-testid="note-input"
              />
              <View style={styles.noteInputActions}>
                <TouchableOpacity 
                  style={[styles.forJudgeToggle, forJudge && styles.forJudgeActive]}
                  onPress={() => setForJudge(!forJudge)}
                  data-testid="for-judge-toggle"
                >
                  <Ionicons 
                    name="briefcase" 
                    size={16} 
                    color={forJudge ? '#D4AF37' : '#666666'} 
                  />
                  <Text style={[styles.forJudgeText, forJudge && styles.forJudgeActiveText]}>
                    For Judge
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={styles.saveNoteBtn}
                  onPress={createNote}
                  disabled={!noteInput.trim()}
                  data-testid="save-note-btn"
                >
                  <Ionicons name="checkmark" size={20} color="#000000" />
                </TouchableOpacity>
              </View>
            </View>
            
            {/* Notes List */}
            <FlatList
              data={notes}
              renderItem={renderNoteItem}
              keyExtractor={(item) => item._id}
              contentContainerStyle={styles.listContent}
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <Ionicons name="pencil-outline" size={48} color="#666666" />
                  <Text style={styles.emptyText}>No notes yet</Text>
                  <Text style={styles.emptySubtext}>Your notes will appear here with timestamps</Text>
                </View>
              }
            />
          </View>
        )}

        {/* FLAGS Tab */}
        {activeTab === 'flags' && playbook?.red_flags && (
          <FlatList
            data={playbook.red_flags}
            renderItem={renderRedFlag}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
          />
        )}

        {/* CLOSER Tab */}
        {activeTab === 'closer' && playbook?.closer && (
          <ScrollView style={styles.closerContainer}>
            <View style={styles.closerCard}>
              <View style={styles.closerHeader}>
                <Ionicons name="trophy" size={32} color="#D4AF37" />
                <Text style={styles.closerTitle}>THE CLOSER</Text>
              </View>
              
              <Text style={styles.closerSubtitle}>After All Testimony</Text>
              
              <View style={styles.closerTextBox}>
                <Text style={styles.closerText}>{playbook.closer}</Text>
              </View>
              
              <View style={styles.closerStatute}>
                <Ionicons name="book" size={16} color="#888888" />
                <Text style={styles.closerStatuteText}>Mississippi § 93-5-1</Text>
              </View>
            </View>
          </ScrollView>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: THEME.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: THEME.gold,
    fontSize: 16,
    marginTop: 16,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: THEME.gold,
    backgroundColor: THEME.card,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: THEME.gold,
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 14,
    color: THEME.textMuted,
    marginTop: 4,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: THEME.card,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(201, 169, 110, 0.2)',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  activeTab: {
    borderBottomWidth: 3,
    borderBottomColor: THEME.gold,
  },
  tabText: {
    fontSize: 10,
    color: THEME.textMuted,
    marginTop: 4,
    fontWeight: '600',
  },
  activeTabText: {
    color: THEME.gold,
  },
  content: {
    flex: 1,
  },
  listContent: {
    padding: 16,
    paddingBottom: 100,
  },
  
  // ASK ARA
  araContainer: {
    flex: 1,
  },
  araContent: {
    padding: 16,
    paddingBottom: 100,
  },
  araHeader: {
    alignItems: 'center',
    marginBottom: 24,
  },
  araTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: THEME.gold,
    marginTop: 12,
    letterSpacing: 2,
  },
  araSubtitle: {
    fontSize: 14,
    color: THEME.textMuted,
    marginTop: 8,
    textAlign: 'center',
  },
  araInputBox: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
    marginBottom: 20,
  },
  araInput: {
    flex: 1,
    backgroundColor: THEME.card,
    borderRadius: 12,
    padding: 16,
    color: THEME.textPrimary,
    fontSize: 16,
    minHeight: 100,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: THEME.goldBorder,
  },
  araButton: {
    backgroundColor: THEME.gold,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  araButtonDisabled: {
    backgroundColor: THEME.textMuted,
  },
  araResponseBox: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
    borderLeftWidth: 4,
    borderLeftColor: THEME.gold,
    borderWidth: 1,
    borderColor: 'rgba(201, 169, 110, 0.3)',
  },
  araResponseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  araResponseLabel: {
    color: THEME.gold,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1,
  },
  araResponseText: {
    color: THEME.textPrimary,
    fontSize: 17,
    lineHeight: 26,
    fontWeight: '500',
  },
  araReminder: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: THEME.gold,
  },
  araReminderTitle: {
    color: THEME.gold,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
  },
  araReminderText: {
    color: THEME.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  araReminderQuote: {
    color: THEME.textPrimary,
    fontSize: 14,
    fontStyle: 'italic',
    marginTop: 8,
    lineHeight: 22,
  },
  araReminderFact: {
    color: THEME.success,
    fontSize: 14,
    fontWeight: '600',
    marginTop: 12,
  },
  araReminderSober: {
    color: THEME.gold,
    fontSize: 13,
    marginTop: 12,
    fontWeight: '600',
  },
  quickResponses: {
    marginBottom: 40,
  },
  quickTitle: {
    color: THEME.textMuted,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 12,
  },
  quickButton: {
    backgroundColor: THEME.card,
    borderRadius: 8,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(201, 169, 110, 0.2)',
  },
  quickButtonText: {
    color: THEME.textPrimary,
    fontSize: 14,
  },
  
  // Quote Cards
  quoteCard: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: THEME.gold,
    borderWidth: 1,
    borderColor: 'rgba(201, 169, 110, 0.2)',
  },
  quoteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  quoteId: {
    color: THEME.gold,
    fontSize: 14,
    fontWeight: '700',
  },
  quotePage: {
    color: THEME.textMuted,
    fontSize: 12,
  },
  quoteText: {
    color: THEME.textPrimary,
    fontSize: 16,
    fontStyle: 'italic',
    lineHeight: 24,
    marginBottom: 8,
  },
  quoteSpeaker: {
    color: THEME.textMuted,
    fontSize: 12,
    marginBottom: 12,
  },
  rebuttalBox: {
    backgroundColor: THEME.background,
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  rebuttalLabel: {
    color: THEME.gold,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  rebuttalText: {
    color: THEME.textPrimary,
    fontSize: 13,
    lineHeight: 20,
  },
  receiptBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  receiptText: {
    color: THEME.gold,
    fontSize: 12,
    fontWeight: '600',
  },
  cueText: {
    color: THEME.textMuted,
    fontSize: 12,
    fontStyle: 'italic',
  },
  weakSpotBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 12,
    backgroundColor: 'rgba(229, 115, 115, 0.1)',
    padding: 10,
    borderRadius: 8,
  },
  weakSpotText: {
    color: THEME.danger,
    fontSize: 12,
    flex: 1,
  },
  
  // Witnesses
  witnessesContainer: {
    flex: 1,
  },
  addWitnessRow: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
  },
  addWitnessInput: {
    flex: 1,
    backgroundColor: THEME.card,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: THEME.textPrimary,
    fontSize: 16,
    borderWidth: 1,
    borderColor: 'rgba(201, 169, 110, 0.3)',
  },
  addWitnessBtn: {
    backgroundColor: THEME.gold,
    width: 48,
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  witnessCard: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(201, 169, 110, 0.2)',
  },
  witnessHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  witnessName: {
    color: THEME.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  deleteBtn: {
    padding: 4,
  },
  witnessField: {
    marginBottom: 12,
  },
  fieldLabel: {
    color: THEME.gold,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  witnessInput: {
    backgroundColor: THEME.background,
    borderRadius: 8,
    padding: 12,
    color: THEME.textPrimary,
    fontSize: 14,
    minHeight: 60,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: 'rgba(201, 169, 110, 0.2)',
  },
  
  // Notes
  notesContainer: {
    flex: 1,
  },
  adviceBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: 'rgba(201, 169, 110, 0.15)',
    marginHorizontal: 16,
    marginTop: 12,
    padding: 14,
    borderRadius: 10,
    borderLeftWidth: 3,
    borderLeftColor: THEME.gold,
  },
  adviceText: {
    color: THEME.gold,
    fontSize: 14,
    flex: 1,
    fontStyle: 'italic',
    lineHeight: 20,
  },
  noteInputContainer: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(201, 169, 110, 0.2)',
  },
  noteInput: {
    backgroundColor: THEME.card,
    borderRadius: 8,
    padding: 14,
    color: THEME.textPrimary,
    fontSize: 15,
    minHeight: 80,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: 'rgba(201, 169, 110, 0.3)',
  },
  noteInputActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  forJudgeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: 6,
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: 'rgba(201, 169, 110, 0.2)',
  },
  forJudgeActive: {
    backgroundColor: 'rgba(201, 169, 110, 0.2)',
    borderColor: THEME.gold,
  },
  forJudgeText: {
    color: THEME.textMuted,
    fontSize: 13,
  },
  forJudgeActiveText: {
    color: THEME.gold,
  },
  saveNoteBtn: {
    backgroundColor: THEME.gold,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: THEME.card,
    borderRadius: 8,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(201, 169, 110, 0.15)',
  },
  noteForJudge: {
    borderLeftWidth: 3,
    borderLeftColor: THEME.gold,
    backgroundColor: 'rgba(201, 169, 110, 0.08)',
  },
  noteText: {
    color: THEME.textPrimary,
    fontSize: 14,
    flex: 1,
    lineHeight: 20,
  },
  noteDeleteBtn: {
    marginLeft: 10,
    padding: 2,
  },
  
  // Red Flags
  flagCard: {
    backgroundColor: THEME.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: THEME.success,
    borderWidth: 1,
    borderColor: 'rgba(201, 169, 110, 0.15)',
  },
  flagMedium: {
    borderLeftColor: THEME.warning,
  },
  flagHigh: {
    borderLeftColor: THEME.danger,
  },
  flagHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  flagId: {
    color: THEME.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  severityBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  severityLow: {
    backgroundColor: 'rgba(124, 179, 66, 0.2)',
  },
  severityMedium: {
    backgroundColor: 'rgba(255, 183, 77, 0.2)',
  },
  severityHigh: {
    backgroundColor: 'rgba(229, 115, 115, 0.2)',
  },
  severityText: {
    fontSize: 10,
    fontWeight: '700',
    color: THEME.textPrimary,
  },
  flagIssue: {
    color: THEME.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  flagRiskBox: {
    marginBottom: 10,
  },
  flagRiskLabel: {
    color: THEME.danger,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  flagRiskText: {
    color: THEME.textPrimary,
    fontSize: 13,
    lineHeight: 19,
  },
  flagPrepBox: {},
  flagPrepLabel: {
    color: THEME.success,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  flagPrepText: {
    color: THEME.textPrimary,
    fontSize: 13,
    lineHeight: 19,
    fontStyle: 'italic',
  },
  
  // Closer
  closerContainer: {
    flex: 1,
    padding: 16,
  },
  closerCard: {
    backgroundColor: THEME.card,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: THEME.gold,
  },
  closerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  closerTitle: {
    color: THEME.gold,
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 2,
  },
  closerSubtitle: {
    color: THEME.textMuted,
    fontSize: 14,
    marginBottom: 20,
  },
  closerTextBox: {
    backgroundColor: THEME.background,
    borderRadius: 12,
    padding: 20,
    width: '100%',
  },
  closerText: {
    color: THEME.textPrimary,
    fontSize: 15,
    lineHeight: 26,
    textAlign: 'center',
    fontWeight: '500',
  },
  closerStatute: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 20,
  },
  closerStatuteText: {
    color: THEME.textMuted,
    fontSize: 13,
  },
  
  // Empty State
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    color: THEME.textPrimary,
    fontSize: 18,
    marginTop: 16,
  },
  emptySubtext: {
    color: THEME.textMuted,
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
});
