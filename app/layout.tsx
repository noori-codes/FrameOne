import type { Metadata } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { NavigationProgress } from "@/components/navigation-progress";
import { SiteHeader } from "@/components/site-header";
import { SiteNav } from "@/components/site-nav";
import "./globals.css";

/**
 * Root layout wraps EVERY page.
 * - fonts + metadata live here so they apply site-wide
 * - SiteHeader stays mounted across navigations (layout does not remount)
 *
 * Type roles:
 * - marquee (Big Shoulders) — brand + hero titles (poster condensed)
 * - display (Fraunces) — section / page headlines (editorial contrast on cool chrome)
 * - body (Source Sans 3) — UI copy
 */
const marquee = localFont({
  src: "./fonts/big-shoulders-latin.woff2",
  weight: "600 700",
  variable: "--font-marquee",
});

const display = localFont({
  src: "./fonts/fraunces-latin.woff2",
  weight: "400 600",
  variable: "--font-display",
});

const body = localFont({
  src: "./fonts/source-sans-3-latin.woff2",
  weight: "200 900",
  variable: "--font-body",
});

export const metadata: Metadata = {
  title: {
    default: "FrameOne",
    template: "%s · FrameOne",
  },
  description: "Discover movies with a cinematic UI.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${marquee.variable} ${display.variable} ${body.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col overflow-x-hidden text-foreground">
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        {/* Auth is JWT-only on the hot path, but still dynamic — don’t block page shell. */}
        <Suspense fallback={<SiteNav user={null} />}>
          <SiteHeader />
        </Suspense>
        {children}
        <MobileTabBar />
      </body>
    </html>
  );
}
