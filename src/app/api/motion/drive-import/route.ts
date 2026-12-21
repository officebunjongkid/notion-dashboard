import { gunzipSync } from "node:zlib";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { classifyAssetCategory } from "@/lib/motion/types";
import { canAccessBrandTools, canAccessVideoStudio } from "@/lib/rbac";

const HAKSA_FOLDER_ID = "1AdhEMSLWTYAVUhzIhGgEH0KXVmgbWm2J";

interface DriveEntry {
  id: string;
  name: string;
  mimeType?: string;
  isFolder?: boolean;
  folderPath?: string;
}

function isFontName(name: string): boolean {
  return /\.(ttf|otf|woff2?)$/i.test(name);
}

function isPdfName(name: string): boolean {
  return /\.pdf$/i.test(name);
}

function parseGoogleDriveUrl(rawUrl: string): {
  kind: "folder" | "file";
  id: string;
} | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // Folder URL: /drive/folders/<ID> or /drive/u/0/folders/<ID>
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
  if (folderMatch) {
    return { kind: "folder", id: folderMatch[1] };
  }

  // File URL: /file/d/<ID>
  const fileMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
  if (fileMatch) {
    return { kind: "file", id: fileMatch[1] };
  }

  // Query param ?id=<ID>
  const idParam = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (idParam) {
    return { kind: "file", id: idParam[1] };
  }

  // Bare Drive ID
  if (/^[a-zA-Z0-9_-]{20,}$/.test(trimmed)) {
    return { kind: "folder", id: trimmed };
  }

  return null;
}

function isImageName(name: string): boolean {
  return /\.(png|jpe?g|webp|svgz?)$/i.test(name);
}

function isLogoCandidate(name: string): boolean {
  return /logo|mark|icon|symbol/i.test(name) && isImageName(name);
}

function guessMimeFromName(name: string, fallback = "image/png"): string {
  const lower = name.toLowerCase();
  if (lower.endsWith(".svg") || lower.endsWith(".svgz")) return "image/svg+xml";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".json")) return "application/json";
  if (lower.endsWith(".ttf")) return "font/ttf";
  if (lower.endsWith(".otf")) return "font/otf";
  if (lower.endsWith(".woff2")) return "font/woff2";
  if (lower.endsWith(".woff")) return "font/woff";
  if (lower.endsWith(".pdf")) return "application/pdf";
  return fallback;
}

