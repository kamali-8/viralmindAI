# VIRALMIND AI — Written Video Script Analyzer & Optimizer (Version 1)

VIRALMIND AI is a local-first AI web application that analyzes **written video scripts** and produces grounded, context-aware feedback to help content creators strengthen clarity, hooks, storytelling, pacing, engagement, and calls to action before recording.

> **Important scope boundary:** VIRALMIND AI analyzes **only written text scripts** (pasted text or uploaded `.txt`, `.pdf`, `.docx` files). It does **not** analyze video footage, audio, voice recordings, images, actual audience retention, or guarantee virality.

---

## Features

1. **Dashboard (`/`)** — Real-time metrics from SQLite (total scripts analyzed, average quality score, hooks generated, improved drafts), live Ollama connectivity banner, recent analyses, and quick access to all tools.
2. **New Script Analysis (`/analyze`)** — Paste a written script or upload `.txt`, `.pdf` (PyMuPDF), or `.docx` (python-docx). Edit extracted text before submitting. Live word count, character count, and estimated speaking duration (130–165 WPM range, 150 WPM baseline).
3. **Analysis Results (`/results`)** — Deterministic weighted content quality score (0–100), script summary, main topic, audience interpretation, uncertainty notes when context is missing, opening hook assessment, strengths, weaknesses, priority improvements, expandable 8-category breakdown, exact-passage recommendations (objective vs. subjective, optional flags, replacements & reasons), section-by-section analysis in original order, and TXT report export.
4. **Hook Laboratory (`/hooks`)** — Evaluates the original opening and generates 5 grounded alternatives: *Curiosity-based*, *Problem-based*, *Benefit-based*, *Storytelling-based*, and *Bold statement*, each with why it may work, how it differs, and a copy button.
5. **Script Improvement Studio (`/improve`)** — Choose focus areas (*Hook, Clarity, Storytelling, Pacing, Transitions, Engagement, Ending, CTA*), generate a meaning-preserving rewrite, inspect side-by-side comparison and explanations of changes/preserved elements, edit and save updated versions, copy, or download as TXT.
6. **Platform Optimization (`/platform`)** — Tailor scripts distinctly for *YouTube Long-form*, *YouTube Shorts*, *Instagram Reels*, and *TikTok* without blindly shortening long-form detail. Explains what changed and why for each platform.
7. **Creator Toolkit (`/toolkit`)** — Grounded generators for **10 video titles**, **5 thumbnail text suggestions**, **5 CTA alternatives**, **video description**, and **platform-specific hashtags**, each with copy buttons.
8. **Script History (`/history`)** — Persistent SQLite storage with search, platform filtering, inline renaming, reopening previous analyses, and deletion.
9. **Settings (`/settings`)** — Configure Ollama base URL, select from live installed local models, adjust timeout, temperature, and context window, and test connectivity.

---

## Scoring Framework

Overall content quality score is computed **deterministically in Python** from the AI's individual category scores using these weights:

| Category | Weight |
|---|---:|
| Hook Strength | 20% |
| Clarity | 15% |
| Curiosity | 15% |
| Audience Relevance | 15% |
| Storytelling and Flow | 10% |
| Pacing | 10% |
| Engagement | 10% |
| Call to Action (CTA) | 5% |

This score represents **written script quality**, not the probability of going viral.

---

## Architecture

```
Next.js (React + TypeScript + Tailwind CSS)   <-- HTTP/JSON -->   FastAPI + Pydantic (Python)
                                                                      ├── Document extraction (PyMuPDF, python-docx, TXT)
                                                                      ├── Single reusable Ollama AI service (JSON + retry)
                                                                      ├── Deterministic weighted scoring & duration estimator
                                                                      └── SQLite persistent database (storage/viralmind.db)
```

No LangChain, multi-agent frameworks, RAG, vector databases, or microservices are used.

### Folder Structure

```text
VIRALMIND AI/
├── frontend/
│   ├── app/
│   │   ├── analyze/page.tsx
│   │   ├── history/page.tsx
│   │   ├── hooks/page.tsx
│   │   ├── improve/page.tsx
│   │   ├── platform/page.tsx
│   │   ├── results/page.tsx
│   │   ├── settings/page.tsx
│   │   ├── toolkit/page.tsx
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── CategoryBar.tsx
│   │   ├── CopyButton.tsx
│   │   ├── Feedback.tsx
│   │   ├── ScoreRing.tsx
│   │   └── Sidebar.tsx
│   ├── hooks/
│   │   └── useActiveAnalysis.ts
│   ├── public/
│   ├── services/
│   │   ├── api.ts
│   │   └── constants.ts
│   ├── types/
│   │   └── index.ts
│   ├── .env.local.example
│   ├── next.config.ts
│   ├── package.json
│   ├── postcss.config.mjs
│   └── tsconfig.json
├── backend/
│   ├── app/
│   │   ├── api/routes.py
│   │   ├── core/config.py
│   │   ├── core/exceptions.py
│   │   ├── database/db.py
│   │   ├── prompts/templates.py
│   │   ├── schemas/script.py
│   │   ├── services/ai_service.py
│   │   ├── utils/document_parser.py
│   │   ├── utils/scoring.py
│   │   └── main.py
│   ├── .env.example
│   ├── requirements.txt
│   └── run.py
├── storage/                # SQLite database is created automatically here
├── .gitignore
└── README.md
```

---

## Technology Stack

