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

#### Splash Screen (`splash.tsx`)
- 3-sec animated sequence
- Beige background with warm theme
- Pulsing gold heart animation
- Text: "You're not alone. Speak."
- Subtle YanaSpeak branding
- Auto-redirects to main dashboard

#### Dashboard (`yanaspeak.tsx`)
- Home screen with "Today's Calm Score: ❤️ 7"
- Animated progress ring in gold
- Pulsing heart animation
- "Quick Nudge" gold button
- Action cards: Playbook, Pray, Speak, Profile
- Daily affirmation card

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

## File Structure

```
/app/frontend/app/
├── theme.ts              # Theme colors + scriptures database
├── splash.tsx            # Animated splash screen
├── yanaspeak.tsx         # Main dashboard
├── profile.tsx           # User profile + invite
├── playbook.tsx          # Updated with warm theme
├── _layout.tsx           # Root layout with Jesus Mode button
└── components/
    └── JesusModeModal.tsx  # Scripture + breathing modal
```

## Technical Details

### Theme System (`theme.ts`)
- Exported constants: THEME, SCRIPTURES, detectEmotion()
- 10+ scripture entries for different emotions
- Automatic emotion detection from user input

### Animations
- React Native Animated API
- Pulse animations for hearts
- Breathing cycle: 4s inhale → 2s hold → 4s exhale
- Fade transitions between screens

### Navigation
- Expo Router file-based routing
- Splash → Dashboard → Profile/Playbook flows

## What's Working
- ✅ Splash screen with animations
- ✅ Dashboard with Calm Score
- ✅ Jesus Mode modal with scriptures
- ✅ Warm cream/gold theme
- ✅ Profile with invite sharing
- ✅ Haptic feedback
- ✅ Backend health check

## Known Issues
- Ngrok tunnel is unstable (infrastructure issue)
- This affects live preview but not the actual code

## PIN / Credentials
- App PIN: `2424` (used for invite sharing)

## Next Steps (Future)
1. Voice recording feature (Speak button)
2. Session persistence
3. Audio welcome on splash
4. Calm score tracking over time
5. Push notifications

## Date
February 21, 2026 - Initial YanaSpeak v2 implementation
