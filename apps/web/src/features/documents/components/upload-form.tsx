import { UPLOAD_ACCEPT } from "@doc-chat/shared";
import { Loader2, Upload } from "lucide-react";
import { useState, type ChangeEvent, type DragEvent } from "react";

import { uploadDocument } from "@/features/documents/api";
import { errorMessage } from "@/lib/http";

export function UploadForm({ onUploaded }: { onUploaded: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  async function upload(file: File | undefined) {
    if (!file || file.size === 0) {
      setError("Choose a PDF, TXT or MD file.");
      return;
    }
    setError(null);
    setUploading(file.name);
    try {
      await uploadDocument(file);
      onUploaded();
    } catch (err) {
      setError(errorMessage(err, "Upload failed."));
    } finally {
      setUploading(null);
    }
  }

  function onChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    void upload(file);
  }

  function onDrag(e: DragEvent, over: boolean) {
    e.preventDefault();
    setDragOver(over);
  }

  function onDrop(e: DragEvent) {
    onDrag(e, false);
    if (!uploading) void upload(e.dataTransfer.files[0]);
  }

  const border = error ? "border-danger" : dragOver ? "border-accent bg-accent/5" : "border-line";
  return (
    <div>
      <label
        onDragEnter={(e) => onDrag(e, true)}
        onDragOver={(e) => onDrag(e, true)}
        onDragLeave={(e) => onDrag(e, false)}
        onDrop={onDrop}
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-panel border-2 border-dashed px-6 py-8 text-center text-sm transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent ${border}`}
      >
        {uploading ? (
          <>
            <Loader2 className="size-5 text-accent motion-safe:animate-spin" />
            <span>Uploading {uploading}</span>
          </>
        ) : (
          <>
            <Upload className="size-5 text-muted" />
            <span>Drop a PDF, TXT or MD file, or click to choose</span>
          </>
        )}
        <input
          type="file"
          accept={UPLOAD_ACCEPT}
          disabled={uploading !== null}
          onChange={onChange}
          className="sr-only"
        />
      </label>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
