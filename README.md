# PocketBridge AI

**Google #BuildHybridAI 2026 Hackathon Submission**

> PocketBridge AI is a hybrid-AI study workspace that transforms student notes into structured explanations, 5-card interactive flashcard decks, 5-question multiple-choice practice quizzes, and deterministic mistake reviews. It prioritizes on-device Chrome Gemini Nano execution, automatically falls back to cloud Gemini via Firebase AI Logic when needed, and preserves study materials locally in the browser with verified per-artifact provenance.

---

## Overview for Hackathon Judges

### The Problem
AI-powered study tools often operate as disposable chat windows: students ask for an explanation, read it once, and lose context. They cannot easily test their recall, review past mistakes, or study without constant cloud connectivity and recurring token costs.

### The Solution
PocketBridge AI turns raw student notes into an integrated active-learning loop:
1. **Explain:** Break down dense subject notes into structured academic explanations with clear headings and paragraphs.
2. **Practice:** Generate 5 targeted flashcards and 5-question multiple-choice practice quizzes.
3. **Review Mistakes (Zero-AI):** Score quizzes deterministically against the generated answer key, isolate incorrect answers, and allow students to retry missed questions using existing browser data without triggering fresh AI requests.
4. **Local-First Retention:** All study materials persist per note in the browser, providing instant access for returning students.

### Key Differentiation
- **Transparent Provenance per Artifact:** PocketBridge AI never guesses or fakes AI inference sources. It inspects `response.inferenceSource` directly from the Firebase AI Logic SDK and labels each generated material as either `On-device (Gemini Nano)` or `Cloud AI (Gemini)`. When reopened from storage, materials display `Saved in browser · On-device` or `Saved in browser · Cloud AI`.
- **Zero-AI Mistake Review:** Retrying missed quiz questions or re-reading saved flashcards runs entirely from local browser storage, incurring zero token costs, no additional AI-generation wait, and no new AI-generation request.
- **Fail-Closed Storage Architecture:** Generated materials are strictly linked to existing local notes with fail-closed validation (`requireActiveNote`), preventing accidental overwrites or resurrection of deleted note data.
- **Ink on Paper — Active Academic Workspace:** Designed for focused study with warm paper surfaces, refined ink typography, an active study workspace directly beneath the header, accessible keyboard navigation, and Leave Quiz progress safeguards.
- **Tactile Microinteractions & Accessible Feedback:** Universal 120ms transitions, 97.5% press compression, subtle hover states, role="button" feedback, truthful download initiation announcements (`role="status"`), and full reduced-motion compliance.

---

## Live Demo & References

