"use client";

import { ReactNode } from "react";
import clsx from "clsx";

interface CodeBlockProps {
  children: ReactNode;
  language?: string;
  className?: string;
  copyable?: boolean;
}

export default function CodeBlock({ 
  children, 
  language, 
  className,
  copyable = true 
}: CodeBlockProps) {
  const handleCopy = async () => {
    const text = typeof children === 'string' ? children : String(children);
    await navigator.clipboard.writeText(text);
  };
  
  return (
    <div className={clsx("relative", className)}>
      {copyable && (
        <button
          onClick={handleCopy}
          className="absolute top-2 right-2 px-2 py-1 text-xs bg-gray-700 hover:bg-gray-600 text-white rounded transition-colors"
          title="Copy to clipboard"
        >
          Copy
        </button>
      )}
      <pre className="bg-gray-900 text-gray-100 p-4 rounded-xl overflow-x-auto text-sm font-mono">
        {language && (
          <span className="text-gray-400 text-xs mb-2 block">// {language}</span>
        )}
        <code>{children}</code>
      </pre>
    </div>
  );
}
