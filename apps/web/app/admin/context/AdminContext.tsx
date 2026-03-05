"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";

interface AdminContextType {
  adminKey: string;
  setAdminKey: (key: string) => void;
  namespace: string;
  setNamespace: (ns: string) => void;
  autoRefresh: boolean;
  setAutoRefresh: (enabled: boolean) => void;
}

const AdminContext = createContext<AdminContextType | undefined>(undefined);

export function AdminProvider({ children }: { children: ReactNode }) {
  const [adminKey, setAdminKeyState] = useState("");
  const [namespace, setNamespaceState] = useState("");
  const [autoRefresh, setAutoRefreshState] = useState(false);

  // Load admin key from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem("supportrag-admin-key");
    if (stored) {
      setAdminKeyState(stored);
    }
  }, []);

  // Save admin key to localStorage when it changes
  useEffect(() => {
    if (adminKey) {
      localStorage.setItem("supportrag-admin-key", adminKey);
    }
  }, [adminKey]);

  const setAdminKey = (key: string) => {
    setAdminKeyState(key);
  };

  const setNamespace = (ns: string) => {
    setNamespaceState(ns);
  };

  const setAutoRefresh = (enabled: boolean) => {
    setAutoRefreshState(enabled);
  };

  return (
    <AdminContext.Provider
      value={{
        adminKey,
        setAdminKey,
        namespace,
        setNamespace,
        autoRefresh,
        setAutoRefresh,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const context = useContext(AdminContext);
  if (context === undefined) {
    throw new Error("useAdmin must be used within an AdminProvider");
  }
  return context;
}
