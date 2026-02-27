import React, { useState, useEffect, useCallback } from 'react';
import './App.css';
import { BrowserRouter, Routes, Route, Link, useNavigate, useParams } from 'react-router-dom';
import { Shield, Upload, FolderOpen, FileText, Settings, Search, X, ChevronRight, Calendar, MapPin, Tag, Download, ArrowLeft, Trash2, Clock, CheckCircle, AlertTriangle, Navigation2 } from 'lucide-react';
import exifr from 'exifr';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Navigation Component
const Navigation = ({ activeTab }) => {
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-background-secondary border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-3" data-testid="nav-logo">
            <Shield className="w-8 h-8 text-accent-primary" />
            <div>
              <h1 className="font-heading text-xl font-bold uppercase tracking-wide text-white">Ara's Law</h1>
              <p className="text-xs text-zinc-500 tracking-wider">Receipts in. Proof out.</p>
            </div>
          </Link>
          
          <div className="flex items-center gap-1">
            <Link 
              to="/" 
              className={`px-4 py-2 text-sm font-medium transition-colors ${activeTab === 'dashboard' ? 'text-accent-primary' : 'text-zinc-400 hover:text-white'}`}
              data-testid="nav-dashboard"
            >
              Dashboard
            </Link>
            <Link 
              to="/capture" 
              className={`px-4 py-2 text-sm font-medium transition-colors ${activeTab === 'capture' ? 'text-accent-primary' : 'text-zinc-400 hover:text-white'}`}
              data-testid="nav-capture"
            >
              Capture
            </Link>
            <Link 
              to="/vault" 
              className={`px-4 py-2 text-sm font-medium transition-colors ${activeTab === 'vault' ? 'text-accent-primary' : 'text-zinc-400 hover:text-white'}`}
              data-testid="nav-vault"
            >
              Vault
            </Link>
            <Link 
              to="/export" 
              className={`px-4 py-2 text-sm font-medium transition-colors ${activeTab === 'export' ? 'text-accent-primary' : 'text-zinc-400 hover:text-white'}`}
              data-testid="nav-export"
            >
              Export
            </Link>
            <Link 
              to="/settings" 
              className={`px-4 py-2 text-sm font-medium transition-colors ${activeTab === 'settings' ? 'text-accent-primary' : 'text-zinc-400 hover:text-white'}`}
              data-testid="nav-settings"
            >
              <Settings className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </div>
    </nav>
  );
};

