# YanaSpeak v2 - Product Requirements Document

## Original Problem Statement
Build "YanaSpeak v2" - an investor-ready wellness/mental health app with spiritual elements.

## Theme: Sage Green (Garden-Calm)
- **Primary**: #A8CABA (soft sage) - buttons, icons, underlines, borders
- **Secondary**: #8FB69C (lighter sage) - highlights, active tabs
- **Background**: #FDF8F0 (beige)
- **Cards**: #fffaf0 (cream) with sage border
- **Text**: #3a3a3a (charcoal)

## Core Features Implemented

### 1. Jesus Mode Button (P0) ✅
- Sage cross icon (rounded, 48x48) in header
- Opens scripture + breathing modal
- Emotion detection → relevant scripture
- Breathing exercise with animated heart

### 2. Sage Green Theme (P0) ✅
- Fresh, garden-calm aesthetic
- All components updated with sage accents
- Feels like "fresh air after a fight"

### 3. Splash Screen with Audio ✅
- Pulsing sage heart with glow effect
- OpenAI TTS audio: "You're not alone. Speak."
- 0.8x speed, soft/breathy nova voice

### 4. Dashboard with Calm Score Persistence ✅
- Daily calm score saved to AsyncStorage
- Sage progress ring (1-10)
- +/- buttons to adjust
- Jesus Mode: +1 calm
- Quick Nudge: +0.5 calm

### 5. Profile + Invite ✅
- "Your Vibe" with editable fields
- Share/Invite with PIN 2424
- Sage-themed buttons

## File Structure

```
/app/frontend/app/
├── theme.ts              # Sage green theme + scriptures
├── splash.tsx            # Animated splash + TTS
├── yanaspeak.tsx         # Dashboard + calm persistence
├── profile.tsx           # Profile + invite (sage)
├── playbook.tsx          # Playbook (sage)
├── _layout.tsx           # Root layout (sage header)
└── components/
    └── JesusModeModal.tsx  # Scripture modal (sage)
```

## Color Palette

| Element | Color | Hex |
|---------|-------|-----|
| Primary Accent | Soft Sage | #A8CABA |
| Secondary | Light Sage | #8FB69C |
| Background | Beige | #FDF8F0 |
| Cards | Cream | #fffaf0 |
| Text | Charcoal | #3a3a3a |
| Muted Text | Gray | #8a8a8a |

## API Endpoints

```
GET /api/yanaspeak/welcome-audio
GET /api/yanaspeak/welcome-audio-base64
```

## What's Working
- ✅ Sage green theme throughout
- ✅ Splash with sage heart glow + audio
- ✅ Dashboard with sage calm score ring
- ✅ Jesus Mode with sage cross icon
- ✅ Quick Nudge sage button
- ✅ Profile with sage accents
- ✅ Calm score persistence

## Preview
- URL: https://case-builder-6.preview.emergentagent.com
- Local build: `npx expo run:ios`

## Next Steps
1. Voice recording (Speak button)
2. Push notifications
3. Calm score analytics/trends

## Date
February 21, 2026 - Sage green theme update
