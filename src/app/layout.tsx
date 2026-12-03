import type { Metadata } from "next";
import "./globals.css";

const appTitle = process.env.NEXT_PUBLIC_APP_TITLE || "Notion Dashboard";

export const metadata: Metadata = {
  title: appTitle,
  description: "Read-only Notion project and task progress dashboard",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" suppressHydrationWarning>
      <body className="min-h-screen macos-canvas text-slate-900 antialiased selection:bg-sky-200/70 selection:text-slate-900 dark:text-slate-100 dark:selection:bg-sky-500/30 dark:selection:text-white">
        {children}
      </body>
    </html>
  );
}
