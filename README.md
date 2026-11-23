# PocketBridge AI

**Google #BuildHybridAI 2026 hackathon submission**

An offline-first learning assistant for students with unreliable internet access, powered by genuine hybrid AI inference: Chrome's on-device Gemini Nano via the [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api), with automatic cloud fallback through the official [Firebase AI Logic](https://firebase.google.com/docs/ai-logic) Hybrid Inference SDK.

---

## Features

| Feature | Status | Technology / Model |
|---|---|---|
| Notes, subjects, tags, pin, search | ✅ Working | Local data persistence (`localStorage`) |
| On-device AI — Explain note | ✅ Working | Chrome Prompt API (Gemini Nano) |
| On-device AI — Flashcards (5 cards) | ✅ Working | Fixed-field structured output (`card1..card5`) |
| On-device AI — Quiz (5 MCQs) | ✅ Working | Semantic distractor schema (`answer` + `distractor1..3`) |
| Cloud AI fallback — all features | ✅ Working | Firebase AI Logic (`gemini-3.5-flash-lite`) |
| Hybrid inference badge (On-device / Cloud AI) | ✅ Live in UI | Real-time SDK provenance attribution |
| AI Diagnostics (Prompt API availability) | ✅ Working | Settings → AI Diagnostics |
| Unified study note context | ✅ Working | Shared note selection across study tools |
| Dark mode | ✅ Working | System preference |

---

## Hybrid AI Architecture

PocketBridge AI routes all AI generation through a single integration point using the official Firebase AI Logic SDK with `InferenceMode.PREFER_ON_DEVICE`.

```
                    User triggers AI tool
                    (Explain / Flashcards / Quiz)
                              │
                              ▼
                 generateContent() in hybridAI.ts
                              │
                              ▼
                     Firebase AI Logic SDK
               (InferenceMode.PREFER_ON_DEVICE)
                              │
             ┌────────────────┴────────────────┐
             │                                 │
             ▼                                 ▼
      ChromeAdapter                     Cloud Fallback
    Chrome Gemini Nano              Google AI Backend (Gemini)
  (On-device local execution)      (Automatic when on-device fails)
             │                                 │
             └────────────────┬────────────────┘
                              │
                              ▼
            result.response.inferenceSource
             ('on_device' or 'in_cloud')
                              │
                              ▼
            UI displays verified provenance badge:
             [On-device] or [Cloud AI (Gemini)]
```

### Routing & Provenance Guarantees
- **On-Device Preference:** The SDK attempts on-device inference via Chrome's Gemini Nano first.
- **Automatic Cloud Fallback:** If Chrome does not support the Prompt API, or if Gemini Nano is not downloaded or encounters an execution failure, the SDK automatically and seamlessly falls back to Google's cloud model (`gemini-3.5-flash-lite`).
- **Transparent Attribution:** The UI badge in every study modal and feature card dynamically displays whether the completed output was generated **On-device** or via **Cloud AI**.

---

## Offline Capabilities: What Works Offline

To be transparent about offline capabilities, PocketBridge AI distinguishes operational tiers:

