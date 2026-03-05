"use client";

import { useState } from "react";
import { Upload, FileArchive, CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import Card from "../common/Card";
import Button from "../common/Button";
import Input from "../common/Input";
import ProgressBar from "../common/ProgressBar";
import Badge from "../common/Badge";
import { useAdminApi } from "../../hooks/useAdminApi";
import { useAdmin } from "../../context/AdminContext";
import toast from "react-hot-toast";

interface ZipReport {
  results?: Array<{ documentId: string; title: string; status: string }>;
  skipped?: Array<{ filename: string; reason: string }>;
}

type ErrorPayload = { error?: { message?: string } };

export default function ZipUpload() {
  const { request } = useAdminApi();
  const { namespace } = useAdmin();
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [zipReport, setZipReport] = useState<ZipReport | null>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type !== "application/zip" && !file.name.endsWith(".zip")) {
        toast.error("Please select a valid ZIP file");
        return;
      }
      setZipFile(file);
      setZipReport(null);
    }
  };

  const handleUpload = async () => {
    if (!zipFile) {
      toast.error("Please select a ZIP file");
      return;
    }

    setUploading(true);
    setProgress(0);
    setZipReport(null);

    try {
      const formData = new FormData();
      formData.append("file", zipFile);
      if (namespace) {
        formData.append("namespace", namespace);
      }

      // Simulate progress (in real app, use XMLHttpRequest for actual progress)
      const progressInterval = setInterval(() => {
        setProgress((prev) => Math.min(prev + 10, 90));
      }, 200);

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000"}/v1/admin/documents/upload-zip`,
        {
          method: "POST",
          headers: {
            "x-admin-key": localStorage.getItem("supportrag-admin-key") || "",
          },
          body: formData,
        }
      );

      clearInterval(progressInterval);
      setProgress(100);

      if (!response.ok) {
        const error = (await response.json().catch(() => ({ error: { message: "Upload failed" } }))) as ErrorPayload;
        throw new Error(error.error?.message || "Upload failed");
      }

      const data = (await response.json()) as ZipReport;
      setZipReport(data);
      toast.success(`Upload complete! ${data.results?.length || 0} files processed`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Upload failed";
      toast.error(message);
      setProgress(0);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card>
      <div className="flex items-center gap-2 mb-4">
        <FileArchive className="h-5 w-5 text-primary-600" />
        <h3 className="text-lg font-semibold text-gray-900">Zip Upload</h3>
      </div>
      <p className="text-sm text-gray-500 mb-4">
        Upload a .zip file containing PDF/TXT/MD/DOCX files for bulk ingestion
      </p>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Select ZIP File
          </label>
          <input
            type="file"
            accept=".zip"
            onChange={handleFileSelect}
            disabled={uploading}
            className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
          />
          {zipFile && (
            <p className="mt-2 text-sm text-gray-600">
              Selected: {zipFile.name} ({(zipFile.size / 1024 / 1024).toFixed(2)} MB)
            </p>
          )}
        </div>

        {uploading && (
          <ProgressBar progress={progress} label="Uploading and processing..." />
        )}

        <Button
          onClick={handleUpload}
          disabled={!zipFile || uploading}
          isLoading={uploading}
          className="w-full"
        >
          <Upload className="h-4 w-4" />
          Upload Zip
        </Button>

        {zipReport && (
          <div className="mt-6 space-y-4">
            <div className="flex gap-3 flex-wrap">
              <Badge variant="success">
                Results: {zipReport.results?.length || 0}
              </Badge>
              <Badge variant={zipReport.skipped && zipReport.skipped.length > 0 ? "warning" : "success"}>
                Skipped: {zipReport.skipped?.length || 0}
              </Badge>
            </div>

            {zipReport.results && zipReport.results.length > 0 && (
              <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  <h4 className="text-sm font-semibold text-green-900">Successfully Processed</h4>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {zipReport.results.map((result, idx) => (
                    <div
                      key={idx}
                      className="bg-white p-2 rounded-lg text-xs text-green-800 border border-green-100"
                    >
                      <div className="font-medium">{result.title || result.documentId}</div>
                      {result.documentId && (
                        <div className="text-green-600 mt-1">ID: {result.documentId}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {zipReport.skipped && zipReport.skipped.length > 0 && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <AlertCircle className="h-4 w-4 text-yellow-600" />
                  <h4 className="text-sm font-semibold text-yellow-900">Skipped Files</h4>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {zipReport.skipped.map((item, idx) => (
                    <div
                      key={idx}
                      className="bg-white p-2 rounded-lg text-xs text-yellow-800 border border-yellow-100"
                    >
                      <div className="font-medium">{item.filename}</div>
                      {item.reason && (
                        <div className="text-yellow-600 mt-1">Reason: {item.reason}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
