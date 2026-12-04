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
    <html lang="th" className="dark" suppressHydrationWarning>
      <body className="min-h-screen bento-canvas text-slate-900 antialiased selection:bg-blue-500/20 selection:text-slate-900 dark:text-[#F5F6F8] dark:selection:bg-blue-500/30 dark:selection:text-white">
        {children}
      </body>
    </html>
  );
}
