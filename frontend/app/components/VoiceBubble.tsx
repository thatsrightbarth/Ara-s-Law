import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';
import { THEME } from '../theme';

interface VoiceBubbleProps {
  transcript: string;
  toneScore: number;
  audioBase64: string;
  timestamp: string;
  location: string | null;
  isWitty: boolean;
}

export default function VoiceBubble({
  transcript,
  toneScore,
  audioBase64,
  timestamp,
  location,
  isWitty,
}: VoiceBubbleProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackProgress, setPlaybackProgress] = useState(0);
  const soundRef = useRef<Audio.Sound | null>(null);
  // eslint-disable-next-line react-hooks/refs
  const progressAnim = useRef(new Animated.Value(0)).current;

  const playAudio = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      
      // If already playing, stop
      if (isPlaying && soundRef.current) {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
        soundRef.current = null;
        setIsPlaying(false);
        setPlaybackProgress(0);
        progressAnim.setValue(0);
        return;
      }

      // Create sound from base64
      const { sound } = await Audio.Sound.createAsync(
        { uri: `data:audio/m4a;base64,${audioBase64}` },
        { shouldPlay: true }
      );
      
      soundRef.current = sound;
      setIsPlaying(true);

      // Update progress
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded) {
          if (status.isPlaying && status.durationMillis) {
            const progress = status.positionMillis / status.durationMillis;
            setPlaybackProgress(progress);
            progressAnim.setValue(progress);
          }
          if (status.didJustFinish) {
            setIsPlaying(false);
            setPlaybackProgress(0);
            progressAnim.setValue(0);
            sound.unloadAsync();
            soundRef.current = null;
          }
        }
      });

    } catch (error) {
      console.error('Playback error:', error);
      setIsPlaying(false);
    }
  };

  // Get tone color based on score
  const getToneColor = (score: number) => {
    if (score >= 7) return THEME.sage;
    if (score >= 5) return '#FFB74D';
    return THEME.danger;
  };

  return (
    <View style={styles.container}>
      {/* Transcript */}
      <View style={styles.transcriptBox}>
        <Text style={styles.transcriptText}>{transcript}</Text>
      </View>

      {/* Audio Player */}
      <View style={styles.playerRow}>
        <TouchableOpacity
          style={[styles.playButton, isPlaying && styles.playButtonActive]}
          onPress={playAudio}
          data-testid="voice-play-btn"
        >
          <Ionicons 
            name={isPlaying ? "pause" : "play"} 
            size={18} 
            color={isPlaying ? THEME.textLight : THEME.sage} 
          />
        </TouchableOpacity>

        {/* Waveform (simplified as progress bar) */}
        <View style={styles.waveformContainer}>
          <View style={styles.waveformBackground}>
            <Animated.View 
              style={[
                styles.waveformProgress,
                {
                  width: progressAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0%', '100%'],
                  }),
                }
              ]}
            />
          </View>
          {/* Waveform bars (decorative) */}
          <View style={styles.waveformBars}>
            {[0.3, 0.6, 0.8, 0.5, 0.9, 0.4, 0.7, 0.6, 0.8, 0.5, 0.7, 0.4].map((height, i) => (
              <View 
                key={i}
                style={[
                  styles.waveformBar,
                  { height: height * 20 }
                ]}
              />
            ))}
          </View>
        </View>

        {/* Tone Score */}
        <View style={[styles.toneScoreBadge, { borderColor: getToneColor(toneScore) }]}>
          <Text style={styles.toneEmoji}>❤️</Text>
          <Text style={[styles.toneScoreText, { color: getToneColor(toneScore) }]}>
            {toneScore}
          </Text>
        </View>
      </View>

      {/* Meta Info */}
      <View style={styles.metaRow}>
        {isWitty && (
          <View style={styles.wittyBadge}>
            <Ionicons name="happy-outline" size={12} color={THEME.sage} />
            <Text style={styles.wittyText}>Witty</Text>
          </View>
        )}
        <Text style={styles.timestamp}>{timestamp}</Text>
        {location && (
          <Text style={styles.location}>{location}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: THEME.card,
    borderRadius: THEME.borderRadius.medium,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: THEME.sageBorder,
  },
  transcriptBox: {
    marginBottom: 12,
  },
  transcriptText: {
    fontSize: 15,
    color: THEME.textPrimary,
    lineHeight: 22,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  playButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: THEME.background,
    borderWidth: 2,
    borderColor: THEME.sage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButtonActive: {
    backgroundColor: THEME.sage,
  },
  waveformContainer: {
    flex: 1,
    height: 24,
    position: 'relative',
    justifyContent: 'center',
  },
  waveformBackground: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: 'rgba(168, 202, 186, 0.3)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  waveformProgress: {
    height: '100%',
    backgroundColor: THEME.sage,
  },
  waveformBars: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  waveformBar: {
    width: 3,
    backgroundColor: 'rgba(168, 202, 186, 0.4)',
    borderRadius: 2,
  },
  toneScoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: THEME.background,
  },
  toneEmoji: {
    fontSize: 12,
  },
  toneScoreText: {
    fontSize: 14,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  wittyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(168, 202, 186, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  wittyText: {
    fontSize: 11,
    color: THEME.sage,
    fontWeight: '500',
  },
  timestamp: {
    fontSize: 11,
    color: THEME.textMuted,
  },
  location: {
    fontSize: 11,
    color: THEME.textMuted,
  },
});
