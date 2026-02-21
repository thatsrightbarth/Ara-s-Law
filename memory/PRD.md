# YanaSpeak v2 - Product Requirements Document

## Original Problem Statement
Build "YanaSpeak v2" - an investor-ready wellness/mental health app with spiritual elements.

## Theme: Sage Green (Garden-Calm)
- **Primary**: #A8CABA (soft sage) - buttons, icons, underlines, borders
- **Secondary**: #8FB69C (lighter sage) - highlights, active tabs
- **Background**: #FDF8F0 (beige)
- **Cards**: #fffaf0 (cream) with sage border
- **Text**: #3a3a3a (charcoal)

## Core Features

### 1. Voice Recording + Tone Analysis ✅ NEW
**VoiceRecorder.tsx** - Full voice feature:
- Sage mic button (48x48, rounded)
- expo-av recording (3-60 sec)
- Whisper transcription via backend
- Tone analysis with LLM scoring (1-10)
- Pre-send check popup:
  - Shows tone score (sage if high, peach if low)
  - Low score (<5) forces re-record
  - Nudge messages: "Take a breath?"
- GPS location tagging
- Timestamp logging

**VoiceBubble.tsx** - Voice note display:
- Transcript text (cream bg, sage border)
- Play button with waveform visualization
- Tone score badge (❤️ 8)
- Witty detection badge
- Timestamp + location

**Backend Endpoints:**
```
POST /api/yanaspeak/transcribe
- Input: audio_base64, latitude, longitude
- Output: transcript, tone_score, tone_analysis, is_witty, calm_delta, can_send, nudge_message
```

### 2. Jesus Mode Button ✅
- Sage cross icon in header
- Scripture + breathing modal
- +1 calm after completion

### 3. Calm Score Persistence ✅
- Daily score saved to AsyncStorage
- +/- buttons for manual adjustment
- Jesus Mode: +1 calm
- Quick Nudge: +0.5 calm
- Voice note: calm_delta based on tone

### 4. Splash + Audio ✅
- Pulsing sage heart with glow
- OpenAI TTS: "You're not alone. Speak."

## Architecture

```
/app/frontend/app/
├── theme.ts              # Sage theme + scriptures
├── splash.tsx            # Splash + TTS audio
├── yanaspeak.tsx         # Dashboard + voice recorder integration
├── profile.tsx           # Profile + invite
├── playbook.tsx          # Playbook (sage)
├── _layout.tsx           # Root layout
└── components/
    ├── JesusModeModal.tsx
    ├── VoiceRecorder.tsx   # NEW: Recording + pre-send
    └── VoiceBubble.tsx     # NEW: Voice note display

/app/backend/server.py
├── /api/yanaspeak/welcome-audio[-base64]  # TTS
├── /api/yanaspeak/transcribe              # NEW: Whisper + tone
└── analyze_tone()                         # LLM tone analysis
```

## Tone Scoring Logic

| Tone | Score | Calm Delta |
|------|-------|------------|
| Steady/calm | 8-10 | +2 |
| Witty/joke | Any | +1 |
| Slightly tense | 5-7 | 0 |
| Upset/angry | 1-4 | -3 (flagged) |

## Local Testing

```bash
# Build iOS
npx expo run:ios

# Test flow:
1. Open app → splash with audio
2. Tap mic → record "I hear you're upset—talk tomorrow?"
3. Watch: ❤️ 9 score, transcript shows, pre-send popup
4. Tap Send → bubble appears with play button
```

## What's Working
- ✅ Voice recording with expo-av
- ✅ Whisper transcription via backend
- ✅ LLM tone analysis
- ✅ Pre-send check with nudge
- ✅ Voice bubbles with playback
- ✅ Calm score integration
- ✅ GPS + timestamp logging

## Preview
- URL: https://case-builder-6.preview.emergentagent.com

## Next Steps
1. Push notifications
2. Family/Counsel thread integration
3. Calm score trends chart

## Date
February 21, 2026 - Full voice feature implementation
