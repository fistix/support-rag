"use client";

import { useEffect, useState, useRef } from "react";
import { AlertCircle, Send, Trash2 } from "lucide-react";
import { ChatMessage } from "./ChatMessage";
import Button from "../admin/components/common/Button";
import Card from "../admin/components/common/Card";
import Badge from "../admin/components/common/Badge";

type Classification = { label?: string; confidence?: number; reason?: string };
type Message = { role: "user" | "assistant"; content: string; classification?: Classification };

type Citation = {
  id: string;
  documentId: string;
  title: string;
  chunkIndex: number;
  score: number;
};

type HistoryMessage = { role: "user" | "assistant"; content: string };
type HistoryResponse = { messages?: HistoryMessage[] };
type ErrorPayload = { error?: { message?: string } };

function parseSseFrames(buffer: { current: string }, chunk: string) {
  buffer.current += chunk;
  const frames: { event: string; data: string }[] = [];
  let idx: number;
  while ((idx = buffer.current.indexOf("\n\n")) !== -1) {
    const raw = buffer.current.slice(0, idx);
    buffer.current = buffer.current.slice(idx + 2);
    if (!raw.trim()) continue;
    let event = "message";
    let data = "";
    for (const line of raw.split("\n")) {
      if (line.startsWith(":")) continue;
      if (line.startsWith("event:")) event = line.slice(6).trim();
      if (line.startsWith("data:")) {
        const value = line.slice(5).trim();
        data = data ? `${data}\n${value}` : value;
      }
    }
    frames.push({ event, data });
  }
  return frames;
}

