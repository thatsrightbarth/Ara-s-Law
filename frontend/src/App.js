import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import '@/App.css';
import Dashboard from './components/Dashboard';
import Auth from './components/Auth';
import WelcomeModal from './components/WelcomeModal';
import VoiceRecorder from './components/VoiceRecorder';
import CheckIn from './components/CheckIn';
import MessagingHub from './components/MessagingHub';
import Pricing from './components/Pricing';
import PaymentSuccess from './components/PaymentSuccess';
import DocumentImport from './components/DocumentImport';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

axios.defaults.baseURL = API;

function AppContent() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showWelcome, setShowWelcome] = useState(false);
  const [searchParams] = useSearchParams();
  const isDemoMode = searchParams.get('demo') === 'true';
  const navigate = useNavigate();

  useEffect(() => {
    checkAuth();
  }, []);

  useEffect(() => {
    // Show welcome modal only on first visit
    const hasSeenWelcome = localStorage.getItem('hasSeenWelcome');
    if (!hasSeenWelcome && !user) {
      setShowWelcome(true);
    }
  }, [user]);

  const checkAuth = async () => {
    const token = localStorage.getItem('token');
    if (token) {
      try {
        axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        const response = await axios.get('/auth/me');
        setUser(response.data);
      } catch (error) {
        console.error('Auth check failed:', error);
        localStorage.removeItem('token');
      }
    }
    setLoading(false);
  };

  const handleAuth = async (email, pin, isSignup) => {
    try {
      const endpoint = isSignup ? '/auth/signup' : '/auth/login';
      const response = await axios.post(endpoint, { email, pin });
      const token = response.data.access_token;
      localStorage.setItem('token', token);
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      await checkAuth();
      navigate('/dashboard');
    } catch (error) {
      console.error('Auth failed:', error);
      throw error;
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    delete axios.defaults.headers.common['Authorization'];
    setUser(null);
    navigate('/');
  };

  const handleCloseWelcome = () => {
    setShowWelcome(false);
    localStorage.setItem('hasSeenWelcome', 'true');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center">
        <div className="text-2xl font-semibold text-amber-900">Loading Ara's Law...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50">
      <WelcomeModal isOpen={showWelcome} onClose={handleCloseWelcome} />
      
      <Routes>
        <Route 
          path="/" 
          element={user ? <Navigate to="/dashboard" /> : <Auth onAuth={handleAuth} />} 
        />
        <Route 
          path="/dashboard" 
          element={
            user ? (
              <Dashboard 
                user={user} 
                onLogout={handleLogout} 
                isDemoMode={isDemoMode}
              />
            ) : (
              <Navigate to="/" />
            )
          } 
        />
        <Route 
          path="/voice-recorder" 
          element={user ? <VoiceRecorder user={user} /> : <Navigate to="/" />} 
        />
        <Route 
          path="/checkin" 
          element={user ? <CheckIn user={user} /> : <Navigate to="/" />} 
        />
        <Route 
          path="/messages" 
          element={user ? <MessagingHub user={user} /> : <Navigate to="/" />} 
        />
        <Route 
          path="/import" 
          element={user ? <DocumentImport user={user} /> : <Navigate to="/" />} 
        />
        <Route 
          path="/pricing" 
          element={user ? <Pricing user={user} /> : <Navigate to="/" />} 
        />
        <Route 
          path="/success" 
          element={user ? <PaymentSuccess /> : <Navigate to="/" />} 
        />
      </Routes>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}

export default App;