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
│   ├── server.py          # FastAPI with evidence CRUD, auto-tagging, exports, discovery
│   ├── auto_tag_engine.py # FACTUAL tag extraction (no emotions)
│   └── truth_engine.py    # Pattern detection for legal analysis
├── frontend/
│   ├── app/
│   │   ├── _layout.tsx    # YANAspeak branding (header, footer, modal)
│   │   ├── index.tsx      # Entry point
│   │   ├── onboarding.tsx # Bubble-based personality intake
│   │   ├── goals.tsx      # 8-step intake (includes divorce stage)
│   │   ├── vault.tsx      # Evidence grid view
│   │   ├── log-evidence.tsx    # NEW: 6-button upload screen
│   │   ├── opponent-discovery.tsx # NEW: Opponent Discovery Vault
│   │   ├── export.tsx     # Export Binder (one-tap PDF with legal footer)
│   │   └── evidence/[id].tsx # Evidence detail + MS Law Synopsis
│   └── contexts/
│       └── UserContext.tsx  # Universal Spine for user adaptation
└── evidence_raw/            # Raw evidence files
```

## Key Features

### Implemented (Feb 13, 2026)

#### Export Binder (Phase 0 - DONE)
- One-tap "EXPORT BINDER" button
- Works same on phone and desktop
- Legal footer on EVERY PDF page:
  - Date in words: "February thirteen, twenty twenty-six, 12:52 AM CST"
  - Device info
  - "No edits. No deletions."
  - "[Respondent Name], Pro Se Respondent."
  - "Under penalty of perjury, [State] Code, this evidence is true and correct."
- Settings modal to change respondent name & state (saved once)
- Default: Scott Burton, Mississippi
- Full 70+ item PDF export with no limit

#### Log Evidence Screen (Phase 1 - DONE)
- Renamed from "Capture Evidence" to "Log Evidence"
- 6 upload buttons:
  1. Upload Image (.jpg, .png, .gif)
  2. Upload File (.pdf, .doc, .txt)
  3. Upload Audio (.mp3, .wav, .m4a)
  4. Upload Video (.mp4, .mov)
  5. Dropbox Discovery - paste shared link
  6. Google Drive Discovery - paste shared link
- No camera, no permissions, no forced photo
- Discovery modal: link paste field + password field (if locked)
- Every file gets: Bates stamp, chain-of-custody, ALR scan

#### Opponent Discovery Vault (Phase 2 - DONE)
- New screen at /opponent-discovery
- "Paste Opponent's Shared Link" button
- Import modal with:
  - Source selector (Dropbox / Google Drive)
  - Opponent's Name field (default: Emily)
  - Shared Link paste field
  - Password field (if locked)
- SB-OP-XXXX Bates numbering for opponent evidence
- ALR scan against user's vault - flags contradictions
- Tags: opponent, [opponent_name], discovery, lie, claim, financial, custody, threat
- User annotations with notes
- Voice read-aloud (Ara reads opponent's quote)
- "Send to Court" button - exports flagged claims + rebuttals

### Previous Features
- Universal Spine (v4.0) - App adapts to user context
- Evidence Vault - CRUD, AES-256 encryption, Bates stamps
- Auto-Tagging Engine - FACTUAL tags only
- Court Risk Analysis - PDF report with pattern detection
- Lawyer Ready Exports - PDF binder, CSV discovery, ZIP
- YANAspeak Branding - Header logo, footer, modal
- Mississippi Law Synopsis - Albright, UCCR 8.05, Farese

## API Endpoints

### Evidence
- `POST /api/evidence` - Create with auto-tagging
- `GET /api/evidence` - List all evidence
- `POST /api/auto-tag` - Standalone tag extraction
- `POST /api/evidence/{id}/auto-tag` - Re-tag existing evidence

### Export
- `POST /api/export/pdf` - PDF binder with legal footer
- `POST /api/export/csv` - CSV discovery export
- `POST /api/export/zip` - ZIP with originals + metadata

### Discovery (NEW)
- `POST /api/discovery/import` - Import from Dropbox/Google Drive link
- `POST /api/opponent-discovery/import` - Import opponent's files
- `GET /api/opponent-discovery` - List opponent evidence
- `POST /api/opponent-discovery/{id}/annotate` - Add note/tag/flag

## Technology Stack
- **Frontend**: Expo (React Native), expo-router, expo-document-picker, expo-speech
- **Backend**: FastAPI, MongoDB, aiohttp, reportlab
- **Security**: AES-256 encryption, chain-of-custody tracking

## Backlog (Priority Order)

### P0 - Critical
- [ ] Voice transcription with pocketsphinx (user-provided code snippets)
- [ ] ALR Badge (gold circle) for AI-processed evidence

### P1 - High
- [ ] Hearing-Transcript Import (PDF OCR, page selection, quote extraction)
- [ ] Side-by-side comparison (drag opponent file next to yours)
- [ ] Smart search ("late pickup" finds all claims + your logs)
- [ ] Auto-flag "Missing evidence" with one-tap mic

### P2 - Medium
- [ ] Family Court Playbook (drills & checklists)
- [ ] Pro Se Court Coach Mode

### P3 - Low
- [ ] Drip-feed User Profiling

## Testing Status
- Backend: 16/16 tests passed (100%)
- Frontend: All UI flows verified
- Test reports: 
  - `/app/test_reports/iteration_3.json` (export binder)
  - `/app/test_reports/iteration_4.json` (discovery features)

## Session Changelog (Feb 13, 2026)

### Completed
1. **Export Binder Fix** - One-tap PDF download with legal footer on every page
2. **Log Evidence Screen** - 6-button upload replacing "Capture Evidence"
3. **Opponent Discovery Vault** - Full feature with import, ALR scan, annotations
4. **Backend Discovery APIs** - Import endpoints for Dropbox/Google Drive links
5. **Voice Read-Aloud** - expo-speech integration for reading opponent quotes

### Files Created/Modified
- `/app/frontend/app/log-evidence.tsx` - NEW
- `/app/frontend/app/opponent-discovery.tsx` - NEW
- `/app/frontend/app/export.tsx` - MODIFIED (legal footer, settings)
- `/app/backend/server.py` - MODIFIED (discovery endpoints)
