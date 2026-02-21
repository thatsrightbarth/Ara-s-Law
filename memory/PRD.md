# Ara's Law - Product Requirements Document

## Original Problem Statement
A cross-platform (iOS & Android) mobile application using Expo/React Native. The app serves as an offline-first, court-proof evidence vault for individuals involved in legal disputes, particularly custody battles.

## Key Features Implemented (Feb 19, 2026)

### ASK ARA - AI-ENHANCED (LATEST - GPT-5.2 Powered)
- **4 AI Modes**:
  - **Court (Guidance)** - Real-time legal advice anchored to Mississippi § 93-5-1
  - **Analyze** - Text chain analysis with escalation/calm scoring
  - **Reply** - AI-generated de-escalating responses
  - **Score** - Rate your own messages for professionalism
- **Automatic Score Extraction**:
  - Escalation Score (1-10) - Detects toxic words, personal attacks
  - Calm Score (1-10) - Rates de-escalation and boundary-setting
- **Court Log Ready** - Every interaction logged for judge reports
- **Quick Response Buttons** - Pre-loaded common scenarios
- **API Endpoints**:
  - `POST /api/playbook/ask-ara-ai?pin=2424` - AI-enhanced guidance
  - `POST /api/playbook/analyze-chain?pin=2424` - Bulk text chain analysis
  - `GET /api/playbook/ara-logs?pin=2424` - Interaction history

### PLAYBOOK - Game Day Prep
- **ASK ARA Tab** - AI-powered legal guidance (see above)
- **WITNESSES Tab** - Editable notes and evidence fields per witness
  - Real-time save on every keystroke
  - Clean interface: Name / Notes / Evidence
- **NOTES Tab** - Human-readable timestamps
  - Format: "8:17 AM – Kids cried when I left."
  - Optional "For Judge" marker: "8:17 AM – For Judge – ..."
- **LIVE ADVICE** - Ara whispers guidance
  - Detects fear, anger, questions in notes
  - Calm, instant, low-key responses
- **LTRT Tab** - Transcript quotes with rebuttals
- **FLAGS Tab** - Red flags / weak spots
- **CLOSER Tab** - Final statement (Mississippi § 93-5-1)

### Export Binder - DONE
- One-tap PDF download with legal footer on every page
- Date in words, device info, perjury stamp

### Log Evidence Screen - DONE
- 6 upload buttons: Image, File, Audio, Video, Dropbox Discovery, Google Drive Discovery
- No camera, no permissions

### Opponent Discovery Vault - DONE
- Import opponent files via shared links (SB-OP-XXXX)
- ALR scan, contradiction flagging, user annotations
- Voice read-aloud, Send to Court

### State-Aware Court Filing Bridge - DONE
- State selector (MS, TX, CA, FL, GA, LA, NY, OH)
- Court login credentials (encrypted, local-only)
- WebView autofill for case number, motion title, filing type

### Burton Case Vault - DONE
- PIN locked (2424)
- Gold badge on home screen
- Google Drive import (MOCKED with 8 sample files)
- Smart filename tagging
- Heartbeat watermark (gold dot animation)
- "Build Binder" button - generates rebuttal PDF

### Smart Tag Engine - DONE
- Parses filenames for tags
- Ignores junk prefixes (try1, test, img)
- Extracts keywords: late, pickup, money, venmo, therapy, etc.
- Detects names: Emily, Scott, Katie, Grace, Burton
- Merges with OCR text tags

## API Endpoints

### ASK ARA AI Endpoints (NEW)
- `POST /api/playbook/ask-ara-ai?pin=2424` - AI-enhanced guidance (modes: guidance, analyze, reply, score)
- `POST /api/playbook/analyze-chain?pin=2424` - Bulk text chain analysis
- `GET /api/playbook/ara-logs?pin=2424` - Interaction history

### Playbook Endpoints
- `GET /api/playbook?pin=2424` - Get full playbook (quotes, flags, closer, witnesses, notes)
- `POST /api/playbook/ask-ara?pin=2424` - Pattern-based guidance (fallback)
- `POST /api/playbook/live-advice?pin=2424` - Get Ara's whispered guidance
- Witness CRUD endpoints
- Notes CRUD endpoints

### Existing Endpoints
- `POST /api/smart-tag` - Extract tags from filename
- `POST /api/burton-vault/verify-pin` - Verify PIN (2424)
- `POST /api/burton-vault/import-drive` - Import from Google Drive (MOCKED)
- `GET /api/burton-vault/evidence` - Get Burton vault files
- `POST /api/burton-vault/build-rebuttal-binder` - Generate rebuttal PDF

## Technology Stack
- **Frontend**: Expo 54, expo-router, react-native-webview, expo-secure-store
- **Backend**: FastAPI, MongoDB, emergentintegrations (GPT-5.2)
- **AI**: OpenAI GPT-5.2 via Emergent LLM Key

## Testing Status
- ASK ARA AI: Tested all 4 modes (guidance, analyze, reply, score)
- Score extraction: Working (Escalation/Calm scores)
- All features: Working

## MOCKED Features
- **Google Drive import** - Uses predefined 8-file list (would use Drive API in production)

## Backlog
- [ ] Venmo transaction analysis (Emily's luxury spending)
- [ ] YanaSpeak integration (shared family log)
- [ ] Weekly judge report generation
- [ ] Voice transcription (pocketsphinx)
- [ ] Hearing-Transcript Import (PDF OCR)
- [ ] Side-by-side comparison
- [ ] Smart search
- [ ] Auto-flag "Missing evidence"

## Files Reference
- `/app/backend/server.py` - All API endpoints including ASK ARA AI
- `/app/backend/playbook_engine.py` - LTRT quotes, red flags, closer
- `/app/frontend/app/playbook.tsx` - Playbook screen with AI modes
- `/app/frontend/app/burton-vault.tsx` - Burton Case Vault screen
- `/app/frontend/app/log-evidence.tsx` - Log Evidence screen
- `/app/frontend/app/court-filing.tsx` - Court Filing Bridge
- `/app/frontend/app/opponent-discovery.tsx` - Opponent Discovery Vault
