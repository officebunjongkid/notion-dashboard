import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  const appTitle = process.env.NEXT_PUBLIC_APP_TITLE || "Bunjongkid Dashboard";
  return {
    name: appTitle,
    short_name: "Bunjongkid",
    description: "Read-only Notion project and task progress dashboard",
    start_url: "/",
    display: "standalone",
    background_color: "#0B0C0E",
    theme_color: "#0B0C0E",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
