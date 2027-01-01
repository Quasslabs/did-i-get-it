import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { aiActions, inputs, siteOrigin } from "./ai.ts";
import { limitedText, personalKey, visitorOf } from "./http.ts";
import { ServiceError, type Service } from "./service.ts";

const key = z.string().describe("The key for this check. It starts with a_");

const refuse = (id: unknown, message: string, status: number) =>
  Response.json(
    { jsonrpc: "2.0", id: id ?? null, error: { code: -32600, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );

export function mcpRoute(service: Service) {
  return async (request: Request): Promise<Response> => {
    // Checked on every call, so an AI app sees at once that a key was replaced or mistyped.
    const aiKey = personalKey(request);
    if (aiKey !== undefined) {
      try {
        await service.checkAiKey(aiKey);
      } catch (error) {
        if (error instanceof ServiceError) return refuse(null, error.message, error.status);
        console.error("key check failed", (error as Error)?.name, (error as { code?: string })?.code);
        return refuse(null, "Something went wrong on our side. Please try again.", 500);
      }
    }

    let forwarded = request;
    if (request.method === "POST") {
      let raw: string;
      try {
        raw = await limitedText(request);
      } catch {
        return refuse(null, "That request is too long.", 413);
      }
      // One call per request. A list of calls would let one request start many checks.
      if (raw.trimStart().startsWith("[")) return refuse(null, "Send one call at a time.", 400);
      forwarded = new Request(request.url, { method: "POST", headers: request.headers, body: raw });
    }

    const ai = aiActions(service, siteOrigin(), visitorOf(request.headers), aiKey);
    const reply = async (work: () => Promise<unknown>) => {
      try {
        return { content: [{ type: "text" as const, text: JSON.stringify(await work(), null, 2) }] };
      } catch (error) {
        const known = error instanceof ServiceError;
        if (!known) console.error("tool failed", (error as Error)?.name, (error as { code?: string })?.code);
        const message = known ? error.message : "Something went wrong on our side. Please try again.";
        return { content: [{ type: "text" as const, text: JSON.stringify({ error: message }) }], isError: true };
      }
    };

    const handler = createMcpHandler(
      (server) => {
        server.registerTool(
          "start_check",
          {
            title: "Start a check",
            description:
              "Send the person's original request. We make the list of items and return it with a key for this check and a page link. If the person already gave you a key that starts with a_, do not call this: call get_check.",
            inputSchema: inputs.start,
          },
          async (input) => reply(() => ai.start(input)),
        );
        server.registerTool(
          "report_item",
          {
            title: "Report one item",
            description:
              "Say whether one item is done, partly_done or not_done, with evidence the person can look at. Without usable evidence, 'done' is shown to them as 'Only claimed'. You cannot mark an item as checked by the person.",
            inputSchema: inputs.report.extend({ key }),
          },
          async ({ key: k, ...input }) => reply(() => ai.report(k, input)),
        );
        server.registerTool(
          "finish_check",
          {
            title: "Finish the report",
            description:
              "Close the report and get the page link for the person. Items you did not report stay 'Not mentioned'. Nothing can be reported after this.",
            inputSchema: z.object({ key }),
          },
          async ({ key: k }) => reply(() => ai.finish(k)),
        );
        server.registerTool(
          "get_check",
          {
            title: "Read a check",
            description: "Read the original request, the list of items and their labels.",
            inputSchema: z.object({ key }),
          },
          async ({ key: k }) => reply(() => ai.get(k)),
        );
        server.registerTool(
          "delete_check",
          {
            title: "Delete a check",
            description:
              "Erase a check that an AI started: the request, the list and every report, for everyone who has the link. It cannot be undone. Only call this when the person asks for it. It does not work on a check the person started, or on one that is on their private page.",
            inputSchema: z.object({ key }),
            annotations: { destructiveHint: true },
          },
          async ({ key: k }) => reply(() => ai.remove(k)),
        );
      },
      { serverInfo: { name: "did-i-get-it", version: "0.3.0" } },
    );
    return handler(forwarded);
  };
}
