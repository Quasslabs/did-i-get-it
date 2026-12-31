import type { Metadata } from "next";
import { Check } from "./check.tsx";

export const metadata: Metadata = { title: "Your check", robots: { index: false, follow: false } };

export default function Page() {
  return <Check />;
}
