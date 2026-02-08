# ARA'S LAW v3.3 - TRUTH ENGINE API
## Postman Collection - Backend Only

**Base URL:** `http://localhost:8001`

---

## 1. MEMORY FEED ENGINE

### POST /api/memory/upload-notes
**Description:** Upload and parse notes (PDF/text/voice)

**Request Body:**
```json
{
  "notes_text": "Feb 2 - Emily called at 4:02pm. KG was crying. She said counseling won't work. Big D recording missing. Cops mentioned.",
  "source_type": "text"
}
```

**Response:**
```json
{
  "parsed": {
    "dates": ["2026-02-02"],
    "speakers": ["Emily", "KG", "Big D"],
    "keywords": ["counseling", "crying", "cops"],
    "times": ["04:02PM"],
    "parsed_at": "2026-02-08T..."
  },
  "gaps": [
    {
      "type": "audio",
      "time": "04:02",
      "message": "Missing: Big D audio recording at 04:02 - Upload?"
    }
  ],
  "matched_evidence": [
    {
      "bates_number": "SB-0011",
      "score": 5,
      "matched_fields": ["date", "Emily", "crying"]
    }
  ]
}
```

---

## 2. LIVE TRUTH ENGINE

### POST /api/hearing/start
**Description:** Start live hearing monitoring

**Request Body:**
```json
{
  "recording_source": "bluetooth_mic",
  "user_id": "scott_burton"
}
```

**Response:**
```json
{
  "session_id": "hearing_20260208_073500",
  "status": "recording",
  "triggers_enabled": true
}
```

### POST /api/hearing/detect-triggers
**Description:** Process transcript chunk for triggers

**Request Body:**
```json
{
  "session_id": "hearing_20260208_073500",
  "transcript": "She said I never offered counseling. That's a lie. I sent 7 messages.",
  "timestamp": 357.5
}
```

**Response:**
```json
{
  "triggers_detected": [
    {
      "trigger": "counseling",
      "timestamp": 357.5,
      "context": "...never offered counseling. That's a lie...",
      "detected_at": "2026-02-08T..."
    }
  ],
  "red_light": true
}
```

### GET /api/hearing/context/{timestamp}
**Description:** Get 5-minute context window around trigger

**Response:**
```json
{
  "trigger_time": 357.5,
  "window_start": 57.5,
  "window_end": 657.5,
  "context_transcript": "Full transcript from 57.5s to 657.5s...",
  "waveform_data": []
}
```

### POST /api/hearing/truth-sheet
**Description:** Generate Truth Sheet PDF

**Request Body:**
```json
{
  "trigger_event": {
    "trigger": "counseling",
    "timestamp": 357.5,
    "context": "She said I never offered..."
  },
  "linked_evidence": ["SB-0005", "SB-0011", "SB-0020"]
}
```

**Response:** PDF file download

---

## 3. TRANSCRIPT KILLER

### POST /api/transcript/upload
**Description:** Upload court transcript for analysis

**Request Body (multipart/form-data):**
- `file`: court_transcript.pdf

**Response:**
```json
{
  "transcript_id": "trans_20260208_001",
  "extracted_text": "Page 1: Witness states...",
  "total_pages": 45,
  "claims_extracted": 12
}
```

### POST /api/transcript/analyze
**Description:** Find rebuttals for transcript claims

**Request Body:**
```json
{
  "transcript_id": "trans_20260208_001"
}
```

**Response:**
```json
{
  "claims": [
    {
      "page": 12,
      "line": 8,
      "claim": "He never offered counseling",
      "rebuttals": [
        {
          "bates_number": "SB-0005",
          "description": "Text message offering family counseling",
          "timestamp": "2024-08-15T10:30:00",
          "contradiction": "FALSE - Evidence shows offering counseling"
        },
        {
          "bates_number": "SB-0011",
          "description": "Follow-up text about counseling options",
          "timestamp": "2024-08-16T14:20:00",
          "contradiction": "FALSE - Evidence shows offering counseling"
        }
      ]
    }
  ],
  "total_contradictions": 8
}
```

