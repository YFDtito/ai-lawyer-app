import { Hono } from "hono";
import type { Bindings, DraftRequest } from "../types";
import { chatText, type ChatMessage } from "../services/chat";
import { embedOne } from "../services/embeddings";
import { queryVectors } from "../services/vectorize";
import { logAudit } from "../services/audit";

const app = new Hono<{ Bindings: Bindings }>();

const KIND_PROMPTS: Record<string, string> = {
  motion:
    "Draft a formal motion suitable for filing in Louisiana state court. Include caption, introduction, grounds, argument, prayer, and signature block placeholders.",
  brief:
    "Draft a legal brief with table of contents placeholders, statement of issues, statement of facts, argument (with headings), and conclusion.",
  letter:
    "Draft a professional legal letter with letterhead placeholder, date, recipient, subject, body, and signature block.",
  memo:
    "Draft an internal legal memorandum: To, From, Date, Re, Question Presented, Brief Answer, Facts, Discussion, Conclusion.",
};

app.post("/", async (c) => {
  const body = await c.req.json<DraftRequest>();
  if (!body.matter_id || !body.kind || !body.title || !body.instructions) {
    return c.json(
      { error: "matter_id, kind, title, and instructions are required" },
      400,
    );
  }
  const kindPrompt = KIND_PROMPTS[body.kind];
  if (!kindPrompt) return c.json({ error: "unknown kind" }, 400);

  const matter = await c.env.DB.prepare(
    `SELECT id, title, jurisdiction, opposing_party FROM matters WHERE id = ?`,
  )
    .bind(body.matter_id)
    .first<{
      id: string;
      title: string;
      jurisdiction: string;
      opposing_party: string | null;
    }>();
  if (!matter) return c.json({ error: "matter not found" }, 404);

  // Pull a bit of matter context via RAG so the draft can cite evidence.
  const qVec = await embedOne(c.env, body.instructions);
  const matches = await queryVectors(c.env, qVec, {
    matter_id: body.matter_id,
    topK: 8,
  });
  let docContext = "";
  if (matches.length) {
    const ids = matches.map((m) => m.id);
    const rows = await c.env.DB.prepare(
      `SELECT c.text, c.ordinal, d.filename FROM chunks c
       JOIN documents d ON d.id = c.document_id
       WHERE c.vector_id IN (${ids.map(() => "?").join(",")})`,
    )
      .bind(...ids)
      .all<{ text: string; ordinal: number; filename: string }>();
    docContext = (rows.results ?? [])
      .map((r) => `[doc:${r.filename}#${r.ordinal}]\n${r.text}`)
      .join("\n\n---\n\n");
  }

  const messages: ChatMessage[] = [
    {
      role: "system",
      content: `You are a Louisiana-licensed legal drafting assistant. Output plain text ready for filing with clearly labeled sections. Insert [PLACEHOLDER] tokens where firm-specific or client-specific information is needed.`,
    },
    {
      role: "user",
      content: [
        kindPrompt,
        "",
        `Matter title: ${matter.title}`,
        `Jurisdiction: ${matter.jurisdiction}`,
        matter.opposing_party ? `Opposing party: ${matter.opposing_party}` : "",
        "",
        `Draft title: ${body.title}`,
        `Instructions: ${body.instructions}`,
        "",
        "Supporting document excerpts:",
        docContext || "(none)",
      ].join("\n"),
    },
  ];

  const text = await chatText(c.env, messages, { max_tokens: 1500 });

  // Store the draft as a .txt in R2. (A real app would render to PDF;
  // for now we persist text and the UI can download or print-to-PDF.)
  const draft_id = crypto.randomUUID();
  const r2_key = `matters/${body.matter_id}/drafts/${draft_id}.txt`;
  await c.env.EVIDENCE.put(r2_key, text, {
    httpMetadata: { contentType: "text/plain; charset=utf-8" },
  });

  await c.env.DB.prepare(
    `INSERT INTO drafts (id, matter_id, kind, title, r2_key, prompt)
     VALUES (?, ?, ?, ?, ?, ?)`,
  )
    .bind(draft_id, body.matter_id, body.kind, body.title, r2_key, body.instructions)
    .run();

  await logAudit(c.env, {
    matter_id: body.matter_id,
    action: "draft.generate",
    payload: { kind: body.kind, draft_id },
  });

  return c.json({
    draft_id,
    kind: body.kind,
    title: body.title,
    text,
    download_url: `/draft/${draft_id}/download`,
  });
});

app.get("/:id/download", async (c) => {
  const id = c.req.param("id");
  const draft = await c.env.DB.prepare(
    `SELECT r2_key, title FROM drafts WHERE id = ?`,
  )
    .bind(id)
    .first<{ r2_key: string; title: string }>();
  if (!draft) return c.json({ error: "not found" }, 404);

  const obj = await c.env.EVIDENCE.get(draft.r2_key);
  if (!obj) return c.json({ error: "missing object" }, 404);

  return new Response(obj.body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "content-disposition": `attachment; filename="${draft.title.replace(/[^A-Za-z0-9._-]/g, "_")}.txt"`,
    },
  });
});

export default app;
