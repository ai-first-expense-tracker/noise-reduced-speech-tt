import os
from dotenv import load_dotenv

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = "gemini-2.5-flash-native-audio-latest"
SAMPLE_RATE = 16000
NOISE_PROFILE_SECONDS = 0.5
PROP_DECREASE = 0.85
N_FFT = 2048
HOST = os.getenv("HOST", "0.0.0.0")
PORT = int(os.getenv("PORT", "9777"))
