import type { Metadata } from "next";
import { sample } from "../../lib/sample.ts";
import { Slip, Source } from "../slip.tsx";

export const metadata: Metadata = { title: "Sample" };

export default function Page() {
  return (
    <main className="wrap sheet">
      <div>
        <p style={{ marginBottom: "1rem" }}>
          This is a made-up example, so you can see a finished check. <a href="/">Start your own</a>.
        </p>
        <Slip state={sample} kind="sample" />
      </div>
      <div className="side">
        <Source state={sample} />
      </div>
    </main>
  );
}
