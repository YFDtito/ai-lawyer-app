export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8787";

async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status} ${res.statusText}: ${text}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  createMatter: (body: {
    user_email?: string;
    title: string;
    description?: string;
    jurisdiction?: string;
    practice_area?: string;
    opposing_party?: string;
  }) =>
    request<{ id: string; jurisdiction: string }>("/matters", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  listMatters: () =>
    request<{ matters: any[] }>("/matters", { method: "GET" }),
  getMatter: (id: string) =>
    request<{ matter: any; documents: any[] }>(`/matters/${id}`, {
      method: "GET",
    }),
  requestUpload: (body: {
    matter_id: string;
    filename: string;
    mime_type?: string;
  }) =>
    request<{ document_id: string; upload_url: string; r2_key: string }>(
      "/upload/url",
      { method: "POST", body: JSON.stringify(body) },
    ),
  putObject: async (uploadPath: string, file: Blob) => {
    const res = await fetch(`${API_BASE}${uploadPath}`, {
      method: "PUT",
      body: file,
      headers: { "content-type": file.type || "application/octet-stream" },
    });
    if (!res.ok) throw new Error(`upload failed: ${res.status}`);
    return res.json() as Promise<{ ok: boolean; key: string }>;
  },
  ingest: (body: { matter_id: string; document_id: string; text: string }) =>
    request<{ ok: boolean; chunks: number }>("/ingest", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  ask: (body: {
    matter_id: string;
    question: string;
    jurisdiction?: string;
    top_k?: number;
  }) =>
    request<{
      answer: string;
      citations: {
        documents: { filename: string; ordinal: number }[];
        cases: {
          name: string;
          citation?: string;
          court: string;
          date: string;
          url: string;
        }[];
      };
      matches: { id: string; score: number }[];
    }>("/ask", { method: "POST", body: JSON.stringify(body) }),
  draft: (body: {
    matter_id: string;
    kind: "motion" | "brief" | "letter" | "memo";
    title: string;
    instructions: string;
  }) =>
    request<{
      draft_id: string;
      kind: string;
      title: string;
      text: string;
      download_url: string;
    }>("/draft", { method: "POST", body: JSON.stringify(body) }),
};
