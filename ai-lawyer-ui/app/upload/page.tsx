"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { extractText } from "@/lib/pdf";
import { getCurrentMatterId, setCurrentMatterId } from "@/lib/storage";

export const runtime = "edge";

type Status =
  | { kind: "idle" }
  | { kind: "extracting"; filename: string }
  | { kind: "uploading"; filename: string }
  | { kind: "ingesting"; filename: string }
  | { kind: "done"; filename: string; chunks: number }
  | { kind: "error"; message: string };

export default function UploadPage() {
  const [matterId, setMatterIdState] = useState<string>("");
  const [matters, setMatters] = useState<any[]>([]);
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  useEffect(() => {
    const saved = getCurrentMatterId();
    if (saved) setMatterIdState(saved);
    api.listMatters().then((r) => setMatters(r.matters)).catch(() => {});
  }, []);

  async function handleFile(file: File) {
    if (!matterId) {
      setStatus({ kind: "error", message: "Select a matter first" });
      return;
    }
    try {
      setStatus({ kind: "extracting", filename: file.name });
      const text = await extractText(file);
      if (!text.trim()) throw new Error("No text could be extracted");

      setStatus({ kind: "uploading", filename: file.name });
      const { document_id, upload_url } = await api.requestUpload({
        matter_id: matterId,
        filename: file.name,
        mime_type: file.type,
      });
      await api.putObject(upload_url, file);

      setStatus({ kind: "ingesting", filename: file.name });
      const { chunks } = await api.ingest({
        matter_id: matterId,
        document_id,
        text,
      });
      setStatus({ kind: "done", filename: file.name, chunks });
    } catch (e: any) {
      setStatus({ kind: "error", message: e.message ?? "Upload failed" });
    }
  }

  return (
    <div>
      <h1 className="h1">Upload evidence</h1>
      <p className="muted">
        PDFs and plain text are supported. Text is extracted in your browser,
        then embedded and stored against the selected matter.
      </p>

      <div className="card">
        <label>Matter</label>
        <select
          value={matterId}
          onChange={(e) => {
            setMatterIdState(e.target.value);
            setCurrentMatterId(e.target.value);
          }}
        >
          <option value="">Select a matter…</option>
          {matters.map((m) => (
            <option key={m.id} value={m.id}>
              {m.title}
            </option>
          ))}
        </select>
        <p className="muted" style={{ fontSize: 12 }}>
          No matter yet? <Link href="/intake">Create one →</Link>
        </p>

        <hr />

        <label>File</label>
        <input
          type="file"
          accept=".pdf,.txt,.md,application/pdf,text/plain"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />

        {status.kind === "extracting" && (
          <p className="status">Extracting text from {status.filename}…</p>
        )}
        {status.kind === "uploading" && (
          <p className="status">Uploading {status.filename} to R2…</p>
        )}
        {status.kind === "ingesting" && (
          <p className="status">Embedding and indexing {status.filename}…</p>
        )}
        {status.kind === "done" && (
          <p className="ok">
            Ingested {status.filename} — {status.chunks} chunks indexed.{" "}
            <Link href="/ask">Ask a question →</Link>
          </p>
        )}
        {status.kind === "error" && <p className="error">{status.message}</p>}
      </div>
    </div>
  );
}
