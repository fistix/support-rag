"use client";

import { useState, useEffect } from "react";
import { useAdminApi } from "./useAdminApi";
import { useAdmin } from "../context/AdminContext";
import type { HealthResponse, ReadyResponse } from "../types";

interface UsageStats {
  chatRequests?: number;
  chatTokensInput?: number;
  chatTokensOutput?: number;
  embeddingTokens?: number;
  documentsIngested?: number;
  chunksIngested?: number;
  lastReset?: string;
}

export function useMetrics() {
  const { request } = useAdminApi();
  const { autoRefresh } = useAdmin();
  const [usage, setUsage] = useState<UsageStats | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [ready, setReady] = useState<ReadyResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchMetrics = async () => {
    setLoading(true);
    try {
      const [usageData, healthData, readyData] = await Promise.all([
        request("/v1/admin/usage", { method: "GET" }).catch(() => null),
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000"}/v1/health`)
          .then((r) => r.json())
          .catch(() => null),
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000"}/v1/health/ready`)
          .then((r) => r.json())
          .catch(() => null),
      ]);

      if (usageData?.usage) {
        setUsage(usageData.usage);
      }
      if (healthData) {
        setHealth(healthData);
      }
      if (readyData) {
        setReady(readyData);
      }
    } catch (error) {
      console.error("Failed to fetch metrics:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();

    if (autoRefresh) {
      const interval = setInterval(fetchMetrics, 30000); // 30 seconds
      return () => clearInterval(interval);
    }
  }, [autoRefresh]);

  return {
    usage,
    health,
    ready,
    loading,
    refresh: fetchMetrics,
  };
}
