# Ara's Law - Product Requirements Document

## Original Problem Statement
A cross-platform (iOS & Android) mobile application using Expo/React Native. The app serves as an offline-first, court-proof evidence vault for individuals involved in legal disputes, particularly custody battles.

## Key Features Implemented (Feb 13, 2026)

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
- Smart filename tagging (try1-late-pickup-emily.jpg -> custody, late, Emily)
- Heartbeat watermark (gold dot animation)
- "Build Binder" button - generates rebuttal PDF

### Smart Tag Engine - DONE
- Parses filenames for tags
- Ignores junk prefixes (try1, test, img)
- Extracts keywords: late, pickup, money, venmo, therapy, etc.
- Detects names: Emily, Scott, Katie, Grace, Burton
- Merges with OCR text tags

## API Endpoints
- `POST /api/smart-tag` - Extract tags from filename
- `POST /api/burton-vault/verify-pin` - Verify PIN (2424)
- `POST /api/burton-vault/import-drive` - Import from Google Drive (MOCKED)
- `GET /api/burton-vault/evidence` - Get Burton vault files
- `POST /api/burton-vault/build-rebuttal-binder` - Generate rebuttal PDF

## Technology Stack
- **Frontend**: Expo, expo-router, react-native-webview, expo-secure-store
- **Backend**: FastAPI, MongoDB, aiohttp, reportlab

## Testing Status
- All features: 100% pass rate (18/18 backend, all UI tests)
- Test report: /app/test_reports/iteration_6.json

## MOCKED Features
- **Google Drive import** - Uses predefined 8-file list (would use Drive API in production)

## Backlog
- [ ] Voice transcription (pocketsphinx)
- [ ] Hearing-Transcript Import (PDF OCR)
- [ ] Side-by-side comparison
- [ ] Smart search
- [ ] Auto-flag "Missing evidence"

## Files Reference
- `/app/backend/smart_tag_engine.py` - SmartTagEngine class
- `/app/frontend/app/burton-vault.tsx` - Burton Case Vault screen
- `/app/frontend/app/log-evidence.tsx` - Log Evidence screen
- `/app/frontend/app/court-filing.tsx` - Court Filing Bridge
- `/app/frontend/app/opponent-discovery.tsx` - Opponent Discovery Vault