async function fetchDriveFileAsDataUrl(
  fileId: string,
  fileName: string,
  apiKey?: string
): Promise<{ dataUrl: string; mimeType: string; rawText?: string } | null> {
  const urls: string[] = [];
  if (apiKey) {
    urls.push(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&key=${encodeURIComponent(apiKey)}`
    );
  }
  urls.push(
    `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`,
    `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}=w1600`
  );

  for (const url of urls) {
    try {
      const res = await fetch(url, {
        redirect: "follow",
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      if (!res.ok) continue;

      const contentType = res.headers.get("content-type") || "";
      // Skip Google sign-in or virus-warning HTML pages
      if (contentType.includes("text/html")) continue;

      const rawBuf = Buffer.from(await res.arrayBuffer());
      const maxAllowedBytes = isPdfName(fileName) || contentType.includes("pdf")
        ? 55 * 1024 * 1024
        : 25 * 1024 * 1024;
      if (rawBuf.byteLength === 0 || rawBuf.byteLength > maxAllowedBytes) continue;

      let buf: Buffer = rawBuf;
      const isGzipMagic = rawBuf.byteLength >= 2 && rawBuf[0] === 0x1f && rawBuf[1] === 0x8b;
      if (fileName.toLowerCase().endsWith(".svgz") || isGzipMagic) {
        try {
          buf = gunzipSync(rawBuf, { maxOutputLength: 25 * 1024 * 1024 });
        } catch {
          // Keep original buffer if not valid gzip
        }
      }

      if (
        contentType.includes("application/json") ||
        fileName.toLowerCase().endsWith(".json")
      ) {
        return {
          dataUrl: "",
          mimeType: "application/json",
          rawText: buf.toString("utf8"),
        };
      }

      const mimeType =
        fileName.toLowerCase().endsWith(".svgz")
          ? "image/svg+xml"
          : contentType.startsWith("image/")
          ? contentType.split(";")[0].trim()
          : guessMimeFromName(fileName);

      return {
        dataUrl: `data:${mimeType};base64,${buf.toString("base64")}`,
        mimeType,
      };
    } catch {
      // Try next URL
    }
  }
  return null;
}

async function listFolderViaApiKey(
  folderId: string,
  apiKey: string
): Promise<{ folderName: string; entries: DriveEntry[] }> {
  const metaRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}?fields=name&key=${encodeURIComponent(apiKey)}`
  );
  let folderName = "Brand Showcase";
  if (metaRes.ok) {
    const meta = (await metaRes.json()) as { name?: string };
    if (meta.name) folderName = meta.name;
  }

  const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
  const listRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType)&pageSize=100&key=${encodeURIComponent(apiKey)}`
  );
  if (!listRes.ok) {
    throw new Error(`Drive API error (${listRes.status})`);
  }
  const listJson = (await listRes.json()) as {
    files?: Array<{ id: string; name: string; mimeType?: string }>;
  };
  const entries: DriveEntry[] = (listJson.files ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    mimeType: f.mimeType,
    isFolder: f.mimeType === "application/vnd.google-apps.folder",
  }));
  return { folderName, entries };
}

async function listPublicFolderViaEmbed(
  folderId: string
): Promise<{ folderName: string; entries: DriveEntry[] }> {
  const res = await fetch(
    `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}#list`,
    {
      redirect: "follow",
      headers: { "User-Agent": "Mozilla/5.0" },
    }
  );
  if (!res.ok) {
    throw new Error("PRIVATE_OR_UNREACHABLE");
  }
  const html = await res.text();
  if (
    html.includes("accounts.google.com") ||
    html.includes("ServiceLogin") ||
    !html.includes("flip-entry")
  ) {
    throw new Error("PRIVATE_OR_UNREACHABLE");
  }

  const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
  const folderName = titleMatch
    ? titleMatch[1].replace(/\s*-\s*Google Drive\s*$/i, "").trim()
    : "Brand Showcase";

  const entries: DriveEntry[] = [];
  const entryRegex =
    /id="entry-([a-zA-Z0-9_-]+)"[\s\S]*?<a[^>]*href="([^"]+)"[\s\S]*?flip-entry-title">([^<]+)</g;

  let match: RegExpExecArray | null;
  while ((match = entryRegex.exec(html)) !== null) {
    const id = match[1];
    const href = match[2];
    const name = match[3]
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim();
    const isFolder = href.includes("/folders/");
    entries.push({ id, name, isFolder });
  }

  return { folderName, entries };
}

