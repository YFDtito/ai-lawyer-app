import type { Bindings } from "../types";

export type CaseOpinion = {
  id: number;
  caseName: string;
  court: string;
  dateFiled: string;
  citation?: string;
  snippet: string;
  absolute_url: string;
};

// Fetch 3-5 recent case-law opinions from CourtListener to augment RAG.
// Docs: https://www.courtlistener.com/help/api/rest/
export async function searchCaseLaw(
  env: Bindings,
  query: string,
  opts: { jurisdiction?: string; limit?: number } = {},
): Promise<CaseOpinion[]> {
  const limit = opts.limit ?? 4;
  const params = new URLSearchParams({
    q: query,
    type: "o",
    order_by: "dateFiled desc",
    format: "json",
  });
  if (opts.jurisdiction) params.set("court", opts.jurisdiction);

  const headers: HeadersInit = { Accept: "application/json" };
  if (env.COURTLISTENER_TOKEN) {
    headers["Authorization"] = `Token ${env.COURTLISTENER_TOKEN}`;
  }

  const url = `https://www.courtlistener.com/api/rest/v3/search/?${params.toString()}`;
  try {
    const res = await fetch(url, { headers });
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: any[] };
    const results = (data.results ?? []).slice(0, limit);
    return results.map((r) => ({
      id: r.id,
      caseName: r.caseName ?? r.case_name ?? "Unknown case",
      court: r.court ?? r.court_citation_string ?? "",
      dateFiled: r.dateFiled ?? r.date_filed ?? "",
      citation: Array.isArray(r.citation) ? r.citation.join(", ") : r.citation,
      snippet: (r.snippet ?? r.text ?? "").replace(/<[^>]+>/g, "").slice(0, 600),
      absolute_url: r.absolute_url
        ? `https://www.courtlistener.com${r.absolute_url}`
        : "",
    }));
  } catch {
    return [];
  }
}