- **Live Application:** [https://pocketbridge-ai.web.app](https://pocketbridge-ai.web.app)
- **GitHub Repository:** [https://github.com/YashRaj-IITM/pocketbridge-ai](https://github.com/YashRaj-IITM/pocketbridge-ai)
- **Hackathon Platform:** [Google #BuildHybridAI on Devpost](https://firebasehybridaihackathon.devpost.com/rules)
- **Official Documentation:** [Firebase AI Logic Hybrid Inference (Web)](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started)

---

## Implemented Features

| Feature | Description | Implementation / Model |
|---|---|---|
| **Active Study Workspace** | Prominent study section directly beneath header with quick note switcher and saved artifact tags | Contextual study orchestrator (`NotesView.tsx`) |
| **Unified Note Library** | Single cohesive grid with pinned notes first, clear scholarly badges, and no empty row gaps | Unified note flow with responsive column stacking |
| **Note & Subject Management** | Create, edit, organize notes by subject with color-coded badges and icons | Browser-local persistence (`localStorage`) |
| **Search, Tags & Pinned Notes** | Full-text instant search across titles and content, multi-tag filtering, pinned notes | In-memory indexing with local persistence |
| **Reading Theme Controls** | Header quick-access popover + Settings radio group (Light, Dark, System) | Mutual exclusion theme engine (`src/lib/theme.ts`) |
| **Tactile Microinteractions** | Restrained 97.5% click compression, 120ms transitions, truthful download initiation feedback | CSS-first interactions with `prefers-reduced-motion` |
| **Clean Note Previews** | Safe regex markdown cleaner stripping headings, fences, and math without HTML injection | `formatNotePreview.ts` with 10 unit tests |
| **AI Explanations** | Concept breakdown with structured headings, bulleted lists, and comfortable reading measures | Hybrid inference: Chrome Gemini Nano or cloud Gemini |
| **AI Flashcards (5 Cards)** | 5-card interactive deck with tap-to-flip feedback, progress indicators, and keyboard controls | Grammar-constrained fixed-field schema (`card1..card5`) |
| **AI Quizzes (5 MCQs)** | 5-question multiple-choice quiz with randomized options and verified correct answers | Semantic distractor schema (`answer` + `distractor1..3`) |
| **Deterministic Grading** | Verified answer-key matching, calculating exact score and identifying missed questions | Client-side deterministic grading engine |
| **Saved Materials per Note** | Explanations, flashcard decks, and latest quiz results persist per note for returning students | Scoped browser storage schema (`pb_study_materials_v1`) |
| **Mistake Review & Retry** | Dedicated review flow isolating missed questions with one-click deterministic retry | Re-grades from stored quiz state without fresh AI requests |
| **Artifact Provenance Labels** | Transparent display of whether each specific artifact was generated on-device or via cloud | Verified SDK response attribution (`response.inferenceSource`) |
| **Safe AI Cancellation** | Immediate abort of in-flight AI generation via AbortController, preventing late state or writes | Native web `AbortController` bound to component lifecycle |
| **Leave Quiz Safeguard** | Accessible confirmation dialog (`role="alertdialog"`) preventing accidental quiz progress loss | Trap-focused modal alert with keyboard support |
| **Firebase App Check** | Helps mitigate automated backend abuse and quota theft | App Check with reCAPTCHA Enterprise (`ReCaptchaEnterpriseProvider`) |
| **Consolidated Settings** | 3 streamlined sections: Appearance & Storage, AI Engine & Diagnostics, and Privacy & Reset | Compact layout reducing vertical scroll depth |

---

## Hybrid AI Architecture

PocketBridge AI routes all AI generation through a single unified integration point using the official Firebase AI Logic SDK with `InferenceMode.PREFER_ON_DEVICE`.

```
                    User triggers AI tool
          (Explain Concept / Flashcards / Practice Quiz)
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
    Chrome Gemini Nano            Google AI Backend (Gemini)
  (On-device local execution)    (gemini-3.5-flash-lite fallback)
             │                                 │
             └────────────────┬────────────────┘
                              │
                              ▼
            result.response.inferenceSource
              ('on_device' or 'in_cloud')
                              │
                              ▼
            UI displays verified provenance badge:
       [On-device · Gemini Nano] or [Cloud AI · Gemini]
                              │
                              ▼
            Saved locally in pb_study_materials_v1
           (Subsequent reviews require zero AI calls)
```

### Runtime Routing & Provenance Guarantees
- **On-Device Preference:** When running on a supported desktop Chrome browser with Gemini Nano provisioned, inference executes entirely on the local device via Chrome's Prompt API adapter.
- **Transparent Cloud Fallback:** When on-device AI is unsupported (e.g. mobile browsers), unavailable, downloading, or encounters an execution failure, the SDK automatically routes the request to Google's cloud model (`gemini-3.5-flash-lite`).
- **Strict Provenance Truthfulness:** Provenance is never assumed or hardcoded. The UI reads `result.response.inferenceSource` returned by the Firebase SDK to set the badge (`On-device` vs `Cloud AI`). When reopened from storage, materials display `Saved in browser · On-device` or `Saved in browser · Cloud AI`.

---

## Technical & Privacy Disclosures

To ensure transparency and rigorous accuracy:

1. **Browser-Local Workspace:**
   PocketBridge AI is a browser-local study notebook. Notes and saved study materials are stored in the client's `localStorage`. Opening the application for the first time requires an internet connection to fetch the web application bundle from Firebase Hosting.
2. **On-Device Web Inference Compatibility:**
   On-device inference via the Chrome Prompt API is supported on compatible desktop versions of Google Chrome (Chrome 128+) where Gemini Nano is enabled and sufficient system resources (storage and GPU/NPU) are available. It does not universally require Canary or Dev channels if desktop Chrome supports the Prompt API flags.
3. **Mobile Browsers:**
   Mobile browsers (including Chrome for Android and Safari on iOS) do not currently provide web access to Gemini Nano via the Prompt API. On mobile devices, new AI requests automatically utilize the cloud fallback through Firebase AI Logic, while all saved notes and review features function locally in the browser.
4. **Privacy & Cloud Fallback Disclosure:**
   PocketBridge AI does not claim that all prompts remain permanently on the client device. When cloud fallback is triggered, the prompt (containing the selected note title and text) is transmitted over secure HTTPS to Google's AI backend via Firebase AI Logic. The provenance badge explicitly informs the student where the generation took place.
5. **AI Accuracy & Deterministic Grading:**
   PocketBridge AI guarantees **deterministic grading against the generated answer key** (i.e. if the key says option B is correct, choosing B will always yield a point). However, questions and answer keys are AI-generated. Verify important answers against your study notes.
6. **Zero-AI Mistake Review:**
   Reviewing missed quiz questions or retrying them operates strictly on existing stored quiz data. It does not issue a new inference request to Gemini Nano or the cloud.
7. **Educational Purpose:**
   PocketBridge AI is an active-learning tool designed for revisiting saved study materials over time. It makes no claims of scientifically proven grade improvements, test score guarantees, or educational outcomes.

---

## 5-Minute Quick Judge Test

Follow these steps to evaluate the end-to-end learning loop:

1. **Open the Application:** Navigate to [https://pocketbridge-ai.web.app](https://pocketbridge-ai.web.app).
2. **Create a Note:**
   - Click **+ New Note** in the top navigation.
   - Title: `Photosynthesis Light Reactions`
   - Content: `In the light-dependent reactions of photosynthesis, chlorophyll inside the thylakoid membranes absorbs sunlight. Water molecules are split through photolysis, releasing oxygen as a byproduct. High-energy electrons pass through the electron transport chain, generating ATP and NADPH to power the Calvin cycle.`
   - Assign to the **Science** subject and click **Save Note**.
3. **Select Note for Study:**
   - Click the note card. Notice the **Active Study** indicator and the **Active Study Workspace** bar appearing directly beneath the header.
4. **Generate an Explanation:**
   - Click **Explain Concept** in the active study bar.
   - Notice the truthful loading feedback (`Generating explanation...`).
   - Observe the editorial layout with clean headings and paragraphs, along with the actual provenance badge (`On-device · Gemini Nano` on supported Chrome, or `Cloud AI · Gemini` via cloud fallback).
   - Close the modal.
5. **Take a Practice Quiz:**
   - Click **Practise Quiz**.
   - Answer the 5 multiple-choice questions. Select at least one incorrect answer intentionally to test the mistake review flow.
   - Submit the quiz to view the circular score ring and the outcome breakdown.
6. **Review Mistakes (Zero-AI):**
   - Click **Review Mistakes**. Notice the missed questions listed with your answer and the correct answer.
   - Click **Retry Missed Questions** to test recall. Notice that no new AI-generation request occurs—it executes instantly from browser data.
7. **Verify Persistence Across Reload:**
   - Hard refresh the page (`Cmd+R` / `Ctrl+F5`).
   - Select your note. Notice the Active Study Workspace immediately reflects: `✓ Explanation saved`, `✓ Quiz: score/5`, and offers a direct `Mistakes (N)` button without regenerating content.

---

## Technology Stack

- **Frontend Core:** React 19, TypeScript, Vite 8
- **Styling & Design System:** Tailwind CSS v4 (CSS-first, Ink on Paper — Refined Academic Minimalism design tokens)
- **Hybrid AI Integration:** Official Firebase SDK `^13.4.0` with `InferenceMode.PREFER_ON_DEVICE`
- **On-Device Engine:** Chrome Prompt API (`window.LanguageModel` / `window.ai`) running Gemini Nano on supported desktop Chrome
- **Cloud AI Engine:** Google Cloud Gemini (`gemini-3.5-flash-lite`) via Firebase AI Logic
- **Endpoint Security:** Firebase App Check with reCAPTCHA Enterprise (`ReCaptchaEnterpriseProvider`)
- **Icons & Semantics:** `lucide-react`
- **Quality Assurance:** `oxlint` (0 errors, 0 warnings across 50 files), Node.js native test runner (`node --test`)
- **Hosting:** Firebase Hosting with custom domain configuration

---

## Automated Verification Suite

PocketBridge AI maintains a comprehensive automated testing suite with **108 unit, integration, and regression tests** verifying all core study logic, schema parsers, lifecycle safety, storage contracts, and cross-view study tool dispatch:

```bash
# Run automated test suite
npm test
# Result: 108 tests passing across 9 suites (0 failures, 0 skipped, ~350ms)

# Run TypeScript type check
npx tsc -b
# Result: 0 errors

# Run linter
npm run lint
# Result: 0 warnings, 0 errors across 52 files (oxlint)

# Run production build
npm run build
# Result: Clean build in ~280ms (dist/ bundle ready for production)
```

### Test Suite Structure:
- `tests/parseFlashcards.test.ts` (25 tests): Fixed-field on-device flashcard JSON normalization, markdown strip, missing field rejection, quote escaping.
- `tests/quizParser.test.ts` (21 tests): Semantic distractor schema parsing, all 24 distractor permutation checks, duplicate option rejection, deterministic grading.
- `tests/storageStudyMaterials.test.ts` (15 tests): Schema versioning (`pb_study_materials_v1`), fail-closed note existence validation (`requireActiveNote`), quota error handling, and corruption recovery.
- `tests/theme.test.ts` (10 tests): Light/Dark/System theme preferences, storage persistence, custom window events, and class mutual exclusivity.
- `tests/formatNotePreview.test.ts` (10 tests): Safe markdown cleaning (stripping `#`, `*`, code fences, math) and word-boundary truncation without trailing punctuation.
- `tests/review.test.ts` (8 tests): Missed question extraction, deterministic re-scoring, in-progress answer state tracking, and progress protection.
- `tests/sidebarStudyTools.test.ts` (7 tests): Cross-view study tool activation, pinned-first active note resolution, empty note fallback, and modal dispatch across all views.
- `tests/cancellation.test.ts` (6 tests): AbortController propagation, suppression of unhandled rejections, prevention of late state updates, and storage write isolation after user cancellation.
- `tests/noteSelection.test.ts` (6 tests): Note selection resolver, fallback order, and active study note isolation across notes.

---

## Entrant Contribution, Human Stewardship & AI Collaboration

In accordance with official hackathon rules and integrity standards:

1. **Entrant Role & Product Stewardship:**
   - The entrant defined the product vision, established requirements, directed iterative development, evaluated competing designs, commissioned independent UI/UX reviews, manually tested the application, and provided implementation feedback.
   - Conceived to address a genuine student dilemma: converting disposable chat-AI sessions into an integrated active-learning workspace with local persistence, zero-token mistake reviews, and verifiable inference provenance.

2. **Collaborative AI Tool Usage:**
   - Google Antigravity, ChatGPT, Gemini, Claude, and Canva were used to assist with implementation, research, design exploration, technical review, and project planning.
   - Code implementation, prompt engineering, structured schemas, tests, and documentation were produced iteratively through human direction and AI assistance.
   - All code and assets were verified with TypeScript compilation, linting, a 101-test automated test suite, and manual browser testing across desktop and mobile viewports.

3. **Independent Submission & Institutional Disclaimer:**
   - PocketBridge AI is an independent hackathon entry created by Yash Raj, a student at IIT Madras, for the Google #BuildHybridAI 2026 Hackathon.
   - This project is submitted in an individual capacity and carries no official institutional endorsement, sponsorship, or certification from IIT Madras.

---

## Hackathon Development History

All development for PocketBridge AI was conducted during the official **Google #BuildHybridAI 2026 Hackathon** window (November 11 – December 1, 2026):

- **Nov 20, 2026 (`69109c0`, `32462cc`):** Initial repository setup, local study notebook foundation, subject categorization, tags, and search.
- **Nov 20, 2026 (`c759476`, `8436956`, `024c871`):** Real on-device AI diagnostics via Chrome Prompt API, initial prompt implementations for AI explanations and 5-card flashcards.
- **Nov 21, 2026 (`aca8e59`, `fca1461`, `a4d5a12`):** 5-question AI quiz implementation, integration of the official Firebase AI Logic SDK with `InferenceMode.PREFER_ON_DEVICE`, and cloud fallback with `gemini-3.5-flash-lite`.
- **Nov 21, 2026 (`1d914dd`):** Documentation, open-source Apache 2.0 licensing, and environment templates.
- **Nov 23, 2026 (`789c926`, `c042759`, `a242d18`):** Schema stabilization with fixed-field structured output for Gemini Nano, quiz answer key integrity, Firebase Hosting deployment, and App Check integration.
- **Nov 23, 2026 (`c88f077`, `e082d11`):** Persistent study materials architecture (`pb_study_materials_v1`), zero-AI Mistake Review flow, and Leave Quiz progress safeguard.
- **Nov 24, 2026 (`992335e`):** Quiet Academic Precision v2 UI polish, active study selection banner, end-to-end cancellation safety hardening, and mobile touch target ergonomics.
- **Nov 30, 2026 (`397e326`–`468f6da`):** Ink on Paper design identity, independent UX review integration, quick header appearance popover, 108 automated tests, Active Academic Workspace top layout, cross-view sidebar study tool activation, compact responsive 2-column settings, clean note preview formatting, and tactile microinteractions.

---

## Enabling On-Device AI in Google Chrome

To test on-device inference using Chrome's Gemini Nano:

1. **Compatible Browser:** Use a recent desktop release of Google Chrome (Chrome 128+ recommended) on macOS, Windows, or Linux.
2. **Enable Flags:**
   - Navigate to `chrome://flags/#prompt-api-for-gemini-nano` and set to **Enabled**.
   - Navigate to `chrome://flags/#optimization-guide-on-device-model` and set to **Enabled BypassPerfRequirement**.
   - Relaunch Chrome.
3. **Verify Model Provisioning:**
   - Navigate to `chrome://components/`.
   - Locate **Optimization Guide On Device Model**.
   - If the version displays `0.0.0.0` or shows an update, click **Check for update** to initiate the background model download (~1.5–2 GB).
4. **App Diagnostics:**
   - Open PocketBridge AI, click **Settings → AI Engine & Diagnostics**, and click **Check Availability**. Once provisioned, the status will indicate `On-device AI ready`.

If on-device AI is not available, PocketBridge AI automatically uses the cloud fallback model, displaying `Cloud AI (Gemini)` on generated materials.

---

## Local Development & Setup

### 1. Clone & Install
```bash
git clone https://github.com/YashRaj-IITM/pocketbridge-ai.git
cd pocketbridge-ai
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```
Configure your Firebase project credentials in `.env.local`:
```ini
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id
VITE_CLOUD_MODEL=gemini-3.5-flash-lite
VITE_RECAPTCHA_ENTERPRISE_SITE_KEY=your-recaptcha-site-key
```

### 3. Run Development Server
```bash
npm run dev
# Starts local Vite development server at http://localhost:5173
```

---

## License

This project is open source and available under the [Apache License 2.0](LICENSE).
