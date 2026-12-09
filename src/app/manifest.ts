import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  const appTitle = process.env.NEXT_PUBLIC_APP_TITLE || "BUNJONGKID OS";
  return {
    name: appTitle,
    short_name: "BUNJONGKID OS",
    description: "BUNJONGKID OS — Office Operating System, Project Hub & Studio",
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