export async function POST(req: NextRequest) {
  const { user, response } = await requireApiUser();
  if (response) return response;
  if (!canAccessVideoStudio(user) && !canAccessBrandTools(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = (await req.json()) as { url?: string };
    const parsed = parseGoogleDriveUrl(body?.url ?? "");

    if (!parsed) {
      return NextResponse.json(
        {
          error:
            "ลิงก์ Google Drive ไม่ถูกต้อง กรุณาวางลิงก์โฟลเดอร์ (/drive/folders/...) หรือไฟล์ (/file/d/...)",
        },
        { status: 400 }
      );
    }

    // Fast path for the built-in HAKSA ROASTERY Google Drive CI folder
    if (parsed.id === HAKSA_FOLDER_ID) {
      return NextResponse.json({
        kind: "haksa-preset",
        brandName: "HAKSA ROASTERY",
        folderId: parsed.id,
      });
    }

    const apiKey = process.env.GOOGLE_DRIVE_API_KEY?.trim() || undefined;

    // Direct File URL
    if (parsed.kind === "file") {
      const downloaded = await fetchDriveFileAsDataUrl(
        parsed.id,
        "drive-file",
        apiKey
      );
      if (!downloaded) {
        return NextResponse.json(
          {
            error:
              'ไม่สามารถดาวน์โหลดไฟล์นี้ได้ กรุณาตั้งค่าแชร์เป็น "ทุกคนที่มีลิงก์" (Anyone with the link)',
          },
          { status: 403 }
        );
      }

      if (downloaded.rawText) {
        try {
          const json = JSON.parse(downloaded.rawText);
          const project = json.project ?? json;
          if (project?.brandName && project?.logo?.variants?.full) {
            return NextResponse.json({ kind: "brandkit", project });
          }
        } catch {
          // Not a valid brandkit json
        }
      }

      if (
        downloaded.mimeType.includes("pdf") ||
        downloaded.dataUrl.startsWith("data:application/pdf")
      ) {
        return NextResponse.json({
          kind: "pdf-only",
          brandName: "Brand Guideline",
          pdfDataUrl: downloaded.dataUrl,
          pdfName: "Brand-Guideline.pdf",
          scannedCount: 1,
        });
      }

      return NextResponse.json({
        kind: "assets",
        brandName: "Brand Showcase",
        logoDataUrl: downloaded.dataUrl,
        logoName: "drive-logo.png",
        mockupDataUrls: [],
        scannedCount: 1,
      });
    }

    // Folder URL
    let folderName = "Brand Showcase";
    let entries: DriveEntry[] = [];

    try {
      if (apiKey) {
        const res = await listFolderViaApiKey(parsed.id, apiKey);
        folderName = res.folderName;
        entries = res.entries;
      } else {
        const res = await listPublicFolderViaEmbed(parsed.id);
        folderName = res.folderName;
        entries = res.entries;
      }
    } catch {
      return NextResponse.json(
        {
          error:
            'ไม่สามารถเปิดโฟลเดอร์ Google Drive นี้ได้ (อาจตั้งเป็นส่วนตัว) — กรุณาเปิดแชร์แบบ "ทุกคนที่มีลิงก์" (Anyone with the link) หรือเพิ่ม GOOGLE_DRIVE_API_KEY ใน .env.local',
        },
        { status: 403 }
      );
    }

    // Recursive BFS scan across subfolders (up to 3 levels deep, max 16 folders) for comprehensive CI coverage
    const allImages: DriveEntry[] = [];
    const allFonts: DriveEntry[] = [];
    const allPdfs: DriveEntry[] = [];
    const scannedFolderNames: string[] = [folderName];

    const collectFiles = (items: DriveEntry[], folderLabel: string) => {
      for (const e of items) {
        if (e.isFolder || e.name.startsWith("._")) continue;
        if (isImageName(e.name)) {
          allImages.push({ ...e, folderPath: folderLabel });
        } else if (isFontName(e.name)) {
          allFonts.push({ ...e, folderPath: folderLabel });
        } else if (isPdfName(e.name)) {
          allPdfs.push({ ...e, folderPath: folderLabel });
        }
      }
    };

    collectFiles(entries, "root");

    const folderPriorityScore = (name: string): number => {
      const n = name.toLowerCase();
      if (/logo|mark|symbol|icon/.test(n)) return 0;
      if (/guideline|brand.?book|ci|manual|presentation|slide|page/.test(n)) return 1;
      if (/mockup|application|packaging|signage|stationery|photo|social/.test(n)) return 2;
      if (/graphic|element|pattern|illustration|sticker|asset|png|jpe?g/.test(n)) return 3;
      if (/font|typo/.test(n)) return 4;
      return 5;
    };

    interface QueueItem {
      id: string;
      name: string;
      depth: number;
    }
    const queue: QueueItem[] = entries
      .filter((e) => e.isFolder && !e.name.startsWith("._"))
      .sort((a, b) => folderPriorityScore(a.name) - folderPriorityScore(b.name))
      .map((e) => ({ id: e.id, name: e.name, depth: 1 }));

    const visited = new Set<string>([parsed.id]);
    const MAX_FOLDERS = 16;
    const MAX_DEPTH = 3;

    while (queue.length > 0 && visited.size < MAX_FOLDERS) {
      const next = queue.shift()!;
      if (visited.has(next.id)) continue;
      visited.add(next.id);
      try {
        const subRes = apiKey
          ? await listFolderViaApiKey(next.id, apiKey)
          : await listPublicFolderViaEmbed(next.id);
        scannedFolderNames.push(next.name);
        collectFiles(subRes.entries, next.name);

        if (next.depth < MAX_DEPTH) {
          const children = subRes.entries
            .filter((e) => e.isFolder && !e.name.startsWith("._") && !visited.has(e.id))
            .sort((a, b) => folderPriorityScore(a.name) - folderPriorityScore(b.name));
          for (const child of children) {
            queue.push({
              id: child.id,
              name: `${next.name}/${child.name}`,
              depth: next.depth + 1,
            });
          }
        }
      } catch {
        // Skip unreadable subfolder
      }
    }

    // Check for .brandkit.json in root folder
    const brandkitFile = entries.find(
      (e) => !e.isFolder && e.name.toLowerCase().endsWith(".json")
    );
    if (brandkitFile) {
      const downloaded = await fetchDriveFileAsDataUrl(
        brandkitFile.id,
        brandkitFile.name,
        apiKey
      );
      if (downloaded?.rawText) {
        try {
          const json = JSON.parse(downloaded.rawText);
          const project = json.project ?? json;
          if (project?.brandName && project?.logo?.variants?.full) {
            return NextResponse.json({ kind: "brandkit", project });
          }
        } catch {
          // Continue to image extraction
        }
      }
    }

    if (allImages.length === 0) {
      // Support folders that contain only a PDF Brand Guideline (without separate PNG/JPG files)
      const pdfOnlyEntry =
        allPdfs.find((p) => /guideline|brand|ci|book|manual/i.test(p.name)) ||
        allPdfs[0];
      if (pdfOnlyEntry) {
        const pdfOnlyResult = await fetchDriveFileAsDataUrl(
          pdfOnlyEntry.id,
          pdfOnlyEntry.name,
          apiKey
        );
        if (pdfOnlyResult?.dataUrl) {
          return NextResponse.json({
            kind: "pdf-only",
            brandName: folderName,
            pdfDataUrl: pdfOnlyResult.dataUrl,
            pdfName: pdfOnlyEntry.name,
            scannedCount: 1,
            scannedFolders: scannedFolderNames.length,
          });
        }
      }

      return NextResponse.json(
        {
          error:
            "ไม่พบไฟล์รูปภาพหรือ PDF Brand Guideline (.png, .svg, .jpg, .webp, .pdf) ในโฟลเดอร์ Google Drive นี้",
        },
        { status: 404 }
      );
    }

    // Score logo candidates (prefer SVG/PNG in a logo folder with primary/main/logo in name)
    const inLogoFolder = (e: DriveEntry) =>
      /logo|mark|symbol/i.test(e.folderPath || "");
    const logoEntry =
      allImages.find(
        (e) =>
          (isLogoCandidate(e.name) || inLogoFolder(e)) &&
          /primary|main|master|full/i.test(e.name) &&
          /\.(svg|png)$/i.test(e.name)
      ) ||
      allImages.find((e) => isLogoCandidate(e.name) && /\.(svg|png)$/i.test(e.name)) ||
      allImages.find((e) => inLogoFolder(e) && /\.(svg|png)$/i.test(e.name)) ||
      allImages.find((e) => isLogoCandidate(e.name)) ||
      allImages.find((e) => /\.(svg|png)$/i.test(e.name)) ||
      allImages[0];

    // Pick optional secondary logo / icon / sticker mark
    const secondaryLogoEntry = allImages.find(
      (e) =>
        e.id !== logoEntry.id &&
        /\.(svg|png)$/i.test(e.name) &&
        (/icon|sticker|submark|secondary|symbol|badge|monogram/i.test(e.name) ||
          inLogoFolder(e))
    );

    // Diversified round-robin selection of up to 12 CI pages / mockups across ALL folders
    const remaining = allImages.filter(
      (e) => e.id !== logoEntry.id && e.id !== secondaryLogoEntry?.id
    );
    const byFolder = new Map<string, DriveEntry[]>();
    for (const item of remaining) {
      const key = item.folderPath || "root";
      const list = byFolder.get(key) ?? [];
      list.push(item);
      byFolder.set(key, list);
    }
    // Sort each folder's files naturally (page-1, page-2, ..., page-10)
    for (const list of byFolder.values()) {
      list.sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" })
      );
    }

    const MAX_MOCKUPS = 32;
    const mockupEntries: DriveEntry[] = [];
    const folderKeys = Array.from(byFolder.keys());

    if (folderKeys.length === 1) {
      // Single folder with many pages: sample evenly across the entire deck (start -> middle -> end)
      const list = byFolder.get(folderKeys[0])!;
      if (list.length <= MAX_MOCKUPS) {
        mockupEntries.push(...list);
      } else {
        for (let i = 0; i < MAX_MOCKUPS; i++) {
          const idx = Math.round((i / (MAX_MOCKUPS - 1)) * (list.length - 1));
          if (!mockupEntries.some((m) => m.id === list[idx].id)) {
            mockupEntries.push(list[idx]);
          }
        }
      }
    } else {
      // Multiple subfolders: round-robin across every folder so all CI sections are represented
      let round = 0;
      while (mockupEntries.length < MAX_MOCKUPS) {
        let addedAny = false;
        for (const key of folderKeys) {
          if (mockupEntries.length >= MAX_MOCKUPS) break;
          const list = byFolder.get(key)!;
          if (round < list.length) {
            mockupEntries.push(list[round]);
            addedAny = true;
          }
        }
        if (!addedAny) break;
        round++;
      }
    }

    const fontEntry = allFonts[0];
    const pdfEntry =
      allPdfs.find((p) => /guideline|brand|ci|book|manual/i.test(p.name)) ||
      allPdfs[0];

    const [logoResult, secondaryResult, fontResult, pdfResult, ...mockupResults] =
      await Promise.all([
        fetchDriveFileAsDataUrl(logoEntry.id, logoEntry.name, apiKey),
        secondaryLogoEntry
          ? fetchDriveFileAsDataUrl(
              secondaryLogoEntry.id,
              secondaryLogoEntry.name,
              apiKey
            )
          : Promise.resolve(null),
        fontEntry
          ? fetchDriveFileAsDataUrl(fontEntry.id, fontEntry.name, apiKey)
          : Promise.resolve(null),
        pdfEntry
          ? fetchDriveFileAsDataUrl(pdfEntry.id, pdfEntry.name, apiKey)
          : Promise.resolve(null),
        ...mockupEntries.map((m) =>
          fetchDriveFileAsDataUrl(m.id, m.name, apiKey)
        ),
      ]);

    if (!logoResult?.dataUrl) {
      return NextResponse.json(
        {
          error:
            'พบไฟล์ในโฟลเดอร์แต่ไม่สามารถดาวน์โหลดได้ กรุณาตรวจสอบสิทธิ์การแชร์เป็น "ทุกคนที่มีลิงก์"',
        },
        { status: 403 }
      );
    }

    const validMockups = mockupResults
      .map((res, idx) =>
        res?.dataUrl
          ? {
              name: mockupEntries[idx].name,
              dataUrl: res.dataUrl,
              category: classifyAssetCategory(
                mockupEntries[idx].name,
                mockupEntries[idx].folderPath || ""
              ),
            }
          : null
      )
      .filter(
        (
          x
        ): x is {
          name: string;
          dataUrl: string;
          category: ReturnType<typeof classifyAssetCategory>;
        } => Boolean(x)
      );

    return NextResponse.json({
      kind: "assets",
      brandName: folderName,
      logoDataUrl: logoResult.dataUrl,
      logoName: logoEntry.name,
      secondaryLogoDataUrl: secondaryResult?.dataUrl ?? undefined,
      secondaryLogoName: secondaryLogoEntry?.name ?? undefined,
      fontDataUrl: fontResult?.dataUrl ?? undefined,
      fontName: fontEntry?.name ?? undefined,
      pdfDataUrl: pdfResult?.dataUrl ?? undefined,
      pdfName: pdfEntry?.name ?? undefined,
      mockupDataUrls: validMockups.map((m) => m.dataUrl),
      mockupNames: validMockups.map((m) => m.name),
      mockupCategories: validMockups.map((m) => m.category),
      scannedCount: allImages.length,
      scannedFolders: scannedFolderNames.length,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "เกิดข้อผิดพลาดระหว่างดึงไฟล์จาก Google Drive",
      },
      { status: 500 }
    );
  }
}
