"use client";

import { Zap, MessageSquare, FileText, Database } from "lucide-react";
import Card from "../common/Card";
import Button from "../common/Button";
import LoadingSpinner from "../common/LoadingSpinner";

interface UsageStats {
  chatRequests?: number;
  chatTokensInput?: number;
  chatTokensOutput?: number;
  embeddingTokens?: number;
  documentsIngested?: number;
  chunksIngested?: number;
  lastReset?: string;
}

interface UsageMetricsProps {
  usage: UsageStats | null;
  loading: boolean;
  onLoad: () => void;
}

export default function UsageMetrics({ usage, loading, onLoad }: UsageMetricsProps) {
  const totalTokens = (usage?.chatTokensInput || 0) + (usage?.chatTokensOutput || 0) + (usage?.embeddingTokens || 0);

  return (
    <Card>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">Usage Statistics</h3>
        <Button variant="ghost" size="sm" onClick={onLoad} isLoading={loading}>
          Load Usage
        </Button>
      </div>

      {loading && !usage ? (
        <div className="flex justify-center py-8">
          <LoadingSpinner />
        </div>
      ) : usage ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 bg-gray-50 rounded-xl">
            <div className="flex items-center gap-2 mb-2">
              <MessageSquare className="h-4 w-4 text-primary-600" />
              <span className="text-xs font-medium text-gray-600">Chat Requests</span>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {usage.chatRequests?.toLocaleString() || 0}
            </p>
          </div>

          <div className="p-4 bg-gray-50 rounded-xl">
            <div className="flex items-center gap-2 mb-2">
              <Zap className="h-4 w-4 text-primary-600" />
              <span className="text-xs font-medium text-gray-600">Total Tokens</span>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {totalTokens.toLocaleString()}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {usage.chatTokensInput?.toLocaleString() || 0} in / {usage.chatTokensOutput?.toLocaleString() || 0} out
            </p>
          </div>

          <div className="p-4 bg-gray-50 rounded-xl">
            <div className="flex items-center gap-2 mb-2">
              <FileText className="h-4 w-4 text-primary-600" />
              <span className="text-xs font-medium text-gray-600">Documents</span>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {usage.documentsIngested?.toLocaleString() || 0}
            </p>
          </div>

          <div className="p-4 bg-gray-50 rounded-xl">
            <div className="flex items-center gap-2 mb-2">
              <Database className="h-4 w-4 text-primary-600" />
              <span className="text-xs font-medium text-gray-600">Chunks</span>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {usage.chunksIngested?.toLocaleString() || 0}
            </p>
          </div>
        </div>
      ) : (
        <p className="text-sm text-gray-400 text-center py-4">Click "Load Usage" to view statistics</p>
      )}

      {usage?.lastReset && (
        <p className="text-xs text-gray-500 mt-4 text-center">
          Last reset: {new Date(usage.lastReset).toLocaleString()}
        </p>
      )}
    </Card>
  );
}
