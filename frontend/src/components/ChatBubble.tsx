"use client";
import { ChatMessage } from "@/hooks/useTranscription";

interface Props {
  message: ChatMessage;
}

export default function ChatBubble({ message }: Props) {
  const { outputText, status } = message;

  if (status !== "done") return null;

  const text = outputText || "(no correction available)";

  return (
    <div className="flex items-start gap-3 animate-fade-in">
      <div className="w-full bg-gray-900 border border-gray-800 rounded-xl px-4 py-3 text-sm leading-relaxed text-gray-200">
        {text}
      </div>
    </div>
  );
}
