"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { setCurrentMatterId } from "@/lib/storage";

export const runtime = "edge";

export default function MatterPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id as string;
  const [matter, setMatter] = useState<any>(null);
  const [docs, setDocs] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setCurrentMatterId(id);
    api
      .getMatter(id)
      .then((r) => {
        setMatter(r.matter);
        setDocs(r.documents);
      })
      .catch((e) => setError(e.message));
  }, [id]);

  if (error) return <div className="error">{error}</div>;
  if (!matter) return <p className="muted">Loading…</p>;

  return (
    <div>
      <h1 className="h1">{matter.title}</h1>
      <div className="row">
        <span className="pill">{matter.jurisdiction}</span>
        <span className="pill">{matter.status}</span>
        {matter.practice_area && <span className="pill">{matter.practice_area}</span>}
      </div>
      {matter.description && <p style={{ marginTop: 12 }}>{matter.description}</p>}

      <div className="card" style={{ marginTop: 16 }}>
        <h2 className="h2">Documents ({docs.length})</h2>
        {docs.length === 0 ? (
          <p className="muted">
            No documents yet. <Link href="/upload">Upload some →</Link>
          </p>
        ) : (
          <ul className="citation-list">
            {docs.map((d) => (
              <li key={d.id}>
                {d.filename}{" "}
                <span className="muted">— {d.status}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="row">
        <Link href="/upload" className="btn btn-ghost">Upload evidence</Link>
        <Link href="/ask" className="btn">Ask a question</Link>
        <Link href="/draft" className="btn btn-ghost">Draft a filing</Link>
      </div>
    </div>
  );
}
