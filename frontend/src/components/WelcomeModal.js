import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Volume2 } from 'lucide-react';
import { useState, useEffect } from 'react';

export default function WelcomeModal({ isOpen, onClose }) {
  const [isPlaying, setIsPlaying] = useState(false);

  const story = `Hi, I'm Barth. Ara's Law started because my divorce came out of nowhere. 
  One day I thought everything was fine, the next Pearl wanted out. 
  I wouldn't trash Pearl—she wasn't the enemy. But the system? It's brutal. 
  Custody battles turn calm parents into fighters. I needed proof—not just memory, but timestamps, emotions, patterns. 
  Ara helps you document everything: voice recordings, check-ins, messages. All sealed with proof no one can dispute. 
  This isn't about winning. It's about showing up calm, prepared, and honest. Let's get started.`;

  const playStory = () => {
    setIsPlaying(true);
    const utterance = new SpeechSynthesisUtterance(story);
    utterance.rate = 0.9;
    utterance.pitch = 1.0;
    utterance.onend = () => setIsPlaying(false);
    window.speechSynthesis.speak(utterance);
  };

  const stopStory = () => {
    window.speechSynthesis.cancel();
    setIsPlaying(false);
  };

  useEffect(() => {
    return () => {
      window.speechSynthesis.cancel();
    };
  }, []);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl bg-gradient-to-br from-amber-50 to-orange-50 border-4 border-amber-400">
        <DialogHeader>
          <DialogTitle className="text-3xl font-bold text-amber-900 text-center mb-4">
            Welcome to Ara's Law
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          <div className="bg-white/80 p-6 rounded-lg border-2 border-amber-300">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold text-amber-900">Barth's Story</h3>
              <Button
                onClick={isPlaying ? stopStory : playStory}
                variant="outline"
                className="border-amber-400 text-amber-900 hover:bg-amber-100"
                data-testid="play-story-button"
              >
                <Volume2 className="w-4 h-4 mr-2" />
                {isPlaying ? 'Stop' : 'Listen'}
              </Button>
            </div>
            
            <p className="text-amber-900 whitespace-pre-line leading-relaxed">
              {story}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white/80 p-4 rounded-lg border-2 border-amber-300 text-center">
              <div className="text-4xl mb-2">🎙️</div>
              <div className="font-semibold text-amber-900">Voice Recordings</div>
              <div className="text-sm text-amber-800">Capture emotions in real-time</div>
            </div>
            <div className="bg-white/80 p-4 rounded-lg border-2 border-amber-300 text-center">
              <div className="text-4xl mb-2">📍</div>
              <div className="font-semibold text-amber-900">GPS Check-ins</div>
              <div className="text-sm text-amber-800">Prove reliability with timestamps</div>
            </div>
            <div className="bg-white/80 p-4 rounded-lg border-2 border-amber-300 text-center">
              <div className="text-4xl mb-2">⚖️</div>
              <div className="font-semibold text-amber-900">Court-Ready Proof</div>
              <div className="text-sm text-amber-800">Sealed evidence no one disputes</div>
            </div>
          </div>

          <Button
            onClick={onClose}
            className="w-full bg-amber-600 hover:bg-amber-700 text-white text-lg py-6"
            data-testid="welcome-start-button"
          >
            Got it—Start Now
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}