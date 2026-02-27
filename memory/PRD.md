# Ara's Law - Product Requirements Document

## Overview
**Tagline**: "Receipts in. Proof out."

A court-proof evidence vault system for custody cases, pro se litigants, and law firms. Transforms evidence collection into admissible, Bates-stamped, timeline-organized documentation ready for court submission.

## User Personas
1. **Fathers fighting for custody** - Primary users documenting evidence of alienation, missed pickups, communication issues
2. **Pro se litigants** - Self-represented individuals needing court-ready documentation
3. **Family law attorneys** - Legal professionals managing client evidence
4. **Individuals in legal disputes** - Anyone needing timestamped, chain-of-custody evidence

## Core Requirements (Static)
- Evidence capture with accurate timestamps (EXIF metadata priority)
- Bates numbering system (e.g., SB-0001)
- Chain of custody tracking
- PDF export with court-ready formatting
- Tag-based organization and search
- Auto-tagging engine for pattern detection

## What's Been Implemented

### v1.0 - MVP (Feb 27, 2026)
- ✅ Dashboard with Scott Mode (50 pre-loaded evidence items)
- ✅ Evidence Vault with grid view, search, tag filtering
- ✅ Evidence capture (single file upload)
- ✅ PDF/CSV export with Bates stamps
- ✅ Court Risk Analysis (alienation, threats, custody blocks detection)
- ✅ Chain of custody tracking
- ✅ Auto-tagging engine

### v1.1 - EXIF Timestamp Extraction (Feb 27, 2026)
- ✅ Multi-file batch upload support
- ✅ EXIF metadata extraction (DateTimeOriginal, DateTime)
- ✅ Timestamp priority: EXIF → File modified → Device fallback
- ✅ Event grouping: "2/11/26 8:37 AM — 3 files"
- ✅ Visual indicator for EXIF vs fallback timestamps
- ✅ Auto-tag suggestions from description
- ✅ Batch evidence creation with shared event_id

### v1.2 - GPS Location Extraction (Feb 27, 2026)
- ✅ Client-side GPS extraction using exifr library (fast, no server hit)
- ✅ Server-side GPS extraction using pillow/piexif (for HEIC support)
- ✅ Auto-populate location field from EXIF GPS coordinates
- ✅ Clickable Google Maps links in evidence detail
- ✅ Blue pin icon indicator for GPS-enabled evidence
- ✅ Chain of custody stamps include "Location: lat, lng (EXIF)"
- ✅ PDF export shows GPS location on evidence pages

## Tech Stack
- **Frontend**: React 18 + Tailwind CSS
- **Backend**: FastAPI (Python)
- **Database**: MongoDB
- **Libraries**: piexif, Pillow, ReportLab

## API Endpoints
- `POST /api/evidence` - Single evidence creation
- `POST /api/evidence/batch` - Batch evidence with event grouping
- `POST /api/extract-timestamp` - Single image EXIF extraction
- `POST /api/extract-timestamps-batch` - Batch EXIF extraction
- `POST /api/auto-tag` - Auto-tag suggestions
- `POST /api/export/pdf` - Court-ready PDF binder
- `POST /api/export/csv` - Discovery spreadsheet
- `POST /api/analyze/court` - Risk analysis

## Prioritized Backlog

### P0 - Critical (Next Sprint)
- [ ] Voice capture ("Hey Ara") with speech recognition
- [ ] Transcript import with PDF OCR
- [ ] Court document vault (filings, orders)

### P1 - High Priority
- [ ] Rebuttal Engine - auto-find contradicting evidence
- [ ] White-label dashboard for law firms
- [ ] Mobile app (Expo/React Native)
- [ ] Stripe integration ($99/month per firm)

### P2 - Medium Priority
- [ ] REBOS Audio Rooms for recovery support
- [ ] Timeline visualization
- [ ] Evidence comparison tool
- [ ] Encrypted backup to cloud

## Next Tasks
1. Implement voice capture with Web Speech API
2. Add PDF OCR for transcript import (PyMuPDF)
3. Build Rebuttal Engine for evidence contradiction detection
