"use client";
import { useRef, useCallback, useState } from "react";

interface AudioCaptureCallbacks {
  onChunk: (pcmData: ArrayBuffer) => void;
  onSilence: () => void;
}

export function useAudioCapture() {
  const [isRecording, setIsRecording] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const contextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const callbacksRef = useRef<AudioCaptureCallbacks | null>(null);

  const startCapture = useCallback(
    async (callbacks: AudioCaptureCallbacks) => {
      callbacksRef.current = callbacks;

      const ctx = new AudioContext({ sampleRate: 48000 });
      contextRef.current = ctx;
      await ctx.audioWorklet.addModule("/workers/pcm-processor.js");

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 48000,
        },
      });
      streamRef.current = stream;

      const source = ctx.createMediaStreamSource(stream);

      // Highpass filter to cut low-frequency rumble (AC, fan)
      const highpass = ctx.createBiquadFilter();
      highpass.type = "highpass";
      highpass.frequency.value = 80;

      const worklet = new AudioWorkletNode(ctx, "pcm-processor");

      worklet.port.onmessage = (e) => {
        const { type, buffer, rms, silent } = e.data;
        if (type === "pcm") {
          setAudioLevel(Math.min(1, rms * 10));
          callbacksRef.current?.onChunk(buffer);
          if (silent) {
            callbacksRef.current?.onSilence();
          }
        }
      };

      source.connect(highpass);
      highpass.connect(worklet);
      worklet.connect(ctx.destination); // needed to keep worklet alive
      setIsRecording(true);
    },
    []
  );

  const stopCapture = useCallback(() => {
    if (contextRef.current) {
      contextRef.current.close();
      contextRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsRecording(false);
    setAudioLevel(0);
  }, []);

  return { isRecording, audioLevel, startCapture, stopCapture };
}
