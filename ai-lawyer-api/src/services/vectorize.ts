import type { Bindings, ChunkMetadata } from "../types";

export type VectorUpsert = {
  id: string;
  values: number[];
  metadata: ChunkMetadata;
};

export async function upsertVectors(
  env: Bindings,
  vectors: VectorUpsert[],
): Promise<void> {
  if (vectors.length === 0) return;
  await env.CASES.upsert(vectors as unknown as VectorizeVector[]);
}

export type Match = {
  id: string;
  score: number;
  metadata: ChunkMetadata;
};

export async function queryVectors(
  env: Bindings,
  vector: number[],
  opts: { matter_id: string; topK?: number },
): Promise<Match[]> {
  const result = await env.CASES.query(vector, {
    topK: opts.topK ?? 10,
    returnMetadata: true,
    filter: { matter_id: opts.matter_id },
  });
  return (result.matches ?? []).map((m) => ({
    id: m.id,
    score: m.score,
    metadata: (m.metadata ?? {}) as ChunkMetadata,
  }));
}