export default function ChatPage() {
  const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000";
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(true);
  const [citations, setCitations] = useState<Citation[]>([]);
  const [tokens, setTokens] = useState<{ input?: number | null; output?: number | null }>({});
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const streamBufferRef = useRef<string>("");

  useEffect(() => {
    const stored = localStorage.getItem("supportrag-session");
    if (stored) {
      setSessionId(stored);
      fetch(`${apiBase}/v1/chat/history/${stored}`)
        .then((r) => r.json())
        .then((data: HistoryResponse) => {
          if (data.messages) {
            setMessages(data.messages);
          }
        })
        .catch(() => undefined);
    }
  }, [apiBase]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;
    const message = input.trim();
    setInput("");
    setLoading(true);
    setError(null);
    setCitations([]);
    setTokens({});

    setMessages((prev) => [...prev, { role: "user", content: message }]);

    try {
      if (!streaming) {
        // Only include sessionId if it's not null
        const requestBody: { message: string; sessionId?: string } = { message };
        if (sessionId) {
          requestBody.sessionId = sessionId;
        }
        
        const res = await fetch(`${apiBase}/v1/chat`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(requestBody)
        });
        if (!res.ok) {
          const errData = (await res.json().catch(() => ({ error: { message: "Request failed" } }))) as ErrorPayload;
          console.error("Chat error:", { status: res.status, error: errData, requestBody });
          throw new Error(errData.error?.message || `HTTP ${res.status}`);
        }
        const data = await res.json();
        if (data?.sessionId) {
          setSessionId(data.sessionId);
          localStorage.setItem("supportrag-session", data.sessionId);
        }
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: data.answer || "", classification: data.classification }
        ]);
        setCitations(data.citations || []);
        setTokens(data.tokensUsed || {});
        return;
      }

      // streaming
      streamBufferRef.current = "";
      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

      const idempotencyKey = crypto.randomUUID();
      // Only include sessionId if it's not null
      const requestBody: { message: string; sessionId?: string } = { message };
      if (sessionId) {
        requestBody.sessionId = sessionId;
      }
      
      const res = await fetch(`${apiBase}/v1/chat/stream`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-idempotency-key": idempotencyKey
        },
        body: JSON.stringify(requestBody)
      });

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({ error: { message: "Stream failed" } }))) as ErrorPayload;
        console.error("Chat stream error:", { status: res.status, error: errData, requestBody });
        throw new Error(errData.error?.message || `HTTP ${res.status}`);
      }

      if (!res.body) {
        throw new Error("No response body");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      const buffer = { current: "" };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value);
        const frames = parseSseFrames(buffer, chunk);
        frames.forEach((frame) => {
          if (frame.event === "session") {
            try {
              const parsed = JSON.parse(frame.data);
              if (parsed?.sessionId) {
                setSessionId(parsed.sessionId);
                localStorage.setItem("supportrag-session", parsed.sessionId);
              }
            } catch {
              // ignore parse errors
            }
          }
          if (frame.event === "token") {
            try {
              const parsed = JSON.parse(frame.data);
              const token = parsed?.token ?? "";
              streamBufferRef.current += token;
            } catch {
              // ignore parse errors
            }
          }
          if (frame.event === "citations") {
            try {
              const parsed = JSON.parse(frame.data);
              setCitations(parsed?.citations || []);
            } catch {
              // ignore
            }
          }
          if (frame.event === "classification") {
            try {
              const parsed = JSON.parse(frame.data);
              setMessages((prev) => {
                const next = [...prev];
                const last = next[next.length - 1];
                if (last && last.role === "assistant") {
                  next[next.length - 1] = { ...last, classification: parsed };
                }
                return next;
              });
            } catch {
              // ignore
            }
          }
          if (frame.event === "tokens") {
            try {
              const parsed = JSON.parse(frame.data);
              setTokens(parsed || {});
            } catch {
              // ignore
            }
          }
          if (frame.event === "error") {
            try {
              const parsed = JSON.parse(frame.data);
              setError(parsed?.message || "Stream error");
            } catch {
              setError("Stream error");
            }
          }
          if (frame.event === "done") {
            const raw = streamBufferRef.current;
            let answer = raw;
            try {
              const parsed = raw ? JSON.parse(raw) : null;
              answer = parsed?.answer || raw || "";
            } catch {
              // fallback to raw text
            }
            setMessages((prev) => {
              const next = [...prev];
              const last = next[next.length - 1];
              if (last && last.role === "assistant") {
                next[next.length - 1] = { ...last, content: answer };
              }
              return next;
            });
          }
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "An error occurred";
      setError(message);
      // remove empty assistant message if present
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.role === "assistant" && !last.content) {
          return prev.slice(0, -1);
        }
        return prev;
      });
    } finally {
      setLoading(false);
    }
  };

  const handleClear = async () => {
    if (!sessionId) return;
    try {
      await fetch(`${apiBase}/v1/chat/history/${sessionId}`, { method: "DELETE" });
      setMessages([]);
      setCitations([]);
      setTokens({});
      setError(null);
    } catch {
      setError("Failed to clear conversation");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="max-w-4xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">SupportRAG Chat</h1>
            <p className="text-sm text-gray-500">
              Ask questions about your knowledge base with citations.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={streaming}
                onChange={(e) => setStreaming(e.target.checked)}
                className="h-4 w-4 text-primary-600 rounded border-gray-300"
              />
              Streaming
            </label>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleClear}
              disabled={!sessionId || loading}
            >
              <Trash2 className="h-4 w-4" />
              Clear
            </Button>
          </div>
        </div>

        {/* Error banner */}
        {error && (
          <div className="mb-4 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <AlertCircle className="h-4 w-4 flex-shrink-0" />
            <span className="flex-1">{error}</span>
            <button
              onClick={() => setError(null)}
              className="text-xs font-medium text-red-700 hover:text-red-900"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Chat card */}
        <Card className="mb-4">
          <div className="h-[360px] overflow-y-auto pr-2">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-gray-500">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary-100">
                  <Send className="h-6 w-6 text-primary-600" />
                </div>
                <p className="text-sm">Start a conversation by asking a question.</p>
              </div>
            ) : (
              <>
                {messages.map((m, idx) => (
                  <ChatMessage
                    key={idx}
                    role={m.role}
                    content={m.content}
                    classification={m.classification}
                    isStreaming={loading && idx === messages.length - 1 && m.role === "assistant"}
                  />
                ))}
                <div ref={messagesEndRef} />
              </>
            )}
          </div>
        </Card>

        {/* Citations */}
        {citations.length > 0 && (
          <Card className="mb-4">
            <h3 className="mb-3 text-sm font-semibold text-gray-900">Citations</h3>
            <ul className="space-y-2 text-xs text-gray-700">
              {citations.map((c) => (
                <li key={c.id} className="flex items-center justify-between">
                  <span>{c.title}</span>
                  <span className="flex items-center gap-2 text-gray-500">
                    <Badge variant="info">Chunk {c.chunkIndex}</Badge>
                    {typeof c.score === "number" && (
                      <span>Score {c.score.toFixed(2)}</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {/* Token usage */}
        {tokens && (tokens.input !== undefined || tokens.output !== undefined) && (
        <div className="mb-4 text-xs text-gray-600">
          <span className="font-semibold">Token usage: </span>
          input {tokens.input ?? "n/a"}, output {tokens.output ?? "n/a"}
        </div>
      )}


        {/* Input area */}
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="flex items-end gap-3">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask a question..."
              rows={2}
              className="input-field min-h-[56px] max-h-[160px] flex-1 resize-none"
              disabled={loading}
            />
            <Button
              onClick={handleSend}
              disabled={loading || !input.trim()}
              isLoading={loading}
              className="self-stretch px-4"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </Button>
          </div>
          <p className="mt-2 text-xs text-gray-500">
            Press Enter to send, Shift+Enter for a new line.
          </p>
        </div>
      </div>
    </div>
  );
}
