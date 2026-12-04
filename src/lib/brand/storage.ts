import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { BrandProject } from "./types";

const BRAND_KITS_DIR = process.env.VERCEL
  ? path.join("/tmp", "bunjongkid-brand-kits")
  : path.join(process.cwd(), "data", "brand-kits");

export interface SavedBrandSummary {
  id: string;
  brandName: string;
  createdDate: string;
  primaryHex: string;
  updatedAt: number;
}

export function isValidBrandKitId(id: string): boolean {
  return /^[a-zA-Z0-9-]{3,80}$/.test(id);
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
  const rand = Math.random().toString(36).slice(2, 8);
  return `${slug || "brand"}-${rand}`;
}

export async function saveBrandKit(
  project: BrandProject,
  existingId?: string
): Promise<string> {
  const dir = await ensureBrandKitsDir();
  const id =
    existingId && isValidBrandKitId(existingId)
      ? existingId
      : buildBrandKitId(project.brandName);
  const filePath = path.join(dir, `${id}.json`);
  await writeFile(filePath, JSON.stringify({ id, project }, null, 2), "utf8");
  return id;
}

export async function loadBrandKit(
  id: string
): Promise<{ id: string; project: BrandProject } | null> {
  if (!isValidBrandKitId(id)) return null;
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
        const parsed = JSON.parse(raw) as { id?: string; project?: BrandProject };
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
