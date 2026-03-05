"use client";

import { useState } from "react";
import { AdminProvider } from "./context/AdminContext";
import AdminLayout from "./components/layout/AdminLayout";
import ToastProvider from "./components/layout/ToastProvider";
import HealthStatus from "./components/dashboard/HealthStatus";
import UsageMetrics from "./components/dashboard/UsageMetrics";
import ZipUpload from "./components/documents/ZipUpload";
import Card from "./components/common/Card";
import Button from "./components/common/Button";
import Input from "./components/common/Input";
import Textarea from "./components/common/Textarea";
import ConfirmDialog from "./components/common/ConfirmDialog";
import CodeBlock from "./components/common/CodeBlock";
import Badge from "./components/common/Badge";
import { useMetrics } from "./hooks/useMetrics";
import { useAdminApi } from "./hooks/useAdminApi";
import { useAdmin } from "./context/AdminContext";
import { Server, Database, FileText, Upload, Trash2, MessageSquare } from "lucide-react";
import toast from "react-hot-toast";
import type { JsonObject, JsonValue } from "./types";

type HistoryMessage = { role: string; content: string; timestamp?: string };
type ErrorPayload = { error?: { message?: string } };

function AdminPageContent() {
  const { namespace, setNamespace } = useAdmin();
  const { request, loading: apiLoading } = useAdminApi();
  const { usage, health, ready, loading: metricsLoading, refresh: refreshMetrics } = useMetrics();

  // Document upsert state
  const [docId, setDocId] = useState("");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [metadata, setMetadata] = useState("");

  // File upload state
  const [file, setFile] = useState<File | null>(null);
  const [fileDocId, setFileDocId] = useState("");
  const [fileTitle, setFileTitle] = useState("");

  // Bulk operations
  const [bulkJson, setBulkJson] = useState("[]");

  // Delete state
  const [deleteDocId, setDeleteDocId] = useState("");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Namespace state
  const [namespaces, setNamespaces] = useState<JsonValue | null>(null);
  const [config, setConfig] = useState<JsonObject | null>(null);
  const [ping, setPing] = useState<JsonObject | null>(null);

  // Conversation history
  const [sessionId, setSessionId] = useState("");
  const [history, setHistory] = useState<HistoryMessage[]>([]);

  const handleUpsert = async () => {
    try {
      let parsedMeta: JsonValue | undefined;
      if (metadata) {
        try {
          parsedMeta = JSON.parse(metadata) as JsonValue;
        } catch (err) {
          const message = err instanceof Error ? err.message : "Invalid metadata";
          toast.error(`Invalid metadata JSON: ${message}`);
          return;
        }
      }

      await request(
        "/v1/admin/documents/upsert",
        {
          method: "POST",
          body: JSON.stringify({
            documentId: docId,
            title,
            text,
            metadata: parsedMeta,
            namespace: namespace || undefined,
          }),
        },
        {
          onSuccess: () => {
            toast.success("Document uploaded successfully");
            setDocId("");
            setTitle("");
            setText("");
            setMetadata("");
          },
        }
      );
    } catch (error) {
      // Error handled by useAdminApi
    }
  };

  const handleFileUpload = async () => {
    if (!file) {
      toast.error("Please select a file");
      return;
    }

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("documentId", fileDocId || file.name);
      formData.append("title", fileTitle || file.name);
      if (namespace) formData.append("namespace", namespace);

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000"}/v1/admin/documents/upload`,
        {
          method: "POST",
          headers: {
            "x-admin-key": localStorage.getItem("supportrag-admin-key") || "",
          },
          body: formData,
        }
      );

      if (!response.ok) {
        const error = (await response.json().catch(() => ({ error: { message: "Upload failed" } }))) as ErrorPayload;
        throw new Error(error.error?.message || "Upload failed");
      }

      toast.success("File uploaded successfully");
      setFile(null);
      setFileDocId("");
      setFileTitle("");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Upload failed";
      toast.error(message);
    }
  };

  const handleBulkUpsert = async () => {
    try {
      const payload = JSON.parse(bulkJson);
      await request(
        "/v1/admin/documents/bulk-upsert",
        {
          method: "POST",
          body: JSON.stringify({
            documents: payload,
            namespace: namespace || undefined,
          }),
        },
        {
          onSuccess: () => {
            toast.success("Bulk upsert completed");
            setBulkJson("[]");
          },
        }
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid JSON";
      if (message.includes("JSON")) {
        toast.error(`Invalid JSON: ${message}`);
      }
    }
  };

  const handleDelete = async () => {
    try {
      const query = namespace ? `?namespace=${encodeURIComponent(namespace)}` : "";
      await request(
        `/v1/admin/documents/${deleteDocId}${query}`,
        {
          method: "DELETE",
        },
        {
          onSuccess: () => {
            toast.success("Document deleted successfully");
            setDeleteDocId("");
            setShowDeleteConfirm(false);
          },
        }
      );
    } catch (error) {
      // Error handled
    }
  };

  const loadNamespaces = async () => {
    try {
      const data = await request("/v1/admin/namespaces", { method: "GET" });
      setNamespaces(data?.namespaces || null);
      toast.success("Namespaces loaded");
    } catch (error) {
      // Error handled
    }
  };

  const loadConfig = async () => {
    try {
      const data = await request("/v1/admin/config", { method: "GET" });
      setConfig(data);
      toast.success("Config loaded");
    } catch (error) {
      // Error handled
    }
  };

  const handlePing = async () => {
    try {
      const data = await request("/v1/admin/index/ping", { method: "POST" });
      setPing(data);
      toast.success("Index ping successful");
    } catch (error) {
      // Error handled
    }
  };

  const loadHistory = async () => {
    if (!sessionId) {
      toast.error("Please enter a session ID");
      return;
    }
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000"}/v1/chat/history/${sessionId}`
      );
      const data = (await response.json()) as { messages?: HistoryMessage[] };
      setHistory(data.messages || []);
      toast.success("History loaded");
    } catch (error) {
      toast.error("Failed to load history");
    }
  };

  const clearHistory = async () => {
    if (!sessionId) {
      toast.error("Please enter a session ID");
      return;
    }
    try {
      await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000"}/v1/chat/history/${sessionId}`,
        { method: "DELETE" }
      );
      setHistory([]);
      toast.success("History cleared");
    } catch (error) {
      toast.error("Failed to clear history");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Operations Console</h1>
        <p className="text-gray-500">Monitor the system and manage knowledge sources</p>
      </div>

      {/* Dashboard Section */}
      <section id="dashboard" className="space-y-6">
        <HealthStatus
          health={health}
          ready={ready}
          loading={metricsLoading}
          onRefresh={refreshMetrics}
        />
        <UsageMetrics usage={usage} loading={metricsLoading} onLoad={refreshMetrics} />
      </section>

      {/* Documents Section */}
      <section id="documents" className="space-y-6">
        <h2 className="text-2xl font-semibold text-gray-900 flex items-center gap-2">
          <FileText className="h-6 w-6" />
          Document Management
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Upsert Document */}
          <Card>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Upsert Document</h3>
            <div className="space-y-4">
              <Input
                label="Document ID"
                value={docId}
                onChange={(e) => setDocId(e.target.value)}
                placeholder="doc-1"
              />
              <Input
                label="Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Document Title"
              />
              <Textarea
                label="Content"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Document text content..."
                rows={6}
                showCharCount
                maxLength={100000}
              />
              <Textarea
                label="Metadata (JSON, optional)"
                value={metadata}
                onChange={(e) => setMetadata(e.target.value)}
                placeholder='{"source": "manual", "category": "docs"}'
                rows={3}
              />
              <Button onClick={handleUpsert} disabled={!docId || !title || !text || apiLoading} isLoading={apiLoading}>
                <Upload className="h-4 w-4" />
                Upsert Document
              </Button>
            </div>
          </Card>

          {/* File Upload */}
          <Card>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Upload File</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  File (PDF, TXT, DOCX)
                </label>
                <input
                  type="file"
                  accept=".pdf,.txt,.docx"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
                />
                {file && (
                  <p className="mt-2 text-sm text-gray-600">
                    {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
                  </p>
                )}
              </div>
              <Input
                label="Document ID (optional)"
                value={fileDocId}
                onChange={(e) => setFileDocId(e.target.value)}
                placeholder="Auto-generated from filename"
              />
              <Input
                label="Title (optional)"
                value={fileTitle}
                onChange={(e) => setFileTitle(e.target.value)}
                placeholder="Auto-generated from filename"
              />
              <Button onClick={handleFileUpload} disabled={!file} isLoading={apiLoading}>
                <Upload className="h-4 w-4" />
                Upload File
              </Button>
            </div>
          </Card>

          {/* Bulk Upsert */}
          <Card>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Bulk Upsert (JSON)</h3>
            <div className="space-y-4">
              <Textarea
                label="Documents Array (JSON)"
                value={bulkJson}
                onChange={(e) => setBulkJson(e.target.value)}
                placeholder='[{"documentId":"doc-1","title":"Title","text":"..."}]'
                rows={8}
              />
              <Button onClick={handleBulkUpsert} disabled={!bulkJson || apiLoading} isLoading={apiLoading}>
                <Upload className="h-4 w-4" />
                Bulk Upsert
              </Button>
            </div>
          </Card>

          {/* Zip Upload */}
          <ZipUpload />

          {/* Delete Document */}
          <Card>
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-red-600" />
              Delete Document
            </h3>
            <div className="space-y-4">
              <Input
                label="Document ID"
                value={deleteDocId}
                onChange={(e) => setDeleteDocId(e.target.value)}
                placeholder="doc-1"
              />
              <Button
                variant="danger"
                onClick={() => setShowDeleteConfirm(true)}
                disabled={!deleteDocId}
              >
                <Trash2 className="h-4 w-4" />
                Delete Document
              </Button>
            </div>
          </Card>
        </div>
      </section>

      {/* Namespaces Section */}
      <section id="namespaces" className="space-y-6">
        <h2 className="text-2xl font-semibold text-gray-900 flex items-center gap-2">
          <Database className="h-6 w-6" />
          Namespaces
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Namespace Selector</h3>
            <Input
              label="Current Namespace"
              value={namespace}
              onChange={(e) => setNamespace(e.target.value)}
              placeholder="Leave empty for default namespace"
              helperText="This namespace will be used for all operations"
            />
            <div className="flex gap-3 mt-4">
              <Button onClick={loadNamespaces} isLoading={apiLoading}>
                Load Namespaces
              </Button>
              <Button variant="secondary" onClick={loadConfig} isLoading={apiLoading}>
                View Config
              </Button>
            </div>
            {namespaces && (
              <div className="mt-4">
                <CodeBlock>{JSON.stringify(namespaces, null, 2)}</CodeBlock>
              </div>
            )}
            {config && (
              <div className="mt-4">
                <CodeBlock>{JSON.stringify(config, null, 2)}</CodeBlock>
              </div>
            )}
          </Card>
          <Card>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Index Ping</h3>
            <p className="text-sm text-gray-500 mb-4">Validate Pinecone availability</p>
            <Button onClick={handlePing} isLoading={apiLoading}>
              <Server className="h-4 w-4" />
              Ping Index
            </Button>
            {ping && (
              <div className="mt-4">
                <CodeBlock>{JSON.stringify(ping, null, 2)}</CodeBlock>
              </div>
            )}
          </Card>
        </div>
      </section>

      {/* Conversations Section */}
      <section id="conversations" className="space-y-6">
        <h2 className="text-2xl font-semibold text-gray-900 flex items-center gap-2">
          <MessageSquare className="h-6 w-6" />
          Conversation History
        </h2>
        <Card>
          <div className="space-y-4">
            <Input
              label="Session ID"
              value={sessionId}
              onChange={(e) => setSessionId(e.target.value)}
              placeholder="Enter session ID"
            />
            <div className="flex gap-3">
              <Button onClick={loadHistory} disabled={!sessionId}>
                Load History
              </Button>
              <Button variant="secondary" onClick={clearHistory} disabled={!sessionId}>
                Clear History
              </Button>
            </div>
            {history.length > 0 && (
              <div className="mt-4">
                <CodeBlock>{JSON.stringify(history, null, 2)}</CodeBlock>
              </div>
            )}
          </div>
        </Card>
      </section>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDelete}
        title="Delete Document"
        message={`Are you sure you want to delete document "${deleteDocId}"? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        isLoading={apiLoading}
      />
    </div>
  );
}

export default function AdminPage() {
  return (
    <AdminProvider>
      <ToastProvider />
      <AdminLayout>
        <AdminPageContent />
      </AdminLayout>
    </AdminProvider>
  );
}
