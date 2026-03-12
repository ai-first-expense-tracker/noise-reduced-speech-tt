import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Voice Transcriber",
  description: "Real-time voice transcription with noise reduction",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
