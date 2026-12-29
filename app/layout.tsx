import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import type { ReactNode } from "react";
import { Top } from "./parts.tsx";
import "./globals.css";

const slip = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-slip", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Did I get what I asked for?", template: "%s | Did I get what I asked for?" },
  description: "Paste what you asked for and what they told you. See what was shown, what was only claimed and what nobody mentioned.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#bccbc5" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={slip.variable}>
      <body>
        <Top />
        {children}
      </body>
    </html>
  );
}
