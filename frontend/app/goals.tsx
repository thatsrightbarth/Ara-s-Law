import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Keyboard,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useUser } from '../contexts/UserContext';

const DIVORCE_STAGES = [
  "Just served",
  "In mediation", 
  "Discovery phase",
  "Trial prep",
  "Post-judgment",
  "Contempt filing",
  "Modification"
];

const US_STATES = [
  "Louisiana", "Texas", "California", "New York", "Florida",
  "Georgia", "Illinois", "Pennsylvania", "Ohio", "Michigan", "Mississippi"
];

const STATE_LEGAL_CODES = {
  "Louisiana": "8.05",
  "Texas": "Rule 4.3",
  "California": "Section 32",
  "New York": "Article 134",
  "Florida": "61.13",
  "Georgia": "19-9-1",
  "Illinois": "750 ILCS 5/602",
  "Pennsylvania": "23 Pa.C.S. § 5323",
  "Ohio": "3109.04",
  "Michigan": "MCL 722.27",
  "Mississippi": "MS Code § 93-5-24",
};

export default function GoalsScreen() {
  const router = useRouter();
  const { updateProfile } = useUser();
  
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [kidsNames, setKidsNames] = useState('');
  const [userName, setUserName] = useState('');
  const [userRole, setUserRole] = useState('Dad');
  const [exName, setExName] = useState('');
  const [selectedState, setSelectedState] = useState('');
  const [divorceStage, setDivorceStage] = useState('');
  const [pickupLocation, setPickupLocation] = useState('');
  const [fileStamp, setFileStamp] = useState('');
  const [goals, setGoals] = useState('');

  const handleSkip = async () => {
    await AsyncStorage.setItem('onboarding_skipped', 'true');
    await AsyncStorage.setItem('onboarding_complete', 'true');
    router.replace('/');
  };

  const handleNext = async () => {
    if (loading) return;
    setLoading(true);
    
    Keyboard.dismiss();
    
    if (step < 8) {
      setStep(step + 1);
      setLoading(false);
    } else {
      await completeSetup();
    }
  };

  const completeSetup = async () => {
    // Parse kid names from comma-separated input
    const kidNames = kidsNames
      .split(',')
      .map(n => n.trim())
      .filter(n => n.length > 0);

    const profile = {
      protectingWho: kidsNames,
      protectingNames: kidNames,
      userName: userName || 'User',
      userRole,
      exName: exName || 'Ex',
      fileStamp: fileStamp.toUpperCase() || 'AR',
      state: selectedState || 'Mississippi',
      legalCode: STATE_LEGAL_CODES[selectedState as keyof typeof STATE_LEGAL_CODES] || "MS Code § 93-5-24",
      divorceStage: divorceStage || 'Discovery phase',
      pickupLocation: pickupLocation || 'Pickup location',
      mainIssue: "custody",
      setupComplete: true,
    };

    await updateProfile(profile);
    await AsyncStorage.setItem('user_goals', goals);
    await AsyncStorage.setItem('onboarding_complete', 'true');
    
    setLoading(false);
    router.replace('/');
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <View style={{ flex: 1, paddingHorizontal: 24 }}>
            <ScrollView 
              style={{ flex: 1 }} 
              contentContainerStyle={{ paddingTop: 40, paddingBottom: 40 }}
              keyboardShouldPersistTaps="handled"
            >
              <View style={{ width: '100%' }}>
                <Ionicons name="people" size={64} color="#DC143C" style={{ alignSelf: 'center' }} />
              </View>
              <Text style={[styles.question, { textAlign: 'center' }]}>Kids names?</Text>
              <Text style={[styles.hint, { textAlign: 'center' }]}>Comma separated: KG, Alex, William</Text>
              <TextInput
                style={styles.input}
                placeholder="KG, William"
                placeholderTextColor="#666"
                value={kidsNames}
                onChangeText={setKidsNames}
                autoFocus
                returnKeyType="next"
                onSubmitEditing={handleNext}
              />
            </ScrollView>
          </View>
        );

      case 2:
        return (
          <View style={{ flex: 1, paddingHorizontal: 24 }}>
            <ScrollView 
              style={{ flex: 1 }} 
              contentContainerStyle={{ paddingTop: 40, paddingBottom: 40 }}
              keyboardShouldPersistTaps="handled"
            >
              <View style={{ width: '100%' }}>
                <Ionicons name="person" size={64} color="#DC143C" style={{ alignSelf: 'center' }} />
              </View>
              <Text style={[styles.question, { textAlign: 'center' }]}>Your name?</Text>
              <TextInput
                style={styles.input}
                placeholder="Scott"
                placeholderTextColor="#666"
                value={userName}
                onChangeText={setUserName}
                autoFocus
                returnKeyType="next"
                onSubmitEditing={handleNext}
              />
              <Text style={[styles.question, { marginTop: 24, fontSize: 20, textAlign: 'center' }]}>
                You are their...
              </Text>
              <View style={styles.roleButtons}>
                {['Mom', 'Dad', 'Guardian', 'Other'].map(role => (
                  <TouchableOpacity
                    key={role}
                    style={[styles.roleButton, userRole === role && styles.roleButtonActive]}
                    onPress={() => setUserRole(role)}
                  >
                    <Text style={[styles.roleText, userRole === role && styles.roleTextActive]}>
                      {role}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>
        );

      case 3:
        return (
          <View style={{ flex: 1, paddingHorizontal: 24 }}>
            <ScrollView 
              style={{ flex: 1 }} 
              contentContainerStyle={{ paddingTop: 40, paddingBottom: 40 }}
              keyboardShouldPersistTaps="handled"
            >
              <View style={{ width: '100%' }}>
                <Ionicons name="person-remove" size={64} color="#DC143C" style={{ alignSelf: 'center' }} />
              </View>
              <Text style={[styles.question, { textAlign: 'center' }]}>Other parent&apos;s name?</Text>
              <TextInput
                style={styles.input}
                placeholder="Emily"
                placeholderTextColor="#666"
                value={exName}
                onChangeText={setExName}
                autoFocus
                returnKeyType="next"
                onSubmitEditing={handleNext}
              />
            </ScrollView>
          </View>
        );

      case 4:
        return (
          <View style={{ flex: 1, paddingHorizontal: 24 }}>
            <ScrollView 
              style={{ flex: 1 }} 
              contentContainerStyle={{ paddingTop: 24, paddingBottom: 40 }}
              showsVerticalScrollIndicator={true}
            >
              <View style={{ marginBottom: 16 }}>
                <View style={{ width: '100%' }}>
                  <Ionicons name="map" size={64} color="#DC143C" style={{ alignSelf: 'center' }} />
                </View>
                <Text style={[styles.question, { textAlign: 'center' }]}>State?</Text>
                <Text style={[styles.hint, { textAlign: 'center' }]}>Legal codes auto-adapt</Text>
              </View>
              <View style={styles.stateGrid}>
                {US_STATES.map(state => (
                  <TouchableOpacity
                    key={state}
                    style={[styles.stateButton, selectedState === state && styles.stateButtonActive]}
                    onPress={() => setSelectedState(state)}
                  >
                    <Text style={[styles.stateText, selectedState === state && styles.stateTextActive]}>
                      {state}
                    </Text>
                    {selectedState === state && (
                      <Text style={styles.legalCode}>{STATE_LEGAL_CODES[state as keyof typeof STATE_LEGAL_CODES]}</Text>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>
        );

      case 5:
        return (
          <View style={{ flex: 1, paddingHorizontal: 24 }}>
            <ScrollView 
              style={{ flex: 1 }} 
              contentContainerStyle={{ paddingTop: 24, paddingBottom: 40 }}
              showsVerticalScrollIndicator={true}
            >
              <View style={{ marginBottom: 16 }}>
                <View style={{ width: '100%' }}>
                  <Ionicons name="calendar" size={64} color="#DC143C" style={{ alignSelf: 'center' }} />
                </View>
                <Text style={[styles.question, { textAlign: 'center' }]}>Divorce stage?</Text>
                <Text style={[styles.hint, { textAlign: 'center' }]}>What to expect next</Text>
              </View>
              <View style={styles.stateGrid}>
                {DIVORCE_STAGES.map(stage => (
                  <TouchableOpacity
                    key={stage}
                    style={[styles.stateButton, divorceStage === stage && styles.stateButtonActive]}
                    onPress={() => setDivorceStage(stage)}
                  >
                    <Text style={[styles.stateText, divorceStage === stage && styles.stateTextActive]}>
                      {stage}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>
        );

      case 6:
        return (
          <View style={{ flex: 1, paddingHorizontal: 24 }}>
            <ScrollView 
              style={{ flex: 1 }} 
              contentContainerStyle={{ paddingTop: 40, paddingBottom: 40 }}
              keyboardShouldPersistTaps="handled"
            >
              <View style={{ width: '100%' }}>
                <Ionicons name="location" size={64} color="#DC143C" style={{ alignSelf: 'center' }} />
              </View>
              <Text style={[styles.question, { textAlign: 'center' }]}>Pickup location?</Text>
              <Text style={[styles.hint, { textAlign: 'center' }]}>Target, Wendy&apos;s, Courthouse, etc.</Text>
              <TextInput
                style={styles.input}
                placeholder="Chili's"
                placeholderTextColor="#666"
                value={pickupLocation}
                onChangeText={setPickupLocation}
                autoFocus
                returnKeyType="next"
                onSubmitEditing={handleNext}
              />
            </ScrollView>
          </View>
        );

      case 7:
        return (
          <View style={{ flex: 1, paddingHorizontal: 24 }}>
            <ScrollView 
              style={{ flex: 1 }} 
              contentContainerStyle={{ paddingTop: 40, paddingBottom: 40 }}
              keyboardShouldPersistTaps="handled"
            >
              <View style={{ width: '100%' }}>
                <Ionicons name="pricetag" size={64} color="#DC143C" style={{ alignSelf: 'center' }} />
              </View>
              <Text style={[styles.question, { textAlign: 'center' }]}>File stamp?</Text>
              <Text style={[styles.hint, { textAlign: 'center' }]}>SB, MB, AR, etc.</Text>
              <TextInput
                style={styles.input}
                placeholder="SB"
                placeholderTextColor="#666"
                value={fileStamp}
                onChangeText={(text) => setFileStamp(text.toUpperCase())}
                autoFocus
                maxLength={4}
                autoCapitalize="characters"
                returnKeyType="next"
                onSubmitEditing={handleNext}
              />
              {fileStamp && (
                <Text style={[styles.stampPreview, { textAlign: 'center' }]}>Preview: {fileStamp}-0001</Text>
              )}
            </ScrollView>
          </View>
        );

      case 8:
        return (
          <View style={{ flex: 1, paddingHorizontal: 24 }}>
            <ScrollView 
              style={{ flex: 1 }} 
              contentContainerStyle={{ paddingTop: 40, paddingBottom: 40 }}
              keyboardShouldPersistTaps="handled"
            >
              <View style={{ width: '100%' }}>
                <Ionicons name="flag" size={64} color="#DC143C" style={{ alignSelf: 'center' }} />
              </View>
              <Text style={[styles.question, { textAlign: 'center' }]}>Your goals?</Text>
              <Text style={[styles.hint, { textAlign: 'center' }]}>Keep kids. Stay sober. End it fast.</Text>
              <TextInput
                style={[styles.input, styles.multilineInput]}
                placeholder="Keep KG and William.&#10;Stay sober.&#10;End it fast."
                placeholderTextColor="#666"
                value={goals}
                onChangeText={setGoals}
                multiline
                numberOfLines={4}
                autoFocus
              />
            </ScrollView>
          </View>
        );
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.header}>
        <Text style={styles.stepIndicator}>Step {step} of 8</Text>
        {step > 1 && (
          <TouchableOpacity onPress={() => setStep(step - 1)}>
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.contentArea}>
        {renderStep()}
      </View>

      <View style={styles.buttonContainer}>
        <TouchableOpacity
          style={styles.nextButton}
          onPress={handleNext}
          disabled={loading}
        >
          <Text style={styles.nextButtonText}>
            {step === 8 ? "Let's Go" : 'Next'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.skipButton}
          onPress={handleSkip}
        >
          <Text style={styles.skipButtonText}>Skip onboarding</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  contentArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 20,
  },
  stepIndicator: {
    color: '#888888',
    fontSize: 14,
    fontWeight: '600',
  },
  stepContainer: {
    width: '100%',
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  scrollContent: {
    paddingBottom: 40,
    alignItems: 'center',
  },
  question: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 24,
    marginBottom: 8,
    textAlign: 'center',
  },
  hint: {
    fontSize: 14,
    color: '#666666',
    marginBottom: 24,
    textAlign: 'center',
  },
  input: {
    width: '100%',
    backgroundColor: '#1A1A1A',
    color: '#FFFFFF',
    fontSize: 18,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#DC143C',
  },
  multilineInput: {
    height: 120,
    textAlignVertical: 'top',
    paddingTop: 16,
  },
  roleButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 16,
    justifyContent: 'center',
  },
  roleButton: {
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#333333',
  },
  roleButtonActive: {
    backgroundColor: '#DC143C',
    borderColor: '#DC143C',
  },
  roleText: {
    color: '#888888',
    fontSize: 16,
    fontWeight: '600',
  },
  roleTextActive: {
    color: '#FFFFFF',
  },
  stateGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 16,
  },
  stateButton: {
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#333333',
    minWidth: 150,
  },
  stateButtonActive: {
    backgroundColor: '#DC143C',
    borderColor: '#DC143C',
  },
  stateText: {
    color: '#888888',
    fontSize: 15,
    fontWeight: '600',
  },
  stateTextActive: {
    color: '#FFFFFF',
  },
  legalCode: {
    color: '#FFFFFF',
    fontSize: 12,
    marginTop: 4,
    opacity: 0.7,
  },
  stampPreview: {
    color: '#DC143C',
    fontSize: 14,
    marginTop: 12,
    fontWeight: '600',
  },
  buttonContainer: {
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  nextButton: {
    backgroundColor: '#DC143C',
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  nextButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  skipButton: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  skipButtonText: {
    color: '#888888',
    fontSize: 14,
    textDecorationLine: 'underline',
  },
});
