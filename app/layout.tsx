import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { BRAND } from "@/lib/brand";
import { SessionProvider } from "@/lib/session";
import { HeaderAuth } from "@/components/HeaderAuth";
import { MyToolsProvider } from "@/lib/myTools";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const heading = Plus_Jakarta_Sans({ variable: "--font-heading", subsets: ["latin"], weight: ["600", "700", "800"] });

export const metadata: Metadata = {
  title: `${BRAND.name} | AI tools for small businesses, checked`,
  description: BRAND.tagline,
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#c2410c" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${heading.variable} antialiased`}>
        <SessionProvider>
          <MyToolsProvider>
          <header className="sticky top-0 z-20 border-b border-line/80 bg-cream/80 backdrop-blur-md">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3">
              <Link href="/" className="flex min-h-11 items-center gap-2" aria-label={`${BRAND.name} home`}>
                <span aria-hidden className="bg-sunrise grid h-9 w-9 place-items-center rounded-xl text-lg font-bold text-white shadow-md shadow-brand/30">✓</span>
                <span className="font-display text-xl font-extrabold tracking-tight text-ink">{BRAND.name}</span>
              </Link>
              <nav className="flex items-center gap-1 text-base">
                <HeaderAuth />
              </nav>
            </div>
          </header>
          {/* full-width wrapper: wide pages (admin, compare) size to it with 100cqw, which, unlike 100vw, leaves out the scrollbar */}
          <div className="[container-type:inline-size]">
            <main className="mx-auto min-h-[calc(100vh-140px)] max-w-3xl px-4 pb-16 pt-6">{children}</main>
          </div>
          <footer className="border-t border-line/80">
            <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted">
              <p>{BRAND.name} helps small businesses find AI tools they can trust. We never sell your information.</p>
              <div className="flex gap-4">
                <Link href="/help" className="underline">Free help</Link>
                <Link href="/vendor" className="underline">For tool makers</Link>
              </div>
            </div>
          </footer>
          </MyToolsProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
