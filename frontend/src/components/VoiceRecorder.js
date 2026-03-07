import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { ArrowLeft, Mic, Square, Upload } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export default function VoiceRecorder({ user }) {
  const [recording, setRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const navigate = useNavigate();

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      chunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorderRef.current.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setAudioBlob(blob);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorderRef.current.start();
      setRecording(true);
    } catch (error) {
      console.error('Failed to start recording:', error);
      alert('Microphone access denied');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  };

  const uploadRecording = async () => {
    if (!audioBlob) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('audio', audioBlob, 'recording.webm');

    try {
      const response = await axios.post('/voice/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setResult(response.data);
      setAudioBlob(null);
    } catch (error) {
      console.error('Upload failed:', error);
      alert('Upload failed: ' + (error.response?.data?.detail || 'Unknown error'));
    } finally {
      setUploading(false);
    }
  };

  const getEmotionColor = (emotion, value) => {
    if (value >= 7) return 'bg-green-500';
    if (value >= 4) return 'bg-amber-500';
    return 'bg-red-500';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 p-4 md:p-8">
      <div className="max-w-2xl mx-auto">
        <Button
          onClick={() => navigate('/dashboard')}
          variant="outline"
          className="mb-4 border-amber-400"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Dashboard
        </Button>

        <Card className="border-4 border-amber-400 bg-white/90">
          <CardHeader>
            <CardTitle className="text-2xl text-amber-900 flex items-center gap-2">
              <Mic className="w-8 h-8" />
              Voice Recorder
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="text-center">
              <p className="text-amber-800 mb-6">
                Record your story. Emotions and keywords are tagged automatically.
              </p>

              {!recording && !audioBlob && (
                <Button
                  onClick={startRecording}
                  className="w-full bg-red-600 hover:bg-red-700 text-white text-lg py-8"
                  data-testid="start-recording-button"
                >
                  <Mic className="w-8 h-8 mr-2" />
                  Start Recording
                </Button>
              )}

              {recording && (
                <div className="space-y-4">
                  <div className="flex items-center justify-center gap-2 text-red-600 animate-pulse">
                    <div className="w-4 h-4 bg-red-600 rounded-full"></div>
                    <span className="text-lg font-semibold">Recording...</span>
                  </div>
                  <Button
                    onClick={stopRecording}
                    className="w-full bg-amber-600 hover:bg-amber-700 text-white text-lg py-8"
                    data-testid="stop-recording-button"
                  >
                    <Square className="w-8 h-8 mr-2" />
                    Stop Recording
                  </Button>
                </div>
              )}

              {audioBlob && !result && (
                <div className="space-y-4">
                  <div className="bg-amber-100 p-4 rounded-lg border-2 border-amber-300">
                    <p className="text-amber-900 font-semibold">Recording ready!</p>
                  </div>
                  <Button
                    onClick={uploadRecording}
                    disabled={uploading}
                    className="w-full bg-amber-600 hover:bg-amber-700 text-white text-lg py-8"
                    data-testid="upload-recording-button"
                  >
                    <Upload className="w-8 h-8 mr-2" />
                    {uploading ? 'Processing...' : 'Upload & Analyze'}
                  </Button>
                </div>
              )}
            </div>

            {result && (
              <div className="space-y-4" data-testid="voice-recording-result">
                <div className="bg-green-100 border-2 border-green-400 p-4 rounded-lg">
                  <p className="text-green-900 font-semibold">✓ Recording saved!</p>
                  <p className="text-sm text-green-800">Bates: {result.bates_number}</p>
                </div>

                <div className="bg-white p-4 rounded-lg border-2 border-amber-300">
                  <h3 className="font-semibold text-amber-900 mb-2">Transcript</h3>
                  <p className="text-amber-800">{result.transcript}</p>
                </div>

                <div>
                  <h3 className="font-semibold text-amber-900 mb-2">Emotion Analysis</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {Object.entries(result.emotions).map(([emotion, value]) => (
                      <div key={emotion} className="bg-amber-50 p-3 rounded-lg border-2 border-amber-200">
                        <div className="text-sm text-amber-700 capitalize">{emotion}</div>
                        <div className="flex items-center gap-2">
                          <div className="text-xl font-bold text-amber-900">{value}/10</div>
                          <div className={`w-2 h-2 rounded-full ${getEmotionColor(emotion, value)}`}></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {result.keywords.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-amber-900 mb-2">Keywords</h3>
                    <div className="flex flex-wrap gap-2">
                      {result.keywords.map((keyword, idx) => (
                        <Badge key={idx} className="bg-amber-600 text-white">{keyword}</Badge>
                      ))}
                    </div>
                  </div>
                )}

                <Button
                  onClick={() => {
                    setResult(null);
                    setAudioBlob(null);
                  }}
                  className="w-full bg-amber-600 hover:bg-amber-700 text-white"
                >
                  Record Another
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}