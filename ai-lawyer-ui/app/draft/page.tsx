"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, API_BASE } from "@/lib/api";
import { getCurrentMatterId, setCurrentMatterId } from "@/lib/storage";

export const runtime = "edge";

type Kind = "motion" | "brief" | "letter" | "memo";

export default function DraftPage() {
  const [matterId, setMatterId] = useState("");
  const [matters, setMatters] = useState<any[]>([]);
  const [kind, setKind] = useState<Kind>("motion");
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Awaited<
    ReturnType<typeof api.draft>
  > | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = getCurrentMatterId();
    if (saved) setMatterId(saved);
    api.listMatters().then((r) => setMatters(r.matters)).catch(() => {});
  }, []);

  async function generate() {
    setError(null);
    setResult(null);
    if (!matterId || !title.trim() || !instructions.trim()) {
      setError("Matter, title, and instructions are required");
      return;
    }
    setLoading(true);
    try {
      const r = await api.draft({ matter_id: matterId, kind, title, instructions });
      setResult(r);
    } catch (e: any) {
      setError(e.message ?? "Failed to generate draft");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h1 className="h1">Draft a motion or brief</h1>
      <p className="muted">
        Generate a filing draft grounded in the matter evidence. Output is
        plain text with [PLACEHOLDER] tokens for firm and client specifics.
      </p>

      <div className="card">
        <div className="grid-2">
          <div>
            <label>Matter</label>
            <select
              value={matterId}
              onChange={(e) => {
                setMatterId(e.target.value);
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
            {!matters.length && (
              <p className="muted" style={{ fontSize: 12 }}>
                <Link href="/intake">Create a matter →</Link>
              </p>
            )}
          </div>
          <div>
            <label>Kind</label>
            <select value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
              <option value="motion">Motion</option>
              <option value="brief">Brief</option>
              <option value="letter">Letter</option>
              <option value="memo">Internal memo</option>
            </select>
          </div>
        </div>

        <label>Title</label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="E.g. Motion to Compel Discovery"
        />

        <label>Instructions</label>
        <textarea
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          placeholder="Explain the relief sought, key facts to emphasize, preferred tone, deadlines, etc."
        />

        <div className="row" style={{ marginTop: 12 }}>
          <button onClick={generate} disabled={loading}>
            {loading ? "Drafting…" : "Generate draft"}
          </button>
        </div>
        {error && <div className="error">{error}</div>}
      </div>

      {result && (
        <div className="card">
          <div className="pill">{result.kind}</div>
          <h2 className="h2" style={{ marginTop: 8 }}>{result.title}</h2>
          <div className="row" style={{ margin: "8px 0" }}>
            <a
              className="btn btn-ghost"
              href={`${API_BASE}${result.download_url}`}
            >
              Download .txt
            </a>
          </div>
          <pre className="answer" style={{ whiteSpace: "pre-wrap" }}>
            {result.text}
          </pre>
        </div>
      )}

      <div className="disclaimer">
        Drafts are AI-generated starting points and must be reviewed and
        finalized by a licensed attorney before filing.
      </div>
    </div>
  );
}
