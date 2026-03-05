"use client";

import ReactMarkdown from "react-markdown";
import { User, Bot } from "lucide-react";
import clsx from "clsx";
import Badge from "../admin/components/common/Badge";

type ChatMessageProps = {
  role: "user" | "assistant";
  content: string;
  isStreaming?: boolean;
  classification?: { label?: string; confidence?: number };
};

export function ChatMessage({ role, content, isStreaming, classification }: ChatMessageProps) {
  const isUser = role === "user";

  return (
    <div className={clsx("flex gap-3 mb-4", isUser && "flex-row-reverse")}>
      <div
        className={clsx(
          "flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center",
          isUser ? "bg-primary-600" : "bg-gray-200"
        )}
      >
        {isUser ? (
          <User className="w-4 h-4 text-white" />
        ) : (
          <Bot className="w-4 h-4 text-gray-700" />
        )}
      </div>
      <div className={clsx("max-w-[80%]", isUser ? "text-right" : "text-left")}>
        <div
          className={clsx(
            "rounded-2xl px-4 py-2 text-sm",
            isUser
              ? "bg-primary-600 text-white rounded-br-sm"
              : "bg-white border border-gray-200 text-gray-900 rounded-bl-sm shadow-sm"
          )}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap break-words">{content}</p>
          ) : (
            <div className="prose prose-sm max-w-none">
              {classification?.label && (
                <div className="mb-1 flex items-center gap-2 text-[11px] text-gray-500">
                  <Badge variant="info">{classification.label}</Badge>
                  {typeof classification.confidence === "number" && (
                    <span>{classification.confidence.toFixed(2)}</span>
                  )}
                </div>
              )}
              <ReactMarkdown className="whitespace-pre-wrap break-words">
                {content || (isStreaming ? "…" : "")}
              </ReactMarkdown>
              {isStreaming && (
                <span className="inline-block w-2 h-4 bg-primary-500 ml-1 animate-pulse" />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
