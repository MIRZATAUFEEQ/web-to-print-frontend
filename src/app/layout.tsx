import type { Metadata } from "next";
import { IBM_Plex_Sans, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { MotionProvider } from "@/components/providers/motion-provider";
import { AuthProvider } from "@/context/auth-context";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Digital Heroes — Web-to-Print Platform",
  description:
    "Six print divisions, one owned platform: custom labels, race numbers, MTB boards, stamps, trophies, and laser-cut work.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${ibmPlexSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-canvas text-ink antialiased">
        <AuthProvider>
          <MotionProvider>
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-industrial focus:border focus:border-ink focus:bg-surface focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:font-semibold focus:text-ink focus:shadow-industrial"
            >
              Skip to main content
            </a>
            <div className="flex min-h-screen flex-col">
              <Navbar />
              <div id="main-content" className="flex-1">
                {children}
              </div>
              <Footer />
            </div>
          </MotionProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
