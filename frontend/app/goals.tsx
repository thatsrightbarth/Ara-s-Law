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

const US_STATES = [
  "Louisiana", "Texas", "California", "New York", "Florida",
  "Georgia", "Illinois", "Pennsylvania", "Ohio", "Michigan"
];

const STATE_LEGAL_CODES: Record<string, string> = {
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
};

export default function GoalsScreen() {
  const router = useRouter();
  const { updateProfile } = useUser();
  
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [protectingWho, setProtectingWho] = useState('');
  const [userName, setUserName] = useState('');
  const [userRole, setUserRole] = useState('');
  const [exName, setExName] = useState('');
  const [selectedState, setSelectedState] = useState('');
  const [pickupLocation, setPickupLocation] = useState('');
  const [fileStamp, setFileStamp] = useState('');
  const [goals, setGoals] = useState('');

  const handleNext = async () => {
    if (loading) return;
    setLoading(true);
    Keyboard.dismiss();
    
    if (step === 1 && !protectingWho.trim()) {
      return;
    }
    if (step === 2 && (!userName.trim() || !userRole.trim())) {
      return;
    }
    if (step === 3 && !exName.trim()) {
      return;
    }
    if (step === 4 && !selectedState) {
      return;
    }
    if (step === 5 && !pickupLocation.trim()) {
      return;
    }
    if (step === 6 && !fileStamp.trim()) {
      return;
    }
    
    if (step < 7) {
      setStep(step + 1);
    } else {
      completeSetup();
    }
  };

  const completeSetup = async () => {
    // Parse kid names from protectingWho
    const kidNames = protectingWho
      .split(/and|,/)
      .map(n => n.trim())
      .filter(n => n.length > 0);

    const profile = {
      protectingWho,
      protectingNames: kidNames,
      userName,
      userRole,
      exName,
      fileStamp: fileStamp.toUpperCase(),
      state: selectedState,
      legalCode: STATE_LEGAL_CODES[selectedState] || "8.05",
      pickupLocation,
      mainIssue: "custody", // Can expand this
      setupComplete: true,
    };

    await updateProfile(profile);
    await AsyncStorage.setItem('user_goals', goals);
    await AsyncStorage.setItem('onboarding_complete', 'true');
    
    router.replace('/');
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <View style={styles.stepContainer}>
            <Ionicons name="people" size={64} color="#DC143C" />
            <Text style={styles.question}>Who are you protecting?</Text>
            <Text style={styles.hint}>Your kids' names, or just "myself"</Text>
            <TextInput
              style={styles.input}
              placeholder="Ava and Jax"
              placeholderTextColor="#666"
              value={protectingWho}
              onChangeText={setProtectingWho}
              autoFocus
              returnKeyType="next"
              onSubmitEditing={handleNext}
            />
          </View>
        );

      case 2:
        return (
          <View style={styles.stepContainer}>
            <Ionicons name="person" size={64} color="#DC143C" />
            <Text style={styles.question}>What should I call you?</Text>
            <TextInput
              style={styles.input}
              placeholder="Mike"
              placeholderTextColor="#666"
              value={userName}
              onChangeText={setUserName}
              autoFocus
              returnKeyType="next"
            />
            <Text style={styles.question} style={[styles.question, { marginTop: 24 }]}>
              You are their...
            </Text>
            <View style={styles.roleButtons}>
              {['Dad', 'Mom', 'Guardian'].map(role => (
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
          </View>
        );

      case 3:
        return (
          <View style={styles.stepContainer}>
            <Ionicons name="person-remove" size={64} color="#DC143C" />
            <Text style={styles.question}>Who's the other parent?</Text>
            <TextInput
              style={styles.input}
              placeholder="Lauren"
              placeholderTextColor="#666"
              value={exName}
              onChangeText={setExName}
              autoFocus
              returnKeyType="next"
              onSubmitEditing={handleNext}
            />
          </View>
        );

      case 4:
        return (
          <ScrollView style={styles.stepContainer} contentContainerStyle={styles.scrollContent}>
            <Ionicons name="map" size={64} color="#DC143C" />
            <Text style={styles.question}>What state?</Text>
            <Text style={styles.hint}>Legal codes auto-adapt</Text>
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
                    <Text style={styles.legalCode}>{STATE_LEGAL_CODES[state]}</Text>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        );

      case 5:
        return (
          <View style={styles.stepContainer}>
            <Ionicons name="location" size={64} color="#DC143C" />
            <Text style={styles.question}>Where do you pick up?</Text>
            <Text style={styles.hint}>Target, Wendy's, Courthouse, etc.</Text>
            <TextInput
              style={styles.input}
              placeholder="Target parking lot"
              placeholderTextColor="#666"
              value={pickupLocation}
              onChangeText={setPickupLocation}
              autoFocus
              returnKeyType="next"
              onSubmitEditing={handleNext}
            />
          </View>
        );

      case 6:
        return (
          <View style={styles.stepContainer}>
            <Ionicons name="pricetag" size={64} color="#DC143C" />
            <Text style={styles.question}>Your file stamp?</Text>
            <Text style={styles.hint}>MB-001, SJ-001, CJ-001, etc.</Text>
            <TextInput
              style={styles.input}
              placeholder="MB"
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
              <Text style={styles.stampPreview}>Preview: {fileStamp}-0001</Text>
            )}
          </View>
        );

      case 7:
        return (
          <View style={styles.stepContainer}>
            <Ionicons name="flag" size={64} color="#DC143C" />
            <Text style={styles.question}>Your goals. Three things.</Text>
            <Text style={styles.hint}>Keep the kids. End it fast. Stay sober.</Text>
            <TextInput
              style={[styles.input, styles.multilineInput]}
              placeholder="Keep Ava and Jax.&#10;Sell the house.&#10;End it fast."
              placeholderTextColor="#666"
              value={goals}
              onChangeText={setGoals}
              multiline
              numberOfLines={4}
              autoFocus
            />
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
        <Text style={styles.stepIndicator}>Step {step} of 7</Text>
        {step > 1 && (
          <TouchableOpacity onPress={() => setStep(step - 1)}>
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </View>

      {renderStep()}

      <TouchableOpacity
        style={[styles.nextButton, loading && styles.nextButtonDisabled]}
        onPress={handleNext}
      >
        <Text style={styles.nextButtonText}>
          {step === 7 ? "Let's Go" : 'Next'}
        </Text>
      </TouchableOpacity>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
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
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 40,
    alignItems: 'center',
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
    gap: 12,
    marginTop: 16,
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
  nextButton: {
    backgroundColor: '#DC143C',
    marginHorizontal: 24,
    marginBottom: 40,
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
  },
  nextButtonDisabled: {
    opacity: 0.5,
  },
  nextButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
});
