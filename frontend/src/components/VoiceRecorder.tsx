"use client";
import { useCallback, useRef, useEffect } from "react";
import { useAudioCapture } from "@/hooks/useAudioCapture";
import { useTranscription } from "@/hooks/useTranscription";
import ChatBubble from "./ChatBubble";

export default function VoiceRecorder() {
  const { isRecording, audioLevel, startCapture, stopCapture } =
    useAudioCapture();
  const { messages, isConnected, error, connect, sendChunk, disconnect, reset } =
    useTranscription();

  const stoppingRef = useRef(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleStop = useCallback(() => {
    if (stoppingRef.current) return;
    stoppingRef.current = true;
    stopCapture();
    disconnect();
    setTimeout(() => {
      stoppingRef.current = false;
    }, 500);
  }, [stopCapture, disconnect]);

  const handleStart = useCallback(async () => {
    reset();
    connect();
    await startCapture({
      onChunk: (buffer) => sendChunk(buffer),
      onSilence: () => handleStop(),
    });
  }, [reset, connect, startCapture, sendChunk, handleStop]);

  const handleToggle = useCallback(() => {
    if (isRecording) {
      handleStop();
    } else {
      handleStart();
    }
  }, [isRecording, handleStop, handleStart]);

  const activeMessage = messages.find(
    (m) => m.status === "recording" || m.status === "processing"
  );
  const completedMessages = messages.filter((m) => m.status === "done");

  const inputBoxText = activeMessage?.inputText || "";
  const isProcessing = activeMessage?.status === "processing";

  return (
    <div className="flex flex-col h-screen w-full max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex-shrink-0 px-5 py-4 border-b border-gray-800">
        <h1 className="text-lg font-semibold tracking-tight">
          Voice Transcriber
        </h1>
        <p className="text-xs text-gray-500">
          Speak and watch your words get corrected in real-time
        </p>
      </div>

      {/* Chat history area — shows completed/corrected messages */}
      <div className="flex-1 overflow-y-auto px-5 py-6 space-y-3">
        {completedMessages.length === 0 && !activeMessage && (
          <div className="flex-1 flex items-center justify-center h-full">
            <div className="text-center text-gray-600 space-y-2">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="w-12 h-12 mx-auto opacity-30"
              >
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3zM19 10v2a7 7 0 0 1-14 0v-2H3v2a9 9 0 0 0 8 8.94V23h2v-2.06A9 9 0 0 0 21 12v-2h-2z" />
              </svg>
              <p className="text-sm">Tap the mic to start speaking</p>
              <p className="text-xs text-gray-700">
                Your corrected messages will appear here
              </p>
            </div>
          </div>
        )}

        {completedMessages.map((msg) => (
          <ChatBubble key={msg.id} message={msg} />
        ))}

        {/* Error */}
        {error && (
          <div className="text-red-400 text-xs bg-red-950/50 px-3 py-2 rounded-lg border border-red-900/30">
            {error}
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Bottom bar — mic + text input box */}
      <div className="flex-shrink-0 border-t border-gray-800 px-4 py-3">
        <div className="flex items-end gap-3">
          {/* Mic button */}
          <button
            onClick={handleToggle}
            className={`relative w-11 h-11 rounded-full flex items-center justify-center transition-all duration-300 cursor-pointer flex-shrink-0 ${
              isRecording
                ? "bg-red-500 hover:bg-red-600 shadow-lg shadow-red-500/25"
                : "bg-blue-500 hover:bg-blue-600 shadow-lg shadow-blue-500/25"
            }`}
          >
            {isRecording && (
              <span
                className="absolute inset-0 rounded-full bg-red-400 animate-ping opacity-20"
                style={{ transform: `scale(${1 + audioLevel * 0.3})` }}
              />
            )}
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="white"
              className="w-5 h-5 relative z-10"
            >
              {isRecording ? (
                <rect x="6" y="6" width="12" height="12" rx="2" />
              ) : (
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3zM19 10v2a7 7 0 0 1-14 0v-2H3v2a9 9 0 0 0 8 8.94V23h2v-2.06A9 9 0 0 0 21 12v-2h-2z" />
              )}
            </svg>
          </button>

          {/* Text box beside the mic */}
          <div
            className={`flex-1 min-h-[44px] max-h-[120px] overflow-y-auto rounded-xl px-4 py-3 text-sm leading-relaxed transition-all duration-300 ${
              isRecording || isProcessing
                ? "bg-gray-800 border border-gray-700 text-gray-300"
                : "bg-gray-900 border border-gray-800 text-gray-500"
            }`}
          >
            {isRecording && inputBoxText && (
              <span>
                {inputBoxText}
                <span className="dot-animation text-gray-500 ml-0.5">...</span>
              </span>
            )}
            {isRecording && !inputBoxText && (
              <span className="text-gray-600 italic flex items-center gap-2">
                <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" />
                Listening...
              </span>
            )}
            {isProcessing && (
              <span className="flex items-center gap-2">
                <span className="text-gray-400">{inputBoxText}</span>
                <span className="inline-flex items-center text-yellow-500/70 text-xs flex-shrink-0">
                  <svg
                    className="animate-spin h-3 w-3 mr-1"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                    />
                  </svg>
                  correcting
                </span>
              </span>
            )}
            {!isRecording && !isProcessing && (
              <span>Tap mic to speak</span>
            )}
          </div>
        </div>

        {/* Audio level bar */}
        {isRecording && (
          <div className="mt-2 ml-14 w-[calc(100%-3.5rem)] h-1 bg-gray-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-green-400/60 rounded-full transition-all duration-75"
              style={{ width: `${audioLevel * 100}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
