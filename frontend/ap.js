import React from 'react';
import { View, Text, Button } from 'react-native';

export default function App() {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' }}>
      <Text style={{ color: '#fff' }}>Speak to Log</Text>
    </View>
  );
}import React, { useState } from 'react';
import { View, Text, Button, StyleSheet } from 'react-native';
import * as Speech from 'expo-speech';

export default function App() {
  const = useState(false);
  const = useState('');

  const startRecording = () => {
    setIsRecording(true);
    Speech.speak('Recording started. Say something.');
  };

  const stopRecording = () => {
    setIsRecording(false);
    Speech.speak('Recording stopped.');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Speak to Log</Text>
      <Button
        title={isRecording ? 'Stop Recording' : 'Start Recording'}
        onPress={isRecording ? stopRecording : startRecording}
      />
      <Text style={styles.transcript}>{transcript}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
  title: {
    fontSize: 24,
    color: '#fff',
    marginBottom: 20,
  },
  transcript: {
    marginTop: 20,
    color: '#fff',
    fontSize: 16,
  },
});
