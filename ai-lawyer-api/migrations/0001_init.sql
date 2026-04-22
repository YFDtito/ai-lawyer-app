-- Initial schema for the AI Lawyer app.
-- Stores users, legal matters, uploaded documents, RAG chunks, and an audit log.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id           TEXT PRIMARY KEY,
  email        TEXT NOT NULL UNIQUE,
  name         TEXT,
  created_at   INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS matters (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL,
  title           TEXT NOT NULL,
  description     TEXT,
  jurisdiction    TEXT NOT NULL DEFAULT 'la',
  practice_area   TEXT,
  opposing_party  TEXT,
  status          TEXT NOT NULL DEFAULT 'open',
  created_at      INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at      INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_matters_user ON matters(user_id);

CREATE TABLE IF NOT EXISTS documents (
  id           TEXT PRIMARY KEY,
  matter_id    TEXT NOT NULL,
  r2_key       TEXT NOT NULL,
  filename     TEXT NOT NULL,
  mime_type    TEXT,
  size_bytes   INTEGER,
  sha256       TEXT,
  status       TEXT NOT NULL DEFAULT 'uploaded',
  created_at   INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY (matter_id) REFERENCES matters(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_documents_matter ON documents(matter_id);

CREATE TABLE IF NOT EXISTS chunks (
  id            TEXT PRIMARY KEY,
  document_id   TEXT NOT NULL,
  matter_id     TEXT NOT NULL,
  ordinal       INTEGER NOT NULL,
  text          TEXT NOT NULL,
  token_count   INTEGER,
  vector_id     TEXT,
  created_at    INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
  FOREIGN KEY (matter_id) REFERENCES matters(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_chunks_document ON chunks(document_id);
CREATE INDEX IF NOT EXISTS idx_chunks_matter ON chunks(matter_id);
CREATE INDEX IF NOT EXISTS idx_chunks_vector ON chunks(vector_id);

CREATE TABLE IF NOT EXISTS drafts (
  id           TEXT PRIMARY KEY,
  matter_id    TEXT NOT NULL,
  kind         TEXT NOT NULL,
  title        TEXT NOT NULL,
  r2_key       TEXT NOT NULL,
  prompt       TEXT,
  created_at   INTEGER NOT NULL DEFAULT (unixepoch()),
  FOREIGN KEY (matter_id) REFERENCES matters(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_drafts_matter ON drafts(matter_id);

CREATE TABLE IF NOT EXISTS audit_log (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      TEXT,
  matter_id    TEXT,
  action       TEXT NOT NULL,
  payload      TEXT,
  ip           TEXT,
  created_at   INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_audit_matter ON audit_log(matter_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at);
