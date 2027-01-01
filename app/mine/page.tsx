import type { Metadata } from "next";
import { Mine } from "./mine.tsx";

export const metadata: Metadata = { title: "Your private page", robots: { index: false, follow: false } };

export default function Page() {
  return <Mine />;
}
