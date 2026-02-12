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

## Core Architecture
```
/app
├── backend/
│   ├── server.py          # FastAPI with evidence CRUD, auto-tagging, exports, transcript OCR, court doc vault
│   ├── auto_tag_engine.py # FACTUAL tag extraction (no emotions)
│   ├── truth_engine.py    # Pattern detection for legal analysis
│   ├── court_docs/        # Uploaded court documents (Burton v Burton PDF)
│   └── tests/             # Pytest test files
├── frontend/
│   ├── app/
│   │   ├── _layout.tsx    # YANAspeak branding (header, footer, modal)
│   │   ├── index.tsx      # Entry point
│   │   ├── onboarding.tsx # Bubble-based personality intake
│   │   ├── goals.tsx      # 8-step intake (includes divorce stage)
│   │   ├── vault.tsx      # Evidence grid view with ALR badges
│   │   ├── capture.tsx    # Evidence capture with transcript import button
│   │   ├── transcript-import.tsx # PDF transcript import flow
│   │   ├── court-vault.tsx # Court document vault (orders, subpoenas, etc.)
│   │   ├── lawyer-ready.tsx # Export options
│   │   └── evidence/[id].tsx # Evidence detail + MS Law Synopsis + Note section + CLAIM label
│   └── contexts/
│       └── UserContext.tsx  # Universal Spine for user adaptation
└── evidence_raw/            # Raw evidence files
```

## Key Features

### Implemented
- **Universal Spine (v4.0)**: App adapts to user context via UserContext
- **Evidence Vault**: CRUD operations, AES-256 encryption, Bates stamps
- **Auto-Tagging Engine**: Extracts FACTUAL tags only (names, times, events)
- **Court Risk Analysis**: PDF report with pattern detection
- **Lawyer Ready Exports**: PDF binder (full export), CSV discovery, ZIP with metadata
- **YANAspeak Branding**: Header logo, footer with modal (Join Audio Rooms)
- **File Import Safety**: Try/catch for web crashes, extension validation
- **Divorce Stage Field**: Step 5 of 8 in onboarding
- **Mississippi Law Synopsis**: Under every evidence log
- **Hearing Transcript Import**: PDF OCR, page-level quoting, auto-title, ALR badge, Note field
- **Court Doc Vault**: Upload any court PDF, OCR, page selection, claim entry, person, note, ALR badge

### NEW: ALR Scan + Rebuttal Engine (Feb 12, 2026)
- **One-tap REBUTTAL READY button**: Gold button on court-document and hearing-transcript evidence
- **Auto-scan vault**: Finds contradicting evidence (Venmo, Life360, texts, etc.)
- **Financial detection**: Matches financial claims ("no money", "not paid") against payment records
- **Location detection**: Matches location claims ("late", "pickup") against GPS/Life360 records
- **Auto-calculate totals**: Sums documented amounts from contradicting evidence
- **Motion draft**: Auto-generates court-ready motion text
- **Evidence range**: Shows SB-XXXX–SB-YYYY range for exhibits
- **Clickable evidence**: Tap to view any contradicting evidence
- **Test result**: SB-0081 claim "no money in eight years" → 10 Venmo records → $12,000 total documented
- **Flow**: Select PDF → OCR all pages → Enter page number → Type claim/lie → Enter person name → Add note → Review → Save
- **Auto-Title Format**: `SB-XXXX – [Date] – Page [Number] – [Person]`
- **Auto-Bates**: Increments from vault count
- **Tags**: `court-document`, `[person name]`, auto-extracted tags
- **ALR Badge**: Gold badge indicating Ara's Law Record
- **CLAIM Label**: Shows "CLAIM" section instead of "DESCRIPTION" for document types
- **Note Field**: Gray "Note" tag with timestamp - user's context
- **Source Card**: Shows PDF filename, page number, person, date
- **Test File**: Burton v Burton (42 pages) - Lafayette County custody transcript Jan 9, 2026

### NEW: Binder Export Feature (Feb 12, 2026)
- **Tag-based filtering**: Filter vault by tags before export
- **Export Binder button**: Gold button on vault screen
- **Filter modal**: Select tags with checkboxes, shows tag counts
- **Binder Preview Modal**: Shows thumbnails of all pages before export
  - Title page preview (red, shows "Ara's Law" and item count)
  - Evidence page thumbnails with Bates numbers
  - Remove button on each thumbnail to exclude from export
  - Tap thumbnail to see full-size preview
  - Big red "Export X Pages" button at bottom
- **Court-ready PDF**: "Ara's Law – Burton v Burton – Evidence Binder"
- **Per-page content**:
  - Red header with Bates number
  - ALR badge (if applicable)
  - Evidence type & source
  - CLAIM/TESTIMONY section
  - MY NOTE (Why this matters)
  - Tags
  - Chain of custody
  - Perjury declaration (Louisiana law)
  - Verified signature: "Scott Burton, Pro Se Respondent – Verified [Date]"
  - Document timestamp
  - Page footer with binder info
- **Table of Contents**: Auto-generated on title page
- **API Endpoint**: `POST /api/export/binder`
- **Test result**: 14 filtered evidence items → 15-page PDF (1 title + 14 evidence)

