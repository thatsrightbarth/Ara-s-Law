# Ara's Law - Product Requirements Document

## Original Problem Statement
A cross-platform (iOS & Android) mobile application using Expo/React Native. The app serves as an offline-first, court-proof evidence vault for individuals involved in legal disputes, particularly custody battles.

## Key Features Implemented (Feb 21, 2026)

### VOICE NOTES (LATEST)
- **Gold mic button** in input area for recording
- **Auto-transcription** via OpenAI Whisper
- **Tone analysis**: calm/steady = ❤️ +2 bonus, tense/angry = red flag
- **Pre-send preview**: Shows transcript, calm score, AI suggestions
- **Context-aware**: Recognizes user's style (witty/serious/dry)
- **Kid-safety**: Auto-flags if kids mentioned in drama
- **GPS/timestamp**: Every voice note court-stamped
- **Voice bonus**: +2 points for calm voice notes

**API Endpoints**:
- `POST /api/yanaspeak/voice/transcribe?pin=2424` - Transcribe audio + analyze
- `POST /api/yanaspeak/voice/send?pin=2424` - Send voice message
- `POST /api/yanaspeak/style?pin=2424` - Set user communication style
- `GET /api/yanaspeak/style/{email}?pin=2424` - Get user style

### YANASPEAK - INTERNAL FAMILY MESSAGING
- **Court-Proof Messaging**: Timestamped, GPS-stamped, all messages logged
- **Two Thread Types**: Family Thread, Counsel Thread
- **AI Tone Analysis**: Pre-send analysis, escalation/calm scores
- **Gamification**: Calm streaks, badges, points
- **Pattern Learning**: Baseline from uploaded texts
- **Weekly Judge Report**: Auto-generated summaries
- **Warm UI Theme**: Soft beige, gold accents, therapist-office vibe

### ASK ARA - AI-ENHANCED (GPT-5.2)
- **4 AI Modes**: Court, Analyze, Reply, Score
- **Mississippi § 93-5-1** anchored guidance

### Other Features
- PLAYBOOK (6 tabs: ASK ARA, LTRT, WITNESSES, NOTES, FLAGS, CLOSER)
- Export Binder (PDF)
- Log Evidence Screen
- Opponent Discovery Vault
- Court Filing Bridge
- Burton Case Vault (PIN locked)

## Technology Stack
- **Frontend**: Expo 54, expo-router, expo-av (audio)
- **Backend**: FastAPI, MongoDB, emergentintegrations
- **AI**: OpenAI GPT-5.2, Whisper for transcription

## Files Reference
- `/app/backend/server.py` - All API endpoints
- `/app/backend/yanaspeak_engine.py` - Tone analysis engine
- `/app/frontend/app/yanaspeak.tsx` - Messaging UI
- `/app/frontend/components/VoiceRecorder.tsx` - Voice recording component
- `/app/frontend/styles/yanaspeak-theme.ts` - Warm theme colors

## Backlog
- [ ] Venmo transaction analysis
- [ ] GPS location capture on mobile
- [ ] Weekly judge report PDF export
- [ ] Push notifications for escalation
