import asyncio
import json
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from noise import NoiseReducer
from gemini_session import GeminiLiveSession
from config import SAMPLE_RATE

app = FastAPI(title="Voice Transcriber")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.websocket("/ws/transcribe")
async def websocket_transcribe(ws: WebSocket):
    await ws.accept()

    reducer = NoiseReducer(sr=SAMPLE_RATE)
    gemini = GeminiLiveSession()

    try:
        await gemini.start()
    except Exception as e:
        await ws.send_json({"type": "error", "text": f"Gemini connection failed: {e}"})
        await ws.close()
        return

    collected_input: list[str] = []

    # Background task: read transcriptions from Gemini and send to client
    async def relay_transcriptions():
        try:
            async for msg in gemini.receive_transcriptions():
                if msg["type"] == "input" and msg.get("text"):
                    collected_input.append(msg["text"])
                try:
                    await ws.send_json(msg)
                except Exception:
                    break
        except Exception:
            pass

    relay_task = asyncio.create_task(relay_transcriptions())

    try:
        while True:
            data = await ws.receive()

            if "bytes" in data and data["bytes"]:
                # Binary frame = raw PCM audio chunk
                raw_pcm = data["bytes"]
                cleaned_pcm = reducer.process_chunk(raw_pcm)
                await gemini.send_audio(cleaned_pcm)

            elif "text" in data and data["text"]:
                msg = data["text"]
                if msg == "stop":
                    # Wait for Gemini to finish transcribing
                    try:
                        await asyncio.wait_for(relay_task, timeout=5.0)
                    except (asyncio.TimeoutError, Exception):
                        relay_task.cancel()

                    # Run correction on collected input text
                    raw_text = "".join(collected_input)
                    if raw_text.strip():
                        try:
                            corrected = await gemini.correct_text(raw_text)
                            await ws.send_json({"type": "output", "text": corrected})
                        except Exception:
                            pass

                    await gemini.close()
                    try:
                        await ws.send_json({"type": "done", "text": ""})
                        await ws.close()
                    except Exception:
                        pass
                    return

    except WebSocketDisconnect:
        pass
    except Exception as e:
        try:
            await ws.send_json({"type": "error", "text": str(e)})
        except Exception:
            pass
    finally:
        relay_task.cancel()
        await gemini.close()
        try:
            await ws.close()
        except Exception:
            pass


if __name__ == "__main__":
    import uvicorn
    from config import PORT, HOST

    uvicorn.run("main:app", host=HOST, port=PORT)