// Dashboard Page
const Dashboard = () => {
  const [stats, setStats] = useState({ total_evidence: 0, by_type: {} });
  const [tags, setTags] = useState([]);
  const [recentEvidence, setRecentEvidence] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsRes, tagsRes, evidenceRes] = await Promise.all([
          fetch(`${API}/stats`),
          fetch(`${API}/tags`),
          fetch(`${API}/evidence?limit=5`)
        ]);
        
        if (statsRes.ok) setStats(await statsRes.json());
        if (tagsRes.ok) setTags(await tagsRes.json());
        if (evidenceRes.ok) {
          const data = await evidenceRes.json();
          setRecentEvidence(data.items || []);
        }
      } catch (err) {
        console.error('Failed to fetch dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleSeed = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API}/seed`, { method: 'POST' });
      const data = await res.json();
      alert(`Seeded ${data.seeded} evidence items!`);
      window.location.reload();
    } catch (err) {
      alert('Seed failed: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background-primary pt-20 pb-10 px-4">
      <Navigation activeTab="dashboard" />
      
      <div className="max-w-7xl mx-auto">
        {/* Scott Mode Banner */}
        <div className="mb-8 p-4 bg-background-secondary border border-accent-primary/30 flex items-center justify-between" data-testid="scott-mode-banner">
          <div className="flex items-center gap-4">
            <div className="px-3 py-1 bg-accent-primary text-white font-heading font-bold uppercase text-sm tracking-wider">
              SCOTT MODE
            </div>
            <p className="text-zinc-400">
              {stats.total_evidence > 0 
                ? `${stats.total_evidence} evidence items pre-loaded` 
                : 'No evidence loaded yet'}
            </p>
          </div>
          {stats.total_evidence === 0 && (
            <button onClick={handleSeed} className="btn-primary text-sm" data-testid="seed-btn" disabled={loading}>
              {loading ? 'Seeding...' : 'Load Evidence'}
            </button>
          )}
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-px bg-border mb-8">
          <div className="bg-background-secondary p-6" data-testid="stat-total">
            <p className="text-zinc-500 text-sm uppercase tracking-wider mb-2">Total Evidence</p>
            <p className="font-mono text-4xl font-bold text-white">{stats.total_evidence}</p>
          </div>
          <div className="bg-background-secondary p-6" data-testid="stat-photos">
            <p className="text-zinc-500 text-sm uppercase tracking-wider mb-2">Photos</p>
            <p className="font-mono text-4xl font-bold text-white">{stats.by_type?.photo || 0}</p>
          </div>
          <div className="bg-background-secondary p-6" data-testid="stat-screenshots">
            <p className="text-zinc-500 text-sm uppercase tracking-wider mb-2">Screenshots</p>
            <p className="font-mono text-4xl font-bold text-white">{stats.by_type?.screenshot || 0}</p>
          </div>
          <div className="bg-background-secondary p-6" data-testid="stat-tags">
            <p className="text-zinc-500 text-sm uppercase tracking-wider mb-2">Unique Tags</p>
            <p className="font-mono text-4xl font-bold text-white">{tags.length}</p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <button 
            onClick={() => navigate('/capture')} 
            className="bg-accent-primary hover:bg-accent-primary-hover p-6 flex items-center gap-4 transition-colors"
            data-testid="action-capture"
          >
            <Upload className="w-8 h-8 text-white" />
            <div className="text-left">
              <p className="font-heading text-lg font-bold uppercase text-white">Capture</p>
              <p className="text-sm text-red-200">Add new evidence</p>
            </div>
          </button>
          
          <button 
            onClick={() => navigate('/vault')} 
            className="bg-background-tertiary hover:bg-zinc-800 border border-border p-6 flex items-center gap-4 transition-colors"
            data-testid="action-vault"
          >
            <FolderOpen className="w-8 h-8 text-zinc-400" />
            <div className="text-left">
              <p className="font-heading text-lg font-bold uppercase text-white">Vault</p>
              <p className="text-sm text-zinc-500">Browse all evidence</p>
            </div>
          </button>
          
          <button 
            onClick={() => navigate('/export')} 
            className="bg-background-tertiary hover:bg-zinc-800 border border-border p-6 flex items-center gap-4 transition-colors"
            data-testid="action-export"
          >
            <FileText className="w-8 h-8 text-zinc-400" />
            <div className="text-left">
              <p className="font-heading text-lg font-bold uppercase text-white">Export</p>
              <p className="text-sm text-zinc-500">Generate PDF binder</p>
            </div>
          </button>
        </div>

        {/* Two Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Recent Evidence */}
          <div className="lg:col-span-2 bg-background-secondary border border-border">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <h2 className="font-heading text-lg font-bold uppercase tracking-wide">Recent Evidence</h2>
              <Link to="/vault" className="text-accent-primary text-sm hover:underline">View All</Link>
            </div>
            <div className="divide-y divide-border">
              {recentEvidence.length === 0 ? (
                <p className="p-6 text-zinc-500 text-center">No evidence yet. Capture or seed to get started.</p>
              ) : (
                recentEvidence.map(item => (
                  <Link 
                    key={item._id} 
                    to={`/evidence/${item._id}`} 
                    className="p-4 flex items-center gap-4 hover:bg-background-tertiary transition-colors"
                    data-testid={`recent-${item.bates_number}`}
                  >
                    <div className="bates-stamp">{item.bates_number}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-white truncate">{item.description?.slice(0, 60) || 'No description'}</p>
                      <p className="text-xs text-zinc-500 font-mono">{item.timestamp?.slice(0, 10)}</p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-zinc-600" />
                  </Link>
                ))
              )}
            </div>
          </div>

          {/* Top Tags */}
          <div className="bg-background-secondary border border-border">
            <div className="px-4 py-3 border-b border-border">
              <h2 className="font-heading text-lg font-bold uppercase tracking-wide">Top Tags</h2>
            </div>
            <div className="p-4 flex flex-wrap gap-2">
              {tags.slice(0, 15).map(t => (
                <Link 
                  key={t.tag} 
                  to={`/vault?tag=${t.tag}`}
                  className="px-3 py-1 bg-background-tertiary border border-border text-sm text-zinc-300 hover:border-accent-primary transition-colors"
                  data-testid={`tag-${t.tag}`}
                >
                  {t.tag} <span className="text-zinc-500">({t.count})</span>
                </Link>
              ))}
              {tags.length === 0 && (
                <p className="text-zinc-500 text-sm">No tags yet</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Helper to format timestamp for display
const formatEventTime = (isoString) => {
  if (!isoString) return 'No timestamp';
  const date = new Date(isoString);
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const year = date.getFullYear().toString().slice(-2);
  const hours = date.getHours();
  const minutes = date.getMinutes().toString().padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 || 12;
  return `${month}/${day}/${year} ${hour12}:${minutes} ${ampm}`;
};

// Capture Page with EXIF timestamp + GPS extraction
const Capture = () => {
  const [files, setFiles] = useState([]);  // Multiple files
  const [previews, setPreviews] = useState([]);  // Preview data
  const [timestamps, setTimestamps] = useState([]);  // Extracted timestamps per file
  const [eventTimestamp, setEventTimestamp] = useState(null);  // Earliest/group timestamp
  const [eventGps, setEventGps] = useState(null);  // GPS location for event
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [autoTags, setAutoTags] = useState([]);
  const [loading, setLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [success, setSuccess] = useState(null);
  const [step, setStep] = useState('upload');  // upload, preview, success
  const navigate = useNavigate();

  // Handle multiple file selection with client-side EXIF extraction
  const handleFileChange = async (e) => {
    const selectedFiles = Array.from(e.target.files);
    if (selectedFiles.length === 0) return;
    
    setExtracting(true);
    const newPreviews = [];
    const metadataResults = [];
    const allTimestamps = [];
    const allGps = [];
    
    // Process each file with exifr (client-side)
    for (const file of selectedFiles) {
      const reader = new FileReader();
      const dataUrl = await new Promise((resolve) => {
        reader.onloadend = () => resolve(reader.result);
        reader.readAsDataURL(file);
      });
      
      // Extract EXIF using exifr (fast, client-side)
      let metadata = { source: 'none', timestamp: null, gps: null };
      try {
        const exif = await exifr.parse(file, {
          pick: ['DateTimeOriginal', 'CreateDate', 'ModifyDate', 'GPSLatitude', 'GPSLongitude', 'latitude', 'longitude']
        });
        
        if (exif) {
          // Extract timestamp
          const dateField = exif.DateTimeOriginal || exif.CreateDate || exif.ModifyDate;
          if (dateField) {
            const dt = new Date(dateField);
            metadata.timestamp = dt.toISOString();
            metadata.source = 'exif';
            allTimestamps.push(metadata.timestamp);
          }
          
          // Extract GPS
          const lat = exif.latitude || exif.GPSLatitude;
          const lng = exif.longitude || exif.GPSLongitude;
          if (lat && lng) {
            metadata.gps = {
              latitude: lat,
              longitude: lng,
              source: 'exif',
              map_url: `https://www.google.com/maps/@${lat},${lng},15z`
            };
            allGps.push(metadata.gps);
          }
        }
      } catch (err) {
        console.warn('Client-side EXIF extraction failed for', file.name, err);
      }
      
      newPreviews.push({ name: file.name, data: dataUrl });
      metadataResults.push({ ...metadata, filename: file.name });
    }
    
    setFiles(selectedFiles);
    setPreviews(newPreviews);
    setTimestamps(metadataResults);
    
    // Set event timestamp (earliest)
    if (allTimestamps.length > 0) {
      allTimestamps.sort();
      setEventTimestamp(allTimestamps[0]);
    } else {
      setEventTimestamp(new Date().toISOString());
    }
    
    // Set event GPS (first found)
    if (allGps.length > 0) {
      setEventGps(allGps[0]);
    }
    
    setExtracting(false);
    setStep('preview');
  };

  // Auto-tag when description changes
  const handleDescriptionChange = async (e) => {
    const desc = e.target.value;
    setDescription(desc);
    
    if (desc.length > 3) {
      try {
        const res = await fetch(`${API}/auto-tag`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: desc, existing_tags: tags.split(',').filter(Boolean) })
        });
        if (res.ok) {
          const data = await res.json();
          setAutoTags(data.ai_suggested || []);
        }
      } catch (err) {
        console.error('Auto-tag failed:', err);
      }
    }
  };

  // Submit batch evidence
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (files.length === 0) {
      alert('Please add files');
      return;
    }
    
    setLoading(true);
    try {
      const tagList = tags.split(',').map(t => t.trim()).filter(Boolean);
      
      // Prepare images with individual timestamps and GPS
      const images = previews.map((p, idx) => ({
        file_data: p.data,
        filename: p.name,
        timestamp: timestamps[idx]?.timestamp || eventTimestamp,
        timestamp_source: timestamps[idx]?.source || 'fallback',
        gps: timestamps[idx]?.gps || null
      }));
      
      const res = await fetch(`${API}/evidence/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          images,
          event_timestamp: eventTimestamp,
          event_gps: eventGps,
          description,
          tags: tagList,
          prefix: 'SB'
        })
      });
      
      if (res.ok) {
        const data = await res.json();
        setSuccess(data);
        setStep('success');
      } else {
        throw new Error('Failed to save evidence');
      }
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Remove a file from selection
  const removeFile = (idx) => {
    const newFiles = [...files];
    const newPreviews = [...previews];
    const newTimestamps = [...timestamps];
    
    newFiles.splice(idx, 1);
    newPreviews.splice(idx, 1);
    newTimestamps.splice(idx, 1);
    
    setFiles(newFiles);
    setPreviews(newPreviews);
    setTimestamps(newTimestamps);
    
    // Recalculate event timestamp
    const validTimestamps = newTimestamps.filter(t => t?.timestamp).map(t => t.timestamp);
    if (validTimestamps.length > 0) {
      validTimestamps.sort();
      setEventTimestamp(validTimestamps[0]);
    }
    
    if (newFiles.length === 0) {
      setStep('upload');
    }
  };

  // Reset form
  const resetForm = () => {
    setFiles([]);
    setPreviews([]);
    setTimestamps([]);
    setEventTimestamp(null);
    setEventGps(null);
    setDescription('');
    setTags('');
    setAutoTags([]);
    setSuccess(null);
    setStep('upload');
  };

  return (
    <div className="min-h-screen bg-background-primary pt-20 pb-10 px-4">
      <Navigation activeTab="capture" />
      
      <div className="max-w-3xl mx-auto">
        <h1 className="font-heading text-3xl font-bold uppercase tracking-wide mb-2 text-white" data-testid="capture-title">
          Capture Evidence
        </h1>
        <p className="text-zinc-500 mb-8">Upload screenshots — timestamps + GPS extracted from EXIF metadata</p>

        {step === 'success' && success ? (
          <div className="bg-background-secondary border border-accent-success p-8 text-center" data-testid="capture-success">
            <CheckCircle className="w-16 h-16 text-accent-success mx-auto mb-4" />
            <h2 className="font-heading text-2xl font-bold uppercase mb-2">Evidence Captured</h2>
            
            {/* Event Summary */}
            <div className="bg-background-tertiary p-4 mb-4 inline-block">
              <p className="font-mono text-lg text-white">
                {formatEventTime(success.event_timestamp)} — {success.items_created} files
              </p>
            </div>
            
            {/* GPS Location if present */}
            {success.items?.[0]?.gps && (
              <div className="mb-4">
                <a 
                  href={success.items[0].gps.map_url} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-blue-400 hover:text-blue-300"
                  data-testid="success-gps-link"
                >
                  <MapPin className="w-4 h-4" />
                  <span className="font-mono text-sm">
                    {success.items[0].gps.lat?.toFixed(4)}, {success.items[0].gps.lng?.toFixed(4)}
                  </span>
                </a>
              </div>
            )}
            
            {/* Bates Numbers */}
            <div className="flex flex-wrap gap-2 justify-center mb-4">
              {success.items?.map(item => (
                <span key={item.bates_number} className="bates-stamp">{item.bates_number}</span>
              ))}
            </div>
            
            {/* Tags */}
            {success.tags?.length > 0 && (
              <div className="flex flex-wrap gap-2 justify-center mb-6">
                {success.tags.map(tag => (
                  <span key={tag} className="px-2 py-1 bg-background-tertiary text-sm text-zinc-300">#{tag}</span>
                ))}
              </div>
            )}
            
            <p className="text-zinc-400 mb-6">Chain of custody recorded. Evidence locked.</p>
            
            <div className="flex gap-4 justify-center">
              <button onClick={resetForm} className="btn-secondary" data-testid="capture-another">
                Capture Another
              </button>
              <button onClick={() => navigate('/vault')} className="btn-primary" data-testid="view-vault">
                View Vault
              </button>
            </div>
          </div>
        ) : step === 'preview' ? (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Event Header */}
            <div className="bg-accent-primary/10 border border-accent-primary p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-zinc-400 uppercase tracking-wider mb-1">Event Time</p>
                  <p className="font-mono text-xl text-white" data-testid="event-timestamp">
                    {formatEventTime(eventTimestamp)} — {files.length} file{files.length !== 1 ? 's' : ''}
                  </p>
                  {/* GPS Location */}
                  {eventGps && (
                    <a 
                      href={eventGps.map_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 mt-1 text-blue-400 hover:text-blue-300 text-sm"
                      data-testid="event-gps-link"
                    >
                      <MapPin className="w-3 h-3" />
                      <span className="font-mono">{eventGps.latitude?.toFixed(4)}, {eventGps.longitude?.toFixed(4)}</span>
                    </a>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-xs text-zinc-500">
                    {timestamps.filter(t => t?.source === 'exif').length} from EXIF
                  </p>
                  <p className="text-xs text-zinc-600">
                    {timestamps.filter(t => t?.gps).length} with GPS
                  </p>
                </div>
              </div>
            </div>

            {/* File Previews */}
            <div className="bg-background-secondary border border-border p-4">
              <label className="block text-sm font-medium text-zinc-400 uppercase tracking-wider mb-4">
                Selected Files
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {previews.map((p, idx) => (
                  <div key={idx} className="relative group">
                    <div className="aspect-square bg-background-tertiary overflow-hidden border border-border relative">
                      <img src={p.data} alt={p.name} className="w-full h-full object-cover" />
                      {/* GPS indicator */}
                      {timestamps[idx]?.gps && (
                        <div className="absolute bottom-1 left-1 p-1 bg-blue-500/80 rounded" title="GPS Location Found">
                          <MapPin className="w-3 h-3 text-white" />
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      className="absolute top-1 right-1 p-1 bg-black/70 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                      data-testid={`remove-file-${idx}`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                    <div className="mt-1">
                      <p className="text-xs text-zinc-400 truncate">{p.name}</p>
                      <div className="flex items-center gap-2 text-xs font-mono">
                        {timestamps[idx]?.source === 'exif' ? (
                          <span className="text-accent-success">✓ EXIF</span>
                        ) : (
                          <span className="text-zinc-500">Device</span>
                        )}
                        {timestamps[idx]?.gps && (
                          <span className="text-blue-400">📍</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                
                {/* Add More Button */}
                <div 
                  className="aspect-square border-2 border-dashed border-border flex items-center justify-center cursor-pointer hover:border-zinc-600 transition-colors"
                  onClick={() => document.getElementById('file-input-more').click()}
                >
                  <Upload className="w-8 h-8 text-zinc-600" />
                </div>
                <input 
                  id="file-input-more"
                  type="file" 
                  accept="image/*" 
                  multiple
                  onChange={handleFileChange} 
                  className="hidden"
                />
              </div>
            </div>

            {/* Description */}
            <div className="bg-background-secondary border border-border p-6">
              <label className="block text-sm font-medium text-zinc-400 uppercase tracking-wider mb-4">
                Description <span className="text-zinc-600">(What happened?)</span>
              </label>
              <textarea
                value={description}
                onChange={handleDescriptionChange}
                rows={3}
                placeholder="Late pickup, KG missed school..."
                className="w-full resize-none"
                data-testid="description-input"
              />
              
              {/* Auto-suggested tags */}
              {autoTags.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs text-zinc-500 mb-2">Auto-detected:</p>
                  <div className="flex flex-wrap gap-2">
                    {autoTags.map(tag => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setTags(prev => prev ? `${prev}, ${tag}` : tag)}
                        className="px-2 py-1 bg-accent-secondary/20 text-accent-secondary text-xs border border-accent-secondary/30 hover:bg-accent-secondary/30"
                      >
                        +{tag}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Tags */}
            <div className="bg-background-secondary border border-border p-6">
              <label className="block text-sm font-medium text-zinc-400 uppercase tracking-wider mb-4">
                Tags <span className="text-zinc-600">(comma separated)</span>
              </label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="#text #pickup #late #kg"
                className="w-full"
                data-testid="tags-input"
              />
            </div>

            {/* Actions */}
            <div className="flex gap-4">
              <button 
                type="button" 
                onClick={resetForm}
                className="btn-secondary flex-1"
              >
                Cancel
              </button>
              <button 
                type="submit" 
                className="btn-primary flex-1 py-4 text-lg" 
                disabled={loading}
                data-testid="submit-capture"
              >
                {loading ? 'Saving...' : `Lock ${files.length} Evidence Item${files.length !== 1 ? 's' : ''}`}
              </button>
            </div>
          </form>
        ) : (
          /* Upload Step */
          <div className="space-y-6">
            <div className="bg-background-secondary border border-border p-8">
              <div 
                className={`border-2 border-dashed ${extracting ? 'border-accent-primary animate-pulse' : 'border-border'} p-12 text-center cursor-pointer hover:border-zinc-600 transition-colors`}
                onClick={() => document.getElementById('file-input').click()}
                data-testid="file-dropzone"
              >
                {extracting ? (
                  <>
                    <Clock className="w-12 h-12 text-accent-primary mx-auto mb-4 animate-spin" />
                    <p className="text-zinc-400">Extracting timestamps from EXIF...</p>
                  </>
                ) : (
                  <>
                    <Upload className="w-16 h-16 text-zinc-600 mx-auto mb-4" />
                    <p className="text-xl text-zinc-300 mb-2">Upload Screenshots</p>
                    <p className="text-zinc-500">Click to select files or drag and drop</p>
                    <p className="text-xs text-zinc-600 mt-4">
                      PNG, JPG, HEIC • Timestamps extracted from image metadata
                    </p>
                  </>
                )}
              </div>
              <input 
                id="file-input"
                type="file" 
                accept="image/*" 
                multiple
                onChange={handleFileChange} 
                className="hidden"
                data-testid="file-input"
              />
            </div>

            <div className="bg-background-tertiary border border-border p-4 text-sm text-zinc-500">
              <p className="mb-2"><strong className="text-zinc-300">Timestamp Priority:</strong></p>
              <ol className="list-decimal list-inside space-y-1">
                <li>EXIF DateTimeOriginal (when photo was taken)</li>
                <li>EXIF DateTime (file modification)</li>
                <li>Device time (fallback)</li>
              </ol>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Vault Page
const Vault = () => {
  const [evidence, setEvidence] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTags, setSelectedTags] = useState([]);
  const [allTags, setAllTags] = useState([]);

  const fetchEvidence = useCallback(async () => {
    setLoading(true);
    try {
      let url = `${API}/evidence?limit=50`;
      if (selectedTags.length > 0) {
        url += `&tags=${selectedTags.join(',')}`;
      }
      
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setEvidence(data.items || []);
        setTotal(data.total || 0);
      }
    } catch (err) {
      console.error('Failed to fetch evidence:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedTags]);

  useEffect(() => {
    fetchEvidence();
  }, [fetchEvidence]);

  useEffect(() => {
    const fetchTags = async () => {
      try {
        const res = await fetch(`${API}/tags`);
        if (res.ok) setAllTags(await res.json());
      } catch (err) {
        console.error('Failed to fetch tags:', err);
      }
    };
    fetchTags();
  }, []);

  const filteredEvidence = evidence.filter(item => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      item.bates_number?.toLowerCase().includes(query) ||
      item.description?.toLowerCase().includes(query) ||
      item.tags?.some(t => t.toLowerCase().includes(query))
    );
  });

  const toggleTag = (tag) => {
    setSelectedTags(prev => 
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  return (
    <div className="min-h-screen bg-background-primary pt-20 pb-10 px-4">
      <Navigation activeTab="vault" />
      
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="font-heading text-3xl font-bold uppercase tracking-wide text-white" data-testid="vault-title">
              Evidence Vault
            </h1>
            <p className="text-zinc-500">{total} items in vault</p>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="bg-background-secondary border border-border p-4 mb-6">
          <div className="flex gap-4 items-center mb-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Bates number, description, or tags..."
                className="w-full pl-10 h-12"
                data-testid="vault-search"
              />
            </div>
          </div>
          
          {/* Tag Filters */}
          <div className="flex flex-wrap gap-2">
            {allTags.slice(0, 12).map(t => (
              <button
                key={t.tag}
                onClick={() => toggleTag(t.tag)}
                className={`px-3 py-1 text-sm border transition-colors ${
                  selectedTags.includes(t.tag) 
                    ? 'border-accent-primary bg-accent-primary/20 text-white' 
                    : 'border-border text-zinc-400 hover:border-zinc-600'
                }`}
                data-testid={`filter-tag-${t.tag}`}
              >
                {t.tag}
              </button>
            ))}
            {selectedTags.length > 0 && (
              <button 
                onClick={() => setSelectedTags([])}
                className="px-3 py-1 text-sm text-accent-primary hover:underline"
                data-testid="clear-filters"
              >
                Clear all
              </button>
            )}
          </div>
        </div>

        {/* Evidence Grid */}
        {loading ? (
          <div className="text-center py-20">
            <p className="text-zinc-500">Loading evidence...</p>
          </div>
        ) : filteredEvidence.length === 0 ? (
          <div className="text-center py-20 bg-background-secondary border border-border">
            <FolderOpen className="w-16 h-16 text-zinc-700 mx-auto mb-4" />
            <p className="text-zinc-500">No evidence found</p>
            <Link to="/capture" className="btn-primary mt-4 inline-block" data-testid="vault-empty-capture">
              Capture Evidence
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-px bg-border" data-testid="evidence-grid">
            {filteredEvidence.map(item => (
              <Link
                key={item._id}
                to={`/evidence/${item._id}`}
                className="evidence-card bg-background-secondary p-0 group"
                data-testid={`evidence-card-${item.bates_number}`}
              >
                <div className="aspect-square bg-background-tertiary relative overflow-hidden">
                  {item.type === 'photo' || item.type === 'screenshot' ? (
                    <div className="absolute inset-0 bg-zinc-800 flex items-center justify-center">
                      <span className="text-zinc-600 text-xs">Image</span>
                    </div>
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <FileText className="w-12 h-12 text-zinc-700" />
                    </div>
                  )}
                  
                  {/* Bates stamp overlay */}
                  <div className="absolute top-2 right-2 bates-stamp text-xs">
                    {item.bates_number}
                  </div>
                </div>
                
                <div className="p-3">
                  <p className="text-sm text-white truncate mb-2">
                    {item.description?.slice(0, 50) || 'No description'}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-zinc-500">
                    <Calendar className="w-3 h-3" />
                    <span className="font-mono">{item.timestamp?.slice(0, 10)}</span>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {item.tags?.slice(0, 3).map(tag => (
                      <span key={tag} className="px-1.5 py-0.5 bg-background-tertiary text-xs text-zinc-400">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// Evidence Detail Page
const EvidenceDetail = () => {
  const { id } = useParams();
  const [evidence, setEvidence] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchEvidence = async () => {
      try {
        const res = await fetch(`${API}/evidence/${id}`);
        if (res.ok) {
          setEvidence(await res.json());
        } else {
          navigate('/vault');
        }
      } catch (err) {
        console.error('Failed to fetch evidence:', err);
        navigate('/vault');
      } finally {
        setLoading(false);
      }
    };
    fetchEvidence();
  }, [id, navigate]);

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this evidence?')) return;
    
    try {
      const res = await fetch(`${API}/evidence/${id}`, { method: 'DELETE' });
      if (res.ok) {
        navigate('/vault');
      }
    } catch (err) {
      alert('Failed to delete: ' + err.message);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background-primary pt-20 flex items-center justify-center">
        <Navigation activeTab="vault" />
        <p className="text-zinc-500">Loading...</p>
      </div>
    );
  }

  if (!evidence) return null;

  return (
    <div className="min-h-screen bg-background-primary pt-20 pb-10 px-4">
      <Navigation activeTab="vault" />
      
      <div className="max-w-4xl mx-auto">
        {/* Back button */}
        <button 
          onClick={() => navigate('/vault')} 
          className="flex items-center gap-2 text-zinc-400 hover:text-white mb-6"
          data-testid="back-to-vault"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Vault
        </button>

        {/* Header */}
        <div className="bg-background-secondary border border-border mb-6">
          <div className="p-6 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="bates-stamp text-lg">{evidence.bates_number}</div>
              <span className="px-2 py-1 bg-background-tertiary text-xs text-zinc-400 uppercase">
                {evidence.type}
              </span>
            </div>
            <button 
              onClick={handleDelete} 
              className="p-2 text-zinc-500 hover:text-accent-primary transition-colors"
              data-testid="delete-evidence"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>

          {/* Image Preview */}
          {evidence.file_data && (evidence.type === 'photo' || evidence.type === 'screenshot') && (
            <div className="p-4 border-b border-border">
              <img 
                src={evidence.file_data} 
                alt={evidence.bates_number} 
                className="max-h-96 mx-auto"
                data-testid="evidence-image"
              />
            </div>
          )}

          {/* Details */}
          <div className="p-6 space-y-6">
            {/* Description */}
            <div>
              <h3 className="text-sm text-zinc-500 uppercase tracking-wider mb-2">Description</h3>
              <p className="text-white" data-testid="evidence-description">
                {evidence.description || 'No description'}
              </p>
            </div>

            {/* Timestamp */}
            <div className="flex items-center gap-3">
              <Calendar className="w-5 h-5 text-zinc-500" />
              <div>
                <p className="text-sm text-zinc-500">Timestamp</p>
                <p className="font-mono text-white" data-testid="evidence-timestamp">
                  {evidence.timestamp}
                </p>
              </div>
            </div>

            {/* Location */}
            {evidence.location && (
              <div className="flex items-center gap-3">
                <MapPin className="w-5 h-5 text-blue-400" />
                <div>
                  <p className="text-sm text-zinc-500">Location {evidence.location.source === 'exif' && <span className="text-blue-400">(EXIF)</span>}</p>
                  <a 
                    href={evidence.location.map_url || `https://www.google.com/maps/@${evidence.location.lat},${evidence.location.lng},15z`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-blue-400 hover:text-blue-300 text-sm"
                    data-testid="evidence-location-link"
                  >
                    {evidence.location.lat?.toFixed(6)}, {evidence.location.lng?.toFixed(6)} ↗
                  </a>
                </div>
              </div>
            )}

            {/* Tags */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Tag className="w-5 h-5 text-zinc-500" />
                <p className="text-sm text-zinc-500">Tags</p>
              </div>
              <div className="flex flex-wrap gap-2" data-testid="evidence-tags">
                {evidence.tags?.map(tag => (
                  <span key={tag} className="px-3 py-1 bg-background-tertiary border border-border text-sm text-zinc-300">
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Chain of Custody */}
            {evidence.chain_of_custody && evidence.chain_of_custody.length > 0 && (
              <div>
                <h3 className="text-sm text-zinc-500 uppercase tracking-wider mb-3">Chain of Custody</h3>
                <div className="space-y-2" data-testid="chain-of-custody">
                  {evidence.chain_of_custody.map((entry, idx) => (
                    <div key={idx} className="flex items-start gap-4 p-3 bg-background-tertiary">
                      <Clock className="w-4 h-4 text-zinc-500 mt-1" />
                      <div className="flex-1">
                        <p className="text-sm text-white">{entry.action}</p>
                        <p className="text-xs text-zinc-500 font-mono">{entry.timestamp?.slice(0, 19)}</p>
                        {entry.location && (
                          <p className="text-xs text-blue-400 font-mono mt-1">
                            Location: {entry.location}
                          </p>
                        )}
                      </div>
                      <p className="text-xs text-zinc-600 font-mono">Hash: {entry.file_hash}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Export Page
const Export = () => {
  const [tags, setTags] = useState([]);
  const [selectedTags, setSelectedTags] = useState([]);
  const [exporting, setExporting] = useState(false);
  const [stats, setStats] = useState({ total_evidence: 0 });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [tagsRes, statsRes] = await Promise.all([
          fetch(`${API}/tags`),
          fetch(`${API}/stats`)
        ]);
        if (tagsRes.ok) setTags(await tagsRes.json());
        if (statsRes.ok) setStats(await statsRes.json());
      } catch (err) {
        console.error('Failed to fetch data:', err);
      }
    };
    fetchData();
  }, []);

  const handleExport = async (format) => {
    setExporting(true);
    try {
      const res = await fetch(`${API}/export/${format}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tags: selectedTags.length > 0 ? selectedTags : undefined })
      });
      
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ArasLaw_Evidence.${format}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
      } else {
        throw new Error('Export failed');
      }
    } catch (err) {
      alert('Export error: ' + err.message);
    } finally {
      setExporting(false);
    }
  };

  const toggleTag = (tag) => {
    setSelectedTags(prev => 
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  return (
    <div className="min-h-screen bg-background-primary pt-20 pb-10 px-4">
      <Navigation activeTab="export" />
      
      <div className="max-w-3xl mx-auto">
        <h1 className="font-heading text-3xl font-bold uppercase tracking-wide mb-2 text-white" data-testid="export-title">
          Export Evidence
        </h1>
        <p className="text-zinc-500 mb-8">Generate court-ready binders and discovery exports</p>

        {/* Stats */}
        <div className="bg-background-secondary border border-border p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-zinc-500 text-sm uppercase">Evidence to Export</p>
              <p className="font-mono text-3xl font-bold text-white" data-testid="export-count">
                {selectedTags.length > 0 ? 'Filtered' : stats.total_evidence}
              </p>
            </div>
            <FileText className="w-12 h-12 text-zinc-700" />
          </div>
        </div>

        {/* Tag Filter */}
        <div className="bg-background-secondary border border-border p-6 mb-6">
          <h3 className="font-heading text-lg font-bold uppercase mb-4">Filter by Tags</h3>
          <div className="flex flex-wrap gap-2">
            {tags.map(t => (
              <button
                key={t.tag}
                onClick={() => toggleTag(t.tag)}
                className={`px-3 py-1 text-sm border transition-colors ${
                  selectedTags.includes(t.tag) 
                    ? 'border-accent-primary bg-accent-primary/20 text-white' 
                    : 'border-border text-zinc-400 hover:border-zinc-600'
                }`}
                data-testid={`export-tag-${t.tag}`}
              >
                {t.tag} ({t.count})
              </button>
            ))}
          </div>
          {selectedTags.length > 0 && (
            <button 
              onClick={() => setSelectedTags([])}
              className="mt-4 text-sm text-accent-primary hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>

        {/* Export Options */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            onClick={() => handleExport('pdf')}
            disabled={exporting || stats.total_evidence === 0}
            className="bg-accent-primary hover:bg-accent-primary-hover disabled:opacity-50 p-6 text-left transition-colors"
            data-testid="export-pdf-btn"
          >
            <FileText className="w-8 h-8 text-white mb-4" />
            <h3 className="font-heading text-xl font-bold uppercase text-white">PDF Binder</h3>
            <p className="text-sm text-red-200 mt-2">Court-ready with Bates stamps</p>
          </button>

          <button
            onClick={() => handleExport('csv')}
            disabled={exporting || stats.total_evidence === 0}
            className="bg-background-tertiary hover:bg-zinc-800 border border-border disabled:opacity-50 p-6 text-left transition-colors"
            data-testid="export-csv-btn"
          >
            <Download className="w-8 h-8 text-zinc-400 mb-4" />
            <h3 className="font-heading text-xl font-bold uppercase text-white">CSV Discovery</h3>
            <p className="text-sm text-zinc-500 mt-2">Spreadsheet format for discovery</p>
          </button>
        </div>

        {exporting && (
          <div className="mt-6 p-4 bg-background-secondary border border-border text-center">
            <p className="text-zinc-400">Generating export...</p>
          </div>
        )}

        {/* Court Analysis */}
        <div className="mt-8 bg-background-secondary border border-border p-6">
          <h3 className="font-heading text-lg font-bold uppercase mb-4">Court Risk Analysis</h3>
          <p className="text-zinc-500 text-sm mb-4">
            Analyze your evidence vault for court-relevant patterns including alienation, threats, and custody blocks.
          </p>
          <button 
            className="btn-secondary"
            onClick={async () => {
              try {
                const res = await fetch(`${API}/analyze/court`, { method: 'POST' });
                if (res.ok) {
                  const data = await res.json();
                  alert(`Analysis Complete!\n\nViolation Heat: ${data.summary.violation_heat}\nAlienation Hits: ${data.patterns.alienation_hits}\nThreat Hits: ${data.patterns.threat_hits}\nCustody Blocks: ${data.patterns.custody_blocks}`);
                }
              } catch (err) {
                alert('Analysis failed: ' + err.message);
              }
            }}
            data-testid="analyze-court-btn"
          >
            <AlertTriangle className="w-4 h-4 inline mr-2" />
            Run Analysis
          </button>
        </div>
      </div>
    </div>
  );
};

// Settings Page
const SettingsPage = () => {
  const [batesPrefix, setBatesPrefix] = useState('SB');
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    localStorage.setItem('batesPrefix', batesPrefix);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="min-h-screen bg-background-primary pt-20 pb-10 px-4">
      <Navigation activeTab="settings" />
      
      <div className="max-w-2xl mx-auto">
        <h1 className="font-heading text-3xl font-bold uppercase tracking-wide mb-8 text-white" data-testid="settings-title">
          Settings
        </h1>

        <div className="bg-background-secondary border border-border p-6 mb-6">
          <h3 className="font-heading text-lg font-bold uppercase mb-4">Bates Prefix</h3>
          <p className="text-zinc-500 text-sm mb-4">
            Customize the prefix for your Bates numbers (e.g., SB-0001, LB-0001)
          </p>
          <div className="flex gap-4">
            <input
              type="text"
              value={batesPrefix}
              onChange={(e) => setBatesPrefix(e.target.value.toUpperCase())}
              maxLength={4}
              className="w-32 text-center font-mono text-xl"
              data-testid="bates-prefix-input"
            />
            <button onClick={handleSave} className="btn-primary" data-testid="save-settings">
              {saved ? 'Saved!' : 'Save'}
            </button>
          </div>
        </div>

        <div className="bg-background-secondary border border-border p-6">
          <h3 className="font-heading text-lg font-bold uppercase mb-4">About Ara's Law</h3>
          <p className="text-zinc-400 mb-4">
            A court-proof evidence vault designed for custody cases, pro se litigants, and law firms.
          </p>
          <p className="text-zinc-500 text-sm">
            <strong className="text-accent-primary">"Receipts in. Proof out."</strong>
          </p>
          <p className="text-zinc-600 text-xs mt-4">Version 2.0.0</p>
        </div>
      </div>
    </div>
  );
};

// Main App
function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/capture" element={<Capture />} />
        <Route path="/vault" element={<Vault />} />
        <Route path="/evidence/:id" element={<EvidenceDetail />} />
        <Route path="/export" element={<Export />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