### POST /api/transcript/rebuttal-pdf
**Description:** Generate side-by-side rebuttal PDF

**Request Body:**
```json
{
  "transcript_id": "trans_20260208_001"
}
```

**Response:** PDF file download (side-by-side format)

---

## 4. MEDIA VAULT

### POST /api/media/transcribe
**Description:** Transcribe audio/video with timestamps

**Request Body (multipart/form-data):**
- `file`: audio_recording.mp3
- `evidence_id`: "507f1f77bcf86cd799439011"

**Response:**
```json
{
  "transcript": "Full transcript text...",
  "timestamps": [
    {
      "time": "00:04:02",
      "text": "Mommy says you lie",
      "clickable": true
    },
    {
      "time": "00:08:47",
      "text": "KG started crying",
      "clickable": true
    }
  ],
  "duration": 1247.5
}
```

### GET /api/media/context/{evidence_id}/{timestamp}
**Description:** Export 5-minute context PDF

**Response:** PDF with transcript + waveform + Bates stamp

---

## 5. UNIVERSAL TAGS

### GET /api/tags/learn
**Description:** Learn from existing vault tags

**Response:**
```json
{
  "frequencies": {
    "custody": 25,
    "alienation": 18,
    "NOLA": 12,
    "Emily": 30
  },
  "patterns_detected": {
    "SB_recon": 15,
    "EB_alienation": 8,
    "EB_cops": 5
  },
  "learned_at": "2026-02-08T..."
}
```

### POST /api/tags/suggest
**Description:** Get tag suggestions for new evidence

**Request Body:**
```json
{
  "description": "Text message where Emily says I never offered counseling. KG mentioned crying."
}
```

**Response:**
```json
{
  "suggestions": [
    {
      "tag": "EB_alienation",
      "confidence": 0.9,
      "reason": "Matched 3 pattern keywords"
    },
    {
      "tag": "SB_recon",
      "confidence": 0.6,
      "reason": "Matched 2 pattern keywords"
    }
  ]
}
```

---

## 6. CHRIST LAYER

### GET /api/christ/verse
**Description:** Get contextual verse

**Query Params:**
- `context`: "broken" | "fight" | "money" | "weary" | "peace"

**Response:**
```json
{
  "reference": "Psalm 34:18",
  "text": "The Lord is close to the brokenhearted and saves those who are crushed in spirit.",
  "tone": "whisper"
}
```

### GET /api/christ/check-1111
**Description:** Check if it's 11:11 trigger time

**Response:**
```json
{
  "is_1111": true,
  "verse": {
    "reference": "Psalm 46:1",
    "text": "God is our refuge and strength..."
  },
  "vibrate": true
}
```

---

## 7. YANASPEAK COMMUNITY

### POST /api/community/register
**Description:** Register anonymous user

**Request Body:**
```json
{
  "role": "Dad",
  "location": "NOLA",
  "tags": ["alienation", "cops", "money", "kid_13"]
}
```

**Response:**
```json
{
  "anonymous_id": "Dad_a3f9c2",
  "registered_at": "2026-02-08T..."
}
```

### POST /api/community/find-matches
**Description:** Find similar users (70%+ tag match)

**Request Body:**
```json
{
  "user_id": "Dad_a3f9c2",
  "tags": ["alienation", "cops", "money", "kid_13"]
}
```

**Response:**
```json
{
  "matches": [
    {
      "user_id": "Dad_7b2e51",
      "similarity": 0.85,
      "shared_tags": ["alienation", "cops", "kid_13"],
      "first_message": "Hey. I see the fight. You're not the only one."
    }
  ],
  "ara_whisper": "Someone like you just said 'I get it.' Say hi?"
}
```

### POST /api/community/prayer
**Description:** Send prayer request (get 5 verses)

**Request Body:**
```json
{
  "user_id": "Dad_a3f9c2"
}
```