1. **Local Data & Study Material Persistence (100% Offline):** Saved notes and generated materials (explanations, flashcards, completed quiz attempts) are stored locally in this browser via `localStorage`. Creating, editing, organizing, and deleting notes works completely offline, and already-loaded saved content can be reviewed without new AI inference.
2. **Offline AI Generation (Conditional):** Generating new study materials offline requires a compatible, provisioned on-device model (Chrome's Gemini Nano via the Prompt API). When on-device AI is available, generation runs locally without sending data over the network.
3. **Cloud Fallback Authorization:** When on-device AI is absent or unsupported, cloud inference requires active network connectivity and valid Firebase authorization (App Check / reCAPTCHA Enterprise).
4. **Application Loading:** Opening the web application from scratch or performing a hard refresh while offline is not guaranteed without a pre-cached service worker, as the browser must initially fetch the static web bundle.

---

## Privacy & Cloud Fallback Notice

- **Local Storage:** All student notes and study history are stored locally in the browser.
- **Hybrid Data Processing:** When generating AI explanations, flashcards, or quizzes, the app prefers processing the selected note locally on your device.
- **Cloud Fallback Disclosure:** If local AI is unsupported or unavailable on the user's browser, the prompt (note title and text) is sent to Google's cloud AI through Firebase AI Logic. The provenance badge explicitly confirms whether the response was generated locally or in the cloud. Users should avoid submitting sensitive personal information they do not want processed by cloud services.

---

## Tech Stack

- **Frontend:** React 19, TypeScript 7, Vite 8
- **Styling:** Tailwind CSS v4 (CSS-first, no legacy config file)
- **AI Integration:** Firebase SDK `^13.4.0` (`@firebase/ai`) with `InferenceMode.PREFER_ON_DEVICE`
- **On-Device Model:** Gemini Nano via Chrome Prompt API (`window.LanguageModel` / `window.ai`)
- **Cloud Model:** `gemini-3.5-flash-lite` (Google AI backend via Firebase AI Logic)
- **Security:** Firebase App Check with reCAPTCHA Enterprise
- **Icons:** `lucide-react`
- **Linting & Testing:** `oxlint` (0 warnings, 0 errors), Node native test runner (`node --test`)

---

## Quick Start

### 1. Prerequisites
- **Node.js:** v20+ (tested on Node v24)
- **Browser for On-Device AI:** Chrome desktop (Chrome 127+ with Prompt API enabled, or Chrome 139+ with Prompt API standard)
- **Firebase Project:** A Firebase project with Firebase AI Logic enabled (for cloud fallback and App Check)

### 2. Clone and Install

```bash
git clone https://github.com/<your-org>/pocketbridge-ai.git
cd pocketbridge-ai
npm install
```

### 3. Configure Environment Variables

Create `.env.local` based on `.env.example`:

```bash
cp .env.example .env.local
```

Configure your Firebase project credentials in `.env.local`:

```ini
# Firebase Web App Config (Firebase Console → Project Settings → General → Your apps)
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id

# Optional Cloud Model override (defaults to gemini-3.5-flash-lite)
VITE_CLOUD_MODEL=gemini-3.5-flash-lite

# Firebase App Check (reCAPTCHA Enterprise score-based site key)
VITE_RECAPTCHA_ENTERPRISE_SITE_KEY=your-recaptcha-enterprise-site-key

# Local development debug token for App Check on localhost (optional)
# VITE_APPCHECK_DEBUG_TOKEN=your-debug-token
```

> **Note on Firebase Config:** The six `VITE_FIREBASE_*` variables are required to initialize the Firebase AI Logic SDK. If `.env.local` is omitted, note taking and local organization continue to work, but AI features display an informational notice that Firebase AI Logic is not configured.

### 4. Development & Testing

```bash
# Start local development server at localhost:5173
npm run dev

# Run automated test suite (56 unit and regression tests)
npm test

# Run linter (must report 0 warnings and 0 errors)
npm run lint

# Build production bundle to dist/
npm run build
```

---

## Enabling On-Device AI in Chrome

On-device inference runs locally using Chrome's built-in Gemini Nano model.

| Requirement | Detail |
|---|---|
| **Browser** | Chrome desktop (Chrome 127+ with experimental flags, or Chrome 139+) |
| **Flag** | `chrome://flags/#prompt-api-for-gemini-nano` → **Enabled** |
| **Optimization Guide** | Open `chrome://components/` → find **Optimization Guide On Device Model** → click **Check for update** |
| **Storage / RAM** | ~22 GB free disk space, 4 GB+ RAM |
| **Context** | Secure context (`https://` or `localhost`) |

In PocketBridge AI, navigate to **Settings → AI Diagnostics** and click **Check AI Availability** to verify whether your browser reports Gemini Nano as `available`. You can also click **Prepare On-Device Model** to trigger model preparation after an explicit user gesture.

---

## Firebase App Check & Security

- **Endpoint Protection:** Firebase App Check with reCAPTCHA Enterprise protects cloud AI endpoints from abuse and quota theft.
- **Production Safety:** App Check debug tokens are strictly guarded by `import.meta.env.DEV` and are completely stripped from production builds.
- **Zero Secrets in Code:** All configuration values are loaded from `VITE_*` environment variables. `.env.local` is listed in `.gitignore` and is never committed.

---

## Deployment to Firebase Hosting

A minimal `firebase.json` is included for hosting the single-page application from `dist`:

```bash
# 1. Build production assets
npm run build

# 2. Deploy to your configured Firebase project
firebase deploy --only hosting
```

---

## Project Structure

```
src/
  lib/
    firebase.ts          Firebase app + App Check + AI Logic initialization
    hybridAI.ts          generateContent() wrapper with PREFER_ON_DEVICE
    flashcardParser.ts   Fixed-field flashcard parser (card1..card5)
    quizParser.ts        Semantic distractor quiz parser (answer + distractor1..3)
    noteSelection.ts     Unified study note selection resolver
    storage.ts           localStorage CRUD helper
    colors.ts            Subject colour palette
  hooks/
    useExplainNote.ts    Hybrid AI explanation hook
    useFlashcards.ts     Hybrid AI flashcards hook with fixed-field schema
    useQuiz.ts           Hybrid AI quiz hook with semantic distractor schema
    useAIDiagnostics.ts  Prompt API availability detection
    useNotes.ts          Notes state management
    useSubjects.ts       Subjects state management
    useSearch.ts         Full-text search
  components/
    AIFeatureCard.tsx    Study feature card with static Hybrid AI badge
    ExplainModal.tsx     Concept breakdown modal
    FlashcardsModal.tsx  Interactive flashcard deck modal
    QuizModal.tsx        Practice quiz modal with verified answer-key grading
    Sidebar.tsx          Desktop navigation with AI tool quick-actions
    NoteEditor.tsx       Note creation and edit modal
  views/
    NotesView.tsx        Main study dashboard with unified study note selection
    SubjectsView.tsx     Subject folders view
    SearchView.tsx       Search interface
    SettingsView.tsx     AI Diagnostics and privacy disclosure view
tests/
  parseFlashcards.test.ts  25 tests: flashcard parsing and normalization
  quizParser.test.ts       21 tests: quiz parsing, 24 permutations, grading
  cancellation.test.ts      5 tests: AbortController and lifecycle safety
  noteSelection.test.ts     5 tests: study note selection and fallback
```

---

## License

[Apache 2.0](LICENSE)
