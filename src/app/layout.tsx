import type { Metadata, Viewport } from "next";
import { Anuphan } from "next/font/google";
import "./globals.css";

const sukhumvitFallback = Anuphan({
  subsets: ["thai", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-sukhumvit-fallback",
  display: "swap",
});

const appTitle = process.env.NEXT_PUBLIC_APP_TITLE || "BUNJONGKID OS";

export const metadata: Metadata = {
  title: appTitle,
  description: "BUNJONGKID OS — Office Operating System, Project Hub & Studio",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: appTitle,
  },
  icons: {
    icon: "/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0B0C0E",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={`dark ${sukhumvitFallback.variable}`} suppressHydrationWarning>
      <body className="min-h-screen bento-canvas text-slate-900 antialiased selection:bg-blue-500/20 selection:text-slate-900 dark:text-[#F5F6F8] dark:selection:bg-blue-500/30 dark:selection:text-white">
        {children}
      </body>
    </html>
  );
}
