import { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { FileText, Mic, MapPin, MessageSquare } from 'lucide-react';

export default function VaultList() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadEntries();
  }, []);

  const loadEntries = async () => {
    try {
      const response = await axios.get('/vault');
      setEntries(response.data);
    } catch (error) {
      console.error('Failed to load vault:', error);
    } finally {
      setLoading(false);
    }
  };

  const getIcon = (type) => {
    switch (type) {
      case 'voice_recording': return <Mic className="w-5 h-5" />;
      case 'checkin': return <MapPin className="w-5 h-5" />;
      case 'message': return <MessageSquare className="w-5 h-5" />;
      default: return <FileText className="w-5 h-5" />;
    }
  };

  const getTypeColor = (type) => {
    switch (type) {
      case 'voice_recording': return 'bg-blue-500';
      case 'checkin': return 'bg-green-500';
      case 'message': return 'bg-purple-500';
      default: return 'bg-amber-500';
    }
  };

  if (loading) {
    return (
      <div className="text-center text-amber-900 py-8">
        Loading vault...
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <Card className="border-2 border-amber-300 bg-white/90">
        <CardContent className="py-12 text-center">
          <FileText className="w-16 h-16 text-amber-400 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-amber-900 mb-2">Your vault is empty</h3>
          <p className="text-amber-700">Start by recording a voice memory or checking in!</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div>
      <h2 className="text-2xl font-bold text-amber-900 mb-4">Your Vault</h2>
      <div className="space-y-4" data-testid="vault-list">
        {entries.map((entry) => (
          <Card key={entry.id} className="border-2 border-amber-300 bg-white/90 hover:border-amber-500 transition-all">
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className={`${getTypeColor(entry.entry_type)} p-2 rounded-full text-white`}>
                    {getIcon(entry.entry_type)}
                  </div>
                  <div>
                    <CardTitle className="text-lg text-amber-900">{entry.title}</CardTitle>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline" className="border-amber-400 text-amber-900 text-xs">
                        {entry.bates_number}
                      </Badge>
                      <span className="text-xs text-amber-700">
                        {new Date(entry.timestamp).toLocaleDateString()} {new Date(entry.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-amber-800 mb-3">{entry.content}</p>
              
              {entry.tags && entry.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {entry.tags.map((tag, idx) => (
                    <Badge key={idx} className="bg-amber-600 text-white text-xs">{tag}</Badge>
                  ))}
                </div>
              )}

              {entry.emotions && (
                <div className="grid grid-cols-4 gap-2 mt-3 bg-amber-50 p-3 rounded-lg">
                  {Object.entries(entry.emotions).map(([emotion, value]) => (
                    <div key={emotion} className="text-center">
                      <div className="text-xs text-amber-700 capitalize">{emotion}</div>
                      <div className="text-sm font-bold text-amber-900">{value}/10</div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}