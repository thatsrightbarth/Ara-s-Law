# Ara's Law - Product Requirements Document

## Original Problem Statement
A cross-platform (iOS & Android) mobile application using Expo/React Native. The app serves as an offline-first, court-proof evidence vault for individuals involved in legal disputes, particularly custody battles.

## Core Rules
1. Every fact comes from the user
2. Never invent
3. Bates-stamp: SB-0001 -> auto
4. Tags: only names, times, events. No feelings.
5. Offline-first. Encrypt everything.
6. Voice wake: "Hey Ara"

## Key Features Implemented (Feb 13, 2026)

### Export Binder (DONE)
- One-tap "EXPORT BINDER" button
- Works same on phone and desktop
- Legal footer on EVERY PDF page with date in words, device info, respondent name, state code
- Settings modal for respondent name & state (saved once)

### Log Evidence Screen (DONE)
- 6 upload buttons: Image, File, Audio, Video, Dropbox Discovery, Google Drive Discovery
- No camera, no permissions
- Discovery modal with link paste + password field

### Opponent Discovery Vault (DONE)
- Import opponent's files via shared links
- SB-OP-XXXX Bates numbering
- ALR scan against your vault - flags contradictions
- Tags: lie, claim, financial, custody, threat
- User annotations, voice read-aloud
- "Send to Court" button

### State-Aware Court Filing Bridge (DONE)
- State selector (dropdown, default Mississippi)
- Configured court portals: MS, TX, CA, FL, GA, LA, NY, OH
- Court login credentials (encrypted, local-only, per-state via expo-secure-store)
- Case number & motion title inputs
- FILE TO COURT button opens WebView to state eFiling portal
- Auto-fills: case number, motion title "Respondent's Rebuttal", filing type "Response/Rebuttal"
- Attaches latest binder PDF
- Scrapes NEF receipt -> saves as SB-CF-XXXX
- Manual fallback: "Open in Browser"

## State Court Portal Configuration
| State | Portal | URL |
|-------|--------|-----|
| Mississippi | Mississippi Electronic Courts | courts.ms.gov/mec |
| Texas | eFileTexas | efiletexas.gov |
| California | Odyssey eFile CA | odysseyefile.ca.gov |
| Florida | My Florida Court Access | myfloridacourtaccess.com |
| Georgia | Georgia eFileGA | efilega.com |
| Louisiana | Louisiana eFiling | laefiling.org |
| New York | NYSCEF | iapps.courts.state.ny.us/nyscef |
| Ohio | Ohio Courts eFiling | efiling.ohiocourts.gov |

## API Endpoints
- `POST /api/evidence` - Create evidence (supports SB-CF prefix for court filings)
- `POST /api/export/pdf` - PDF binder export
- `POST /api/discovery/import` - Dropbox/Google Drive import
- `POST /api/opponent-discovery/import` - Opponent discovery import
- `GET /api/opponent-discovery` - List opponent evidence
- `POST /api/opponent-discovery/{id}/annotate` - Add annotations

## Technology Stack
- **Frontend**: Expo, expo-router, react-native-webview, expo-secure-store, expo-document-picker, expo-speech
- **Backend**: FastAPI, MongoDB, aiohttp, reportlab

## Backlog (Priority Order)

### P0 - Critical
- [ ] Voice transcription with pocketsphinx

### P1 - High
- [ ] Hearing-Transcript Import (PDF OCR)
- [ ] Side-by-side comparison
- [ ] Smart search
- [ ] Auto-flag "Missing evidence"

### P2 - Medium
- [ ] Family Court Playbook
- [ ] Pro Se Court Coach Mode

## Testing Status
- All features: 100% pass rate
- Test reports: iteration_3.json, iteration_4.json, iteration_5.json

## Files Reference
- `/app/frontend/app/log-evidence.tsx` - Log Evidence screen
- `/app/frontend/app/opponent-discovery.tsx` - Opponent Discovery Vault
- `/app/frontend/app/court-filing.tsx` - Court Filing Bridge
- `/app/frontend/app/export.tsx` - Export Binder
- `/app/backend/server.py` - All API endpoints
