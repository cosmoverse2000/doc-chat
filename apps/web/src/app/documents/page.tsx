"use client";

import type { DocumentSummary } from "@doc-chat/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { DocumentList } from "@/components/document-list";
import { UploadForm } from "@/components/upload-form";
import { ApiError, listDocuments } from "@/lib/api";

const POLL_MS = 3000;

export default function DocumentsPage() {
  const router = useRouter();
  const [documents, setDocuments] = useState<DocumentSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setDocuments(await listDocuments());
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) router.push("/login");
      else setError("Couldn't load documents.");
    }
  }, [router]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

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
