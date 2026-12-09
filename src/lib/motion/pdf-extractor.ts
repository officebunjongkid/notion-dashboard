"use client";

import type { CuratedBrandAsset } from "./types";

export interface PdfExtractionResult {
  pages: CuratedBrandAsset[];
  totalPages: number;
  extractedTagline?: string;
  extractedKeywords: string[];
}

/**
 * Extracts pages of a PDF Brand Book into JPEG data URLs (all pages by default, up to 60)
 * plus extracts text hints for Brand Communication (tagline, keywords & smart page categories).
 */
export async function extractPdfBrandBook(
  source: File | string,
  fileName = "brand-book.pdf",
  maxPages = 60
): Promise<PdfExtractionResult> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";

  let data: Uint8Array;
  if (typeof source === "string") {
    const res = await fetch(source);
    const buf = await res.arrayBuffer();
    data = new Uint8Array(buf);
  } else {
    data = new Uint8Array(await source.arrayBuffer());
  }

  const loadingTask = pdfjs.getDocument({ data });
  const pdf = await loadingTask.promise;
  const totalPages = pdf.numPages;

  // Include ALL pages when totalPages <= maxPages (default 60) so trailing CI pages are never lost
  const pageNumbers: number[] = [];
  if (totalPages <= maxPages) {
    for (let i = 1; i <= totalPages; i++) pageNumbers.push(i);
  } else {
    for (let i = 0; i < maxPages; i++) {
      const p = Math.max(
        1,
        Math.min(totalPages, Math.round((i / (maxPages - 1)) * (totalPages - 1)) + 1)
      );
      if (!pageNumbers.includes(p)) pageNumbers.push(p);
    }
    if (!pageNumbers.includes(totalPages)) {
      pageNumbers[pageNumbers.length - 1] = totalPages;
    }
  }

  const pages: CuratedBrandAsset[] = [];
  const textChunks: string[] = [];
  const baseLabel = fileName.replace(/\.pdf$/i, "");

  for (const pageNum of pageNumbers) {
    const page = await pdf.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    const targetMaxDim = totalPages > 24 ? 920 : 1100;
    const scale = Math.min(2, targetMaxDim / Math.max(baseViewport.width, baseViewport.height, 1));
    const viewport = page.getViewport({ scale });

    // Extract page text first for smarter category classification + Brand Communication hints
    let pageText = "";
    try {
      const content = await page.getTextContent();
      pageText = content.items
        .map((it) => ("str" in it ? it.str : ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (pageText.length > 8 && textChunks.length < 10) {
        textChunks.push(pageText);
      }
    } catch {
      // Ignore text extraction errors on scanned/outlined PDFs
    }

    const lowerText = pageText.toLowerCase();
    let category: CuratedBrandAsset["category"] = "brand-comm";
    if (/(mockup|application|packaging|signage|stationery|merch|collateral|social|tote|cup|card|billboard)/.test(lowerText)) {
      category = "mockup";
    } else if (/(graphic|pattern|element|icon|illustration|ornament|motif)/.test(lowerText)) {
      category = "graphic-element";
    } else if (/(logo|mark|wordmark|clearspace|minimum size|misuse)/.test(lowerText) && pageNum <= Math.ceil(totalPages * 0.45)) {
      category = "logo";
    } else if (pageNum > Math.ceil(totalPages * 0.65)) {
      category = "mockup";
    }

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext("2d");
    if (ctx) {
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      const dataUrl = canvas.toDataURL("image/jpeg", totalPages > 24 ? 0.8 : 0.86);
      pages.push({
        id: `pdf-${Date.now()}-${pageNum}`,
        name: `${baseLabel} · Page ${pageNum}/${totalPages}`,
        dataUrl,
        category,
        keep: true,
        source: "PDF Brand Book",
      });
    }
  }

  // Heuristic extraction of a short tagline & keywords from Brand Book text
  const joined = textChunks.join(" · ");
  const candidatePhrases = joined
    .split(/[.|•\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12 && s.length <= 64 && !/^\d+$/.test(s));
  const extractedTagline = candidatePhrases[0];

  const wordFreq = new Map<string, number>();
  const stopWords = new Set([
    "brand", "guideline", "guidelines", "logo", "color", "palette", "font", "typography",
    "system", "identity", "primary", "secondary", "the", "and", "for", "with", "that", "this",
  ]);
  for (const w of joined.split(/[^A-Za-zก-๙]+/)) {
    const clean = w.trim();
    if (clean.length < 4 || clean.length > 16) continue;
    const lower = clean.toLowerCase();
    if (stopWords.has(lower)) continue;
    wordFreq.set(clean, (wordFreq.get(clean) ?? 0) + 1);
  }
  const extractedKeywords = Array.from(wordFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([word]) => word.charAt(0).toUpperCase() + word.slice(1));

  return {
    pages,
    totalPages,
    extractedTagline,
    extractedKeywords,
  };
}
