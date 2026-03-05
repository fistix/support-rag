"use client";

import { ReactNode, useState } from "react";
import { 
  LayoutDashboard, 
  FileText, 
  FolderTree, 
  BarChart3, 
  MessageSquare,
  Settings,
  Menu,
  X,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
import { useAdmin } from "../../context/AdminContext";
import Input from "../common/Input";
import Badge from "../common/Badge";

interface AdminLayoutProps {
  children: ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  const { adminKey, setAdminKey, namespace, setNamespace, autoRefresh, setAutoRefresh } = useAdmin();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = [
    { icon: LayoutDashboard, label: "Dashboard", href: "#dashboard" },
    { icon: FileText, label: "Documents", href: "#documents" },
    { icon: FolderTree, label: "Namespaces", href: "#namespaces" },
    { icon: BarChart3, label: "Analytics", href: "#analytics" },
    { icon: MessageSquare, label: "Conversations", href: "#conversations" },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 z-40 h-screen w-64 bg-white border-r border-gray-200 transition-transform
          lg:translate-x-0
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        <div className="h-full flex flex-col p-6">
          {/* Logo/Header */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-900">SupportRAG Admin</h2>
              <button
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden text-gray-500 hover:text-gray-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-gray-500">
              Manage your knowledge base and monitor system health
            </p>
            <div className="flex gap-2 mt-3 flex-wrap">
              <Badge variant="info">v1</Badge>
              <Badge variant="info">Pinecone</Badge>
              <Badge variant="info">LangChain</Badge>
            </div>
          </div>

          {/* Admin Key Input */}
          <div className="mb-6">
            <Input
              label="Admin Key"
              type="password"
              value={adminKey}
              onChange={(e) => setAdminKey(e.target.value)}
              placeholder="x-admin-key"
              helperText="Stored locally in your browser"
            />
          </div>

          {/* Navigation */}
          <nav className="flex-1">
            <ul className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.label}>
                    <a
                      href={item.href}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-gray-700 rounded-xl hover:bg-gray-100 transition-colors"
                    >
                      <Icon className="h-5 w-5" />
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Settings */}
          <div className="mt-6 pt-6 border-t border-gray-200">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium text-gray-700">Auto Refresh</span>
              <button
                onClick={() => setAutoRefresh(!autoRefresh)}
                className={`
                  relative inline-flex h-6 w-11 items-center rounded-full transition-colors
                  ${autoRefresh ? "bg-primary-600" : "bg-gray-200"}
                `}
              >
                <span
                  className={`
                    inline-block h-4 w-4 transform rounded-full bg-white transition-transform
                    ${autoRefresh ? "translate-x-6" : "translate-x-1"}
                  `}
                />
              </button>
            </div>
            {autoRefresh && (
              <p className="text-xs text-gray-500">
                Metrics refresh every 30 seconds
              </p>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-20 bg-white border-b border-gray-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden text-gray-500 hover:text-gray-700"
            >
              <Menu className="h-6 w-6" />
            </button>
            <div className="flex items-center gap-4">
              {namespace && (
                <Badge variant="info">
                  Namespace: {namespace}
                </Badge>
              )}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
