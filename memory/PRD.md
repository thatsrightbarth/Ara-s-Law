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
│   ├── server.py          # FastAPI with evidence CRUD, auto-tagging, exports
│   ├── auto_tag_engine.py # FACTUAL tag extraction (no emotions)
│   ├── truth_engine.py    # Pattern detection for legal analysis
│   └── tests/             # Pytest test files
├── frontend/
│   ├── app/
│   │   ├── _layout.tsx    # YANAspeak branding (header, footer, modal)
│   │   ├── index.tsx      # Entry point
│   │   ├── onboarding.tsx # Bubble-based personality intake
│   │   ├── goals.tsx      # 8-step intake (includes divorce stage)
│   │   ├── vault.tsx      # Evidence grid view
│   │   ├── capture.tsx    # Evidence capture with file validation
│   │   ├── lawyer-ready.tsx # Export options
│   │   └── evidence/[id].tsx # Evidence detail + MS Law Synopsis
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

### API Endpoints
- `POST /api/evidence` - Create with auto-tagging
- `POST /api/auto-tag` - Standalone tag extraction
- `POST /api/evidence/{id}/auto-tag` - Re-tag existing evidence
- `POST /api/evidence/batch-auto-tag` - Batch re-tagging
- `POST /api/analyze/court` - Court pattern analysis
- `POST /api/export/pdf|csv|zip` - Export options (full, no limit)

## Mississippi Law Citations (Synopsis)
- **Albright v. Albright, 437 So.2d 1003 (Miss. 1983)** - Best Interest Standard, 12 custody factors
- **UCCR 8.05** - Uniform Chancery Court Rules, visitation standards
- **Farese v. Farese, 595 So.2d 1268 (Miss. 1992)** - Contempt of court
- **MS Code § 93-5-24(5)(e)** - Parental alienation factor
- **Riley v. Doerner, 677 So.2d 740 (Miss. 1996)** - Custody modification
- **MRE 901** - Evidence authentication rules

## Technology Stack
- **Frontend**: Expo (React Native), expo-router, React Context
- **Backend**: FastAPI, MongoDB, reportlab (PDFs)
- **Security**: AES-256 encryption, chain-of-custody tracking

## Completed Work (Feb 2026)

### Session 2 (Current)
- **Auto-Tag Engine Integration**: Extracts factual tags (17/17 tests passed)
- **File Import Crash Fix**: Try/catch wrapper, extension validation
- **YANAspeak Branding**: Header logo, footer, modal
- **Divorce Stage Field**: 8-step onboarding (was 7)
- **Mississippi Law Synopsis**: Albright, UCCR 8.05, Farese citations under each log
- **PDF Export Full**: No limit (was 50), exports all items
- **ZIP Export Fix**: Base64 padding error resolved

## Backlog (Priority Order)

### P0 - Critical
- [ ] Voice upload -> transcribe (pocketsphinx) -> ALR tag (gold circle)

### P1 - High
- [ ] Voice/Video Intelligence Pipe
- [ ] Pro Se Court Coach Mode

### P2 - Medium
- [ ] Family Court Playbook
- [ ] Drip-feed User Profiling

## Testing Status
- Backend: 14/14 tests passed (100%)
- Test files: `/app/backend/tests/test_*.py`
- Test reports: `/app/test_reports/iteration_1.json`, `/app/test_reports/iteration_2.json`

## Notes
- Auto-tag extracts FACTUAL tags only: "Katie Grace late", "Emily denied", "SB-0007 clean"
- No emotional words like "crying", "upset", "angry"
- PDF export uses `to_list(length=None)` for full binder export
- ZIP export handles base64 padding gracefully
