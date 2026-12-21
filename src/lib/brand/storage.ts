import crypto from "node:crypto";
import { list, put } from "@vercel/blob";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { BrandProject } from "./types";

const BRAND_KITS_DIR = process.env.VERCEL
  ? path.join("/tmp", "bunjongkid-brand-kits")
  : path.join(process.cwd(), "data", "brand-kits");

const BLOB_PREFIX = "brand-kits/";

export interface SavedBrandSummary {
  id: string;
  brandName: string;
  createdDate: string;
  primaryHex: string;
  updatedAt: number;
}

function hasVercelBlob(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

export function isValidBrandKitId(id: string): boolean {
  return /^[a-zA-Z0-9-]{3,80}$/.test(id);
}

function isServerGeneratedBrandKitId(id: string): boolean {
  return isValidBrandKitId(id) && /-[0-9a-f]{16,32}$/.test(id);
}

export async function ensureBrandKitsDir(): Promise<string> {
  await mkdir(BRAND_KITS_DIR, { recursive: true });
  return BRAND_KITS_DIR;
}

export function buildBrandKitId(brandName: string): string {
  const slug = brandName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  const rand = crypto.randomBytes(16).toString("hex");
  return `${slug || "brand"}-${rand}`;
}

export async function saveBrandKit(
  project: BrandProject,
  existingId?: string
): Promise<string> {
  const id =
    existingId && isServerGeneratedBrandKitId(existingId)
      ? existingId
      : buildBrandKitId(project.brandName);
  const payload = JSON.stringify({ id, project }, null, 2);

  if (hasVercelBlob()) {
    await put(`${BLOB_PREFIX}${id}.json`, payload, {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    });
    return id;
  }

  const dir = await ensureBrandKitsDir();
  const filePath = path.join(dir, `${id}.json`);
  await writeFile(filePath, payload, "utf8");
  return id;
}

export async function loadBrandKit(
  id: string
): Promise<{ id: string; project: BrandProject } | null> {
  if (!isValidBrandKitId(id)) return null;

  if (hasVercelBlob()) {
    try {
      const targetPath = `${BLOB_PREFIX}${id}.json`;
      const { blobs } = await list({ prefix: targetPath, limit: 5 });
      const exact = blobs.find((b) => b.pathname === targetPath);
      if (!exact) return null;
      const res = await fetch(exact.url, { cache: "no-store" });
      if (!res.ok) return null;
      const parsed = (await res.json()) as {
        id: string;
        project: BrandProject;
      };
      if (!parsed?.project?.brandName) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  try {
    const filePath = path.join(BRAND_KITS_DIR, `${id}.json`);
    const raw = await readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as { id: string; project: BrandProject };
    if (!parsed?.project?.brandName) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function listRecentBrandKits(
  limit = 20
): Promise<SavedBrandSummary[]> {
  if (hasVercelBlob()) {
    try {
      const { blobs } = await list({ prefix: BLOB_PREFIX, limit: 50 });
      const sorted = blobs
        .filter((b) => b.pathname.endsWith(".json"))
        .sort(
          (a, b) =>
            new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
        )
        .slice(0, limit);

      const loaded = await Promise.all(
        sorted.map(async (blob): Promise<SavedBrandSummary | null> => {
          try {
            const res = await fetch(blob.url, { cache: "no-store" });
            if (!res.ok) return null;
            const parsed = (await res.json()) as {
              id?: string;
              project?: BrandProject;
            };
            if (!parsed.id || !parsed.project) return null;
            return {
              id: parsed.id,
              brandName: parsed.project.brandName || "Brand Kit",
              createdDate: parsed.project.createdDate || "",
              primaryHex: parsed.project.palette?.[0]?.hex || "#4B8BF5",
              updatedAt: new Date(blob.uploadedAt).getTime(),
            };
          } catch {
            return null;
          }
        })
      );

      return loaded.filter((x): x is SavedBrandSummary => x !== null);
    } catch {
      return [];
    }
  }

  try {
    const dir = await ensureBrandKitsDir();
    const files = await readdir(dir);
    const items: SavedBrandSummary[] = [];

    for (const file of files) {
      if (!file.endsWith(".json")) continue;
      const fullPath = path.join(dir, file);
      try {
        const [raw, info] = await Promise.all([
          readFile(fullPath, "utf8"),
          stat(fullPath),
        ]);
        const parsed = JSON.parse(raw) as {
          id?: string;
          project?: BrandProject;
        };
        if (!parsed.id || !parsed.project) continue;
        items.push({
          id: parsed.id,
          brandName: parsed.project.brandName || "Brand Kit",
          createdDate: parsed.project.createdDate || "",
          primaryHex: parsed.project.palette?.[0]?.hex || "#4B8BF5",
          updatedAt: info.mtimeMs,
        });
      } catch {
        // Ignore malformed kit file
      }
    }

    return items.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, limit);
  } catch {
    return [];
  }
}
