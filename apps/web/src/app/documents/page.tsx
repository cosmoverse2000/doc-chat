"use client";

import { AlertCircle, FileText } from "lucide-react";
import { useEffect } from "react";

import { AppShell } from "@/components/app-shell";
import { Skeleton, State } from "@/components/state";
import { Button } from "@/components/ui/button";
import { listDocuments } from "@/features/documents/api";
import { DocumentList } from "@/features/documents/components/document-list";
import { UploadForm } from "@/features/documents/components/upload-form";
import { useLoad } from "@/lib/use-load";

const POLL_MS = 3000;

export default function DocumentsPage() {
  const { data: documents, error, refresh } = useLoad(listDocuments, "Couldn't load documents.");

  const processing = documents?.some((d) => d.status === "processing") ?? false;
  useEffect(() => {
    if (!processing) return;
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [processing, refresh]);

  return (
    <AppShell documentCount={documents?.length}>
      <h1 className="text-2xl font-semibold">Documents</h1>
      <p className="mt-1 text-sm text-muted">Answers come only from the files you add here.</p>
      <div className="mt-6">
        <UploadForm onUploaded={() => void refresh()} />
      </div>
      <div className="mt-6">
        {error ? (
          <State
            tone="error"
            icon={AlertCircle}
            title={error}
            action={
              <Button variant="secondary" size="sm" onClick={() => void refresh()}>
                Retry
              </Button>
            }
          />
        ) : !documents ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
        ) : documents.length === 0 ? (
          <State
            icon={FileText}
            title="No documents yet"
            body="Drop a file in the box above to add your first document."
          />
        ) : (
          <DocumentList documents={documents} onChanged={() => void refresh()} />
        )}
      </div>
    </AppShell>
  );
}
