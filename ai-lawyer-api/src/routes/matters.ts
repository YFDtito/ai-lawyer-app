import { Hono } from "hono";
import type { Bindings } from "../types";
import { logAudit } from "../services/audit";

const app = new Hono<{ Bindings: Bindings }>();

app.post("/", async (c) => {
  const body = await c.req.json<{
    user_email?: string;
    title: string;
    description?: string;
    jurisdiction?: string;
    practice_area?: string;
    opposing_party?: string;
  }>();

  if (!body.title) return c.json({ error: "title is required" }, 400);

  // Upsert user by email if supplied, otherwise anonymous.
  let userId: string | null = null;
  if (body.user_email) {
    userId = crypto.randomUUID();
    await c.env.DB.prepare(
      `INSERT INTO users (id, email)
       VALUES (?, ?)
       ON CONFLICT(email) DO UPDATE SET email = excluded.email
       RETURNING id`,
    )
      .bind(userId, body.user_email)
      .first<{ id: string }>()
      .then((r) => {
        if (r?.id) userId = r.id;
      });
  }

  const id = crypto.randomUUID();
  const jurisdiction = body.jurisdiction ?? c.env.DEFAULT_JURISDICTION;
  await c.env.DB.prepare(
    `INSERT INTO matters (id, user_id, title, description, jurisdiction, practice_area, opposing_party)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      userId,
      body.title,
      body.description ?? null,
      jurisdiction,
      body.practice_area ?? null,
      body.opposing_party ?? null,
    )
    .run();

  await logAudit(c.env, {
    user_id: userId,
    matter_id: id,
    action: "matter.create",
    payload: { title: body.title, jurisdiction },
  });

  return c.json({ id, user_id: userId, jurisdiction });
});

app.get("/", async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT id, title, jurisdiction, status, created_at
     FROM matters ORDER BY created_at DESC LIMIT 100`,
  ).all();
  return c.json({ matters: rows.results ?? [] });
});

app.get("/:id", async (c) => {
  const id = c.req.param("id");
  const matter = await c.env.DB.prepare(
    `SELECT * FROM matters WHERE id = ?`,
  )
    .bind(id)
    .first();
  if (!matter) return c.json({ error: "not found" }, 404);

  const docs = await c.env.DB.prepare(
    `SELECT id, filename, mime_type, size_bytes, status, created_at
     FROM documents WHERE matter_id = ? ORDER BY created_at DESC`,
  )
    .bind(id)
    .all();

  return c.json({ matter, documents: docs.results ?? [] });
});

export default app;
