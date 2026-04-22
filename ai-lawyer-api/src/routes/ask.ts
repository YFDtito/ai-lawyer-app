import { Hono } from "hono";
import type { AskRequest, Bindings } from "../types";
import { embedOne } from "../services/embeddings";
import { queryVectors } from "../services/vectorize";
import { searchCaseLaw } from "../services/courtlistener";
import { chatText, type ChatMessage } from "../services/chat";
import { logAudit } from "../services/audit";

const app = new Hono<{ Bindings: Bindings }>();

const SYSTEM_PROMPT = `You are an AI legal research assistant for a Louisiana-focused practice.
Rules:
- Answer ONLY using the provided case excerpts and document chunks.
- Cite every factual claim inline as [doc:FILENAME] for uploaded documents or [case:CITATION] for case law.
- If the context is insufficient, say so and suggest what additional evidence would help.
- Never create an attorney-client relationship. Include a one-line disclaimer at the end:
  "This is informational only and not legal advice."
- Be concise, structured, and neutral. Prefer bullet points for issues and holdings.`;

app.post("/", async (c) => {
  const body = await c.req.json<AskRequest>();
  if (!body.matter_id || !body.question) {
    return c.json({ error: "matter_id and question are required" }, 400);
  }

  const matter = await c.env.DB.prepare(
    `SELECT id, jurisdiction, title FROM matters WHERE id = ?`,
  )
    .bind(body.matter_id)
    .first<{ id: string; jurisdiction: string; title: string }>();
  if (!matter) return c.json({ error: "matter not found" }, 404);

  const jurisdiction = body.jurisdiction ?? matter.jurisdiction;
  const topK = Math.min(Math.max(body.top_k ?? 10, 4), 20);

  // Embed the question and search the per-matter Vectorize namespace.
  const qVec = await embedOne(c.env, body.question);
  const matches = await queryVectors(c.env, qVec, {
    matter_id: body.matter_id,
    topK,
  });

  const vectorIds = matches.map((m) => m.id);
  let docChunks: { text: string; filename: string; ordinal: number }[] = [];
  if (vectorIds.length) {
    const placeholders = vectorIds.map(() => "?").join(",");
    const rows = await c.env.DB.prepare(
      `SELECT c.text, c.ordinal, d.filename
       FROM chunks c
       JOIN documents d ON d.id = c.document_id
       WHERE c.vector_id IN (${placeholders})`,
    )
      .bind(...vectorIds)
      .all<{ text: string; ordinal: number; filename: string }>();
    docChunks = rows.results ?? [];
  }

  const cases = await searchCaseLaw(c.env, body.question, {
    jurisdiction,
    limit: 4,
  });

  const docContext = docChunks
    .map((r) => `[doc:${r.filename}#${r.ordinal}]\n${r.text}`)
    .join("\n\n---\n\n");

  const caseContext = cases
    .map(
      (cs) =>
        `[case:${cs.citation ?? cs.caseName} (${cs.court}, ${cs.dateFiled})]\n${cs.snippet}\nURL: ${cs.absolute_url}`,
    )
    .join("\n\n---\n\n");

  const userContent = [
    `Matter: ${matter.title}`,
    `Jurisdiction: ${jurisdiction}`,
    "",
    "=== Uploaded document excerpts ===",
    docContext || "(none)",
    "",
    "=== Recent case law (CourtListener) ===",
    caseContext || "(none)",
    "",
    "=== Question ===",
    body.question,
  ].join("\n");

  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: userContent },
  ];

  const answer = await chatText(c.env, messages, { max_tokens: 900 });

  await logAudit(c.env, {
    matter_id: body.matter_id,
    action: "ask",
    payload: {
      question: body.question,
      matched_chunks: matches.length,
      case_results: cases.length,
    },
    ip: c.req.header("cf-connecting-ip"),
  });

  return c.json({
    answer,
    citations: {
      documents: docChunks.map((d) => ({
        filename: d.filename,
        ordinal: d.ordinal,
      })),
      cases: cases.map((cs) => ({
        name: cs.caseName,
        citation: cs.citation,
        court: cs.court,
        date: cs.dateFiled,
        url: cs.absolute_url,
      })),
    },
    matches: matches.map((m) => ({ id: m.id, score: m.score })),
  });
});

export default app;
