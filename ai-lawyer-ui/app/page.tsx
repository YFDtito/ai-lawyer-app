import Link from "next/link";

export const runtime = "edge";

export default function HomePage() {
  return (
    <div>
      <div className="card">
        <h1 className="h1">AI Lawyer — Legal Insight for Louisiana</h1>
        <p className="muted">
          Intake a matter, upload your evidence, ask questions grounded in your
          documents and recent case law, and draft motions — all on the
          Cloudflare edge.
        </p>
        <div className="row" style={{ marginTop: 16 }}>
          <Link href="/intake" className="btn">Start a new matter</Link>
          <Link href="/ask" className="btn btn-ghost">Ask a question</Link>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 className="h2">How it works</h2>
          <ol className="muted" style={{ lineHeight: 1.7 }}>
            <li>Create a matter (intake form)</li>
            <li>Upload PDFs or text — text is extracted client-side</li>
            <li>Ask questions → RAG over your docs + CourtListener case law</li>
            <li>Draft motions, briefs, letters, memos</li>
          </ol>
        </div>
        <div className="card">
          <h2 className="h2">Stack</h2>
          <p className="muted">
            Next.js (Pages) · Hono (Workers) · D1 · R2 · Vectorize · Workers AI
            (bge-base-en-v1.5 + llama-3.1-8b-instruct).
          </p>
        </div>
      </div>

      <div className="disclaimer">
        This application is for informational purposes only. It does not
        establish an attorney-client relationship and does not constitute legal
        advice. Jurisdiction defaults to Louisiana and the U.S. Supreme Court.
      </div>
    </div>
  );
}
