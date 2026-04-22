import type { Bindings } from "../types";

export async function embed(
  env: Bindings,
  texts: string[],
): Promise<number[][]> {
  if (texts.length === 0) return [];
  const result = (await env.AI.run(env.EMBEDDING_MODEL as any, {
    text: texts,
  })) as { data: number[][] };
  return result.data;
}

export async function embedOne(env: Bindings, text: string): Promise<number[]> {
  const [v] = await embed(env, [text]);
  return v;
}

// Split text into overlapping character-bounded chunks (~1.5k chars, 200 overlap).
export function chunkText(text: string, size = 1500, overlap = 200): string[] {
  const clean = text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!clean) return [];
  const chunks: string[] = [];
  let i = 0;
  while (i < clean.length) {
    const end = Math.min(i + size, clean.length);
    let slice = clean.slice(i, end);
    if (end < clean.length) {
      const lastBreak = Math.max(
        slice.lastIndexOf("\n\n"),
        slice.lastIndexOf(". "),
      );
      if (lastBreak > size * 0.5) slice = slice.slice(0, lastBreak + 1);
    }
    chunks.push(slice.trim());
    if (end >= clean.length) break;
    i += Math.max(slice.length - overlap, 1);
  }
  return chunks.filter(Boolean);
}
