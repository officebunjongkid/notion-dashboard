/**
 * Resolves the canonical public origin for client-facing share links
 * (/brief/*, /review/*, /portal/*, /brand/*).
 * Uses NEXT_PUBLIC_APP_URL when configured so copying links on localhost
 * still produces a shareable production URL.
 */
export function getPublicAppOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  if (configured) return configured;
  if (typeof window !== "undefined") return window.location.origin;
  return "";
}
