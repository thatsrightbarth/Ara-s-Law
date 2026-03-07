import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ArrowLeft, MapPin, Mic } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export default function CheckIn({ user }) {
  const [loading, setLoading] = useState(false);
  const [location, setLocation] = useState(null);
  const [voiceNote, setVoiceNote] = useState('');
  const [locationName, setLocationName] = useState('');
  const [result, setResult] = useState(null);
  const navigate = useNavigate();

  const getLocation = () => {
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        });
        setLoading(false);
      },
      (error) => {
        console.error('Location error:', error);
        alert('Location access denied. Enable GPS permissions.');
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const submitCheckIn = async () => {
    if (!location) {
      alert('Please get your location first');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post('/checkin', {
        latitude: location.latitude,
        longitude: location.longitude,
        location_name: locationName,
        voice_note: voiceNote
      });
      setResult(response.data);
      setLocation(null);
      setVoiceNote('');
      setLocationName('');
    } catch (error) {
      console.error('Check-in failed:', error);
      alert('Check-in failed');
    } finally {
      setLoading(false);
    }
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
              <MapPin className="w-8 h-8" />
              GPS Check-in
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="bg-amber-100 p-4 rounded-lg border-2 border-amber-300">
              <p className="text-amber-900">
                <strong>Proof of reliability:</strong> Check-in at pickup/drop-off to timestamp your location. 
                Courts love contemporaneous logs!
              </p>
            </div>

            {!result && (
              <div className="space-y-4">
                <div>
                  <Button
                    onClick={getLocation}
                    disabled={loading || location}
                    className="w-full bg-amber-600 hover:bg-amber-700 text-white text-lg py-6"
                    data-testid="get-location-button"
                  >
                    <MapPin className="w-6 h-6 mr-2" />
                    {loading ? 'Getting location...' : location ? '✓ Location captured' : 'Get My Location'}
                  </Button>
                </div>

                {location && (
                  <div className="bg-green-100 p-4 rounded-lg border-2 border-green-400">
                    <p className="text-green-900 font-semibold">✓ Location ready!</p>
                    <p className="text-sm text-green-800">
                      Lat: {location.latitude.toFixed(6)}, Long: {location.longitude.toFixed(6)}
                    </p>
                  </div>
                )}

                <div>
                  <Label htmlFor="locationName" className="text-amber-900">Location Name (optional)</Label>
                  <Input
                    id="locationName"
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    placeholder="e.g., School pickup, Home drop-off"
                    className="border-amber-300"
                    data-testid="location-name-input"
                  />
                </div>

                <div>
                  <Label htmlFor="voiceNote" className="text-amber-900">Voice Note (optional)</Label>
                  <Textarea
                    id="voiceNote"
                    value={voiceNote}
                    onChange={(e) => setVoiceNote(e.target.value)}
                    placeholder="e.g., Arrived early, Pearl is 10 minutes late"
                    rows={3}
                    className="border-amber-300"
                    data-testid="voice-note-input"
                  />
                  <p className="text-xs text-amber-700 mt-1">Quick note about the situation</p>
                </div>

                <Button
                  onClick={submitCheckIn}
                  disabled={loading || !location}
                  className="w-full bg-amber-600 hover:bg-amber-700 text-white text-lg py-6"
                  data-testid="submit-checkin-button"
                >
                  {loading ? 'Saving...' : 'Submit Check-in'}
                </Button>
              </div>
            )}

            {result && (
              <div className="space-y-4" data-testid="checkin-result">
                <div className="bg-green-100 border-2 border-green-400 p-4 rounded-lg">
                  <p className="text-green-900 font-semibold text-lg">✓ Check-in saved!</p>
                  <p className="text-sm text-green-800">Bates: {result.bates_number}</p>
                  <p className="text-sm text-green-800">Chain: {result.chain_hash}</p>
                </div>

                <div className="bg-white p-4 rounded-lg border-2 border-amber-300">
                  <h3 className="font-semibold text-amber-900 mb-2">Check-in Details</h3>
                  <div className="space-y-2 text-amber-800">
                    <p><strong>Time:</strong> {new Date(result.timestamp).toLocaleString()}</p>
                    <p><strong>Location:</strong> {result.metadata.latitude.toFixed(6)}, {result.metadata.longitude.toFixed(6)}</p>
                    {result.metadata.location_name && (
                      <p><strong>Place:</strong> {result.metadata.location_name}</p>
                    )}
                  </div>
                </div>

                {result.emotions && (
                  <div>
                    <h3 className="font-semibold text-amber-900 mb-2">Emotion Analysis</h3>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.entries(result.emotions).map(([emotion, value]) => (
                        <div key={emotion} className="bg-amber-50 p-3 rounded-lg border-2 border-amber-200">
                          <div className="text-sm text-amber-700 capitalize">{emotion}</div>
                          <div className="text-xl font-bold text-amber-900">{value}/10</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {result.tags && result.tags.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-amber-900 mb-2">Keywords</h3>
                    <div className="flex flex-wrap gap-2">
                      {result.tags.map((tag, idx) => (
                        <Badge key={idx} className="bg-amber-600 text-white">{tag}</Badge>
                      ))}
                    </div>
                  </div>
                )}

                <Button
                  onClick={() => setResult(null)}
                  className="w-full bg-amber-600 hover:bg-amber-700 text-white"
                >
                  Create Another Check-in
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}