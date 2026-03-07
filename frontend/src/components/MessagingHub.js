import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { ArrowLeft, MessageSquare, Send } from 'lucide-react';

export default function MessagingHub({ user }) {
  const [message, setMessage] = useState('');
  const [draft, setDraft] = useState(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const generateDraft = async () => {
    if (!message.trim()) return;

    setLoading(true);
    try {
      const response = await axios.post('/messages/draft', {
        content: message,
        draft_for: 'pearl'
      });
      setDraft(response.data);
    } catch (error) {
      console.error('Draft generation failed:', error);
      alert('Failed to generate draft');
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
              <MessageSquare className="w-8 h-8" />
              Comms Hub
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="bg-amber-100 p-4 rounded-lg border-2 border-amber-300">
              <p className="text-amber-900">
                <strong>Draft calm messages:</strong> Tell Ara what you want to say, get a calm, respectful version back.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-amber-900 mb-2">What do you want to say?</h3>
              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="e.g., Hey Ara, tell Pearl spring break split isn't working"
                rows={4}
                className="border-amber-300"
                data-testid="message-input"
              />
            </div>

            <Button
              onClick={generateDraft}
              disabled={loading || !message.trim()}
              className="w-full bg-amber-600 hover:bg-amber-700 text-white text-lg py-6"
              data-testid="generate-draft-button"
            >
              <Send className="w-6 h-6 mr-2" />
              {loading ? 'Drafting...' : 'Generate Calm Draft'}
            </Button>

            {draft && (
              <div className="space-y-4" data-testid="draft-result">
                <div className="bg-white p-4 rounded-lg border-2 border-green-400">
                  <h3 className="font-semibold text-green-900 mb-2">Calm Draft (Ara's suggestion)</h3>
                  <p className="text-amber-900 leading-relaxed">{draft.draft}</p>
                </div>

                <div className="bg-amber-50 p-4 rounded-lg border-2 border-amber-300">
                  <h3 className="font-semibold text-amber-900 mb-2">Emotion Analysis</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {Object.entries(draft.emotions).map(([emotion, value]) => (
                      <div key={emotion} className="bg-white p-3 rounded-lg border border-amber-200">
                        <div className="text-sm text-amber-700 capitalize">{emotion}</div>
                        <div className="text-xl font-bold text-amber-900">{value}/10</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    onClick={() => {
                      navigator.clipboard.writeText(draft.draft);
                      alert('Copied to clipboard!');
                    }}
                    className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                  >
                    Copy Draft
                  </Button>
                  <Button
                    onClick={() => {
                      setDraft(null);
                      setMessage('');
                    }}
                    variant="outline"
                    className="flex-1 border-amber-400"
                  >
                    Start Over
                  </Button>
                </div>
              </div>
            )}

            <div className="bg-blue-50 p-4 rounded-lg border-2 border-blue-300">
              <h3 className="font-semibold text-blue-900 mb-2">📡 Auto-Log Messages (Advanced)</h3>
              <p className="text-sm text-blue-800 mb-2">
                Set up iOS Shortcuts to auto-forward Pearl's texts here. They'll be logged with timestamps + emotion tags.
              </p>
              <p className="text-xs text-blue-700">
                <strong>Webhook URL:</strong> {process.env.REACT_APP_BACKEND_URL}/api/messages/webhook
              </p>
              <p className="text-xs text-blue-700 mt-1">
                Include your user_id in the payload: {user.id}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}