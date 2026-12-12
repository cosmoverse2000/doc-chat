import { UPLOAD_ACCEPT } from "@doc-chat/shared";
import { useState, type SyntheticEvent } from "react";

import { uploadDocument } from "@/features/documents/api";
import { errorMessage } from "@/lib/http";

export function UploadForm({ onUploaded }: { onUploaded: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const file = new FormData(form).get("file");
    if (!(file instanceof File) || file.size === 0) {
      setError("Choose a PDF, TXT or MD file.");
      return;
    }
    setError(null);
    setPending(true);
    try {
      await uploadDocument(file);
      form.reset();
      onUploaded();
    } catch (err) {
      setError(errorMessage(err, "Upload failed."));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 flex items-center gap-3">
      <input name="file" type="file" accept={UPLOAD_ACCEPT} className="text-sm" />
      <button
        disabled={pending}
        className="rounded bg-neutral-900 px-3 py-2 text-sm text-white disabled:opacity-50"
      >
        {pending ? "Uploading…" : "Upload"}
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  );
}
