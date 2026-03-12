import numpy as np
import noisereduce as nr
from config import SAMPLE_RATE, NOISE_PROFILE_SECONDS, PROP_DECREASE, N_FFT


class NoiseReducer:
    """Accumulates a noise profile from initial audio, then cleans subsequent chunks."""

    def __init__(self, sr: int = SAMPLE_RATE):
        self.sr = sr
        self.noise_profile: np.ndarray | None = None
        self.profile_buffer: list[np.ndarray] = []
        self.profile_samples_needed = int(NOISE_PROFILE_SECONDS * sr)
        self.profile_samples_collected = 0
        self.profile_ready = False

    def process_chunk(self, pcm_int16: bytes) -> bytes:
        """Take raw PCM int16 bytes, return noise-reduced PCM int16 bytes."""
        audio = np.frombuffer(pcm_int16, dtype=np.int16).astype(np.float32) / 32768.0

        if not self.profile_ready:
            self.profile_buffer.append(audio)
            self.profile_samples_collected += len(audio)
            if self.profile_samples_collected >= self.profile_samples_needed:
                self.noise_profile = np.concatenate(self.profile_buffer)[
                    : self.profile_samples_needed
                ]
                self.profile_ready = True
                # Also clean the buffered audio
                all_audio = np.concatenate(self.profile_buffer)
                cleaned = self._reduce(all_audio)
                return (cleaned * 32768.0).astype(np.int16).tobytes()
            else:
                # Still collecting profile, return silence
                return pcm_int16

        cleaned = self._reduce(audio)
        return (cleaned * 32768.0).astype(np.int16).tobytes()

    def _reduce(self, audio: np.ndarray) -> np.ndarray:
        return nr.reduce_noise(
            y=audio,
            sr=self.sr,
            y_noise=self.noise_profile,
            stationary=False,
            prop_decrease=PROP_DECREASE,
            n_fft=N_FFT,
        )
