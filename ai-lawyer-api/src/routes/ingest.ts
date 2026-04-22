import { Hono } from "hono";
import type { Bindings } from "../types";
import { chunkText, embed } from "../services/embeddings";
import { upsertVectors } from "../services/vectorize";
import { logAudit } from "../services/audit";

const app = new Hono<{ Bindings: Bindings }>();

// Ingest extracted text for a document: chunk -> embed -> upsert to Vectorize,
// and record chunks in D1 for citation lookups later.
app.post("/", async (c) => {
  const body = await c.req.json<{
    matter_id: string;
    document_id: string;
    text: string;
  }>();

  if (!body.matter_id || !body.document_id || !body.text) {
    return c.json(
      { error: "matter_id, document_id, and text are required" },
      400,
    );
  }

  const matter = await c.env.DB.prepare(
    `SELECT id, jurisdiction FROM matters WHERE id = ?`,
  )
    .bind(body.matter_id)
    .first<{ id: string; jurisdiction: string }>();
  if (!matter) return c.json({ error: "matter not found" }, 404);

  const doc = await c.env.DB.prepare(
    `SELECT id, filename FROM documents WHERE id = ? AND matter_id = ?`,
  )
    .bind(body.document_id, body.matter_id)
    .first<{ id: string; filename: string }>();
  if (!doc) return c.json({ error: "document not found" }, 404);

  const chunks = chunkText(body.text);
  if (chunks.length === 0) {
    return c.json({ error: "no text to ingest" }, 400);
  }

  // Embed in batches to avoid payload limits.
  const BATCH = 16;
  const vectors: { id: string; values: number[]; metadata: any }[] = [];
  const dbRows: {
    id: string;
    ordinal: number;
    text: string;
    token_count: number;
    vector_id: string;
  }[] = [];

  for (let start = 0; start < chunks.length; start += BATCH) {
    const slice = chunks.slice(start, start + BATCH);
    const embeddings = await embed(c.env, slice);
    for (let i = 0; i < slice.length; i++) {
      const ordinal = start + i;
      const chunk_id = crypto.randomUUID();
      const vector_id = chunk_id;
      vectors.push({
        id: vector_id,
        values: embeddings[i],
        metadata: {
          matter_id: body.matter_id,
          document_id: body.document_id,
          ordinal,
          jurisdiction: matter.jurisdiction,
          filename: doc.filename,
        },
      });
      dbRows.push({
        id: chunk_id,
        ordinal,
        text: slice[i],
        token_count: Math.ceil(slice[i].length / 4),
        vector_id,
      });
    }
  }

  await upsertVectors(c.env, vectors);

  // Batch insert into D1.
  const stmt = c.env.DB.prepare(
    `INSERT INTO chunks (id, document_id, matter_id, ordinal, text, token_count, vector_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  await c.env.DB.batch(
    dbRows.map((r) =>
      stmt.bind(
        r.id,
        body.document_id,
        body.matter_id,
        r.ordinal,
        r.text,
        r.token_count,
        r.vector_id,
      ),
    ),
  );

  await c.env.DB.prepare(
    `UPDATE documents SET status = 'ingested' WHERE id = ?`,
  )
    .bind(body.document_id)
    .run();

  await logAudit(c.env, {
    matter_id: body.matter_id,
    action: "document.ingest",
    payload: {
      document_id: body.document_id,
      chunks: chunks.length,
      chars: body.text.length,
    },
  });

  return c.json({ ok: true, chunks: chunks.length });
});

export default app;
