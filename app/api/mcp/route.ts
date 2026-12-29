import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { runCheck } from "../../../lib/check.ts";
import { sampleRunner } from "../../../lib/sample-runs.ts";
import { samples } from "../../../lib/samples.ts";

const runSample = sampleRunner((name) => runCheck(samples[name].request, samples[name].reply));

const text = (value: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
});

const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      "ping",
      {
        title: "Ping",
        description: "Confirms the server is reachable. Uses no AI model.",
        inputSchema: z.object({}),
      },
      async () => text({ ok: true, at: new Date().toISOString() }),
    );

    // Takes the name of a built-in sample, never free text, while there is no storage or real cap.
    server.registerTool(
      "run_sample_check",
      {
        title: "Run a sample check",
        description:
          "Checks a built-in, made-up request against a made-up reply and labels each item. 'Shown' means evidence was given, not that it is true.",
        inputSchema: z.object({ sample: z.enum(["short", "long"]) }),
      },
      async ({ sample }) => {
        try {
          const result = await runSample(sample);
          if (result) return text(result);
          return { ...text({ error: "The daily limit for sample checks is used up." }), isError: true };
        } catch (error) {
          console.error("sample check failed", error);
          return { ...text({ error: "The check could not be completed." }), isError: true };
        }
      },
    );
  },
  { serverInfo: { name: "did-i-get-it", version: "0.1.0" } },
);

export { handler as GET, handler as POST };
