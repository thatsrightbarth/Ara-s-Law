# YanaSpeak v2 - Product Requirements Document

## Original Problem Statement
Build "YanaSpeak v2" - an investor-ready wellness/mental health app with spiritual elements.

## Core Features Implemented

### 1. Jesus Mode Button (P0) ✅
- Gold cross icon (#C9A96E, rounded, 48x48) in header
- Located in `_layout.tsx` header and `yanaspeak.tsx` 
- Opens `JesusModeModal.tsx` with:
  - Scripture + breathing exercises
  - Emotion detection (Angry? → Ephesians 4:26 + 'Breathe…')
  - Quick emotion tags for easy selection
  - Animated breathing circle with inhale/hold/exhale cycle

### 2. Global Warm Theme (P0) ✅
- Warm cream background: `#FDF8F0`
- Gold accents: `#C9A96E`, `#d4af37`
- Cream cards: `#fffaf0` with gold border `#d4af37`
- All components wrapped in SafeAreaView with theme
- Gold underlines on active tabs
- Theme defined in `/app/frontend/app/theme.ts`

### 3. Investor Polish (P1) ✅

#### Splash Screen with Audio (`splash.tsx`) ✅ NEW
- 3-sec animated sequence
- Beige background with warm theme
- Pulsing gold heart animation
- Text: "You're not alone. Speak."
- **OpenAI TTS Audio** - nova voice, 0.8x speed, soft/breathy
- Uses expo-av for audio playback
- Auto-redirects to main dashboard

#### Dashboard with Calm Score Persistence (`yanaspeak.tsx`) ✅ NEW
- Home screen with "Today's Calm Score: ❤️ 7"
- **Calm score saved to AsyncStorage daily**
- +/- buttons to adjust calm manually
- Jesus Mode increases calm score by 1
- Quick Nudge gives +0.5 boost
- Animated progress ring in gold
- Pulsing heart animation

#### Profile Tab (`profile.tsx`)
- "Your Vibe" section with editable fields
- Witty mornings, prayer calm, quiet evenings
- Invite code display (PIN: 2424)
- Share button for email/link invites
- Settings links: Notifications, Privacy, Help

#### Responsive Design
- Warm theme throughout
- Haptics on tap (expo-haptics)
- Rounded corners everywhere
- No harsh colors or bars

## Backend Endpoints

### TTS Audio Generation
```
GET /api/yanaspeak/welcome-audio
- Returns MP3 audio file
- OpenAI TTS with nova voice
- 0.8x speed for soft/breathy effect

GET /api/yanaspeak/welcome-audio-base64
- Returns base64 encoded audio
- For embedding in frontend
```

## File Structure

```
/app/frontend/app/
├── theme.ts              # Theme colors + scriptures database
├── splash.tsx            # Animated splash + TTS audio
├── yanaspeak.tsx         # Dashboard + calm score persistence
├── profile.tsx           # User profile + invite
├── playbook.tsx          # Updated with warm theme
├── _layout.tsx           # Root layout with Jesus Mode button
└── components/
    └── JesusModeModal.tsx  # Scripture + breathing modal

/app/backend/
├── server.py             # Includes TTS endpoints
└── .env                  # EMERGENT_LLM_KEY for TTS
```

## Technical Details

### Audio Integration
- **expo-av** for audio playback
- **OpenAI TTS** via emergentintegrations library
- Voice: nova (energetic but warm)
- Speed: 0.8x (slow, breathy)
- Format: MP3
- Cached for 24 hours on backend

### Calm Score Persistence
- **AsyncStorage** for local storage
- Keys:
  - `yanaspeak_calm_score`: Current day's score
  - `yanaspeak_calm_history`: Last 30 days
- Auto-resets daily with default score of 7
- Range: 1-10

### Animations
- React Native Animated API
- Pulse animations for hearts
- Breathing cycle: 4s inhale → 2s hold → 4s exhale
- Fade transitions between screens

### Navigation
- Expo Router file-based routing
- Splash → Dashboard → Profile/Playbook flows

## What's Working
- ✅ Splash screen with animations + TTS audio
- ✅ Dashboard with persistent Calm Score
- ✅ Jesus Mode modal with scriptures (increases calm)
- ✅ Quick Nudge (mini calm boost)
- ✅ Warm cream/gold theme
- ✅ Profile with invite sharing
- ✅ Haptic feedback
- ✅ Backend TTS endpoint

## Known Issues
- Ngrok tunnel is unstable (infrastructure issue)
- This affects live preview but not the actual code

## PIN / Credentials
- App PIN: `2424` (used for invite sharing)
- Backend uses EMERGENT_LLM_KEY for TTS

## Next Steps (Future)
1. Voice recording feature (Speak button)
2. Push notifications
3. Calm score analytics/trends
4. Share calm score to social

## Date
February 21, 2026 - Added TTS audio + calm score persistence
