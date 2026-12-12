"use client";

import Link from "next/link";
import { useEffect } from "react";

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
    <main className="mx-auto max-w-xl p-8">
      <p className="flex gap-3 text-sm">
        <Link href="/" className="underline">
          Home
        </Link>
        <Link href="/chat" className="underline">
          Chat
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold">Documents</h1>
      <UploadForm onUploaded={() => void refresh()} />
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {documents && <DocumentList documents={documents} onChanged={() => void refresh()} />}
    </main>
  );
}
