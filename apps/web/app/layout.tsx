import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SupportRAG - AI Chatbot",
  description: "Professional AI chatbot with RAG capabilities",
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
