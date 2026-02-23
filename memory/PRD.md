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

### API Endpoints
- `POST /api/drive/process-folder` - Full pipeline processing
- `GET /api/vault/voice-log/{incident_id}` - Get voice log
- `GET /api/vault/metadata/{incident_id}` - Get incident metadata
- `GET /api/vault/batch-trends` - Get batch analysis results

### Vault Structure
```
/app/ARAS_Law/vault/SB-2424/
├── Incidents/EBSB-Text-Comm/SB-0006/  # Evidence files
├── metadata/                          # Encrypted JSON metadata
├── reports/                           # Generated PDFs
└── logs/                              # Voice logs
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

## Pending Tasks (P1)

### Voice Flow Integration
- Connect `VoicePrompt.tsx` to backend for live tagging
- Implement `expo-speech` for spoken prompts
- Implement `expo-speech-recognition` for voice commands

### Polish Features
- Auto-save drafts during voice tagging
- Quiet Mode toggle
- Daily backup reminder
- Voice search, rebuttal notes, vault locking

## Architecture
- **Frontend**: Expo/React Native (mobile app)
- **Backend**: FastAPI on port 8001
- **Storage**: Local filesystem with AES-256 encryption
- **OCR**: Tesseract
- **Image Processing**: Pillow, pillow-heif

## Credentials
- Vault unlock code: `2424`
- Test Drive folder: https://drive.google.com/drive/folders/1kdMgEJPOXTQTw7zbaMne-_qGJaBmiqaY
