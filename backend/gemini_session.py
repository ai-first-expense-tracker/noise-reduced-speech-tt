import asyncio
import json
from google import genai
from google.genai import types
from config import GEMINI_API_KEY, GEMINI_MODEL

SYSTEM_INSTRUCTION = """You are a silent transcription tool for a voice-driven income and expense tracker.
Do NOT have a conversation. Do NOT greet, acknowledge, or respond to the user.
Say absolutely nothing. Be completely silent. Output nothing.

The user will speak naturally — often mixing languages, using local product names,
regional terms for food items, household goods, quantities, and currencies.
Listen carefully for these multilingual inputs and transcribe them faithfully,
preserving the original words exactly as spoken regardless of language."""

CORRECTION_PROMPT = """You are correcting a raw voice transcription from an income/expense tracking app.

Rules:
1. Fix grammar, spelling, punctuation, and fumbled words.
2. The speaker often uses multiple languages in one sentence — preserve every language as spoken.
   Do NOT translate local product names, food items, or regional terms into English.
   Keep them in their original language using the most natural script or romanized spelling.
3. Preserve quantities, units, prices, and currency references exactly.
4. If the speaker corrected themselves mid-sentence (e.g. "fifty no sixty"), use the correction ("sixty").
5. If a word sounds like a common local grocery, produce, household item, or market term,
   prefer that interpretation over a phonetically similar but unrelated word.
6. Only output the corrected text. Nothing else — no labels, no explanations.

Raw transcription:
{text}"""


class GeminiLiveSession:
    """Manages a Gemini Live API session for audio transcription."""

    def __init__(self):
        self.client = genai.Client(api_key=GEMINI_API_KEY)
        self.session = None
        self._context_manager = None
        self._closed = False

    async def start(self):
        config = types.LiveConnectConfig(
            response_modalities=["AUDIO"],
            input_audio_transcription=types.AudioTranscriptionConfig(),
            system_instruction=types.Content(
                parts=[types.Part(text=SYSTEM_INSTRUCTION)]
            ),
        )
        self._context_manager = self.client.aio.live.connect(
            model=GEMINI_MODEL, config=config
        )
        self.session = await self._context_manager.__aenter__()
        return self

    async def send_audio(self, pcm_bytes: bytes):
        if self.session and not self._closed:
            await self.session.send_realtime_input(
                audio=types.Blob(
                    data=pcm_bytes, mime_type="audio/pcm;rate=16000"
                )
            )

    async def receive_transcriptions(self):
        """Async generator yielding input transcription and output transcription."""
        if not self.session:
            return

        try:
            async for response in self.session.receive():
                # Input transcription — raw what the user said
                if (
                    response.server_content
                    and response.server_content.input_transcription
                    and response.server_content.input_transcription.text
                ):
                    yield {
                        "type": "input",
                        "text": response.server_content.input_transcription.text,
                    }

                # Turn complete
                if (
                    response.server_content
                    and response.server_content.turn_complete
                ):
                    yield {"type": "turn_complete", "text": ""}

        except Exception as e:
            if not self._closed:
                yield {"type": "error", "text": str(e)}

    async def correct_text(self, raw_text: str) -> str:
        """Use Gemini text API to correct the raw transcription."""
        if not raw_text.strip():
            return ""
        try:
            response = await self.client.aio.models.generate_content(
                model="gemini-3.1-flash-lite-preview",
                contents=CORRECTION_PROMPT.format(text=raw_text),
            )
            return response.text.strip()
        except Exception as e:
            return f"[Correction failed: {e}]"

    async def close(self):
        self._closed = True
        if self._context_manager:
            try:
                await self._context_manager.__aexit__(None, None, None)
            except Exception:
                pass
