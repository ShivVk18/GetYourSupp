import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Get Your Protein",
  description: "The lowest price on MuscleBlaze protein and supplements, checked across MuscleBlaze and HealthKart.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistMono.variable} h-full antialiased`}>
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link
          rel="stylesheet"
          href="https://api.fontshare.com/v2/css?f[]=general-sans@400,500,600&display=swap"
        />
      </head>
      <body className="min-h-full flex flex-col">
        {/* the pressed-ink filter used by .pressed */}
        <svg width="0" height="0" aria-hidden="true" className="absolute">
          <filter id="press">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="n" />
            <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.25" result="mask" />
            <feComposite in="SourceGraphic" in2="mask" operator="in" result="ink" />
            <feOffset in="SourceAlpha" dx="0.6" dy="0.8" result="off" />
            <feComposite in="off" in2="SourceAlpha" operator="out" result="wall" />
            <feFlood style={{ floodColor: "var(--color-ink)" }} floodOpacity="0.18" />
            <feComposite in2="wall" operator="in" result="shadow" />
            <feMerge>
              <feMergeNode in="ink" />
              <feMergeNode in="shadow" />
            </feMerge>
          </filter>
        </svg>
        {children}
        <Toaster theme="light" position="bottom-right" />
      </body>
    </html>
  );
}
