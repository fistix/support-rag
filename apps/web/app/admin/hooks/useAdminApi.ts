"use client";

import { useState, useCallback } from "react";
import toast from "react-hot-toast";
import { useAdmin } from "../context/AdminContext";
import type { JsonObject } from "../types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000";

interface UseAdminApiOptions {
  requireAuth?: boolean;
  onSuccess?: (data: JsonObject) => void;
  onError?: (error: Error) => void;
}

export function useAdminApi() {
  const { adminKey } = useAdmin();
  const [loading, setLoading] = useState(false);

  const request = useCallback(
    async (
      endpoint: string,
      options: RequestInit = {},
      apiOptions: UseAdminApiOptions = {}
    ): Promise<JsonObject> => {
      const { requireAuth = true, onSuccess, onError } = apiOptions;

      if (requireAuth && !adminKey) {
        const error = new Error("Admin key is required");
        toast.error(error.message);
        throw error;
      }

      setLoading(true);
      try {
        const headers: HeadersInit = {
          "Content-Type": "application/json",
          ...options.headers,
        };

        if (requireAuth && adminKey) {
          headers["x-admin-key"] = adminKey;
        }

        const response = await fetch(`${API_BASE}${endpoint}`, {
          ...options,
          headers,
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({
            error: { message: `HTTP ${response.status}` },
          }));
          throw new Error(errorData.error?.message || `HTTP ${response.status}`);
        }

        const data = (await response.json()) as JsonObject;
        if (onSuccess) {
          onSuccess(data);
        }
        return data;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "An error occurred";
        toast.error(errorMessage);
        if (onError) {
          onError(error instanceof Error ? error : new Error(errorMessage));
        }
        throw (error instanceof Error ? error : new Error(errorMessage));
      } finally {
        setLoading(false);
      }
    },
    [adminKey]
  );

  return { request, loading };
}
