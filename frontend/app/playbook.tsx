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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';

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

  // ASK ARA - AI-Enhanced real-time court guidance
  const [araMode, setAraMode] = useState<'guidance' | 'analyze' | 'reply' | 'score'>('guidance');
  const [araScores, setAraScores] = useState<{escalation?: number; calm?: number} | null>(null);
  
  const askAra = async () => {
    if (!araInput.trim()) return;
    
    setAraLoading(true);
    setAraScores(null);
    try {
      // Use AI-enhanced endpoint
      const response = await fetch(`${BACKEND_URL}/api/playbook/ask-ara-ai?pin=${BURTON_PIN}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          question: araInput.trim(),
          mode: araMode
        }),
      });
      
      if (response.ok) {
        const data = await response.json();
        setAraResponse(data.response);
        // Set scores if available
        if (data.escalation_score || data.calm_score) {
          setAraScores({
            escalation: data.escalation_score,
            calm: data.calm_score
          });
        }
      } else {
        // Fallback to pattern-based endpoint
        const fallbackResponse = await fetch(`${BACKEND_URL}/api/playbook/ask-ara?pin=${BURTON_PIN}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: araInput.trim() }),
        });
        if (fallbackResponse.ok) {
          const data = await fallbackResponse.json();
          setAraResponse(data.response);
        }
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
              <Text style={styles.araSubtitle}>AI-Powered Legal Guidance</Text>
            </View>
            
            {/* Mode Selector */}
            <View style={styles.modeSelector}>
              <TouchableOpacity 
                style={[styles.modeButton, araMode === 'guidance' && styles.modeButtonActive]}
                onPress={() => setAraMode('guidance')}
                data-testid="mode-guidance"
              >
                <Ionicons name="bulb" size={16} color={araMode === 'guidance' ? '#000' : '#888'} />
                <Text style={[styles.modeButtonText, araMode === 'guidance' && styles.modeButtonTextActive]}>Court</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.modeButton, araMode === 'analyze' && styles.modeButtonActive]}
                onPress={() => setAraMode('analyze')}
                data-testid="mode-analyze"
              >
                <Ionicons name="analytics" size={16} color={araMode === 'analyze' ? '#000' : '#888'} />
                <Text style={[styles.modeButtonText, araMode === 'analyze' && styles.modeButtonTextActive]}>Analyze</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.modeButton, araMode === 'reply' && styles.modeButtonActive]}
                onPress={() => setAraMode('reply')}
                data-testid="mode-reply"
              >
                <Ionicons name="chatbox" size={16} color={araMode === 'reply' ? '#000' : '#888'} />
                <Text style={[styles.modeButtonText, araMode === 'reply' && styles.modeButtonTextActive]}>Reply</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.modeButton, araMode === 'score' && styles.modeButtonActive]}
                onPress={() => setAraMode('score')}
                data-testid="mode-score"
              >
                <Ionicons name="star" size={16} color={araMode === 'score' ? '#000' : '#888'} />
                <Text style={[styles.modeButtonText, araMode === 'score' && styles.modeButtonTextActive]}>Score</Text>
              </TouchableOpacity>
            </View>
            
            <View style={styles.araInputBox}>
              <TextInput
                style={styles.araInput}
                value={araInput}
                onChangeText={setAraInput}
                placeholder={
                  araMode === 'guidance' ? "What's happening in court?" :
                  araMode === 'analyze' ? "Paste the text chain to analyze..." :
                  araMode === 'reply' ? "What did she say? I'll suggest a calm reply..." :
                  "Paste a message to score for calm/professionalism..."
                }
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
            
            {/* Scores Display */}
            {araScores && (araScores.escalation || araScores.calm) && (
              <View style={styles.scoresContainer}>
                {araScores.escalation && (
                  <View style={[styles.scoreBox, araScores.escalation > 6 ? styles.scoreBoxDanger : styles.scoreBoxOk]}>
                    <Text style={styles.scoreLabel}>ESCALATION</Text>
                    <Text style={styles.scoreValue}>{araScores.escalation}/10</Text>
                  </View>
                )}
                {araScores.calm && (
                  <View style={[styles.scoreBox, araScores.calm >= 7 ? styles.scoreBoxGood : styles.scoreBoxWarn]}>
                    <Text style={styles.scoreLabel}>YOUR CALM</Text>
                    <Text style={styles.scoreValue}>{araScores.calm}/10</Text>
                  </View>
                )}
              </View>
            )}
            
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
                  setAraMode('guidance');
                  setAraInput("She claims I was cruel");
                }}
              >
                <Text style={styles.quickButtonText}>"She claims I was cruel"</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.quickButton}
                onPress={() => {
                  setAraMode('guidance');
                  setAraInput("She says I don't pay");
                }}
              >
                <Text style={styles.quickButtonText}>"She says I don't pay"</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.quickButton}
                onPress={() => {
                  setAraMode('reply');
                  setAraInput("You are psychopathically a liar");
                }}
              >
                <Text style={styles.quickButtonText}>"She called me a liar" → Get reply</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.quickButton}
                onPress={() => {
                  setAraMode('analyze');
                  setAraInput("EMILY: You have major issues. You are psychopathically a liar.\nSCOTT: I hear you're upset. Let's talk tomorrow.");
                }}
              >
                <Text style={styles.quickButtonText}>Analyze text chain example</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.quickButton}
                onPress={() => {
                  setAraMode('guidance');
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
    backgroundColor: '#000000',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#D4AF37',
    fontSize: 16,
    marginTop: 16,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#D4AF37',
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: '#D4AF37',
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 14,
    color: '#888888',
    marginTop: 4,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#0A0A0A',
    paddingVertical: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: '#D4AF37',
  },
  tabText: {
    fontSize: 10,
    color: '#666666',
    marginTop: 4,
    fontWeight: '600',
  },
  activeTabText: {
    color: '#D4AF37',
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
    color: '#D4AF37',
    marginTop: 12,
    letterSpacing: 2,
  },
  araSubtitle: {
    fontSize: 14,
    color: '#888888',
    marginTop: 8,
    textAlign: 'center',
  },
  modeSelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 8,
  },
  modeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 8,
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#333333',
  },
  modeButtonActive: {
    backgroundColor: '#D4AF37',
    borderColor: '#D4AF37',
  },
  modeButtonText: {
    fontSize: 12,
    color: '#888888',
    fontWeight: '600',
  },
  modeButtonTextActive: {
    color: '#000000',
  },
  scoresContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  scoreBox: {
    flex: 1,
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 2,
  },
  scoreBoxDanger: {
    backgroundColor: 'rgba(255, 107, 107, 0.15)',
    borderColor: '#FF6B6B',
  },
  scoreBoxOk: {
    backgroundColor: 'rgba(76, 175, 80, 0.15)',
    borderColor: '#4CAF50',
  },
  scoreBoxGood: {
    backgroundColor: 'rgba(212, 175, 55, 0.15)',
    borderColor: '#D4AF37',
  },
  scoreBoxWarn: {
    backgroundColor: 'rgba(255, 165, 0, 0.15)',
    borderColor: '#FFA500',
  },
  scoreLabel: {
    fontSize: 10,
    color: '#888888',
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 4,
  },
  scoreValue: {
    fontSize: 24,
    color: '#FFFFFF',
    fontWeight: '900',
  },
  araInputBox: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
    marginBottom: 20,
  },
  araInput: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
    color: '#FFFFFF',
    fontSize: 16,
    minHeight: 100,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: '#333333',
  },
  araButton: {
    backgroundColor: '#D4AF37',
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  araButtonDisabled: {
    backgroundColor: '#666666',
  },
  araResponseBox: {
    backgroundColor: '#1A1A0A',
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
    borderLeftWidth: 4,
    borderLeftColor: '#D4AF37',
  },
  araResponseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  araResponseLabel: {
    color: '#D4AF37',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1,
  },
  araResponseText: {
    color: '#FFFFFF',
    fontSize: 17,
    lineHeight: 26,
    fontWeight: '500',
  },
  araReminder: {
    backgroundColor: '#0A0A0A',
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#D4AF37',
  },
  araReminderTitle: {
    color: '#D4AF37',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
  },
  araReminderText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  araReminderQuote: {
    color: '#FFFFFF',
    fontSize: 14,
    fontStyle: 'italic',
    marginTop: 8,
    lineHeight: 22,
  },
  araReminderFact: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 12,
  },
  araReminderSober: {
    color: '#D4AF37',
    fontSize: 13,
    marginTop: 12,
    fontWeight: '600',
  },
  quickResponses: {
    marginBottom: 40,
  },
  quickTitle: {
    color: '#888888',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 12,
  },
  quickButton: {
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    padding: 14,
    marginBottom: 8,
  },
  quickButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
  },
  
  // Quote Cards
  quoteCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#D4AF37',
  },
  quoteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  quoteId: {
    color: '#D4AF37',
    fontSize: 14,
    fontWeight: '700',
  },
  quotePage: {
    color: '#888888',
    fontSize: 12,
  },
  quoteText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontStyle: 'italic',
    lineHeight: 24,
    marginBottom: 8,
  },
  quoteSpeaker: {
    color: '#888888',
    fontSize: 12,
    marginBottom: 12,
  },
  rebuttalBox: {
    backgroundColor: '#0A0A0A',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  rebuttalLabel: {
    color: '#D4AF37',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  rebuttalText: {
    color: '#FFFFFF',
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
    color: '#D4AF37',
    fontSize: 12,
    fontWeight: '600',
  },
  cueText: {
    color: '#888888',
    fontSize: 12,
    fontStyle: 'italic',
  },
  weakSpotBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 12,
    backgroundColor: 'rgba(255, 107, 107, 0.1)',
    padding: 10,
    borderRadius: 8,
  },
  weakSpotText: {
    color: '#FF6B6B',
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
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: '#FFFFFF',
    fontSize: 16,
  },
  addWitnessBtn: {
    backgroundColor: '#D4AF37',
    width: 48,
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  witnessCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  witnessHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  witnessName: {
    color: '#FFFFFF',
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
    color: '#D4AF37',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  witnessInput: {
    backgroundColor: '#0A0A0A',
    borderRadius: 8,
    padding: 12,
    color: '#FFFFFF',
    fontSize: 14,
    minHeight: 60,
    textAlignVertical: 'top',
  },
  
  // Notes
  notesContainer: {
    flex: 1,
  },
  adviceBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: 'rgba(212, 175, 55, 0.15)',
    marginHorizontal: 16,
    marginTop: 12,
    padding: 14,
    borderRadius: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#D4AF37',
  },
  adviceText: {
    color: '#D4AF37',
    fontSize: 14,
    flex: 1,
    fontStyle: 'italic',
    lineHeight: 20,
  },
  noteInputContainer: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A1A',
  },
  noteInput: {
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    padding: 14,
    color: '#FFFFFF',
    fontSize: 15,
    minHeight: 80,
    textAlignVertical: 'top',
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
    backgroundColor: '#1A1A1A',
  },
  forJudgeActive: {
    backgroundColor: 'rgba(212, 175, 55, 0.2)',
  },
  forJudgeText: {
    color: '#666666',
    fontSize: 13,
  },
  forJudgeActiveText: {
    color: '#D4AF37',
  },
  saveNoteBtn: {
    backgroundColor: '#D4AF37',
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    padding: 14,
    marginBottom: 10,
  },
  noteForJudge: {
    borderLeftWidth: 3,
    borderLeftColor: '#D4AF37',
    backgroundColor: '#1A1A0A',
  },
  noteText: {
    color: '#FFFFFF',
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
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#4CAF50',
  },
  flagMedium: {
    borderLeftColor: '#FFA500',
  },
  flagHigh: {
    borderLeftColor: '#FF6B6B',
  },
  flagHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  flagId: {
    color: '#888888',
    fontSize: 12,
    fontWeight: '600',
  },
  severityBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  severityLow: {
    backgroundColor: 'rgba(76, 175, 80, 0.2)',
  },
  severityMedium: {
    backgroundColor: 'rgba(255, 165, 0, 0.2)',
  },
  severityHigh: {
    backgroundColor: 'rgba(255, 107, 107, 0.2)',
  },
  severityText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  flagIssue: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  flagRiskBox: {
    marginBottom: 10,
  },
  flagRiskLabel: {
    color: '#FF6B6B',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  flagRiskText: {
    color: '#FFFFFF',
    fontSize: 13,
    lineHeight: 19,
  },
  flagPrepBox: {},
  flagPrepLabel: {
    color: '#4CAF50',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  flagPrepText: {
    color: '#FFFFFF',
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
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#D4AF37',
  },
  closerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  closerTitle: {
    color: '#D4AF37',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 2,
  },
  closerSubtitle: {
    color: '#888888',
    fontSize: 14,
    marginBottom: 20,
  },
  closerTextBox: {
    backgroundColor: '#0A0A0A',
    borderRadius: 12,
    padding: 20,
    width: '100%',
  },
  closerText: {
    color: '#FFFFFF',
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
    color: '#888888',
    fontSize: 13,
  },
  
  // Empty State
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    color: '#FFFFFF',
    fontSize: 18,
    marginTop: 16,
  },
  emptySubtext: {
    color: '#666666',
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
});
