"use client";
import { useRef, useCallback, useState } from "react";

export interface ChatMessage {
  id: number;
  inputText: string;
  outputText: string;
  status: "recording" | "processing" | "done";
}

export function useTranscription() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const inputChunksRef = useRef<string[]>([]);
  const messageIdRef = useRef(0);
  const currentIdRef = useRef<number | null>(null);

  const connect = useCallback(() => {
    const id = ++messageIdRef.current;
    currentIdRef.current = id;
    inputChunksRef.current = [];

    // Add a new message in recording state
    setMessages((prev) => [
      ...prev,
      { id, inputText: "", outputText: "", status: "recording" },
    ]);

    const wsUrl = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000";
    const ws = new WebSocket(`${wsUrl}/ws/transcribe`);
    wsRef.current = ws;

    ws.onopen = () => {
      setIsConnected(true);
      setError(null);
    };

    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);

        if (msg.type === "input" && msg.text) {
          inputChunksRef.current.push(msg.text);
          const fullInput = inputChunksRef.current.join("");
          setMessages((prev) =>
            prev.map((m) =>
              m.id === id ? { ...m, inputText: fullInput } : m
            )
          );
        } else if (msg.type === "output" && msg.text) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === id
                ? { ...m, outputText: msg.text, status: "done" }
                : m
            )
          );
        } else if (msg.type === "turn_complete") {
          inputChunksRef.current.push(" ");
        } else if (msg.type === "done") {
          // If no output was received, mark as done with just input
          setMessages((prev) =>
            prev.map((m) =>
              m.id === id && m.status !== "done"
                ? { ...m, status: "done" }
                : m
            )
          );
          wsRef.current?.close();
          wsRef.current = null;
          setIsConnected(false);
        } else if (msg.type === "error") {
          setError(msg.text);
        }
      } catch {
        // ignore non-JSON messages
      }
    };

    ws.onclose = () => {
      setIsConnected(false);
    };

    ws.onerror = () => {
      setError("WebSocket connection failed");
      setIsConnected(false);
    };
  }, []);

  const sendChunk = useCallback((pcmData: ArrayBuffer) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(pcmData);
    }
  }, []);

  const disconnect = useCallback(() => {
    const id = currentIdRef.current;
    if (id !== null) {
      // Mark current message as processing
      setMessages((prev) =>
        prev.map((m) =>
          m.id === id && m.status === "recording"
            ? { ...m, status: "processing" }
            : m
        )
      );
    }
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send("stop");
    }
  }, []);

  const reset = useCallback(() => {
    // No-op now — we keep message history
    setError(null);
  }, []);

  return {
    messages,
    isConnected,
    error,
    connect,
    sendChunk,
    disconnect,
    reset,
  };
}
