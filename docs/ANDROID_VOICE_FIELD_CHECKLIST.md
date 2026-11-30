# ASHA Udhavi — Low-Cost Android Field-Testing Checklist (Voice & Offline)

> **Purpose:** Automated Vitest/jsdom tests verify deterministic parsing, validation, and UI state transitions using *mocked* speech transcripts (`MockSpeechRecognition`). They do **not** prove real-world acoustic accuracy. Complete every item below on target hardware before any controlled pilot.

## Target Test Devices & Conditions
- **Devices:** Entry-level Android smartphones (2–3 GB RAM, Android 11–14, Chrome Mobile).
- **Regions & Locales:**
  - Tamil Nadu: `ta-IN` (rural dialect accents + mixed English terms).
  - Bihar: `hi-IN` (rural dialect accents + mixed English terms).
- **Environments:** Quiet room, household courtyard with children/animals, roadside ambient noise.

---

## Field Verification Matrix

| # | Test Scenario | Expected System Behaviour | Pass / Fail | Notes |
|---|---|---|---|---|
| 1 | **Tamil Spoken Visit (`ta-IN`)** — *"லட்சுமி எட்டு மாத கர்ப்பிணி BP 150 பை 100 தலைவலி இரும்பு மாத்திரை எடுக்கவில்லை"* | Recognizes Lakshmi, Month 8, BP `150/100`, Headache, Iron `not_taken`; reads back confirmation card; triggers PHC referral alert on confirm. | [ ] | |
| 2 | **Hindi Spoken Visit (`hi-IN`)** — *"लक्ष्मी आठ महीने गर्भवती बीपी 150 बटा 100 सिरदर्द आयरन की गोली नहीं खाई"* | Recognizes Lakshmi, Month 8, BP `150/100`, Headache, Iron `not_taken`; reads back confirmation in Hindi. | [ ] | |
| 3 | **Mixed English Medical Terms** — *"Kavitha 5 months pregnant, BP 120 by 80, sugar normal, iron tablet taken"* | Correctly extracts `Kavitha`, `5`, `120/80`, `taken`; no false high-risk alert. | [ ] | |
| 4 | **Silence Auto-Stop (~2s)** | Recording stops automatically ~2 seconds after worker finishes speaking without tapping stop. | [ ] | |
| 5 | **Background Noise / Low Confidence** | Prompts worker to repeat; after 2 failures, displays large tap-based choices instead of keyboard. | [ ] | |
| 6 | **TTS Voice Availability Check** | If Tamil/Hindi TTS voice pack is missing on device, banner displays spoken text clearly and does not fail silently. | [ ] | |
| 7 | **Offline Mode (`Airplane Mode`)** | Displays offline warning for cloud `SpeechRecognition`; `MediaRecorder` records audio as `Pending transcript` without saving an unconfirmed visit. | [ ] | |
| 8 | **Pending Transcript Cleanup** | Playing back pending audio, confirming via tap/voice, and verifying temporary audio blob is deleted afterward. | [ ] | |
| 9 | **Network Recovery & Sync** | Exiting Airplane Mode flushes queued visits/households/referrals to FastAPI backend and updates status from `waiting_to_sync` to `synced`. | [ ] | |
| 10 | **App Reload Offline** | Reloading the PWA in Chrome with Airplane Mode enabled loads the app shell via Service Worker and retains all IndexedDB records. | [ ] | |
