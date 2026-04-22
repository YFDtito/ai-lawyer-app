import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import type { Bindings } from "./types";
import matters from "./routes/matters";
import upload from "./routes/upload";
import ingest from "./routes/ingest";
import ask from "./routes/ask";
import draft from "./routes/draft";

const app = new Hono<{ Bindings: Bindings }>();

app.use("*", logger());
app.use("*", async (c, next) => {
  const origin = c.env.ALLOWED_ORIGIN || "*";
  return cors({
    origin: origin === "*" ? "*" : origin.split(",").map((s) => s.trim()),
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    maxAge: 86400,
  })(c, next);
});

app.get("/", (c) =>
  c.json({
    name: "ai-lawyer-api",
    ok: true,
    routes: [
      "POST /matters",
      "GET  /matters",
      "GET  /matters/:id",
      "POST /upload/url",
      "PUT  /upload/object?key=...",
      "POST /ingest",
      "POST /ask",
      "POST /draft",
      "GET  /draft/:id/download",
    ],
  }),
);

app.get("/health", (c) => c.json({ ok: true, ts: Date.now() }));

app.route("/matters", matters);
app.route("/upload", upload);
app.route("/ingest", ingest);
app.route("/ask", ask);
app.route("/draft", draft);

app.onError((err, c) => {
  console.error("worker error", err);
  return c.json(
    { error: "internal_error", message: err.message },
    500,
  );
});

app.notFound((c) => c.json({ error: "not_found", path: c.req.path }, 404));

export default app;
