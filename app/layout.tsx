import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Did I get what I asked for?",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ font: "18px/1.6 Georgia, serif", maxWidth: "38rem", margin: "4rem auto", padding: "0 1.25rem" }}>
        {children}
      </body>
    </html>
  );
}
