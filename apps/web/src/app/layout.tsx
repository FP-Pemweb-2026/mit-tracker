import type { Metadata } from "next";
import { Space_Grotesk, Space_Mono, Young_Serif } from "next/font/google";
import { AppProviders } from "@/components/providers/app-providers";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const spaceMono = Space_Mono({
  variable: "--font-space-mono",
  subsets: ["latin"],
  weight: ["400", "700"],
});

const youngSerif = Young_Serif({
  variable: "--font-young-serif",
  subsets: ["latin"],
  weight: ["400"],
});

export const metadata: Metadata = {
  title: "MIT Tracker",
  description: "Sistem pelacakan dan penjadwalan Mentoring IT (MIT)",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${spaceGrotesk.variable} ${spaceMono.variable} ${youngSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans bg-[var(--canvas-bg)] text-[var(--ink)] transition-colors duration-150">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
