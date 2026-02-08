import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width } = Dimensions.get('window');

const PERSONALITY_BUBBLES = [
  { id: 'bar_fly', label: 'Bar fly?', icon: '🍺' },
  { id: 'weekend_warrior', label: 'Weekend warrior?', icon: '⚔️' },
  { id: 'emotional', label: 'Emotional one?', icon: '😢' },
  { id: 'calm', label: 'The calm one?', icon: '🧘' },
  { id: 'provider', label: 'The provider?', icon: '💼' },
  { id: 'fighter', label: 'The fighter?', icon: '🥊' },
  { id: 'always_pays', label: 'Always pays?', icon: '💳' },
  { id: 'people_pleaser', label: 'People pleaser?', icon: '🤝' },
];

const PARTNER_BUBBLES = [
  { id: 'kids_asleep', label: 'Kids asleep', icon: '😴' },
  { id: 'money_fight', label: 'Money fight', icon: '💸' },
  { id: 'lonely', label: 'Lonely', icon: '💔' },
  { id: 'new_partner', label: 'New guy', icon: '👫' },
  { id: 'family_pressure', label: 'Family pressure', icon: '👨‍👩‍👧' },
  { id: 'alcohol', label: 'Alcohol', icon: '🍷' },
  { id: 'cps_call', label: 'CPS call', icon: '📞' },
  { id: 'difficult', label: "You're difficult", icon: '😤' },
];

const REASON_BUBBLES = [
  { id: 'found_texts', label: 'Found texts', icon: '📱' },
  { id: 'money_gone', label: 'Money gone', icon: '💰' },
  { id: 'new_guy', label: 'New guy', icon: '💔' },
  { id: 'i_drank', label: 'I drank too much', icon: '🍺' },
  { id: 'kids_hate', label: 'Kids hate me', icon: '😢' },
  { id: 'cps_called', label: 'CPS called', icon: '🚨' },
  { id: 'wants_house', label: 'She wants the house', icon: '🏠' },
  { id: 'im_broke', label: "I'm broke", icon: '💸' },
  { id: 'alienation', label: 'Alienation', icon: '👪' },
  { id: 'domestic', label: 'Domestic', icon: '⚠️' },
  { id: 'venmo_bars', label: 'Venmo to bars', icon: '🍸' },
  { id: 'life360_off', label: 'Life360 off', icon: '📍' },
  { id: 'gal_coming', label: 'GAL coming', icon: '👨‍⚖️' },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [selectedPersonality, setSelectedPersonality] = useState<string[]>([]);
  const [selectedPartner, setSelectedPartner] = useState<string[]>([]);
  const [fadeAnim] = useState(new Animated.Value(0));

  React.useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 800,
      useNativeDriver: true,
    }).start();
  }, [step]);

  const toggleBubble = (id: string, type: 'personality' | 'partner') => {
    if (type === 'personality') {
      setSelectedPersonality(prev =>
        prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
      );
    } else {
      setSelectedPartner(prev =>
        prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
      );
    }
  };

  const handleNext = async () => {
    if (step === 1) {
      setStep(2);
      fadeAnim.setValue(0);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }).start();
    } else {
      // Save profile
      await AsyncStorage.setItem('user_personality', JSON.stringify(selectedPersonality));
      await AsyncStorage.setItem('partner_triggers', JSON.stringify(selectedPartner));
      await AsyncStorage.setItem('onboarding_complete', 'true');
      router.replace('/goals');
    }
  };

  const renderBubbles = (bubbles: typeof PERSONALITY_BUBBLES, type: 'personality' | 'partner') => {
    const selected = type === 'personality' ? selectedPersonality : selectedPartner;
    
    return (
      <View style={styles.bubblesContainer}>
        {bubbles.map((bubble, index) => {
          const isSelected = selected.includes(bubble.id);
          return (
            <TouchableOpacity
              key={bubble.id}
              style={[
                styles.bubble,
                isSelected && styles.bubbleSelected,
                { 
                  transform: [{ 
                    scale: isSelected ? 1.05 : 1 
                  }]
                }
              ]}
              onPress={() => toggleBubble(bubble.id, type)}
              activeOpacity={0.7}
            >
              <Text style={styles.bubbleIcon}>{bubble.icon}</Text>
              <Text style={[
                styles.bubbleText,
                isSelected && styles.bubbleTextSelected
              ]}>
                {bubble.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        {step === 1 ? (
          <>
            <Text style={styles.title}>Who are you?</Text>
            <Text style={styles.subtitle}>Tap all that fit. No judgment.</Text>
            {renderBubbles(PERSONALITY_BUBBLES, 'personality')}
          </>
        ) : (
          <>
            <Text style={styles.title}>What triggers them?</Text>
            <Text style={styles.subtitle}>When does it get bad?</Text>
            {renderBubbles(PARTNER_BUBBLES, 'partner')}
          </>
        )}
      </Animated.View>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[
            styles.nextButton,
            (step === 1 ? selectedPersonality.length === 0 : selectedPartner.length === 0) && styles.nextButtonDisabled
          ]}
          onPress={handleNext}
          disabled={step === 1 ? selectedPersonality.length === 0 : selectedPartner.length === 0}
        >
          <Text style={styles.nextButtonText}>
            {step === 1 ? 'Next' : "Let's Go"}
          </Text>
        </TouchableOpacity>
        
        <View style={styles.dots}>
          <View style={[styles.dot, step === 1 && styles.dotActive]} />
          <View style={[styles.dot, step === 2 && styles.dotActive]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 80,
  },
  title: {
    fontSize: 32,
    fontWeight: '900',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#888888',
    marginBottom: 32,
  },
  bubblesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  bubble: {
    backgroundColor: '#1A1A1A',
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 2,
    borderColor: '#1A1A1A',
  },
  bubbleSelected: {
    backgroundColor: '#DC143C',
    borderColor: '#DC143C',
  },
  bubbleIcon: {
    fontSize: 20,
  },
  bubbleText: {
    color: '#888888',
    fontSize: 15,
    fontWeight: '600',
  },
  bubbleTextSelected: {
    color: '#FFFFFF',
  },
  footer: {
    padding: 24,
    paddingBottom: 40,
  },
  nextButton: {
    backgroundColor: '#DC143C',
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  nextButtonDisabled: {
    backgroundColor: '#333333',
    opacity: 0.5,
  },
  nextButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#333333',
  },
  dotActive: {
    backgroundColor: '#DC143C',
    width: 24,
  },
});