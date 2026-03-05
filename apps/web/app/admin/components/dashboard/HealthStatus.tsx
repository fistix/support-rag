"use client";

import { CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import Card from "../common/Card";
import Badge from "../common/Badge";
import LoadingSpinner from "../common/LoadingSpinner";
import type { HealthResponse, ReadyDependency, ReadyResponse } from "../../types";

interface HealthStatusProps {
  health: HealthResponse | null;
  ready: ReadyResponse | null;
  loading: boolean;
  onRefresh: () => void;
}

export default function HealthStatus({ health, ready, loading, onRefresh }: HealthStatusProps) {
  // API returns { ok: true } not { status: "ok" }
  const healthStatus = health?.ok === true;
  const readyStatus = ready?.ok === true;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <Card>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Health</h3>
          {loading ? (
            <LoadingSpinner size="sm" />
          ) : (
            <button
              onClick={onRefresh}
              className="text-sm text-primary-600 hover:text-primary-700 font-medium"
            >
              Refresh
            </button>
          )}
        </div>
        <p className="text-sm text-gray-500 mb-4">API liveness check</p>
        {health ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              {healthStatus ? (
                <CheckCircle2 className="h-5 w-5 text-green-600" />
              ) : (
                <XCircle className="h-5 w-5 text-red-600" />
              )}
              <Badge variant={healthStatus ? "success" : "error"}>
                {healthStatus ? "Healthy" : "Unhealthy"}
              </Badge>
            </div>
            {(health.time || health.timestamp) && (
              <p className="text-xs text-gray-500">
                Last checked: {new Date(health.time || health.timestamp).toLocaleTimeString()}
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm text-gray-400">Not checked</p>
        )}
      </Card>

      <Card>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Readiness</h3>
          {loading && <LoadingSpinner size="sm" />}
        </div>
        <p className="text-sm text-gray-500 mb-4">RAG dependency readiness</p>
        {ready ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              {readyStatus ? (
                <CheckCircle2 className="h-5 w-5 text-green-600" />
              ) : (
                <AlertCircle className="h-5 w-5 text-yellow-600" />
              )}
              <Badge variant={readyStatus ? "success" : "warning"}>
                {readyStatus ? "Ready" : "Not Ready"}
              </Badge>
            </div>
            {ready.dependencies && (
              <div className="text-xs text-gray-500 space-y-1">
                {Object.entries(ready.dependencies).map(([key, value]: [string, ReadyDependency]) => (
                  <div key={key} className="flex items-center gap-2">
                    {value.status === "ok" ? (
                      <CheckCircle2 className="h-3 w-3 text-green-600" />
                    ) : (
                      <XCircle className="h-3 w-3 text-red-600" />
                    )}
                    <span>{key}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-gray-400">Not checked</p>
        )}
      </Card>

      <Card>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">System Status</h3>
        </div>
        <p className="text-sm text-gray-500 mb-4">Overall system health</p>
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            {healthStatus && readyStatus ? (
              <>
                <CheckCircle2 className="h-5 w-5 text-green-600" />
                <Badge variant="success">All Systems Operational</Badge>
              </>
            ) : (
              <>
                <AlertCircle className="h-5 w-5 text-yellow-600" />
                <Badge variant="warning">Issues Detected</Badge>
              </>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
