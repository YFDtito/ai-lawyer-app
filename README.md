# AI Lawyer App Deployment Instructions

This repository contains a **ready‑to‑deploy starter** for an AI‑driven legal assistant built on Cloudflare’s stack.  It follows a modular architecture that separates the front‑end (Next.js) from the back‑end (a Cloudflare Worker powered by [Hono](https://honojs.dev/)).  The project uses Cloudflare’s first‑party services for storage (R2), a relational database (D1), vector search (Vectorize) and AI inference (Workers AI).  It also integrates with the free [CourtListener](https://www.courtlistener.com/) API to fetch case‑law opinions for retrieval‑augmented generation (RAG).

## 0. Target architecture

* **Frontend** – A Next.js app on **Cloudflare Pages** (App Router).  It provides the client UI for intake, document upload, asking legal questions, and drafting motions.
* **Backend API** – A Cloudflare Worker using the [Hono](https://honojs.dev/) framework.  It exposes endpoints to issue presigned upload URLs, ingest and embed text into Vectorize, run RAG queries, and generate PDF documents.
* **Storage** – R2 buckets store uploaded evidence and generated filings.
* **Database** – D1 (SQLite on Cloudflare) stores users, matters, documents and an audit log.
* **Vector search** – Vectorize index holds the embeddings of uploaded documents.  Workers AI’s `@cf/baai/bge-base-en-v1.5` model generates 768‑dimensional embeddings.
* **Inference** – Workers AI hosts chat models such as `@cf/meta/llama-3.1-8b-instruct` for drafting responses and motions.

## 1. Prerequisites

Install the Cloudflare CLI and log in:

```bash
npm i -g wrangler
wrangler login
```

You’ll need Node.js ≥ 18 and an active Cloudflare account.

## 2. Scaffold the projects

### 2A. Next.js app (UI)

```bash
npm create cloudflare@latest -- ai-lawyer-ui --framework=next --platform=pages
cd ai-lawyer-ui
npm i -D @cloudflare/next-on-pages wrangler
```

Add a `wrangler.toml` with the following:

```toml
name = "ai-lawyer-ui"
compatibility_date = "2024-09-23"
compatibility_flags = ["nodejs_compat"]
pages_build_output_dir = ".vercel/output/static"

# Optional: service binding to backend
# [[services]]
# binding = "API"
# service = "ai-lawyer-api"
```

Update your `next.config.mjs` to use the Edge runtime (`export const runtime = 'edge'`) and add dev script hooks:

```json
"scripts": {
  "pages:build": "npx @cloudflare/next-on-pages",
  "preview": "npm run pages:build && wrangler pages dev",
  "deploy": "npm run pages:build && wrangler pages deploy"
}
```

### 2B. Backend Worker (API)

```bash
cd ..
npm create cloudflare@latest -- ai-lawyer-api --framework=hono --platform=workers
cd ai-lawyer-api
npm i hono
```

Create `wrangler.toml` for the API:

```toml
name = "ai-lawyer-api"
main = "src/index.ts"
compatibility_date = "2024-09-23"

[[d1_databases]]
binding = "DB"
database_name = "ai_lawyer_db"
database_id = "<fill-after-create>"

[[r2_buckets]]
binding = "EVIDENCE"
bucket_name = "ai-lawyer-evidence"

[[vectorize]]
binding = "CASES"
index_name = "cases-index"

[ai]
binding = "AI"
```

## 3. Provision Cloudflare resources

```bash
wrangler d1 create ai_lawyer_db  # capture the database id and update wrangler.toml
mkdir -p migrations
# write your initial D1 schema (users, matters, docs, chunks, audit_log)
wrangler d1 migrations apply ai_lawyer_db

wrangler r2 bucket create ai-lawyer-evidence
wrangler vectorize create cases-index --dimensions=768
```

## 4. Wire up core API routes

`src/index.ts` should define Hono routes for:

1. **`POST /upload-url`** – returns a presigned PUT URL for uploading files to R2.
2. **`POST /ingest`** – accepts extracted text, embeds it via Workers AI, upserts into Vectorize, and records metadata in D1.
3. **`POST /ask`** – runs a RAG query: embed the user’s question, query Vectorize for top‑K matches, fetch live case‑law from CourtListener, and call a chat model to answer with citations.
4. **`POST /draft`** – generates a motion or brief using a chat model and writes the PDF to R2; returns a signed URL.

Use the [Workers AI](https://developers.cloudflare.com/workers-ai/) API for embeddings and chat, and [CourtListener](https://www.courtlistener.com/api/) for case‑law lookups.

## 5. Frontend routes

Implement these pages in your Next.js app:

* **`/intake`** – multi‑step form to create a matter (calls API → D1).
* **`/upload`** – allow PDF/text uploads.  Use the `/upload-url` endpoint to get a presigned URL; then perform direct PUTs to R2.  Client‑side code can extract text via `pdfjs` before sending it to `/ingest`.
* **`/ask`** – a chat interface that posts to `/ask` and streams back responses.
* **`/draft`** – buttons to draft common motions; posts to `/draft` and displays a download link.

For authentication, consider [Auth.js for Cloudflare](https://authjs.dev/) with a D1 adapter.

## 6. Retrieval‑augmented generation (RAG)

Chunk uploaded documents into 1–2 k characters with slight overlap before embedding.  Store metadata such as `matter_id`, `doc_id`, `jurisdiction`, `date`, etc.  For each question, embed it and query the Vectorize index (top 8–12) and include the metadata in the context passed to the chat model.  Augment with 3–5 recent cases from CourtListener.

## 7. Compliance and guardrails

This app is for informational purposes only and **does not** establish an attorney‑client relationship.  Restrict jurisdiction to Louisiana and the U.S. Supreme Court by default.  Record all user queries, contexts and responses in D1 (audit log).  Do not store personally identifying information beyond what is necessary.

## 8. Local development & deployment

Run the API locally with `wrangler dev` and the UI with `npm run preview` (which uses `wrangler pages dev`).  Deploy the API with `wrangler deploy` and the UI with `npm run deploy`.  After deploying, test the workflow: upload a document, ingest it, ask a question and draft a motion.

---

This starter is designed to get you up and running quickly on Cloudflare’s edge platform.  Feel free to customise the schema, refine the RAG pipeline, or swap models as needed.  Enjoy building your AI‑powered legal assistant!