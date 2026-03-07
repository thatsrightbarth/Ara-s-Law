import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Scale, Mic, MapPin, MessageSquare, Upload, FileText, LogOut, DollarSign, Sparkles, Folder, Gauge, Lock, FileUp } from 'lucide-react';
import QuestionOfDay from './QuestionOfDay';
import VaultList from './VaultList';
import LiveChat from './LiveChat';

export default function Dashboard({ user, onLogout, isDemoMode }) {
  const [caseStrength, setCaseStrength] = useState(null);
  const [question, setQuestion] = useState(null);
  const [showQuestion, setShowQuestion] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    console.log('Dashboard mounted, user:', user?.email);
    loadCaseStrength();
    loadQuestion();
    if (isDemoMode) {
      console.log('Demo mode active, seeding data');
      seedDemoData();
    }
  }, [isDemoMode]);

  const loadCaseStrength = async () => {
    try {
      const response = await axios.get('/case-strength');
      setCaseStrength(response.data);
    } catch (error) {
      console.error('Failed to load case strength:', error);
    }
  };

  const loadQuestion = async () => {
    try {
      const response = await axios.get('/question-of-day');
      if (response.data.question) {
        setQuestion(response.data);
        setShowQuestion(true);
      }
    } catch (error) {
      console.error('Failed to load question:', error);
    }
  };

  const seedDemoData = async () => {
    try {
      await axios.post('/demo/seed');
      await loadCaseStrength();
    } catch (error) {
      console.error('Failed to seed demo data:', error);
    }
  };

  const getStrengthColor = (score) => {
    if (score >= 70) return 'bg-green-500';
    if (score >= 40) return 'bg-amber-500';
    return 'bg-red-500';
  };

  const getTierBadge = () => {
    const tierMap = {
      free: { label: 'Free', color: 'bg-gray-500' },
      premium: { label: 'Premium', color: 'bg-amber-600' },
      whitelabel: { label: 'White-label', color: 'bg-purple-600' }
    };
    const tier = tierMap[user.subscription_tier] || tierMap.free;
    return <Badge className={`${tier.color} text-white`}>{tier.label}</Badge>;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 p-4 md:p-8">
      {/* Header */}
      <div className="max-w-7xl mx-auto mb-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="bg-amber-600 p-3 rounded-full">
              <Scale className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-amber-900">Ara's Law</h1>
              <p className="text-amber-700">{user.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {getTierBadge()}
            {isDemoMode && (
              <Badge className="bg-purple-600 text-white">
                <Sparkles className="w-4 h-4 mr-1" />
                Demo Mode
              </Badge>
            )}
            <Button 
              onClick={onLogout} 
              variant="outline" 
              className="border-amber-400"
              data-testid="logout-button"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </div>

      {/* Case Strength Score */}
      {caseStrength && (
        <div className="max-w-7xl mx-auto mb-8" data-testid="case-strength-dashboard">
          <Card className="border-4 border-amber-400 bg-white/90">
            <CardHeader>
              <CardTitle className="text-2xl text-amber-900 flex items-center justify-between">
                <span>Case Strength Score</span>
                <div className={`text-4xl font-bold px-6 py-2 rounded-full ${getStrengthColor(caseStrength.score)} text-white`}>
                  {Math.round(caseStrength.score)}
                </div>
              </CardTitle>
              <CardDescription className="text-amber-800">
                Based on evidence, calm streak, and reliability
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-amber-50 p-4 rounded-lg border-2 border-amber-200">
                  <div className="text-sm text-amber-700">Evidence</div>
                  <div className="text-2xl font-bold text-amber-900">{caseStrength.breakdown.evidence}/40</div>
                  <div className="text-xs text-amber-600">{caseStrength.evidence_count} items</div>
                </div>
                <div className="bg-amber-50 p-4 rounded-lg border-2 border-amber-200">
                  <div className="text-sm text-amber-700">Calm Streak</div>
                  <div className="text-2xl font-bold text-amber-900">{caseStrength.breakdown.calm_streak}/30</div>
                  <div className="text-xs text-amber-600">{caseStrength.calm_streak} days</div>
                </div>
                <div className="bg-amber-50 p-4 rounded-lg border-2 border-amber-200">
                  <div className="text-sm text-amber-700">Reliability</div>
                  <div className="text-2xl font-bold text-amber-900">{caseStrength.breakdown.reliability}/30</div>
                  <div className="text-xs text-amber-600">{caseStrength.checkin_count} check-ins</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Question of the Day */}
      {showQuestion && question && (
        <QuestionOfDay 
          question={question} 
          onAnswer={() => {
            setShowQuestion(false);
            loadCaseStrength();
          }}
          onSkip={() => setShowQuestion(false)}
        />
      )}

      {/* Quick Actions - Tile Grid */}
      <div className="max-w-7xl mx-auto mb-8">
        <h2 className="text-2xl font-bold text-amber-900 mb-6">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">
          
          {/* Record Now Tile */}
          <Link to="/voice-recorder" className="block group">
            <Card className="rounded-xl bg-amber-50 hover:bg-amber-100 border-2 border-amber-300 shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer h-full transform hover:scale-105">
              <CardContent className="pt-6 pb-6 text-center">
                <div className="bg-amber-600 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3 group-hover:bg-amber-700 transition-colors">
                  <Mic className="w-8 h-8 text-white" />
                </div>
                <h3 className="font-bold text-amber-900 text-lg mb-1">Record Now</h3>
                <p className="text-sm text-amber-700">Capture your story</p>
              </CardContent>
            </Card>
          </Link>

          {/* Check-in Tile */}
          <Link to="/checkin" className="block group">
            <Card className="rounded-xl bg-amber-50 hover:bg-amber-100 border-2 border-amber-300 shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer h-full transform hover:scale-105">
              <CardContent className="pt-6 pb-6 text-center">
                <div className="bg-green-600 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3 group-hover:bg-green-700 transition-colors">
                  <MapPin className="w-8 h-8 text-white" />
                </div>
                <h3 className="font-bold text-amber-900 text-lg mb-1">Check-in</h3>
                <p className="text-sm text-amber-700">Log location proof</p>
              </CardContent>
            </Card>
          </Link>

          {/* Messages Tile */}
          <Link to="/messages" className="block group">
            <Card className="rounded-xl bg-amber-50 hover:bg-amber-100 border-2 border-amber-300 shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer h-full transform hover:scale-105">
              <CardContent className="pt-6 pb-6 text-center">
                <div className="bg-blue-600 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3 group-hover:bg-blue-700 transition-colors">
                  <MessageSquare className="w-8 h-8 text-white" />
                </div>
                <h3 className="font-bold text-amber-900 text-lg mb-1">Messages</h3>
                <p className="text-sm text-amber-700">Calm drafts + auto-log</p>
              </CardContent>
            </Card>
          </Link>

          {/* Import Documents Tile */}
          <Link to="/import" className="block group">
            <Card className="rounded-xl bg-amber-50 hover:bg-amber-100 border-2 border-amber-300 shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer h-full transform hover:scale-105">
              <CardContent className="pt-6 pb-6 text-center">
                <div className="bg-purple-600 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3 group-hover:bg-purple-700 transition-colors">
                  <FileUp className="w-8 h-8 text-white" />
                </div>
                <h3 className="font-bold text-amber-900 text-lg mb-1">Import</h3>
                <p className="text-sm text-amber-700">Upload discovery docs</p>
              </CardContent>
            </Card>
          </Link>

          {/* Vault Tile */}
          <Link to="#vault" onClick={(e) => { e.preventDefault(); document.getElementById('vault-section')?.scrollIntoView({ behavior: 'smooth' }); }} className="block group">
            <Card className="rounded-xl bg-amber-50 hover:bg-amber-100 border-2 border-amber-300 shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer h-full transform hover:scale-105">
              <CardContent className="pt-6 pb-6 text-center">
                <div className="bg-amber-700 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3 group-hover:bg-amber-800 transition-colors">
                  <Folder className="w-8 h-8 text-white" />
                </div>
                <h3 className="font-bold text-amber-900 text-lg mb-1">Vault</h3>
                <p className="text-sm text-amber-700">All proof, Bates-stamped</p>
              </CardContent>
            </Card>
          </Link>

          {/* Case Strength Tile */}
          {caseStrength && (
            <div className="block group cursor-default">
              <Card className="rounded-xl bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-300 shadow-sm hover:shadow-md transition-all duration-200 h-full">
                <CardContent className="pt-6 pb-6 text-center">
                  <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3 ${getStrengthColor(caseStrength.score)}`}>
                    <Gauge className="w-8 h-8 text-white" />
                  </div>
                  <h3 className="font-bold text-green-900 text-lg mb-1">Case Strength</h3>
                  <p className="text-2xl font-bold text-green-900">{Math.round(caseStrength.score)}/100</p>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Question of Day Tile - only if active */}
          {showQuestion && question && (
            <div className="block group cursor-default">
              <Card className="rounded-xl bg-gradient-to-br from-purple-50 to-pink-50 border-2 border-purple-300 shadow-sm hover:shadow-md transition-all duration-200 h-full">
                <CardContent className="pt-6 pb-6 text-center">
                  <div className="bg-purple-600 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Sparkles className="w-8 h-8 text-white" />
                  </div>
                  <h3 className="font-bold text-purple-900 text-lg mb-1">Question of Day</h3>
                  <p className="text-sm text-purple-700">Answer below</p>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Upgrade Tile - only for free users */}
          {user.subscription_tier === 'free' && (
            <Link to="/pricing" className="block group">
              <Card className="rounded-xl bg-gradient-to-br from-purple-50 to-pink-50 hover:from-purple-100 hover:to-pink-100 border-2 border-purple-300 shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer h-full transform hover:scale-105">
                <CardContent className="pt-6 pb-6 text-center">
                  <div className="bg-purple-600 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3 group-hover:bg-purple-700 transition-colors">
                    <Lock className="w-8 h-8 text-white" />
                  </div>
                  <h3 className="font-bold text-purple-900 text-lg mb-1">Upgrade</h3>
                  <p className="text-sm text-purple-700">Premium features</p>
                </CardContent>
              </Card>
            </Link>
          )}

        </div>
      </div>

      {/* Start Here Card (for new users) */}
      {(!caseStrength || caseStrength.evidence_count === 0) && !isDemoMode && (
        <div className="max-w-7xl mx-auto mb-8">
          <Card className="border-4 border-amber-400 bg-gradient-to-br from-amber-100 to-orange-100">
            <CardHeader>
              <CardTitle className="text-2xl text-amber-900">Start Here</CardTitle>
              <CardDescription className="text-amber-800">
                Three simple steps to build your case
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <div className="bg-amber-600 text-white w-8 h-8 rounded-full flex items-center justify-center font-bold">1</div>
                  <div>
                    <h3 className="font-semibold text-amber-900">Record a Voice Memory</h3>
                    <p className="text-sm text-amber-700">Tell your story—emotions are tagged automatically</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="bg-amber-600 text-white w-8 h-8 rounded-full flex items-center justify-center font-bold">2</div>
                  <div>
                    <h3 className="font-semibold text-amber-900">Check-in at Pickup/Drop-off</h3>
                    <p className="text-sm text-amber-700">GPS + timestamp proves you're on time</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="bg-amber-600 text-white w-8 h-8 rounded-full flex items-center justify-center font-bold">3</div>
                  <div>
                    <h3 className="font-semibold text-amber-900">Build Your Case Strength</h3>
                    <p className="text-sm text-amber-700">Evidence + calm = court-ready proof</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Vault */}
      <div className="max-w-7xl mx-auto mb-8" id="vault-section">
        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <VaultList />
          </div>
          <div>
            <LiveChat userId={user.id} />
          </div>
        </div>
      </div>
    </div>
  );
}