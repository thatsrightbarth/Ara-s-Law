# Ara's Law - Product Requirements Document

## Original Problem Statement
A cross-platform (iOS & Android) mobile application using Expo/React Native. The app serves as an offline-first, court-proof evidence vault for individuals involved in legal disputes, particularly custody battles.

## Core Architecture
```
/app
├── backend/
│   ├── server.py          # FastAPI with evidence CRUD, auto-tagging, exports
│   ├── auto_tag_engine.py # FACTUAL tag extraction (no emotions)
│   ├── truth_engine.py    # Pattern detection for legal analysis
│   └── tests/             # Pytest test files
├── frontend/
│   ├── app/
│   │   ├── _layout.tsx    # YANAspeak branding (header, footer, modal)
│   │   ├── index.tsx      # Entry point
│   │   ├── onboarding.tsx # Bubble-based personality intake
│   │   ├── goals.tsx      # Multi-step user detail intake
│   │   ├── vault.tsx      # Evidence grid view
│   │   ├── capture.tsx    # Evidence capture with file validation
│   │   ├── lawyer-ready.tsx # Export options
│   │   └── evidence/[id].tsx # Evidence detail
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
- **Lawyer Ready Exports**: PDF binder, CSV discovery, ZIP with metadata
- **YANAspeak Branding**: Header logo, footer with modal (Join Audio Rooms)
- **File Import Safety**: Try/catch for web crashes, extension validation

### API Endpoints
- `POST /api/evidence` - Create with auto-tagging
- `POST /api/auto-tag` - Standalone tag extraction
- `POST /api/evidence/{id}/auto-tag` - Re-tag existing evidence
- `POST /api/evidence/batch-auto-tag` - Batch re-tagging
- `POST /api/analyze/court` - Court pattern analysis
- `POST /api/export/pdf|csv|zip` - Export options

## Technology Stack
- **Frontend**: Expo (React Native), expo-router, React Context
- **Backend**: FastAPI, MongoDB, reportlab (PDFs)
- **Security**: AES-256 encryption, chain-of-custody tracking

## Database Schema
```
evidence collection:
- _id: ObjectId
- bates_number: String (e.g., "SB-0001")
- description: String
- tags: Array<String>
- ai_tags: Array<String>  # AI-suggested tags
- timestamp: DateTime
- chain_of_custody: Array<Object>
- file_data: String (base64)
- encrypted: Boolean
```

## Completed Work (Feb 2026)

### Session 1
- Universal Spine architecture (v4.0)
- Lawyer-ready CSV and motion draft screen
- Siri Shortcut setup screen
- Initial build with 50 seeded evidence items

### Session 2 (Current)
- **Auto-Tag Engine Integration**: Extracts factual tags from descriptions
  - Keywords: text, call, pickup, dropoff, denied, late, clean, etc.
  - Time patterns: "9pm", "10:30am"
  - Names from user profile
  - NO emotional words
- **File Import Crash Fix**: Try/catch wrapper, extension validation (.jpg, .png, .mp4, .wav, .mp3)
- **YANAspeak Branding**: 
  - Header logo (gold on black, centered)
  - Footer: "Powered by YANAspeak" + "You are not alone. Speak."
  - Modal with "What is YANAspeak?", "Join Audio Rooms", "Mute/Leave"

## Backlog (Priority Order)

### P0 - Critical
- [ ] Ara's Law Synopsis Integration - Display in evidence detail with Mississippi law

### P1 - High
- [ ] Voice/Video Intelligence Pipe - Upload, transcribe, red-flag scan
- [ ] Pro Se Court Coach Mode - Live testimony matching, rebuttal packets

### P2 - Medium
- [ ] Family Court Playbook - One-tap drills for court stages
- [ ] Drip-feed User Profiling - Phased personality questions

### P3 - Low
- [ ] Emergency silent recording button
- [ ] Christ Layer / Faith Support
- [ ] YanaSpeak Community full integration

## Testing Status
- Backend: 100% pass rate (17 tests)
- Test file: `/app/backend/tests/test_auto_tag_endpoints.py`
- Test report: `/app/test_reports/iteration_1.json`

## Notes
- Auto-tag extracts FACTUAL tags only: "Katie Grace late", "Emily denied", "SB-0007 clean"
- No emotional words like "crying", "upset", "angry"
- User-provided names from profile are matched in descriptions
