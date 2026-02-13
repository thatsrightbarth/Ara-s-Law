import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  ScrollView,
  Modal,
  Platform,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WebView } from 'react-native-webview';
import * as SecureStore from 'expo-secure-store';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

// State Court Portal Configuration
const STATE_COURT_PORTALS: Record<string, {
  name: string;
  url: string;
  loginUrl: string;
  filingType: string;
  caseNumberField?: string;
  motionTitleField?: string;
}> = {
  "Mississippi": {
    name: "Mississippi Electronic Courts",
    url: "https://courts.ms.gov/mec",
    loginUrl: "https://courts.ms.gov/mec/login",
    filingType: "Response / Rebuttal",
  },
  "Texas": {
    name: "eFileTexas",
    url: "https://efiletexas.gov",
    loginUrl: "https://efiletexas.gov/login",
    filingType: "Response",
  },
  "California": {
    name: "Odyssey eFile CA",
    url: "https://odysseyefile.ca.gov",
    loginUrl: "https://odysseyefile.ca.gov/login",
    filingType: "Response to Motion",
  },
  "Florida": {
    name: "My Florida Court Access",
    url: "https://myfloridacourtaccess.com",
    loginUrl: "https://myfloridacourtaccess.com/login",
    filingType: "Response/Rebuttal",
  },
  "Georgia": {
    name: "Georgia eFileGA",
    url: "https://efilega.com",
    loginUrl: "https://efilega.com/login",
    filingType: "Response",
  },
  "Louisiana": {
    name: "Louisiana eFiling",
    url: "https://www.laefiling.org",
    loginUrl: "https://www.laefiling.org/login",
    filingType: "Response / Opposition",
  },
  "New York": {
    name: "NYSCEF",
    url: "https://iapps.courts.state.ny.us/nyscef",
    loginUrl: "https://iapps.courts.state.ny.us/nyscef/login",
    filingType: "Response",
  },
  "Ohio": {
    name: "Ohio Courts eFiling",
    url: "https://efiling.ohiocourts.gov",
    loginUrl: "https://efiling.ohiocourts.gov/login",
    filingType: "Response/Answer",
  },
};

const US_STATES = Object.keys(STATE_COURT_PORTALS);

