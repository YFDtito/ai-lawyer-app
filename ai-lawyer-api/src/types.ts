export type Bindings = {
  DB: D1Database;
  EVIDENCE: R2Bucket;
  CASES: VectorizeIndex;
  AI: Ai;
  DEFAULT_JURISDICTION: string;
  EMBEDDING_MODEL: string;
  CHAT_MODEL: string;
  ALLOWED_ORIGIN: string;
  COURTLISTENER_TOKEN?: string;
};

export type ChunkMetadata = {
  matter_id: string;
  document_id: string;
  ordinal: number;
  jurisdiction?: string;
  filename?: string;
};

export type AskRequest = {
  matter_id: string;
  question: string;
  jurisdiction?: string;
  top_k?: number;
};

export type DraftRequest = {
  matter_id: string;
  kind: "motion" | "brief" | "letter" | "memo";
  title: string;
  instructions: string;
};
