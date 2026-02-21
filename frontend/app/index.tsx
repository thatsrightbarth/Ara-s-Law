import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { THEME } from './theme';

export default function HomeScreen() {
  const router = useRouter();

  // Auto-redirect to splash for investor demo
  useEffect(() => {
    const checkAndRedirect = async () => {
      try {
        const hasSeenSplash = await AsyncStorage.getItem('has_seen_splash');
        if (!hasSeenSplash) {
          // First time - show splash
          await AsyncStorage.setItem('has_seen_splash', 'true');
          router.replace('/splash');
        } else {
          // Returning user - go to main dashboard
          router.replace('/yanaspeak');
        }
      } catch (error) {
        console.log('Error:', error);
        router.replace('/yanaspeak');
      }
    };
    
    // Small delay for smooth transition
    const timer = setTimeout(checkAndRedirect, 100);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={THEME.gold} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});