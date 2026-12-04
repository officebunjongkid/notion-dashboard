import type { Metadata, Viewport } from "next";
import { Kanit } from "next/font/google";
import "./globals.css";

const kanit = Kanit({
  subsets: ["thai", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-kanit",
  display: "swap",
});

const appTitle = process.env.NEXT_PUBLIC_APP_TITLE || "Bunjongkid Space";

export const metadata: Metadata = {
  title: appTitle,
  description: "Bunjongkid Space — Project dashboard & Brand Presentation Studio",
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
    <html lang="th" className={`dark ${kanit.variable}`} suppressHydrationWarning>
      <body className="min-h-screen bento-canvas text-slate-900 antialiased selection:bg-blue-500/20 selection:text-slate-900 dark:text-[#F5F6F8] dark:selection:bg-blue-500/30 dark:selection:text-white">
        {children}
      </body>
    </html>
  );
}
