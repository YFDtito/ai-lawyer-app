import { Hono } from "hono";
import type { Bindings } from "../types";

const app = new Hono<{ Bindings: Bindings }>();

// Request an R2 upload target. Workers runtime does not expose presigned URLs
// directly, so we return an API-relative PUT endpoint the client can hit with
// the chosen key. The worker then proxies the body into R2.
app.post("/url", async (c) => {
  const body = await c.req.json<{
    matter_id: string;
    filename: string;
    mime_type?: string;
  }>();
  if (!body.matter_id || !body.filename) {
    return c.json({ error: "matter_id and filename are required" }, 400);
  }

  const matter = await c.env.DB.prepare(
    `SELECT id FROM matters WHERE id = ?`,
  )
    .bind(body.matter_id)
    .first<{ id: string }>();
  if (!matter) return c.json({ error: "matter not found" }, 404);

  const document_id = crypto.randomUUID();
  const safeName = body.filename.replace(/[^A-Za-z0-9._-]/g, "_");
  const r2_key = `matters/${body.matter_id}/${document_id}-${safeName}`;

  await c.env.DB.prepare(
    `INSERT INTO documents (id, matter_id, r2_key, filename, mime_type, status)
     VALUES (?, ?, ?, ?, ?, 'pending')`,
  )
    .bind(
      document_id,
      body.matter_id,
      r2_key,
      body.filename,
      body.mime_type ?? null,
    )
    .run();

  return c.json({
    document_id,
    r2_key,
    upload_url: `/upload/object?key=${encodeURIComponent(r2_key)}`,
    method: "PUT",
  });
});

// Direct-upload endpoint. Client PUTs the file bytes; we stream into R2.
app.put("/object", async (c) => {
  const key = c.req.query("key");
  if (!key) return c.json({ error: "key query param required" }, 400);
  if (!key.startsWith("matters/")) {
    return c.json({ error: "invalid key" }, 400);
  }

  const body = c.req.raw.body;
  if (!body) return c.json({ error: "empty body" }, 400);

  const contentType =
    c.req.header("content-type") ?? "application/octet-stream";
  await c.env.EVIDENCE.put(key, body, {
    httpMetadata: { contentType },
  });

  await c.env.DB.prepare(
    `UPDATE documents SET status = 'uploaded' WHERE r2_key = ?`,
  )
    .bind(key)
    .run();

  return c.json({ ok: true, key });
});

export default app;
