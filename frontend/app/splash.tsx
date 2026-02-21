import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import Constants from 'expo-constants';
import { THEME } from './theme';

const { width, height } = Dimensions.get('window');
const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

export default function SplashScreen() {
  const router = useRouter();
  const [audioLoaded, setAudioLoaded] = useState(false);
  const soundRef = useRef<Audio.Sound | null>(null);
  
  // eslint-disable-next-line react-hooks/refs
  const heartScale = useRef(new Animated.Value(0.8)).current;
  // eslint-disable-next-line react-hooks/refs
  const heartOpacity = useRef(new Animated.Value(0)).current;
  // eslint-disable-next-line react-hooks/refs
  const textOpacity = useRef(new Animated.Value(0)).current;
  // eslint-disable-next-line react-hooks/refs
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  // eslint-disable-next-line react-hooks/refs
  const fadeOut = useRef(new Animated.Value(1)).current;

  // Load and play welcome audio
  useEffect(() => {
    let isMounted = true;
    
    const loadAndPlayAudio = async () => {
      try {
        // Set audio mode for playback
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
          staysActiveInBackground: false,
          shouldDuckAndroid: true,
        });

        // Fetch welcome audio from backend
        const response = await fetch(`${BACKEND_URL}/api/yanaspeak/welcome-audio-base64`);
        
        if (response.ok) {
          const data = await response.json();
          
          // Create sound from base64
          const { sound } = await Audio.Sound.createAsync(
            { uri: `data:audio/mp3;base64,${data.audio}` },
            { shouldPlay: false, volume: 0.8 }
          );
          
          if (isMounted) {
            soundRef.current = sound;
            setAudioLoaded(true);
            
            // Play after a short delay
            setTimeout(async () => {
              try {
                await sound.playAsync();
              } catch (e) {
                console.log('Audio play error:', e);
              }
            }, 500);
          }
        }
      } catch (error) {
        console.log('Audio load error:', error);
        // Continue without audio
        if (isMounted) {
          setAudioLoaded(true);
        }
      }
    };

    loadAndPlayAudio();

    // Cleanup
    return () => {
      isMounted = false;
      if (soundRef.current) {
        soundRef.current.unloadAsync();
      }
    };
  }, []);

  useEffect(() => {
    // Sequence of animations
    const animation = Animated.sequence([
      // Heart fade in
      Animated.parallel([
        Animated.timing(heartOpacity, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(heartScale, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ]),
      // Pulse animation loop (3 pulses)
      Animated.loop(
        Animated.sequence([
          Animated.timing(heartScale, {
            toValue: 1.15,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.timing(heartScale, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
        ]),
        { iterations: 3 }
      ),
      // Text fade in
      Animated.timing(textOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      // Tagline fade in
      Animated.timing(taglineOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      // Wait a moment
      Animated.delay(800),
      // Fade out everything
      Animated.timing(fadeOut, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }),
    ]);

    animation.start(async () => {
      // Stop audio and navigate
      if (soundRef.current) {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
      }
      router.replace('/yanaspeak');
    });

    return () => animation.stop();
  }, [router, heartScale, heartOpacity, textOpacity, taglineOpacity, fadeOut]);

  return (
    <Animated.View style={[styles.container, { opacity: fadeOut }]}>
      {/* Pulsing Gold Heart */}
      <Animated.View 
        style={[
          styles.heartContainer,
          {
            opacity: heartOpacity,
            transform: [{ scale: heartScale }],
          }
        ]}
      >
        <Ionicons name="heart" size={80} color={THEME.gold} />
      </Animated.View>

      {/* Main Text */}
      <Animated.Text style={[styles.mainText, { opacity: textOpacity }]}>
        {"You're not alone."}
      </Animated.Text>

      {/* Tagline */}
      <Animated.Text style={[styles.tagline, { opacity: taglineOpacity }]}>
        Speak.
      </Animated.Text>

      {/* Subtle YanaSpeak branding */}
      <View style={styles.brandingContainer}>
        <Animated.Text style={[styles.branding, { opacity: taglineOpacity }]}>
          YanaSpeak
        </Animated.Text>
      </View>
      
      {/* Audio indicator */}
      {!audioLoaded && (
        <View style={styles.loadingIndicator}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  heartContainer: {
    marginBottom: 32,
    shadowColor: THEME.gold,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  mainText: {
    fontSize: 28,
    fontWeight: '600',
    color: THEME.textPrimary,
    textAlign: 'center',
    marginBottom: 8,
  },
  tagline: {
    fontSize: 36,
    fontWeight: '700',
    color: THEME.gold,
    textAlign: 'center',
    letterSpacing: 2,
  },
  brandingContainer: {
    position: 'absolute',
    bottom: 60,
  },
  branding: {
    fontSize: 14,
    color: THEME.textMuted,
    letterSpacing: 1,
  },
  loadingIndicator: {
    position: 'absolute',
    bottom: 100,
  },
  loadingText: {
    fontSize: 12,
    color: THEME.textMuted,
  },
});
