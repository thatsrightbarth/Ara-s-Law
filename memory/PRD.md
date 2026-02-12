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
│   ├── server.py          # FastAPI with evidence CRUD, auto-tagging, exports, transcript OCR
│   ├── auto_tag_engine.py # FACTUAL tag extraction (no emotions)
│   ├── truth_engine.py    # Pattern detection for legal analysis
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
│   │   ├── lawyer-ready.tsx # Export options
│   │   └── evidence/[id].tsx # Evidence detail + MS Law Synopsis + Note section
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
- **Divorce Stage Field**: Step 5 of 8 in onboarding (Just served, In mediation, Discovery, Trial prep, etc.)
- **Mississippi Law Synopsis**: Under every evidence log (Albright, UCCR 8.05, Farese, MS Code § 93-5-24)
- **Hearing Transcript Import**: PDF OCR, page-level quoting, auto-title, ALR badge, Note field

### NEW: Hearing Transcript Import Feature (Feb 12, 2026)
- **Flow**: Select PDF → OCR all pages → Enter page number → Enter/paste quote → Enter person name → Enter date → Add optional note → Review → Save
- **Auto-Title Format**: `SB-XXXX – [Date] – Page [Number] – [Person] Testimony`
- **Auto-Bates**: Increments from vault count (SB-0069, SB-0070, etc.)
- **Tags**: `lie`, `testimony`, `hearing-transcript`, `[person name]`
- **ALR Badge**: Gold badge indicating Ara's Law Record
- **Note Field**: Gray "Note" tag with timestamp - user's context ("why it's bullshit")
- **Source Card**: Shows PDF filename, page number, person, date

### API Endpoints
- `POST /api/evidence` - Create with auto-tagging
- `POST /api/auto-tag` - Standalone tag extraction
- `POST /api/evidence/{id}/auto-tag` - Re-tag existing evidence
- `POST /api/evidence/batch-auto-tag` - Batch re-tagging
- `POST /api/analyze/court` - Court pattern analysis
- `POST /api/export/pdf|csv|zip` - Export options (full, no limit)
- `GET /api/transcript/next-bates` - Get next Bates number for transcript
- `POST /api/transcript/ocr-base64` - Extract text from PDF pages
- `POST /api/transcript/create-evidence` - Create hearing-transcript evidence

## Mississippi Law Citations (Synopsis)
- **Albright v. Albright, 437 So.2d 1003 (Miss. 1983)** - Best Interest Standard, 12 custody factors
- **UCCR 8.05** - Uniform Chancery Court Rules, visitation standards
- **Farese v. Farese, 595 So.2d 1268 (Miss. 1992)** - Contempt of court
- **MS Code § 93-5-24(5)(e)** - Parental alienation factor
- **Riley v. Doerner, 677 So.2d 740 (Miss. 1996)** - Custody modification
- **MRE 901** - Evidence authentication rules

## Technology Stack
- **Frontend**: Expo (React Native), expo-router, React Context, expo-document-picker
- **Backend**: FastAPI, MongoDB, reportlab (PDFs), PyMuPDF (PDF OCR)
- **Security**: AES-256 encryption, chain-of-custody tracking

## Completed Work (Feb 2026)

### Session 3 (Current - Feb 12, 2026)
- **Hearing Transcript Import**: Full PDF import flow with OCR (PyMuPDF)
- **ALR Badge**: Gold badge for transcript evidence
- **Note Field**: Gray tag with timestamp for user context
- **Auto-Bates**: Increments correctly from vault count
- **Evidence Detail**: Shows QUOTE, Note, SOURCE sections for transcripts
- **Vault View**: ALR badge and document icon for transcript type

### Session 2
- **Auto-Tag Engine Integration**: Extracts factual tags (17/17 tests passed)
- **File Import Crash Fix**: Try/catch wrapper, extension validation
- **YANAspeak Branding**: Header logo, footer, modal
- **Divorce Stage Field**: 8-step onboarding (was 7)
- **Mississippi Law Synopsis**: Albright, UCCR 8.05, Farese citations under each log
- **PDF Export Full**: No limit (was 50), exports all items
- **ZIP Export Fix**: Base64 padding error resolved

## Backlog (Priority Order)

### P0 - Critical
- [x] Hearing Transcript Import (DONE)
- [ ] Voice upload -> transcribe (pocketsphinx) -> ALR tag (gold circle)

### P1 - High
- [ ] Voice/Video Intelligence Pipe
- [ ] Pro Se Court Coach Mode

### P2 - Medium
- [ ] Family Court Playbook
- [ ] Drip-feed User Profiling

## Testing Status
- Backend: 25/25 tests passed (100%)
- Transcript Import: 11/11 tests passed
- Test files: `/app/backend/tests/test_*.py`, `/app/backend/tests/test_transcript_import.py`
- Test reports: `/app/test_reports/iteration_1.json`, `/app/test_reports/iteration_2.json`, `/app/test_reports/iteration_3.json`

## Notes
- Auto-tag extracts FACTUAL tags only: "Katie Grace late", "Emily denied", "SB-0007 clean"
- No emotional words like "crying", "upset", "angry"
- PDF export uses `to_list(length=None)` for full binder export
- ZIP export handles base64 padding gracefully
- Transcript evidence uses PyMuPDF (fitz) for PDF text extraction
- ALR = Ara's Law Record (gold badge for official transcript evidence)
