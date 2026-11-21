# PocketBridge AI

**Google #BuildHybridAI 2026 hackathon submission**

An offline-first learning assistant for students with unreliable internet access, powered by genuine hybrid AI inference: Chrome's on-device Gemini Nano via the [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api), with automatic cloud fallback through [Firebase AI Logic](https://firebase.google.com/docs/ai-logic).

---

## Features

| Feature | Status |
|---|---|
| Notes with subjects, tags, pin, search | ✅ Working |
| Offline persistence (localStorage) | ✅ Working |
| On-device AI — Explain note | ✅ Chrome Prompt API (Gemini Nano) |
| On-device AI — Flashcards | ✅ Chrome Prompt API (Gemini Nano) |
| On-device AI — Quiz (5 MCQs) | ✅ Chrome Prompt API (Gemini Nano) |
| Cloud AI fallback — all features | ✅ Firebase AI Logic (Gemini 2.0 Flash) |
| Hybrid inference badge (on-device / cloud) | ✅ Live in UI |
| AI Diagnostics (LanguageModel.availability) | ✅ Settings → AI Diagnostics |
| Dark mode | ✅ System preference |

---

## Hybrid AI Architecture

```
User clicks "Explain note"
        │
        ▼
window.LanguageModel?        ← Chrome Prompt API check
   │          │
  yes         no ──────────────────────────┐
   │                                       │
   ▼                                       ▼
availability() === 'available'?    Firebase AI Logic
   │               │               (InferenceMode.PREFER_ON_DEVICE)
  yes              no                      │
   │               │               SDK tries ChromeAdapter first,
   ▼               ▼               then Gemini 2.0 Flash in cloud
Gemini Nano   Cloud fallback ──────────────┘
(on-device)   (if Firebase
               configured)
```

The UI badge in every AI modal and feature card shows **On-device** or **Cloud AI** so it is always transparent which path ran.

---

## Stack

- **React 19 + TypeScript 7 + Vite 8**
- **Tailwind CSS v4** (CSS-first, no config file)
- **Firebase ^13.4.0** — AI Logic with `InferenceMode.PREFER_ON_DEVICE`
- **Chrome Prompt API** (`window.LanguageModel`) — Gemini Nano
- **lucide-react** — icons
- **oxlint** — linting (0 warnings, 0 errors)

---

## Quick Start

### 1. Prerequisites
- Node 20+
- Chrome 127+ desktop (for on-device AI)
- A Firebase project with AI Logic enabled (for cloud fallback)

### 2. Clone and install

```bash
git clone https://github.com/<your-org>/pocketbridge-ai.git
cd pocketbridge-ai
npm install
```

### 3. Configure Firebase (cloud fallback)

```bash
cp .env.example .env.local
# Edit .env.local and fill in your Firebase project values
```

Get your config from: **Firebase Console → Project Settings → Your apps → Web app → Config**

Enable Firebase AI Logic: **Firebase Console → Build → AI Logic → Get started** (choose the Google AI backend).

If `.env.local` is absent or incomplete, the app works fully offline and on-device — no errors.

### 4. Run

```bash
npm run dev       # development server at localhost:5173
npm run build     # production build to dist/
npm run lint      # oxlint (must report 0 warnings, 0 errors)
```

---

## Enabling On-Device AI (Chrome Prompt API)

On-device inference uses Chrome's built-in Gemini Nano model. Requirements:

| Requirement | Detail |
|---|---|
| Browser | Chrome 127+ desktop (not mobile, not other browsers) |
| Flag | `chrome://flags/#prompt-api-for-gemini-nano` → **Enabled** |
| Restart | Required after enabling the flag |
| Model download | Open `chrome://components/` → find **Optimization Guide On Device Model** → click **Check for update** |
| Disk space | ~22 GB free |
| RAM | 4 GB+ available |
| Context | HTTPS or `localhost` (secure context) |

The app never downloads Gemini Nano itself — Chrome manages the model lifecycle.

---

## AI Diagnostics

Go to **Settings → AI Diagnostics → Check AI Availability** to run `window.LanguageModel.availability()` and see the exact result from your browser.

---

## Security

- No secrets in source code — all Firebase config comes from `VITE_*` environment variables
- `.env.local` is in `.gitignore` and is never committed
- No `npm audit fix --force` applied — the 4 high-severity `@grpc/grpc-js` findings are Firebase server-side Node dependencies that are never bundled to the browser

---

## Project Structure

```
src/
  lib/
    firebase.ts        Firebase app + AI Logic init (lazy, fault-tolerant)
    hybridAI.ts        generateContent() — hybrid inference entry point
    storage.ts         localStorage CRUD
    defaultData.ts     Seed data for first run
    colors.ts          Subject colour palette
  hooks/
    useExplainNote.ts  Hybrid AI explanation
    useFlashcards.ts   Hybrid AI flashcards
    useQuiz.ts         Hybrid AI quiz
    useAIDiagnostics.ts LanguageModel.availability() diagnostics
    useNotes.ts        Notes CRUD
    useSubjects.ts     Subjects CRUD
    useSearch.ts       Full-text search
  components/
    AIFeatureCard.tsx  Live card with on-device/cloud badge
    ExplainModal.tsx   Explanation dialog
    FlashcardsModal.tsx Flip-card study dialog
    QuizModal.tsx      MCQ quiz dialog
    ...
  views/
    NotesView.tsx      Main dashboard
    SubjectsView.tsx
    SearchView.tsx
    SettingsView.tsx   AI Diagnostics section
  types/
    index.ts
    languageModel.d.ts Chrome Prompt API ambient declarations
```

---

## License

[Apache 2.0](LICENSE)
