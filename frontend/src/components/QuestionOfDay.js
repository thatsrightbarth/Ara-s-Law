import { useState } from 'react';
import axios from 'axios';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Sparkles } from 'lucide-react';

export default function QuestionOfDay({ question, onAnswer, onSkip }) {
  const [answer, setAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submitAnswer = async () => {
    if (!answer.trim()) return;

    setSubmitting(true);
    try {
      await axios.post(`/question-of-day/${question.question_id}/answer`, null, {
        params: { answer }
      });
      onAnswer();
    } catch (error) {
      console.error('Failed to submit answer:', error);
      alert('Failed to submit answer');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto mb-8" data-testid="question-of-day-card">
      <Card className="border-4 border-purple-400 bg-gradient-to-br from-purple-50 to-pink-50">
        <CardHeader>
          <CardTitle className="text-2xl text-purple-900 flex items-center gap-2">
            <Sparkles className="w-6 h-6" />
            Question of the Day
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-white/80 p-4 rounded-lg border-2 border-purple-300">
            <p className="text-lg text-purple-900 font-semibold">{question.question}</p>
          </div>

          <Textarea
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Your answer..."
            rows={3}
            className="border-purple-300"
            data-testid="question-answer-input"
          />

          <div className="flex gap-2">
            <Button
              onClick={submitAnswer}
              disabled={submitting || !answer.trim()}
              className="flex-1 bg-purple-600 hover:bg-purple-700 text-white"
              data-testid="submit-answer-button"
            >
              {submitting ? 'Submitting...' : 'Submit Answer'}
            </Button>
            <Button
              onClick={onSkip}
              variant="outline"
              className="border-purple-400 text-purple-900"
              data-testid="skip-question-button"
            >
              Skip
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}