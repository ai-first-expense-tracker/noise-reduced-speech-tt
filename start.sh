#!/usr/bin/env bash
set -e

BACKEND_PORT=9777
FRONTEND_PORT=4173
ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"

# Check prerequisites
for cmd in python3 node npm; do
  command -v "$cmd" >/dev/null 2>&1 || { echo "Error: $cmd is required but not installed."; exit 1; }
done

# Check for API key
if [ ! -f "$ROOT_DIR/backend/.env" ]; then
  echo "Missing backend/.env"
  echo "Run: cp backend/.env.example backend/.env"
  echo "Then add your GEMINI_API_KEY"
  exit 1
fi

# Backend setup
cd "$ROOT_DIR/backend"
if [ ! -d venv ]; then
  echo "Creating Python virtual environment..."
  python3 -m venv venv
fi
source venv/bin/activate
pip install -q -r requirements.txt

# Frontend setup
cd "$ROOT_DIR/frontend"
if [ ! -d node_modules ]; then
  echo "Installing frontend dependencies..."
  npm install
fi

# Ensure .env.local points to the right backend port
echo "NEXT_PUBLIC_WS_URL=ws://localhost:$BACKEND_PORT" > "$ROOT_DIR/frontend/.env.local"

# Cleanup on exit
cleanup() {
  echo ""
  echo "Shutting down..."
  kill "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null
  wait "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null
  exit 0
}
trap cleanup INT TERM

# Start backend
cd "$ROOT_DIR/backend"
source venv/bin/activate
python main.py &
BACKEND_PID=$!

# Start frontend
cd "$ROOT_DIR/frontend"
npx next dev -p "$FRONTEND_PORT" &
FRONTEND_PID=$!

echo ""
echo "Voice Transcriber running:"
echo "  Frontend: http://localhost:$FRONTEND_PORT"
echo "  Backend:  http://localhost:$BACKEND_PORT"
echo ""
echo "Press Ctrl+C to stop"
echo ""

wait
