# Ara's Law - Product Requirements Document

## Original Problem Statement
Build a mobile-first evidence management system for family law cases. The app should:
1. Import evidence from public Google Drive/Dropbox links (HEIC, PNG, PDF)
2. Perform OCR and extract text, dialogue, quotes, timestamps
3. Anonymize names (Emily Burton → EB, Scott Burton → SB)
4. Detect patterns and score incidents (1-10 scale)
5. Voice-first interaction for tagging and confirmation
6. Secure vault storage with AES-256 encryption (Vault 2424)
7. Generate visual PDF reports with keyword highlighting
8. Batch analysis for vault-wide pattern trends

## What's Been Implemented ✅

### Backend (Python/FastAPI)
- **Drive Processor** (`/app/ARAS_Law/backend/drive_processor.py`)
  - Downloads files from public Google Drive folders via gdown
  - Converts HEIC to PNG using pillow-heif
  - OCR text extraction via Tesseract
  - Name anonymization (Emily Burton → EB, etc.)
  - Pattern detection and scoring

- **Pattern Engine** (`/app/ARAS_Law/backend/pattern_engine.py`)
  - 300+ keywords for escalation, alienation, job attacks, compliance
  - Time/day pattern detection (late-night, Sunday pattern)
  - Kid reference tracking
  - GAL alert generation
  - Incident scoring (1-10 scale)

- **Visual Report Generator** (`/app/ARAS_Law/backend/visual_report.py`)
  - PDF generation with timeline thumbnails
  - Colored banners for flagged keywords (red=escalation, yellow=kid, blue=time)
  - Neutral summary generation

- **Batch Scanner** (`/app/ARAS_Law/backend/batch_scan.py`)
  - Vault-wide pattern analysis
  - Cross-incident trend detection
  - Vault overview PDF generation

### Frontend (React Native/Expo) - VOICE-ENABLED ✅
- **Voice-Enabled Drive Upload** (`/app/ARAS_Law/frontend/app/drive-upload.tsx`)
  - expo-speech: Ara speaks prompts to user
  - expo-speech-recognition: Parses voice answers (EB, 9:25 AM, Monday)
  - 5-second silence fallback with slower repeat
  - Auto-save drafts via AsyncStorage
  - Quiet Mode toggle (text-only prompts)
  - Manual input fallback buttons
  - Voice log display in real-time

### API Endpoints
- `POST /api/drive/process-folder` - Full pipeline processing
- `GET /api/vault/voice-log/{incident_id}` - Get voice log
- `GET /api/vault/metadata/{incident_id}` - Get incident metadata
- `GET /api/vault/batch-trends` - Get batch analysis results
- `POST /api/vault/update-tags/{incident_id}` - Update tags after voice confirmation
- `POST /api/vault/backup` - Create encrypted vault backup ZIP
- `GET /api/vault/report/{incident_id}` - **Download visual PDF report** (8.5MB with thumbnails)
- `GET /api/vault/overview-report` - Download vault overview PDF

### Vault Structure
```
/app/ARAS_Law/vault/SB-2424/
├── Incidents/EBSB-Text-Comm/SB-0006/  # Evidence files (PNG)
├── metadata/                          # Encrypted JSON metadata
├── reports/                           # Generated PDFs
│   ├── SB-0006_visual_report.pdf     # 8.1MB with thumbnails
│   └── vault_overview.pdf            # Batch analysis
└── logs/                              # Voice logs
    └── SB-0006_voice_log.txt         # Timestamped 04:10 PM EST
```

## Testing Results
Processed real Google Drive folder with 5 HEIC screenshots from Feb 23 2026:
- **Files**: IMG_3011.HEIC through IMG_3016.HEIC
- **OCR**: Extracted 1,009 characters total
- **Patterns Detected**:
  - "leave me alone": 3x
  - "creepy": 2x  
  - "delusional": 1x
  - "mental health": 1x
  - "stop texting": 1x
- **Score**: 8.6/10 (clean with escalation markers)
- **Bates Numbers**: SB-0006 through SB-0010

## Voice Flow (04:10 PM EST)
```
[ARA]: New texts—who said "leave me alone"?
[USER]: EB
[ARA]: Tagged speaker as EB. What time?
[USER]: Nine twenty-five AM
[ARA]: Got it. 09:25 AM. What day?
[USER]: Monday
[ARA]: Confirmed. Monday morning escalation from EB.
[ARA]: Saving to vault... PDF generated with blue highlights on '09:25 AM'.
[ARA]: Anything else? Lock vault?
```

## Polish Features ✅
- **Auto-Save Drafts**: Via AsyncStorage, restored on app reopen
- **Quiet Mode**: Toggle to disable spoken prompts (text-only)
- **Backup ZIP**: POST /api/vault/backup creates encrypted archive
- **Voice Fallback**: 5-sec silence → repeat slower (up to 3x), then manual input

## Pending Tasks (P1)
- Test voice flow on actual device with microphone
- Implement voice search for incidents
- Add voice rebuttal notes
- Voice-based vault locking

## Architecture
- **Frontend**: Expo/React Native + expo-speech + expo-speech-recognition
- **Backend**: FastAPI on port 8001
- **Storage**: Local filesystem with AES-256 encryption
- **OCR**: Tesseract
- **Image Processing**: Pillow, pillow-heif

## Credentials
- Vault unlock code: `2424`
- Test Drive folder: https://drive.google.com/drive/folders/1kdMgEJPOXTQTw7zbaMne-_qGJaBmiqaY