- **Frontend:** Next.js 15, React 19, TypeScript, Tailwind CSS v4, lucide-react
- **Backend:** Python 3.12, FastAPI, Pydantic v2, httpx, python-multipart, python-dotenv
- **Document Extraction:** PyMuPDF (`pymupdf`), `python-docx`, UTF-8/CP1252/Latin-1 TXT decoding
- **AI:** Local Ollama (`/api/tags`, `/api/chat` with `format: "json"` and 1 controlled repair retry)
- **Database:** SQLite (WAL mode)

---

## Prerequisites

- **Python 3.12+** (Python 3.12 is recommended for prebuilt wheels on Windows)
- **Node.js 20+** and `npm`
- **Ollama** installed and running locally

---

## Ollama Installation & Model Setup

1. Install Ollama from https://ollama.com/download (or verify it is already installed with `ollama --version`).
2. Start the Ollama server if it is not already running:
   ```bash
   ollama serve
   ```
3. Check which models are already installed:
   ```bash
   ollama list
   ```
4. VIRALMIND AI defaults to **`qwen2.5:3b`** (an instruction-following model suitable for local hardware). If you want to pull it or try a larger model for higher analysis depth:
   ```bash
   ollama pull qwen2.5:3b
   # Optional higher-quality alternatives (if your RAM/VRAM allows):
   # ollama pull qwen2.5:7b
   # ollama pull llama3.1:8b
   ```
   > **Note:** Avoid embedding-only models such as `nomic-embed-text:latest` for script analysis. You can switch between installed models at any time from the **Settings** page.

---

## Environment Variables

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and customize as needed:

```env
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen2.5:3b
OLLAMA_TIMEOUT_SECONDS=180
OLLAMA_TEMPERATURE=0.2
OLLAMA_NUM_CTX=8192

DATABASE_PATH=../storage/viralmind.db
MAX_UPLOAD_SIZE_MB=5
MAX_SCRIPT_CHARS=40000
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
HOST=127.0.0.1
PORT=8000
```

> Settings updated inside the **Settings** page are saved in SQLite and override the defaults in `backend/.env`.

### Frontend (`frontend/.env.local`)

Copy `frontend/.env.local.example` to `frontend/.env.local`:

```env
BACKEND_INTERNAL_URL=http://127.0.0.1:8000
NEXT_PUBLIC_API_BASE_URL=
```

By default, Next.js proxies all `/api/*` requests to FastAPI internally so the entire app is accessed through a **single port (`http://localhost:3000`)** with no CORS issues.

---

## Installation Commands

### Backend Setup

From the project root (`VIRALMIND AI`):

```powershell
# Create virtual environment (Windows with Python 3.12)
py -3.12 -m venv backend\.venv

# Activate virtual environment
backend\.venv\Scripts\Activate.ps1

# Install dependencies
pip install -r backend\requirements.txt

# Create environment file (if not already present)
Copy-Item backend\.env.example backend\.env
```

### Frontend Setup

```powershell
cd frontend
npm install
Copy-Item .env.local.example .env.local
```

---

## Startup Commands

### Quick Start (Single Command)

From the project root (`VIRALMIND AI`), start Ollama (if not already running), the FastAPI backend, and the Next.js frontend together:

```powershell
npm run dev
```

Press `Ctrl+C` to stop the processes started by the launcher.

### Manual Start (Separate Terminals)

Start the **backend** and **frontend** in two separate terminals (with Ollama running).

### 1. Start the Backend (FastAPI on `http://127.0.0.1:8000`)

```powershell
cd backend
.\.venv\Scripts\python.exe run.py
```

Interactive API docs are available at `http://127.0.0.1:8000/docs`.

### 2. Start the Frontend (Next.js on `http://localhost:3000`)

```powershell
cd frontend
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## Database Information

- SQLite database file: `storage/viralmind.db` (created automatically on backend startup).
- Tables:
  - `analyses` — stores script title, original script, platform, category, target audience, tone, notes, weighted overall score, word count, model used, structured analysis JSON, hooks JSON, improved script JSON, platform optimizations JSON, creator toolkit JSON, and timestamps.
  - `app_settings` — stores user-configured Ollama URL, active model, timeout, temperature, and context window.
- All records persist across backend and frontend restarts.

---

## Troubleshooting

- **"Cannot reach Ollama at http://localhost:11434"** — Start Ollama (`ollama serve`) or open the Ollama desktop app, then click **Test Connection** in Settings.
- **"Model is not installed"** — Pull the configured model (`ollama pull qwen2.5:3b`) or select one of your installed models on the **Settings** page.
- **"Ollama timed out"** — Large scripts on CPU-only hardware can take longer. Increase **Timeout (seconds)** in Settings, or use a shorter script.
- **"Invalid structured JSON even after a recovery retry"** — Retry the action, or switch to a stronger instruction-following model (e.g., `qwen2.5:7b` or `llama3.1:8b`).
- **PDF extraction returns empty text** — Scanned image-only PDFs contain no text layer; export a text-based PDF, DOCX, or TXT file instead.
- **Frontend cannot connect to backend** — Confirm FastAPI is running on `http://127.0.0.1:8000` and `CORS_ORIGINS` in `backend/.env` matches your frontend URL.

---

## Known Limitations

- **Written scripts only:** No audio, video, thumbnail image, or real audience analytics processing.
- **Local model quality variance:** Smaller local models (like `qwen2.5:3b`) run fast on consumer hardware, but may occasionally give less nuanced critiques or require retries compared to larger models (7B+).
- **No user authentication:** Intended as a single-user local creator workspace.
- **Scanned PDFs unsupported:** PDF extraction uses PyMuPDF text extraction without OCR.
- **Speaking duration is an estimate:** Calculated solely from written word count (130–165 WPM range, 150 WPM baseline), not actual delivery pacing.
