"use client";

import { useEffect, useState } from "react";

type HistoryMessage = { role: string; content: string; timestamp?: string };

type JsonPrimitive = string | number | boolean | null;
type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
type JsonObject = { [key: string]: JsonValue };
type NamespaceStats = Record<string, { vectorCount?: number } | JsonValue>;

type UsageStats = {
  chatRequests?: number;
  chatTokensInput?: number;
  chatTokensOutput?: number;
  embeddingTokens?: number;
  documentsIngested?: number;
  chunksIngested?: number;
  lastReset?: string;
};

async function safeJson(res: Response) {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return { raw: text, status: res.status };
  }
}

export default function AdminPage() {
  const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000";
  const [adminKey, setAdminKey] = useState("");
  const [status, setStatus] = useState<string>("");
  const [health, setHealth] = useState<JsonValue | null>(null);
  const [ready, setReady] = useState<JsonValue | null>(null);

  // Namespace
  const [namespace, setNamespace] = useState("");
  const [namespaces, setNamespaces] = useState<NamespaceStats | null>(null);

  // Upsert form
  const [docId, setDocId] = useState("");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [metadata, setMetadata] = useState("");

  // File upload
  const [file, setFile] = useState<File | null>(null);
  const [fileDocId, setFileDocId] = useState("");
  const [fileTitle, setFileTitle] = useState("");

  // Bulk upsert
  const [bulkJson, setBulkJson] = useState("[]");

  // Bulk upload
  const [bulkFiles, setBulkFiles] = useState<File[]>([]);

  // Zip upload
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [zipReport, setZipReport] = useState<JsonValue | null>(null);

  // Document delete
  const [deleteDocId, setDeleteDocId] = useState("");

  // History
  const [sessionId, setSessionId] = useState("");
  const [history, setHistory] = useState<HistoryMessage[]>([]);

  // Admin config / usage
  const [config, setConfig] = useState<JsonValue | null>(null);
  const [ping, setPing] = useState<JsonValue | null>(null);
  const [usage, setUsage] = useState<UsageStats | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem("supportrag-admin-key");
    if (stored) setAdminKey(stored);
  }, []);

  const saveAdminKey = (value: string) => {
    setAdminKey(value);
    localStorage.setItem("supportrag-admin-key", value);
  };

  const requireKey = () => {
    if (!adminKey) {
      setStatus("Admin key is required.");
      return false;
    }
    return true;
  };

  const runHealth = async () => {
    setHealth(await safeJson(await fetch(`${apiBase}/v1/health`)));
    setReady(await safeJson(await fetch(`${apiBase}/v1/health/ready`)));
  };

  const runPing = async () => {
    if (!requireKey()) return;
    const res = await fetch(`${apiBase}/v1/admin/index/ping`, {
      method: "POST",
      headers: { "x-admin-key": adminKey }
    });
    setPing(await safeJson(res));
  };

  const loadConfig = async () => {
    if (!requireKey()) return;
    const res = await fetch(`${apiBase}/v1/admin/config`, {
      headers: { "x-admin-key": adminKey }
    });
    setConfig(await safeJson(res));
  };

  const loadNamespaces = async () => {
    if (!requireKey()) return;
    const res = await fetch(`${apiBase}/v1/admin/namespaces`, {
      headers: { "x-admin-key": adminKey }
    });
    const data = await safeJson(res);
    setNamespaces(data?.namespaces || null);
  };

  const loadUsage = async () => {
    if (!requireKey()) return;
    const res = await fetch(`${apiBase}/v1/admin/usage`, {
      headers: { "x-admin-key": adminKey }
    });
    const data = await safeJson(res);
    setUsage(data?.usage || null);
  };

  const handleUpsert = async () => {
    if (!requireKey()) return;
    setStatus("Uploading document...");
    let parsedMeta: JsonValue | undefined;
    if (metadata) {
      try {
        parsedMeta = JSON.parse(metadata) as JsonValue;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Invalid metadata";
        setStatus(`Invalid metadata JSON: ${message}`);
        return;
      }
    }
    const payload: JsonObject = {
      documentId: docId,
      title,
      text,
      metadata: parsedMeta,
      namespace: namespace || undefined
    };
    const res = await fetch(`${apiBase}/v1/admin/documents/upsert`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-admin-key": adminKey
      },
      body: JSON.stringify(payload)
    });
    setStatus(JSON.stringify(await safeJson(res), null, 2));
  };

  const handleBulkUpsert = async () => {
    if (!requireKey()) return;
    setStatus("Bulk upsert running...");
    let payload: JsonValue = null;
    try {
      payload = JSON.parse(bulkJson) as JsonValue;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Invalid JSON";
      setStatus(`Invalid JSON: ${message}`);
      return;
    }
    const body = { documents: payload, namespace: namespace || undefined };
    const res = await fetch(`${apiBase}/v1/admin/documents/bulk-upsert`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-admin-key": adminKey
      },
      body: JSON.stringify(body)
    });
    setStatus(JSON.stringify(await safeJson(res), null, 2));
  };

  const handleUpload = async () => {
    if (!file) return;
    if (!requireKey()) return;
    setStatus("Uploading file...");
    const form = new FormData();
    form.append("file", file);
    form.append("documentId", fileDocId || file.name);
    form.append("title", fileTitle || file.name);
    if (namespace) form.append("namespace", namespace);

    const res = await fetch(`${apiBase}/v1/admin/documents/upload`, {
      method: "POST",
      headers: { "x-admin-key": adminKey },
      body: form
    });
    setStatus(JSON.stringify(await safeJson(res), null, 2));
  };

  const handleBulkUpload = async () => {
    if (!bulkFiles.length) return;
    if (!requireKey()) return;
    setStatus("Bulk upload running...");
    const form = new FormData();
    bulkFiles.forEach((f) => form.append("files", f));
    if (namespace) form.append("namespace", namespace);

    const res = await fetch(`${apiBase}/v1/admin/documents/bulk-upload`, {
      method: "POST",
      headers: { "x-admin-key": adminKey },
      body: form
    });
    setStatus(JSON.stringify(await safeJson(res), null, 2));
  };

  const handleZipUpload = async () => {
    if (!zipFile) return;
    if (!requireKey()) return;
    setStatus("Zip upload running...");
    const form = new FormData();
    form.append("file", zipFile);
    if (namespace) form.append("namespace", namespace);

    const res = await fetch(`${apiBase}/v1/admin/documents/upload-zip`, {
      method: "POST",
      headers: { "x-admin-key": adminKey },
      body: form
    });
    const data = await safeJson(res);
    setZipReport(data);
    setStatus(JSON.stringify(data, null, 2));
  };

  const handleDeleteDoc = async () => {
    if (!requireKey()) return;
    if (!deleteDocId) return;
    const query = namespace ? `?namespace=${encodeURIComponent(namespace)}` : "";
    const res = await fetch(`${apiBase}/v1/admin/documents/${deleteDocId}${query}`, {
      method: "DELETE",
      headers: { "x-admin-key": adminKey }
    });
    setStatus(JSON.stringify(await safeJson(res), null, 2));
  };

  const loadHistory = async () => {
    const res = await fetch(`${apiBase}/v1/chat/history/${sessionId}`);
    const data = await safeJson(res);
    setHistory(data?.messages || []);
  };

  const clearHistory = async () => {
    await fetch(`${apiBase}/v1/chat/history/${sessionId}`, { method: "DELETE" });
    setHistory([]);
  };

  return (
    <div className="admin-root">
      <style jsx global>{`
        @import url("https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap");

        :root {
          --bg: #f6f4ef;
          --bg-2: #ebe7df;
          --ink: #1a1a1a;
          --muted: #5d5d5d;
          --card: #ffffff;
          --border: #e2ddd3;
          --accent: #0f766e;
          --accent-2: #c26b3f;
          --shadow: 0 10px 30px rgba(15, 20, 20, 0.08);
        }

        body {
          background: var(--bg);
          color: var(--ink);
          font-family: "Space Grotesk", sans-serif;
        }

        .admin-root {
          min-height: 100vh;
          background: radial-gradient(circle at 10% 10%, #fef9f3 0%, transparent 40%),
            radial-gradient(circle at 80% 0%, #e9f3f1 0%, transparent 35%),
            var(--bg);
        }

        .admin-shell {
          display: grid;
          grid-template-columns: 260px 1fr;
          gap: 24px;
          padding: 32px;
        }

        .admin-nav {
          background: var(--card);
          border: 1px solid var(--border);
          border-radius: 20px;
          padding: 24px;
          box-shadow: var(--shadow);
          height: fit-content;
          position: sticky;
          top: 24px;
        }

        .admin-nav h2 {
          margin: 0 0 12px 0;
          font-size: 20px;
        }

        .admin-nav p {
          margin: 0 0 16px 0;
          color: var(--muted);
          font-size: 14px;
        }

        .pill {
          display: inline-flex;
          align-items: center;
          padding: 6px 10px;
          border-radius: 999px;
          background: #e7f4f2;
          color: var(--accent);
          font-weight: 600;
          font-size: 12px;
          margin-right: 8px;
        }

        .admin-main {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }

        .admin-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }

        .admin-header h1 {
          margin: 0;
          font-size: 32px;
        }

        .admin-header small {
          color: var(--muted);
        }

        .grid-2 {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
        }

        .grid-3 {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 16px;
        }

        .card {
          background: var(--card);
          border: 1px solid var(--border);
          border-radius: 18px;
          padding: 18px;
          box-shadow: var(--shadow);
        }

        .card h3 {
          margin: 0 0 10px 0;
          font-size: 18px;
        }

        .card p {
          margin: 0 0 12px 0;
          color: var(--muted);
          font-size: 14px;
        }

        .field {
          width: 100%;
          padding: 10px 12px;
          border: 1px solid var(--border);
          border-radius: 12px;
          font-size: 14px;
          background: #fffdfa;
          margin-bottom: 10px;
        }

        textarea.field {
          min-height: 120px;
          resize: vertical;
          font-family: "JetBrains Mono", monospace;
          font-size: 12px;
        }

        .row {
          display: flex;
          gap: 12px;
          flex-wrap: wrap;
        }

        .btn {
          background: var(--accent);
          color: #fff;
          padding: 10px 14px;
          border-radius: 12px;
          border: none;
          font-weight: 600;
          cursor: pointer;
          transition: transform 0.12s ease, box-shadow 0.12s ease;
        }

        .btn:hover {
          transform: translateY(-1px);
          box-shadow: 0 10px 20px rgba(15, 118, 110, 0.15);
        }

        .btn.secondary {
          background: #f0e7dd;
          color: #4b2c1c;
        }

        .btn.ghost {
          background: transparent;
          border: 1px dashed var(--border);
          color: var(--muted);
        }

        .mono {
          font-family: "JetBrains Mono", monospace;
          font-size: 12px;
        }

        pre.output {
          background: #0f172a;
          color: #e2e8f0;
          padding: 14px;
          border-radius: 14px;
          font-size: 12px;
          overflow: auto;
        }

        @media (max-width: 1100px) {
          .admin-shell {
            grid-template-columns: 1fr;
          }
          .admin-nav {
            position: static;
          }
          .grid-3 {
            grid-template-columns: 1fr;
          }
          .grid-2 {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <div className="admin-shell">
        <aside className="admin-nav">
          <h2>SupportRAG Admin</h2>
          <p>Operate ingestion, namespaces, and analytics in one place.</p>
          <div className="row" style={{ marginBottom: 12 }}>
            <span className="pill">v1</span>
            <span className="pill">Pinecone</span>
            <span className="pill">LangChain</span>
          </div>
          <div className="card" style={{ boxShadow: "none" }}>
            <h3>Admin Key</h3>
            <input
              value={adminKey}
              onChange={(e) => saveAdminKey(e.target.value)}
              placeholder="x-admin-key"
              className="field"
            />
            <small className="mono">Stored locally in your browser</small>
          </div>
        </aside>

        <main className="admin-main">
          <div className="admin-header">
            <div>
              <h1>Operations Console</h1>
              <small>Monitor the system and manage knowledge sources.</small>
            </div>
            <div className="row">
              <button className="btn" onClick={runHealth}>
                Check Health
              </button>
              <button className="btn secondary" onClick={runPing}>
                Ping Index
              </button>
            </div>
          </div>

          <section className="grid-3">
            <div className="card">
              <h3>Health</h3>
              <p>API liveness check</p>
              {health ? <pre className="output">{JSON.stringify(health, null, 2)}</pre> : <p className="mono">Not checked</p>}
            </div>
            <div className="card">
              <h3>Readiness</h3>
              <p>RAG dependency readiness</p>
              {ready ? <pre className="output">{JSON.stringify(ready, null, 2)}</pre> : <p className="mono">Not checked</p>}
            </div>
            <div className="card">
              <h3>Usage</h3>
              <p>Tokens and request counts</p>
              <button className="btn ghost" onClick={loadUsage}>
                Load Usage
              </button>
              {usage && <pre className="output">{JSON.stringify(usage, null, 2)}</pre>}
            </div>
          </section>

          <section className="grid-2">
            <div className="card">
              <h3>Namespaces</h3>
              <p>Use a namespace to isolate datasets</p>
              <input
                value={namespace}
                onChange={(e) => setNamespace(e.target.value)}
                placeholder="optional namespace"
                className="field"
              />
              <div className="row">
                <button className="btn" onClick={loadNamespaces}>
                  Load Namespaces
                </button>
                <button className="btn secondary" onClick={loadConfig}>
                  View API Config
                </button>
              </div>
              {namespaces && <pre className="output">{JSON.stringify(namespaces, null, 2)}</pre>}
              {config && <pre className="output">{JSON.stringify(config, null, 2)}</pre>}
            </div>
            <div className="card">
              <h3>Index Ping</h3>
              <p>Validate Pinecone availability</p>
              <button className="btn" onClick={runPing}>
                Ping Index
              </button>
              {ping && <pre className="output">{JSON.stringify(ping, null, 2)}</pre>}
            </div>
          </section>

          <section className="grid-2">
            <div className="card">
              <h3>Upsert Document</h3>
              <input
                value={docId}
                onChange={(e) => setDocId(e.target.value)}
                placeholder="documentId"
                className="field"
              />
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="title"
                className="field"
              />
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="document text"
                className="field"
              />
              <textarea
                value={metadata}
                onChange={(e) => setMetadata(e.target.value)}
                placeholder='metadata JSON (optional)'
                className="field"
              />
              <button className="btn" onClick={handleUpsert}>
                Upsert Document
              </button>
            </div>

            <div className="card">
              <h3>Upload File</h3>
              <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} className="field" />
              <input
                value={fileDocId}
                onChange={(e) => setFileDocId(e.target.value)}
                placeholder="documentId"
                className="field"
              />
              <input
                value={fileTitle}
                onChange={(e) => setFileTitle(e.target.value)}
                placeholder="title"
                className="field"
              />
              <button className="btn" onClick={handleUpload}>
                Upload File
              </button>
            </div>
          </section>

          <section className="grid-2">
            <div className="card">
              <h3>Bulk Upsert (JSON)</h3>
              <textarea
                value={bulkJson}
                onChange={(e) => setBulkJson(e.target.value)}
                placeholder='[{"documentId":"doc-1","title":"Title","text":"..."}]'
                className="field"
              />
              <button className="btn" onClick={handleBulkUpsert}>
                Bulk Upsert
              </button>
            </div>
            <div className="card">
              <h3>Bulk Upload</h3>
              <input
                type="file"
                multiple
                onChange={(e) => setBulkFiles(Array.from(e.target.files || []))}
                className="field"
              />
              <button className="btn" onClick={handleBulkUpload}>
                Bulk Upload
              </button>
            </div>
          </section>

          <section className="grid-2">
            <div className="card">
              <h3>Zip Upload</h3>
              <p>Upload a .zip with PDF/TXT/MD/DOCX files</p>
              <input
                type="file"
                accept=".zip"
                onChange={(e) => setZipFile(e.target.files?.[0] || null)}
                className="field"
              />
              <button className="btn" onClick={handleZipUpload}>
                Upload Zip
              </button>
              {zipReport && (
                <div style={{ marginTop: 12 }}>
                  <div className="row" style={{ marginBottom: 8 }}>
                    <span className="pill">Results: {zipReport?.results?.length || 0}</span>
                    <span className="pill">Skipped: {zipReport?.skipped?.length || 0}</span>
                  </div>
                  {zipReport?.results?.length > 0 && (
                    <pre className="output">{JSON.stringify(zipReport.results, null, 2)}</pre>
                  )}
                  {zipReport?.skipped?.length > 0 && (
                    <pre className="output">{JSON.stringify(zipReport.skipped, null, 2)}</pre>
                  )}
                </div>
              )}
            </div>
            <div className="card">
              <h3>Delete Document</h3>
              <input
                value={deleteDocId}
                onChange={(e) => setDeleteDocId(e.target.value)}
                placeholder="documentId"
                className="field"
              />
              <button className="btn secondary" onClick={handleDeleteDoc}>
                Delete
              </button>
            </div>
          </section>

          <section className="grid-2">
            <div className="card">
              <h3>Conversation History</h3>
              <input
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                placeholder="sessionId"
                className="field"
              />
              <div className="row">
                <button className="btn" onClick={loadHistory}>
                  Load History
                </button>
                <button className="btn secondary" onClick={clearHistory}>
                  Clear
                </button>
              </div>
              {history.length > 0 && (
                <pre className="output">{JSON.stringify(history, null, 2)}</pre>
              )}
            </div>
            <div className="card">
              <h3>Status</h3>
              <p>Latest admin operation output</p>
              {status ? <pre className="output">{status}</pre> : <p className="mono">No activity yet.</p>}
            </div>
          </section>

          {/* status handled above */}
        </main>
      </div>
    </div>
  );
}
