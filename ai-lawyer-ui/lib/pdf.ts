"use client";

// Lazy-load pdfjs on the client for text extraction.
export async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist/build/pdf");
  const workerUrl = (
    await import("pdfjs-dist/build/pdf.worker.min.mjs?url" as any)
  ).default;
  (pdfjs as any).GlobalWorkerOptions.workerSrc = workerUrl;

  const buf = await file.arrayBuffer();
  const pdf = await (pdfjs as any).getDocument({ data: buf }).promise;
  let out = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    out += content.items.map((it: any) => it.str).join(" ") + "\n\n";
  }
  return out.trim();
}

export async function extractText(file: File): Promise<string> {
  if (file.type === "application/pdf" || file.name.endsWith(".pdf")) {
    return extractPdfText(file);
  }
  return file.text();
}
