"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { getCurrentMatterId, setCurrentMatterId } from "@/lib/storage";

export const runtime = "edge";

type AskResult = Awaited<ReturnType<typeof api.ask>>;

type Turn = {
  question: string;
  result?: AskResult;
  error?: string;
  loading?: boolean;
};

export default function AskPage() {
  const [matterId, setMatterId] = useState("");
  const [matters, setMatters] = useState<any[]>([]);
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);

  useEffect(() => {
    const saved = getCurrentMatterId();
    if (saved) setMatterId(saved);
    api.listMatters().then((r) => setMatters(r.matters)).catch(() => {});
  }, []);

  async function submit() {
    if (!matterId || !question.trim()) return;
    const q = question.trim();
    setQuestion("");
    const turn: Turn = { question: q, loading: true };
    setTurns((t) => [...t, turn]);
    try {
      const result = await api.ask({ matter_id: matterId, question: q });
      setTurns((ts) =>
        ts.map((t) => (t === turn ? { ...t, result, loading: false } : t)),
      );
    } catch (e: any) {
      setTurns((ts) =>
        ts.map((t) =>
          t === turn ? { ...t, error: e.message, loading: false } : t,
        ),
      );
    }
  }

  return (
    <div>
      <h1 className="h1">Ask — legal insight over your matter</h1>
      <p className="muted">
        Questions are answered using your uploaded documents and recent
        CourtListener case law. Every claim is cited.
      </p>

      <div className="card">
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
            No matters yet? <Link href="/intake">Create one →</Link>
          </p>
        )}
      </div>

      <div className="card">
        <label>Your question</label>
        <textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="E.g. What are the elements of a detrimental reliance claim under Louisiana law, and how do the uploaded emails support them?"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
          }}
        />
        <div className="row" style={{ marginTop: 12 }}>
          <button onClick={submit} disabled={!matterId || !question.trim()}>
            Ask
          </button>
          <span className="muted" style={{ fontSize: 12, alignSelf: "center" }}>
            Cmd/Ctrl+Enter to submit
          </span>
        </div>
      </div>

      {turns.map((t, i) => (
        <div className="card" key={i}>
          <div className="pill">question</div>
          <p style={{ marginTop: 4 }}>{t.question}</p>
          <hr />
          {t.loading && <p className="status">Retrieving context and generating answer…</p>}
          {t.error && <p className="error">{t.error}</p>}
          {t.result && (
            <>
              <div className="pill">answer</div>
              <div className="answer" style={{ marginTop: 8 }}>
                {t.result.answer}
              </div>
              {t.result.citations.cases.length > 0 && (
                <>
                  <hr />
                  <h3 className="h2" style={{ fontSize: 16 }}>Case law cited</h3>
                  <ul className="citation-list">
                    {t.result.citations.cases.map((c, j) => (
                      <li key={j}>
                        <a href={c.url} target="_blank" rel="noreferrer">
                          {c.name}
                        </a>{" "}
                        <span className="muted">
                          — {c.citation ?? c.court} ({c.date})
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {t.result.citations.documents.length > 0 && (
                <>
                  <h3 className="h2" style={{ fontSize: 16, marginTop: 12 }}>
                    Document chunks used
                  </h3>
                  <ul className="citation-list">
                    {t.result.citations.documents.map((d, j) => (
                      <li key={j} className="muted">
                        {d.filename} · chunk #{d.ordinal}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </div>
      ))}

      <div className="disclaimer">
        Informational only; not legal advice. No attorney-client relationship
        is formed. Default jurisdiction: Louisiana + U.S. Supreme Court.
      </div>
    </div>
  );
}
