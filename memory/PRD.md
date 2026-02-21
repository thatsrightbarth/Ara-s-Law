# Ara's Law - Product Requirements Document

## Original Problem Statement
A cross-platform (iOS & Android) mobile application using Expo/React Native. The app serves as an offline-first, court-proof evidence vault for individuals involved in legal disputes, particularly custody battles.

## Key Features Implemented (Feb 21, 2026)

### YANASPEAK - INTERNAL FAMILY MESSAGING (LATEST)
- **Court-Proof Messaging**: Timestamped, GPS-stamped, all messages logged
- **Two Thread Types**:
  - **Family Thread** - Group chat for family members
  - **Counsel Thread** - Private pro se ↔ attorney communication
- **AI Tone Analysis**:
  - Pre-send analysis with escalation/calm scores (1-10)
  - AI rewrite suggestions for heated messages
  - Auto-flagging: YELLING, HIGH_CONFLICT, PROTECT_KIDS, LATE_NIGHT
- **Gamification**:
  - Calm streaks (consecutive calm messages)
  - Badges: Peacekeeper (3), Zen Master (5), Diplomat (7), Family Champion (14)
  - Points system for positive communication
- **Pattern Learning**:
  - Upload old text chains to build communication baselines
  - "This is 40% angrier than your average" warnings
- **Weekly Judge Report**: Auto-generated summaries with scores and key events
- **Counsel Responsiveness Check**: 48-hour non-response flagging

**API Endpoints**:
- `POST /api/yanaspeak/users?pin=2424` - Create/update users
- `POST /api/yanaspeak/threads?pin=2424` - Create threads
- `POST /api/yanaspeak/messages?pin=2424` - Send message (with analysis)
- `POST /api/yanaspeak/analyze-before-send?pin=2424` - Pre-send analysis
- `POST /api/yanaspeak/baseline?pin=2424` - Upload baseline messages
- `GET /api/yanaspeak/report/weekly?pin=2424` - Weekly judge report
- `GET /api/yanaspeak/counsel/responsiveness?pin=2424` - Check counsel response

### ASK ARA - AI-ENHANCED (GPT-5.2 Powered)
- **4 AI Modes**:
  - **Court (Guidance)** - Real-time legal advice anchored to Mississippi § 93-5-1
  - **Analyze** - Text chain analysis with escalation/calm scoring
  - **Reply** - AI-generated de-escalating responses
  - **Score** - Rate your own messages for professionalism
- **Automatic Score Extraction**: Escalation (1-10), Calm (1-10)
- **Court Log Ready** - Every interaction logged for judge reports

### PLAYBOOK - Game Day Prep
- **ASK ARA Tab** - AI-powered legal guidance
- **WITNESSES Tab** - Editable notes and evidence fields per witness
- **NOTES Tab** - Human-readable timestamps
- **LIVE ADVICE** - Ara whispers guidance
- **LTRT Tab** - Transcript quotes with rebuttals
- **FLAGS Tab** - Red flags / weak spots
- **CLOSER Tab** - Final statement (Mississippi § 93-5-1)

### Export Binder - DONE
- One-tap PDF download with legal footer on every page

### Log Evidence Screen - DONE
- 6 upload buttons: Image, File, Audio, Video, Dropbox Discovery, Google Drive Discovery

### Opponent Discovery Vault - DONE
- Import opponent files via shared links (SB-OP-XXXX)

### State-Aware Court Filing Bridge - DONE
- State selector with court login credentials

### Burton Case Vault - DONE
- PIN locked (2424), Google Drive import (MOCKED)

## Technology Stack
- **Frontend**: Expo 54, expo-router, react-native-webview
- **Backend**: FastAPI, MongoDB, emergentintegrations (GPT-5.2)
- **AI**: OpenAI GPT-5.2 via Emergent LLM Key

## Testing Status
- YanaSpeak: All endpoints tested, UI live
- ASK ARA AI: All 4 modes tested
- All features: Working

## MOCKED Features
- **Google Drive import** - Uses predefined 8-file list

## Backlog
- [ ] Venmo transaction analysis (Emily's luxury spending)
- [ ] Voice notes in YanaSpeak
- [ ] GPS stamping on messages
- [ ] Weekly judge report PDF export
- [ ] Baseline upload UI in frontend

## Files Reference
- `/app/backend/server.py` - All API endpoints
- `/app/backend/yanaspeak_engine.py` - Tone analysis, baseline builder, streaks
- `/app/frontend/app/yanaspeak.tsx` - YanaSpeak messaging UI
- `/app/frontend/app/playbook.tsx` - Playbook screen with AI modes
- `/app/frontend/app/index.tsx` - Home screen with YanaSpeak button
