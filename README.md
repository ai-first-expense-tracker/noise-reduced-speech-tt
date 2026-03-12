# Voice Transcriber

Real-time voice transcription with noise reduction and AI-powered grammar correction.

Speak into your microphone and watch your words appear as clean, corrected text. The system captures audio, reduces background noise, streams it to Google Gemini for transcription, then runs a second pass to fix grammar and fumbled words.

## Prerequisites

- Python 3.10+
- Node.js 18+
- A Google Gemini API key — get one at https://aistudio.google.com/apikey

## Quick Start

```bash
# 1. Clone the repo
git clone <repo-url> && cd noise_reducer

# 2. Add your API key
cp backend/.env.example backend/.env
# Edit backend/.env and set GEMINI_API_KEY

# 3. Run everything
./start.sh

# 4. Open http://localhost:4173
```

The script installs all dependencies (Python venv + npm) automatically on first run.

## Architecture

```
Browser (mic) → AudioWorklet (48kHz → 16kHz PCM, silence detection)
  → WebSocket → FastAPI backend (port 9777)
    → NoiseReducer (spectral gating)
    → Gemini Live API (streaming transcription)
    → Gemini text API (grammar correction)
  → WebSocket → Browser (display)
```

### Backend (`backend/`, port 9777)

| File                | Purpose                                            |
| ------------------- | -------------------------------------------------- |
| `main.py`           | FastAPI app with WebSocket endpoint                |
| `noise.py`          | Noise reduction via spectral gating (noisereduce)  |
| `gemini_session.py` | Gemini Live API for transcription + text correction |
| `config.py`         | Environment and model configuration                |

### Frontend (`frontend/`, port 4173)

| File                              | Purpose                                  |
| --------------------------------- | ---------------------------------------- |
| `components/VoiceRecorder.tsx`    | Chat-style UI with mic + text input      |
| `components/ChatBubble.tsx`       | Completed message display                |
| `hooks/useAudioCapture.ts`       | Mic capture, highpass filter, AudioWorklet |
| `hooks/useTranscription.ts`      | WebSocket state management               |
| `public/workers/pcm-processor.js` | AudioWorklet for PCM downsampling        |

## Integrating Into Another Project

### Option 1: Use the backend as a WebSocket API

Connect to `ws://host:9777/ws/transcribe` and follow this protocol:

**Send:**
- Binary frames: 16kHz Int16 PCM audio chunks
- Text frame `"stop"`: end session and trigger correction

**Receive (JSON):**
- `{"type": "input", "text": "..."}` — raw transcription chunk (streaming)
- `{"type": "turn_complete"}` — speaker pause detected
- `{"type": "output", "text": "..."}` — corrected final text
- `{"type": "done"}` — session complete, safe to close
- `{"type": "error", "text": "..."}` — error message

### Option 2: Copy the frontend hooks

Copy these into your Next.js project:
- `hooks/useAudioCapture.ts`
- `hooks/useTranscription.ts`
- `public/workers/pcm-processor.js`

The `useTranscription` hook manages the full WebSocket lifecycle. Point `NEXT_PUBLIC_WS_URL` at your backend.

## Changing Ports

Edit the two variables at the top of `start.sh`:

```bash
BACKEND_PORT=9777
FRONTEND_PORT=4173
```

The script automatically syncs `frontend/.env.local` with the backend port.

For manual runs, also update:
- `frontend/.env.local` → `NEXT_PUBLIC_WS_URL=ws://localhost:<backend-port>`
- `frontend/package.json` → `"dev": "next dev -p <frontend-port>"`

## Manual Start (without start.sh)

**Backend:**
```bash
cd backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
python main.py
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```