**Response:**
```json
{
  "verses_sent": [
    {
      "verse": "Psalm 23:4 - Even though I walk through the valley, I will fear no evil.",
      "from": "anonymous"
    },
    {
      "verse": "Romans 8:28 - All things work together for good.",
      "from": "anonymous"
    }
  ],
  "total_sent": 5
}
```

---

## 8. EXISTING FEATURES (v2.1)

### POST /api/analyze/court
**Description:** Universal Evidence Intelligence

### POST /api/analyze/court/report
**Description:** Generate Court Risk Report PDF

### POST /api/evidence
**Description:** Create new evidence

### POST /api/evidence/search
**Description:** Enhanced search (date + tags AND logic)

### POST /api/export/pdf
**Description:** Tamper-proof PDF with embedded Bates

### POST /api/export/csv
**Description:** Discovery-ready CSV

### POST /api/export/zip
**Description:** Originals + metadata.json

---

## TESTING WORKFLOW

**1. Memory Feed:**
```bash
curl -X POST http://localhost:8001/api/memory/upload-notes \
  -H "Content-Type: application/json" \
  -d '{"notes_text": "Feb 2 - Emily called at 4:02pm about counseling", "source_type": "text"}'
```

**2. Live Truth:**
```bash
# Start hearing
curl -X POST http://localhost:8001/api/hearing/start \
  -H "Content-Type: application/json" \
  -d '{"recording_source": "phone_mic", "user_id": "scott"}'

# Detect triggers
curl -X POST http://localhost:8001/api/hearing/detect-triggers \
  -H "Content-Type: application/json" \
  -d '{"session_id": "...", "transcript": "She said counseling won'\''t work", "timestamp": 120.5}'
```

**3. Transcript Killer:**
```bash
# Upload transcript
curl -X POST http://localhost:8001/api/transcript/upload \
  -F "file=@court_transcript.pdf"

# Analyze
curl -X POST http://localhost:8001/api/transcript/analyze \
  -H "Content-Type: application/json" \
  -d '{"transcript_id": "trans_20260208_001"}'
```

**4. Tags:**
```bash
# Learn
curl http://localhost:8001/api/tags/learn

# Suggest
curl -X POST http://localhost:8001/api/tags/suggest \
  -H "Content-Type: application/json" \
  -d '{"description": "Emily said I never offered counseling"}'
```

**5. Christ Layer:**
```bash
curl "http://localhost:8001/api/christ/verse?context=broken"
curl http://localhost:8001/api/christ/check-1111
```

**6. YanaSpeak:**
```bash
# Register
curl -X POST http://localhost:8001/api/community/register \
  -H "Content-Type: application/json" \
  -d '{"role": "Dad", "location": "NOLA", "tags": ["alienation", "cops"]}'

# Find matches
curl -X POST http://localhost:8001/api/community/find-matches \
  -H "Content-Type: application/json" \
  -d '{"user_id": "Dad_a3f9c2", "tags": ["alienation", "cops"]}'

# Prayer
curl -X POST http://localhost:8001/api/community/prayer \
  -H "Content-Type: application/json" \
  -d '{"user_id": "Dad_a3f9c2"}'
```

---

## ERROR RESPONSES

**400 Bad Request:**
```json
{"detail": "Invalid input: notes_text required"}
```

**404 Not Found:**
```json
{"detail": "Transcript not found"}
```

**500 Internal Server Error:**
```json
{"detail": "Transcription service unavailable"}
```

---

## STORAGE

- **Audio files:** Local encrypted, max 500MB
- **Transcripts:** MongoDB with timestamps
- **PDFs:** Temporary generation in /tmp, immediate download
- **Community data:** Anonymous, no real names/locations

---

## AUTHENTICATION

**Current:** None (backend only, testing)
**Future:** JWT tokens for multi-user deployment

---

**TRUTH ENGINE v3.3 - API COMPLETE**
**No UI. Just endpoints. Pure logic.**