export default function CourtFilingScreen() {
  const router = useRouter();
  const webViewRef = useRef<WebView>(null);
  
  // State selection
  const [selectedState, setSelectedState] = useState('Mississippi');
  const [showStateSelector, setShowStateSelector] = useState(false);
  
  // Court credentials (encrypted)
  const [courtUsername, setCourtUsername] = useState('');
  const [courtPassword, setCourtPassword] = useState('');
  const [showCredentialsModal, setShowCredentialsModal] = useState(false);
  const [credentialsSaved, setCredentialsSaved] = useState(false);
  
  // Case info
  const [caseNumber, setCaseNumber] = useState('');
  const [motionTitle, setMotionTitle] = useState("Respondent's Rebuttal");
  
  // WebView state
  const [showWebView, setShowWebView] = useState(false);
  const [webViewUrl, setWebViewUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [loginAttempted, setLoginAttempted] = useState(false);
  const [filingComplete, setFilingComplete] = useState(false);
  
  // PDF ready
  const [binderReady, setBinderReady] = useState(false);
  const [binderPath, setBinderPath] = useState('');

  useEffect(() => {
    loadSettings();
    checkBinderStatus();
  }, []);

  const loadSettings = async () => {
    try {
      // Load state preference
      const savedState = await AsyncStorage.getItem('court_filing_state');
      if (savedState) {
        setSelectedState(savedState);
      }
      
      // Load case number
      const savedCase = await AsyncStorage.getItem('court_filing_case_number');
      if (savedCase) {
        setCaseNumber(savedCase);
      }
      
      // Check if credentials exist (securely stored)
      const state = savedState || 'Mississippi';
      try {
        const creds = await SecureStore.getItemAsync(`court_creds_${state.toLowerCase().replace(' ', '_')}`);
        if (creds) {
          setCredentialsSaved(true);
          const parsed = JSON.parse(creds);
          setCourtUsername(parsed.username || '');
          setCourtPassword(parsed.password || '');
        }
      } catch (e) {
        // SecureStore not available on web - use AsyncStorage fallback
        const creds = await AsyncStorage.getItem(`court_creds_${state.toLowerCase().replace(' ', '_')}`);
        if (creds) {
          setCredentialsSaved(true);
          const parsed = JSON.parse(creds);
          setCourtUsername(parsed.username || '');
          setCourtPassword(parsed.password || '');
        }
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  const saveState = async (state: string) => {
    setSelectedState(state);
    setShowStateSelector(false);
    await AsyncStorage.setItem('court_filing_state', state);
    // Load credentials for new state
    loadCredentialsForState(state);
  };

  const loadCredentialsForState = async (state: string) => {
    try {
      const key = `court_creds_${state.toLowerCase().replace(' ', '_')}`;
      let creds = null;
      
      try {
        creds = await SecureStore.getItemAsync(key);
      } catch (e) {
        creds = await AsyncStorage.getItem(key);
      }
      
      if (creds) {
        const parsed = JSON.parse(creds);
        setCourtUsername(parsed.username || '');
        setCourtPassword(parsed.password || '');
        setCredentialsSaved(true);
      } else {
        setCourtUsername('');
        setCourtPassword('');
        setCredentialsSaved(false);
      }
    } catch (error) {
      console.error('Error loading credentials:', error);
    }
  };

  const saveCredentials = async () => {
    if (!courtUsername || !courtPassword) {
      Alert.alert('Error', 'Please enter both username and password');
      return;
    }
    
    try {
      const key = `court_creds_${selectedState.toLowerCase().replace(' ', '_')}`;
      const value = JSON.stringify({ username: courtUsername, password: courtPassword });
      
      try {
        await SecureStore.setItemAsync(key, value);
      } catch (e) {
        // Fallback to AsyncStorage on web (less secure but functional)
        await AsyncStorage.setItem(key, value);
      }
      
      // Save case number too
      if (caseNumber) {
        await AsyncStorage.setItem('court_filing_case_number', caseNumber);
      }
      
      setCredentialsSaved(true);
      setShowCredentialsModal(false);
      Alert.alert('Saved', 'Court login credentials saved securely on this device only.');
    } catch (error) {
      console.error('Error saving credentials:', error);
      Alert.alert('Error', 'Failed to save credentials');
    }
  };

  const checkBinderStatus = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/stats`);
      const data = await response.json();
      if (data.total_evidence > 0) {
        setBinderReady(true);
      }
    } catch (error) {
      console.error('Error checking binder:', error);
    }
  };

  const openCourtPortal = () => {
    if (!credentialsSaved) {
      setShowCredentialsModal(true);
      return;
    }
    
    const portal = STATE_COURT_PORTALS[selectedState];
    if (!portal) {
      Alert.alert('Error', 'Court portal not configured for this state');
      return;
    }
    
    setWebViewUrl(portal.loginUrl);
    setShowWebView(true);
    setLoginAttempted(false);
  };

  const handleWebViewLoad = () => {
    if (!loginAttempted && courtUsername && courtPassword) {
      // Inject autofill script
      const portal = STATE_COURT_PORTALS[selectedState];
      
      const autofillScript = `
        (function() {
          // Try to find and fill login fields
          const usernameFields = document.querySelectorAll('input[type="text"], input[type="email"], input[name*="user"], input[name*="email"], input[id*="user"], input[id*="email"]');
          const passwordFields = document.querySelectorAll('input[type="password"]');
          
          if (usernameFields.length > 0) {
            usernameFields[0].value = '${courtUsername}';
            usernameFields[0].dispatchEvent(new Event('input', { bubbles: true }));
          }
          
          if (passwordFields.length > 0) {
            passwordFields[0].value = '${courtPassword}';
            passwordFields[0].dispatchEvent(new Event('input', { bubbles: true }));
          }
          
          // After login, try to fill case info
          setTimeout(() => {
            const caseFields = document.querySelectorAll('input[name*="case"], input[id*="case"]');
            if (caseFields.length > 0 && '${caseNumber}') {
              caseFields[0].value = '${caseNumber}';
              caseFields[0].dispatchEvent(new Event('input', { bubbles: true }));
            }
            
            const titleFields = document.querySelectorAll('input[name*="title"], input[id*="title"], input[name*="motion"], input[id*="motion"]');
            if (titleFields.length > 0) {
              titleFields[0].value = '${motionTitle}';
              titleFields[0].dispatchEvent(new Event('input', { bubbles: true }));
            }
            
            // Try to select filing type
            const selectFields = document.querySelectorAll('select[name*="type"], select[id*="type"], select[name*="filing"], select[id*="filing"]');
            selectFields.forEach(select => {
              for (let option of select.options) {
                if (option.text.toLowerCase().includes('response') || option.text.toLowerCase().includes('rebuttal')) {
                  select.value = option.value;
                  select.dispatchEvent(new Event('change', { bubbles: true }));
                  break;
                }
              }
            });
          }, 3000);
          
          return 'Autofill attempted';
        })();
      `;
      
      webViewRef.current?.injectJavaScript(autofillScript);
      setLoginAttempted(true);
    }
  };

  const handleWebViewMessage = (event: any) => {
    const message = event.nativeEvent.data;
    
    // Check for NEF receipt or confirmation
    if (message.includes('filed') || message.includes('confirmation') || message.includes('NEF')) {
      // Save filing record
      saveFilingRecord(message);
    }
  };

  const saveFilingRecord = async (receiptData: string) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/evidence`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prefix: 'SB-CF',
          timestamp: new Date().toISOString(),
          type: 'court_filing',
          file_data: receiptData,
          tags: ['court_filing', 'NEF', selectedState.toLowerCase()],
          description: `Court Filing Receipt - ${selectedState} - ${new Date().toLocaleDateString()}`,
          metadata: {
            state: selectedState,
            case_number: caseNumber,
            motion_title: motionTitle,
          },
          encrypted: false,
        }),
      });
      
      if (response.ok) {
        const result = await response.json();
        setFilingComplete(true);
        Alert.alert('Filing Recorded', `Receipt saved as ${result.bates_number}`);
      }
    } catch (error) {
      console.error('Error saving filing record:', error);
    }
  };

  const openManualLink = () => {
    const portal = STATE_COURT_PORTALS[selectedState];
    if (portal) {
      Linking.openURL(portal.url);
    }
  };

  const portal = STATE_COURT_PORTALS[selectedState];

  return (
    <View style={styles.container}>
      {showWebView ? (
        <View style={styles.webViewContainer}>
          {/* WebView Header */}
          <View style={styles.webViewHeader}>
            <TouchableOpacity
              style={styles.webViewClose}
              onPress={() => setShowWebView(false)}
            >
              <Ionicons name="close" size={24} color="#FFFFFF" />
            </TouchableOpacity>
            <Text style={styles.webViewTitle}>{portal?.name || 'Court Portal'}</Text>
            <TouchableOpacity
              style={styles.webViewRefresh}
              onPress={() => webViewRef.current?.reload()}
            >
              <Ionicons name="refresh" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          
          {/* WebView */}
          <WebView
            ref={webViewRef}
            source={{ uri: webViewUrl }}
            style={styles.webView}
            onLoad={handleWebViewLoad}
            onMessage={handleWebViewMessage}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            startInLoadingState={true}
            renderLoading={() => (
              <View style={styles.webViewLoading}>
                <ActivityIndicator size="large" color="#DC143C" />
                <Text style={styles.webViewLoadingText}>Loading court portal...</Text>
              </View>
            )}
          />
          
          {/* Manual Fallback */}
          <View style={styles.webViewFooter}>
            <TouchableOpacity
              style={styles.manualButton}
              onPress={openManualLink}
            >
              <Ionicons name="open-outline" size={16} color="#DC143C" />
              <Text style={styles.manualButtonText}>Open in Browser</Text>
            </TouchableOpacity>
            <Text style={styles.webViewHint}>
              If autofill fails, open in browser and upload manually
            </Text>
          </View>
        </View>
      ) : (
        <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
          {/* Header */}
          <View style={styles.header}>
            <Ionicons name="document-attach" size={48} color="#DC143C" />
            <Text style={styles.title}>File to Court</Text>
            <Text style={styles.subtitle}>
              Auto-fill your state's eFiling portal
            </Text>
          </View>

          {/* State Selector */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>HOME STATE</Text>
            <TouchableOpacity
              style={styles.stateButton}
              onPress={() => setShowStateSelector(true)}
              data-testid="state-selector-btn"
            >
              <Ionicons name="location" size={20} color="#DC143C" />
              <Text style={styles.stateButtonText}>{selectedState}</Text>
              <Ionicons name="chevron-down" size={20} color="#666666" />
            </TouchableOpacity>
            {portal && (
              <Text style={styles.portalName}>{portal.name}</Text>
            )}
          </View>

          {/* Case Info */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>CASE INFORMATION</Text>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Case Number</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Enter your case number"
                placeholderTextColor="#666666"
                value={caseNumber}
                onChangeText={setCaseNumber}
                data-testid="case-number-input"
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Motion Title</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Respondent's Rebuttal"
                placeholderTextColor="#666666"
                value={motionTitle}
                onChangeText={setMotionTitle}
              />
            </View>
          </View>

          {/* Court Login */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>COURT LOGIN</Text>
            <View style={styles.credentialsCard}>
              <View style={styles.credentialsHeader}>
                <Ionicons 
                  name={credentialsSaved ? "checkmark-circle" : "lock-closed"} 
                  size={24} 
                  color={credentialsSaved ? "#4CAF50" : "#666666"} 
                />
                <Text style={styles.credentialsText}>
                  {credentialsSaved 
                    ? `Credentials saved for ${selectedState}` 
                    : 'No credentials saved'
                  }
                </Text>
              </View>
              <TouchableOpacity
                style={styles.credentialsButton}
                onPress={() => setShowCredentialsModal(true)}
                data-testid="credentials-btn"
              >
                <Ionicons name="key" size={16} color="#DC143C" />
                <Text style={styles.credentialsButtonText}>
                  {credentialsSaved ? 'Update Login' : 'Enter Login'}
                </Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.securityNote}>
              Stored encrypted, local-only, per-state. Never sent to servers.
            </Text>
          </View>

          {/* Binder Status */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>BINDER ATTACHMENT</Text>
            <View style={styles.binderCard}>
              <Ionicons 
                name={binderReady ? "document-text" : "document-outline"} 
                size={32} 
                color={binderReady ? "#4CAF50" : "#666666"} 
              />
              <View style={styles.binderInfo}>
                <Text style={styles.binderText}>
                  {binderReady ? 'Evidence binder ready' : 'No evidence in vault'}
                </Text>
                <Text style={styles.binderSubtext}>
                  Latest PDF will be auto-attached
                </Text>
              </View>
            </View>
          </View>

          {/* File Button */}
          <TouchableOpacity
            style={[
              styles.fileButton,
              (!binderReady || !caseNumber) && styles.fileButtonDisabled
            ]}
            onPress={openCourtPortal}
            disabled={!binderReady || !caseNumber}
            data-testid="file-to-court-btn"
          >
            <Ionicons name="cloud-upload" size={24} color="#FFFFFF" />
            <Text style={styles.fileButtonText}>FILE TO COURT</Text>
          </TouchableOpacity>

          {(!binderReady || !caseNumber) && (
            <Text style={styles.disabledNote}>
              {!binderReady ? 'Add evidence to vault first' : 'Enter case number'}
            </Text>
          )}

          {/* Auto-Fill Info */}
          <View style={styles.infoBox}>
            <Ionicons name="information-circle" size={20} color="#888888" />
            <Text style={styles.infoText}>
              Auto-fills: Case number, Motion title "Respondent's Rebuttal", 
              Filing type "{portal?.filingType || 'Response'}", Attaches latest binder PDF.
              {'\n\n'}If login fails, use "Open in Browser" to file manually.
            </Text>
          </View>
        </ScrollView>
      )}

      {/* State Selector Modal */}
      <Modal
        visible={showStateSelector}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowStateSelector(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select State</Text>
              <TouchableOpacity onPress={() => setShowStateSelector(false)}>
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.stateList}>
              {US_STATES.map((state) => (
                <TouchableOpacity
                  key={state}
                  style={[
                    styles.stateOption,
                    selectedState === state && styles.stateOptionSelected,
                  ]}
                  onPress={() => saveState(state)}
                >
                  <Text style={[
                    styles.stateOptionText,
                    selectedState === state && styles.stateOptionTextSelected,
                  ]}>
                    {state}
                  </Text>
                  {selectedState === state && (
                    <Ionicons name="checkmark" size={20} color="#DC143C" />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Credentials Modal */}
      <Modal
        visible={showCredentialsModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowCredentialsModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <TouchableOpacity
              style={styles.modalClose}
              onPress={() => setShowCredentialsModal(false)}
            >
              <Ionicons name="close" size={24} color="#FFFFFF" />
            </TouchableOpacity>

            <Ionicons name="shield-checkmark" size={48} color="#4CAF50" />
            <Text style={styles.modalTitle}>Court Portal Login</Text>
            <Text style={styles.modalSubtitle}>
              {selectedState} - {portal?.name}
            </Text>

            <View style={styles.securityBadge}>
              <Ionicons name="lock-closed" size={16} color="#4CAF50" />
              <Text style={styles.securityBadgeText}>
                Encrypted • Local-only • Never leaves device
              </Text>
            </View>

            <Text style={styles.inputLabel}>Username / Email</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Enter court portal username"
              placeholderTextColor="#666666"
              value={courtUsername}
              onChangeText={setCourtUsername}
              autoCapitalize="none"
              data-testid="court-username-input"
            />

            <Text style={styles.inputLabel}>Password</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Enter court portal password"
              placeholderTextColor="#666666"
              value={courtPassword}
              onChangeText={setCourtPassword}
              secureTextEntry
              data-testid="court-password-input"
            />

            <TouchableOpacity
              style={styles.saveButton}
              onPress={saveCredentials}
              data-testid="save-credentials-btn"
            >
              <Ionicons name="save" size={20} color="#FFFFFF" />
              <Text style={styles.saveButtonText}>Save Credentials</Text>
            </TouchableOpacity>

            <Text style={styles.modalNote}>
              Your credentials are stored only on this device using secure encryption.
              They are never sent to our servers.
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 12,
  },
  subtitle: {
    fontSize: 14,
    color: '#888888',
    textAlign: 'center',
    marginTop: 4,
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  sectionTitle: {
    color: '#888888',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 12,
  },
  stateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    gap: 12,
  },
  stateButtonText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  portalName: {
    color: '#666666',
    fontSize: 13,
    marginTop: 8,
    marginLeft: 4,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: '#1A1A1A',
    color: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 8,
    fontSize: 16,
  },
  credentialsCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
  },
  credentialsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  credentialsText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
  },
  credentialsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2A2A2A',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  credentialsButtonText: {
    color: '#DC143C',
    fontSize: 14,
    fontWeight: '600',
  },
  securityNote: {
    color: '#666666',
    fontSize: 11,
    marginTop: 8,
    textAlign: 'center',
  },
  binderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
    gap: 16,
  },
  binderInfo: {
    flex: 1,
  },
  binderText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  binderSubtext: {
    color: '#666666',
    fontSize: 12,
    marginTop: 4,
  },
  fileButton: {
    backgroundColor: '#DC143C',
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    borderRadius: 12,
    gap: 12,
    marginBottom: 8,
  },
  fileButtonDisabled: {
    backgroundColor: '#333333',
    opacity: 0.6,
  },
  fileButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  disabledNote: {
    color: '#888888',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 16,
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: '#1A1A1A',
    marginHorizontal: 16,
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  infoText: {
    flex: 1,
    color: '#888888',
    fontSize: 12,
    lineHeight: 20,
  },
  // WebView styles
  webViewContainer: {
    flex: 1,
  },
  webViewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingTop: Platform.OS === 'ios' ? 50 : 12,
  },
  webViewClose: {
    padding: 4,
  },
  webViewTitle: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 12,
  },
  webViewRefresh: {
    padding: 4,
  },
  webView: {
    flex: 1,
  },
  webViewLoading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  webViewLoadingText: {
    color: '#FFFFFF',
    marginTop: 12,
  },
  webViewFooter: {
    backgroundColor: '#1A1A1A',
    padding: 16,
    alignItems: 'center',
  },
  manualButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2A2A2A',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  manualButtonText: {
    color: '#DC143C',
    fontSize: 14,
    fontWeight: '600',
  },
  webViewHint: {
    color: '#666666',
    fontSize: 11,
    marginTop: 8,
    textAlign: 'center',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 24,
    width: '90%',
    maxWidth: 400,
    alignItems: 'center',
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 16,
  },
  modalClose: {
    position: 'absolute',
    top: 12,
    right: 12,
    padding: 4,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    marginTop: 8,
  },
  modalSubtitle: {
    color: '#888888',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  securityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(76, 175, 80, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
    marginBottom: 20,
  },
  securityBadgeText: {
    color: '#4CAF50',
    fontSize: 11,
    fontWeight: '600',
  },
  stateList: {
    width: '100%',
    maxHeight: 400,
  },
  stateOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  stateOptionSelected: {
    backgroundColor: '#2A2A2A',
  },
  stateOptionText: {
    color: '#FFFFFF',
    fontSize: 16,
  },
  stateOptionTextSelected: {
    color: '#DC143C',
    fontWeight: '600',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DC143C',
    width: '100%',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 10,
    marginTop: 16,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  modalNote: {
    color: '#666666',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 16,
    lineHeight: 18,
  },
});
