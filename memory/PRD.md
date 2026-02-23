# Ara's Law - Evidence Management App

## Original Problem Statement
Build an Expo React Native mobile app named "Ara's Law" - a secure evidence management tool for legal cases. The app should:
- Import evidence (images, PDFs) from public Google Drive/Dropbox links
- Perform OCR to extract text from evidence files
- Automatically anonymize names (replace full names with initials)
- Scan text for predefined patterns related to conflict and abuse
- Score incidents on a 1-10 scale
- Allow voice-first tagging of speaker and details
- Store evidence in a local encrypted vault ("Vault 2424")
- Generate visual PDF reports with thumbnails and highlighted keywords

## Current Architecture
```
/app/
├── ARAS_Law/
│   ├── backend/
│   │   ├── server.py             # FastAPI server (not in use)
│   │   ├── pattern_engine.py     # Text analysis and scoring
│   │   ├── visual_report.py      # Individual incident PDF generation
│   │   ├── batch_scan.py         # Vault-wide overview reports
│   │   ├── drive_processor.py    # GDrive folder processing
│   │   ├── batch_large_folder.py # Large folder batch processor (new)
│   │   └── batch_generator.py    # Test data generator
│   ├── frontend/
│   │   └── app/
│   │       ├── drive-upload.tsx  # Main UI
│   │       ├── VoicePrompt.tsx   # STUB
│   │       └── vault-unlock.tsx  # Vault access
│   └── vault/SB-2424/            # Evidence storage
│       ├── Incidents/            # Evidence files
│       ├── metadata/             # JSON metadata
│       ├── reports/              # Generated PDFs (56 total)
│       ├── logs/                 # Voice logs
│       ├── batch_summary.json    # Batch processing results
│       └── trends.json           # Pattern trends
└── backend/
    └── server.py                 # Main FastAPI server (ACTIVE)
```

## What's Implemented

### Backend (Completed)
- ✅ Full OCR pipeline with Tesseract
- ✅ HEIC to PNG conversion with pillow-heif
- ✅ Pattern detection engine (escalation, alienation, late-night patterns)
- ✅ Incident scoring (1-10 scale)
- ✅ Name anonymization (EB, SB, WS, KG)
- ✅ Visual PDF report generation with thumbnails
- ✅ Vault overview PDF generation
- ✅ Google Drive folder download (individual file approach)
- ✅ Large folder batch processing (50+ files)
- ✅ API endpoints for all vault operations
- ✅ Voice tag update API (`/api/vault/update-tags/{id}`)
- ✅ Rebuttal notes API (`/api/vault/add-rebuttal/{id}`)

### Frontend Voice Features (Completed - Feb 23, 2026)
- ✅ Voice-first tagging flow using expo-speech + expo-speech-recognition
- ✅ "Who said this?" → listens for EB/SB
- ✅ "What time?" → parses spoken time (9:25 AM, around noon, etc.)
- ✅ "What day?" → recognizes day of week
- ✅ Pattern confirmation step
- ✅ Voice commands: "open report", "search escalation", "add rebuttal", "lock vault"
- ✅ Silence fallback (5 sec → repeat slower)
- ✅ Rebuttal note capture via voice
- ✅ Demo mode button for SB-0011
- ✅ Auto-save drafts
- ✅ Quiet mode toggle

### Data Processed (as of Feb 23, 2026)
- **56 PDF reports** generated
- **40 files** from Burton discovery folder processed
- **6 escalation markers** detected
- **7 late-night instances** flagged
- **9 files** failed due to Google Drive rate limits (can retry later)

### API Endpoints
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/vault/list-reports` | GET | List all available PDF reports |
| `/api/vault/report/{bates_number}` | GET | Download individual report PDF |
| `/api/vault/overview-report` | GET | Download vault overview PDF |
| `/api/vault/batch-summary` | GET | Get batch processing summary |
| `/api/vault/batch-trends` | GET | Get pattern trends JSON |
| `/api/vault/metadata/{incident_id}` | GET | Get incident metadata |
| `/api/vault/voice-log/{incident_id}` | GET | Get voice log transcript |
| `/api/vault/update-tags/{incident_id}` | POST | Update incident tags |
| `/api/vault/backup` | POST | Download vault backup ZIP |
| `/api/drive/process-folder` | POST | Process a Google Drive folder |

## Pending Tasks

### P0 - High Priority
- [ ] Voice-first interaction (VoicePrompt.tsx)
  - Integrate expo-speech for spoken prompts
  - Integrate expo-speech-recognition for voice input
  - Wire up to backend for tag updates

### P1 - Medium Priority  
- [ ] Fix frontend PDF preview (expo-file-system + expo-sharing)
- [ ] Process 9 failed files (retry when rate limits clear)
- [ ] Polish features: auto-save drafts, quiet mode, backup reminders

### P2 - Low Priority
- [ ] Consolidate dual backend architecture
- [ ] Advanced voice commands (search, lock vault)
- [ ] Real-time processing progress UI

## Known Issues
1. **Google Drive rate limiting** - 9 files couldn't download due to access limits
2. **Frontend PDF preview** - Shows logo instead of actual PDF (workaround: direct link)
3. **Dual backend** - Code split between /app/backend and /app/ARAS_Law/backend

## Test Credentials
- Vault unlock code: `2424`
- Burton discovery folder: `https://drive.google.com/drive/folders/13dT8CYTVU9t5pS8BCULCQAbBX1i1wWg5`

## Key Dependencies
- Python: pytesseract, pillow-heif, pymupdf, reportlab, gdown, pycryptodome
- System: tesseract-ocr
- Frontend: expo, expo-speech, expo-speech-recognition
