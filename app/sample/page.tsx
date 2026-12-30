import type { Metadata } from "next";
import { sample } from "../../lib/sample.ts";
import { Slip, Source } from "../slip.tsx";

export const metadata: Metadata = { title: "Sample" };

export default function Page() {
  return (
    <main className="wrap sheet">
      <div>
        <p style={{ marginBottom: "1rem" }}>
          A made-up example. Robin asked Sam for five things, and Sam wrote back that everything is finished.{" "}
          <a href="/#start">Check your own</a>.
        </p>
        <Slip state={sample} kind="sample" />
      </div>
      <div className="side">
        <Source state={sample} />
      </div>
    </main>
  );
}
