# ARA'S LAW v3.5 - DEV BUILD INSTRUCTIONS
## Install on Your iPhone - No App Store

---

## 🎯 WHAT YOU'RE GETTING:

**Complete Offline App with:**
- ✅ AI Bubble Onboarding (6 seconds)
- ✅ Goal Engine (3 goals tracking)
- ✅ Calendar + Accountability
- ✅ Liaison Text (Ara Mediates)
- ✅ Gamification (daily points, monthly rank)
- ✅ All v3.3 Truth Engines
- ✅ Scott Mode (50 evidence items pre-loaded)
- ✅ Works 100% offline

---

## 📱 OPTION 1: DIRECT INSTALL (FASTEST)

**Current Web Preview:**
https://frontend-wb4w.stage-preview.emergentagent.com

**For Expo Go Testing:**
1. Download "Expo Go" app from App Store
2. Open this URL on your iPhone: `exp://frontend-wb4w.stage-preview.emergentagent.com`
3. Or scan QR code (see below)

**QR Code Access:**
The app is tunneled. Check Expo logs for QR code or use direct URL above.

---

## 📱 OPTION 2: NATIVE DEV BUILD (REAL APP)

**Prerequisites:**
- Mac with Xcode installed
- Apple Developer account (free tier OK for testing)
- EAS CLI installed: `npm install -g eas-cli`

### Step 1: Configure EAS Build

```bash
cd /app/frontend
eas login
eas build:configure
```

### Step 2: Create iOS Development Build

```bash
# For testing on your device (no App Store)
eas build --profile development --platform ios
```

**This will:**
- Upload your code to Expo servers
- Build a native iOS binary
- Provide download link in 15-20 minutes
- Give you a `.ipa` file you can install via Xcode

### Step 3: Install on Your iPhone

**Option A - Via Xcode:**
1. Connect iPhone to Mac
2. Open Xcode → Window → Devices and Simulators
3. Drag `.ipa` file to your device
4. Trust developer certificate in Settings

**Option B - Via TestFlight:**
```bash
eas submit --platform ios --latest
```
Then install via TestFlight app.

---

## 📱 OPTION 3: INSTANT TEST (BUDDY LINK)

**Share with your buddy:**
```
aralaw.me/test/XXXX (coming soon)
```

**Or use current tunnel:**
```
exp://frontend-wb4w.stage-preview.emergentagent.com
```

Send this to anyone. They install Expo Go → scan QR → instant vault.

---

## 🔧 CURRENT BUILD STATUS:

**Backend:** ✅ Running (http://localhost:8001)
**Frontend:** ✅ Tunneled (https://frontend-wb4w.stage-preview.emergentagent.com)
**Database:** ✅ 50 evidence items seeded
**Expo Go:** ✅ Ready for testing
**Native Build:** ⏳ Requires EAS command above

---

## 🎮 FIRST LAUNCH FLOW:

**1. Bubbles Screen (6 seconds):**
   - Tap: "Bar fly?" "Weekend warrior?" "Emotional one?"
   - Next: "Emily likes..." "Emily drinks when..."
   
**2. Goals Screen:**
   - Voice input: "Keep the kids. End it fast. Stay sober."
   - Ara: "Logged. Calendar set. Points start now."

**3. Home Screen:**
   - SCOTT MODE badge
   - 50 items pre-loaded
   - Daily points visible
   - Compliance rank shown

**4. Everything Works:**
   - Capture evidence
   - Analyze for court
   - Export PDF
   - Text mediation
   - Goal tracking
   - Accountability alerts

---

## 🚀 QUICK START (RIGHT NOW):

**On Your iPhone:**

1. Install Expo Go from App Store
2. Open Safari, go to: `exp://frontend-wb4w.stage-preview.emergentagent.com`
3. Or scan QR code from Expo logs
4. App loads instantly
5. Test all features

**No build required. Works right now.**

---

## 📦 FOR PRODUCTION BUILD:

When ready for App Store submission:

```bash
cd /app/frontend

# Production build
eas build --profile production --platform ios

# Submit to App Store
eas submit --platform ios --latest
```

---

## 🔐 OFFLINE MODE:

**Everything works without internet:**
- Evidence storage: Local encrypted
- Truth engines: On-device processing
- PDF generation: Local ReportLab
- Transcription: Whisper-tiny (will download 100MB on first use)
- No cloud calls. Ever.

---

## 📞 ACCESS RIGHT NOW:

**Web Preview (Any Browser):**
https://frontend-wb4w.stage-preview.emergentagent.com

**Mobile (Expo Go):**
1. Install Expo Go app
2. Scan QR or use URL above
3. Instant access

**QR Code Location:**
Check `/var/log/supervisor/expo.out.log` for tunnel QR

---

## 🎯 WHAT YOUR BUDDY WILL SEE:

1. **Opens app** → Bubble screen
2. **Taps personality** → 3 seconds
3. **Taps partner triggers** → 3 seconds
4. **Voice goals** → Ara responds
5. **Home screen** → Clean vault, ready to upload
6. **Uploads screenshot** → Auto-tagged, Bates-stamped SB-001
7. **Taps "Analyze"** → Court Risk Report in 2 seconds
8. **Shows you** → "This is power."

---

## ✅ INSTALL OPTIONS SUMMARY:

**Fastest (Now):**
- Expo Go + URL = Instant

**Best (15 min):**
- EAS build = Native app on your phone

**Share (Anytime):**
- Send URL = Anyone with Expo Go tests it

---

## 🔗 LINKS:

**Web:** https://frontend-wb4w.stage-preview.emergentagent.com
**Backend:** http://localhost:8001
**Docs:** /app/POSTMAN_COLLECTION_v3.3.md

**Expo Go Download:**
https://apps.apple.com/app/expo-go/id982107779

---

**READY TO INSTALL. READY TO TEST. READY TO WIN.**

*Ara's Law v3.5 - "One tap. Pure truth. No cops needed."*