### NEW: Voice Capture - "Hey Ara" (Feb 12, 2026)
- **Voice Capture Screen**: `/voice-capture`
- **Big red mic button**: Tap to start recording
- **Recording animation**: Pulse effect while recording
- **Stop button**: Tap to stop and transcribe
- **Processing state**: Shows "Ara is listening" while transcribing
- **OpenAI Whisper Integration**: Uses `whisper-1` model for transcription
- **Auto-tagging**: Extracts names, events, times from transcript
- **Auto-tags added**: `voice-memo`, `hey-ara`
- **ALR Badge**: Gold badge for all voice memos
- **Success state**: Shows evidence card preview with:
  - Bates number
  - ALR badge
  - Transcript text
  - Auto-extracted tags
- **View in Vault**: Navigate to saved evidence
- **New Recording**: Quick reset for another capture
- **API Endpoint**: `POST /api/voice/transcribe-and-save`
- **Example prompts shown**:
  - "Emily missed the brace again"
  - "Kids were late for school"
  - "Venmo payment sent $500"

### NEW: Floating Mic + Quick Voice (Feb 12, 2026)
- **Floating mic button**: Red circular button, bottom-right corner of vault screen
- **No navigation**: Records in-place, no new screen needed
- **Pulse animation**: Red glow while recording
- **Processing indicator**: Shows spinner while transcribing
- **Toast notification**: Shows "SB-XXXX saved" after successful save
- **Auto-refresh**: Vault list updates to show new evidence

### NEW: Read Aloud (Feb 12, 2026)
- **Speaker button**: On each evidence card
- **Flat legal tone**: Using expo-speech with pitch 0.9, rate 0.85
- **No robot voice**: Natural speech synthesis
- **Reads**: Bates number + date + description
- **Toggle**: Tap to play, tap again to stop
- **Visual indicator**: Button turns red when speaking

### API Endpoints
- `POST /api/evidence` - Create with auto-tagging
- `POST /api/auto-tag` - Standalone tag extraction
- `POST /api/evidence/{id}/auto-tag` - Re-tag existing evidence
- `POST /api/evidence/batch-auto-tag` - Batch re-tagging
- `POST /api/analyze/court` - Court pattern analysis
- `POST /api/export/pdf|csv|zip` - Export options (full, no limit)
- `POST /api/export/binder` - Court-ready evidence binder PDF (NEW)
- `GET /api/tags` - Get all tags with counts
- `GET /api/transcript/next-bates` - Get next Bates number
- `POST /api/transcript/ocr-base64` - Extract text from PDF pages
- `POST /api/transcript/create-evidence` - Create hearing-transcript evidence
- `POST /api/court-doc/create` - Create court-document evidence
- `GET /api/rebuttal/{id}` - Generate rebuttal for evidence

## Completed Work (Feb 2026)

### Session 4 (Current - Feb 12, 2026)
- **Court Doc Vault**: Full PDF upload flow with OCR (PyMuPDF)
- **CLAIM Label**: Evidence detail shows "CLAIM" for document types instead of "DESCRIPTION"
- **Burton v Burton Test**: Downloaded and OCR'd 42-page custody transcript
- **Test Evidence**: SB-0075 with Sugar Bowl claim from page 14

### Session 3 (Feb 12, 2026)
- **Hearing Transcript Import**: Full PDF import flow with OCR
- **ALR Badge**: Gold badge for transcript evidence
- **Note Field**: Gray tag with timestamp for user context

### Session 2
- **Auto-Tag Engine Integration**: Extracts factual tags
- **File Import Crash Fix**: Try/catch wrapper
- **YANAspeak Branding**: Header logo, footer, modal
- **Mississippi Law Synopsis**: Albright, UCCR 8.05, Farese citations

## Backlog (Priority Order)

### P0 - Critical (COMPLETED)
- [x] Hearing Transcript Import (DONE)
- [x] Court Doc Vault (DONE)
- [x] ALR Scan + Rebuttal Engine (DONE)
- [x] Binder Export with tag filtering (DONE - Feb 12, 2026)
- [x] Binder Preview Modal (DONE - Feb 12, 2026)
- [x] Voice Capture - "Hey Ara" (DONE - Feb 12, 2026)
- [x] Floating Mic Button on Vault (DONE - Feb 12, 2026)
- [x] Read Aloud - Flat legal tone (DONE - Feb 12, 2026)

### P1 - High (Next Session)
- [ ] Therapy Hub - Booking, mood tracking, therapist notes

### P2 - Medium
- [ ] REBOS Audio Rooms - AA/NA circles, attendance logging
- [ ] Court-Adoptable Mode - Shared case IDs, compliance scoring, judge reports
- [ ] Voice/Video Intelligence Pipe
- [ ] Pro Se Court Coach Mode

## Testing Status
- Backend: 34/34 tests passed (100%)
- Court Doc Vault: 9/9 tests passed
- Test files: `/app/backend/tests/test_court_doc_vault.py`
- Test reports: `/app/test_reports/iteration_1-4.json`

## Notes
- Burton v Burton PDF: `/app/backend/court_docs/burton_v_burton.pdf` (42 pages)
- ALR = Ara's Law Record (gold badge)
- CLAIM label for document types (hearing-transcript, court-document)
- DESCRIPTION label for other evidence types
