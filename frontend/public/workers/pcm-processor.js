/**
 * AudioWorkletProcessor that captures raw PCM, downsamples to 16kHz,
 * converts to Int16, and detects silence.
 */
class PCMProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = [];
    this.bufferSize = 0;
    // ~50ms chunks for faster processing
    this.targetChunkSamples = 2400; // 50ms at 48kHz
    this.silenceThreshold = 0.005; // lower = less sensitive to quiet sounds
    this.silenceFrames = 0;
    this.silenceFrameLimit = 70; // ~3.5s at 50ms chunks
    this.sourceRate = 48000;
    this.targetRate = 16000;
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    if (!input || !input[0]) return true;

    const channelData = input[0];
    this.sourceRate = sampleRate;

    this.buffer.push(new Float32Array(channelData));
    this.bufferSize += channelData.length;

    this.targetChunkSamples = Math.floor(this.sourceRate * 0.05);
    if (this.bufferSize >= this.targetChunkSamples) {
      const merged = new Float32Array(this.bufferSize);
      let offset = 0;
      for (const chunk of this.buffer) {
        merged.set(chunk, offset);
        offset += chunk.length;
      }
      this.buffer = [];
      this.bufferSize = 0;

      let sumSq = 0;
      for (let i = 0; i < merged.length; i++) {
        sumSq += merged[i] * merged[i];
      }
      const rms = Math.sqrt(sumSq / merged.length);

      if (rms < this.silenceThreshold) {
        this.silenceFrames++;
      } else {
        this.silenceFrames = 0;
      }

      const ratio = this.sourceRate / this.targetRate;
      const downLen = Math.floor(merged.length / ratio);
      const downsampled = new Float32Array(downLen);
      for (let i = 0; i < downLen; i++) {
        const srcIdx = i * ratio;
        const idx = Math.floor(srcIdx);
        const frac = srcIdx - idx;
        const s0 = merged[idx] || 0;
        const s1 = merged[idx + 1] || 0;
        downsampled[i] = s0 + frac * (s1 - s0);
      }

      const int16 = new Int16Array(downLen);
      for (let i = 0; i < downLen; i++) {
        const s = Math.max(-1, Math.min(1, downsampled[i]));
        int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }

      this.port.postMessage(
        {
          type: "pcm",
          buffer: int16.buffer,
          rms: rms,
          silent: this.silenceFrames >= this.silenceFrameLimit,
        },
        [int16.buffer]
      );
    }

    return true;
  }
}

registerProcessor("pcm-processor", PCMProcessor);
