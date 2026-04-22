"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { setCurrentMatterId } from "@/lib/storage";

export const runtime = "edge";

export default function IntakePage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    user_email: "",
    title: "",
    description: "",
    jurisdiction: "la",
    practice_area: "",
    opposing_party: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (k: keyof typeof form) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => setForm({ ...form, [k]: e.target.value });

  async function submit() {
    setError(null);
    if (!form.title.trim()) {
      setError("Title is required");
      return;
    }
    setSubmitting(true);
    try {
      const { id } = await api.createMatter(form);
      setCurrentMatterId(id);
      router.push(`/matters/${id}`);
    } catch (e: any) {
      setError(e.message ?? "Failed to create matter");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <h1 className="h1">New matter intake</h1>
      <p className="muted">
        Step {step} of 3 — all fields other than title are optional.
      </p>

      {step === 1 && (
        <div className="card">
          <h2 className="h2">1. Basic information</h2>
          <label>Matter title *</label>
          <input
            value={form.title}
            onChange={update("title")}
            placeholder="E.g. Doe v. Acme — breach of contract"
          />
          <label>Short description</label>
          <textarea value={form.description} onChange={update("description")} />
          <div className="row" style={{ marginTop: 16 }}>
            <button onClick={() => setStep(2)} disabled={!form.title.trim()}>
              Next
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="card">
          <h2 className="h2">2. Jurisdiction & practice area</h2>
          <div className="grid-2">
            <div>
              <label>Jurisdiction</label>
              <select value={form.jurisdiction} onChange={update("jurisdiction")}>
                <option value="la">Louisiana</option>
                <option value="scotus">U.S. Supreme Court</option>
                <option value="ca5">5th Circuit</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label>Practice area</label>
              <input
                value={form.practice_area}
                onChange={update("practice_area")}
                placeholder="Contract, criminal, family, etc."
              />
            </div>
          </div>
          <label>Opposing party (if any)</label>
          <input
            value={form.opposing_party}
            onChange={update("opposing_party")}
          />
          <div className="row" style={{ marginTop: 16 }}>
            <button className="btn-ghost" onClick={() => setStep(1)}>
              Back
            </button>
            <button onClick={() => setStep(3)}>Next</button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="card">
          <h2 className="h2">3. Contact (optional)</h2>
          <label>Your email</label>
          <input
            type="email"
            value={form.user_email}
            onChange={update("user_email")}
            placeholder="you@example.com"
          />
          <p className="muted" style={{ fontSize: 12 }}>
            Used only to tag audit log entries. No PII beyond what&apos;s needed.
          </p>
          <div className="row" style={{ marginTop: 16 }}>
            <button className="btn-ghost" onClick={() => setStep(2)}>
              Back
            </button>
            <button onClick={submit} disabled={submitting}>
              {submitting ? "Creating…" : "Create matter"}
            </button>
          </div>
          {error && <div className="error">{error}</div>}
        </div>
      )}
    </div>
  );
}
