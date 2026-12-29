import { z } from "zod";
import { answer, bearer, readBody, visitorOf } from "./http.ts";
import { ServiceError, type Service, type State } from "./service.ts";

// The four things an AI can do. The MCP server and the plain web API both call these.

export const inputs = {
  start: z.object({
    request: z.string().describe("The person's original request, word for word and complete. Do not shorten or summarise it."),
  }),
  report: z.object({
    item: z.number().int().positive().describe("The item's number on the list"),
    status: z.enum(["done", "partly_done", "not_done"]),
    evidence: z
      .string()
      .optional()
      .describe("Something the person can look at: a full link, a file name or a test result such as '12 tests passed'"),
    note: z.string().optional().describe("One plain sentence for the person"),
  }),
};

export const pageLink = (origin: string, view: string) => `${origin}/check#${view}`;

export function originOf(request: Request): string {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
  const url = new URL(request.url);
  // Only our own hosts, so a made-up header cannot put another site's address in a link.
  if (/^[a-z0-9-]+\.amplify\.app$/.test(host)) return `https://${host}`;
  if (/^(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(host)) return `http://${host}`;
  return url.origin;
}

const forAgent = (s: State) => ({
  request: s.request,
  started_by: s.startedBy,
  finished: s.finished,
  update: s.update,
  items: s.items.map((i) => ({
    item: i.n,
    text: i.text,
    label: i.checked ? "You checked it" : i.label,
    evidence: i.quote,
    note: i.note,
  })),
});

export function aiActions(service: Service, origin: string, visitor: string) {
  return {
    async start(input: z.infer<typeof inputs.start>) {
      const { key, view, items } = await service.startForAgent(input.request, visitor);
      return {
        key,
        page: pageLink(origin, view),
        items,
        next: "Report every item with report_item, then call finish_check and give the person the page link. Keep the key to yourself.",
      };
    },
    report: (key: unknown, input: z.infer<typeof inputs.report>) => service.report(key, input),
    async finish(key: unknown) {
      const { state, view } = await service.finish(key);
      return { ...forAgent(state), page: pageLink(origin, view) };
    },
    async get(key: unknown) {
      return forAgent(await service.read(key));
    },
  };
}

function parse<T extends z.ZodType>(shape: T, body: unknown): z.infer<T> {
  const parsed = shape.safeParse(body);
  if (parsed.success) return parsed.data;
  const first = parsed.error.issues[0];
  throw new ServiceError(400, `Check "${first.path.join(".") || "the request"}": ${first.message}`);
}

export function aiRoute(service: Service, action: "start" | "report" | "finish" | "get") {
  return (request: Request) =>
    answer(async () => {
      const ai = aiActions(service, originOf(request), visitorOf(request.headers));
      const key = bearer(request);
      switch (action) {
        case "start":
          return ai.start(parse(inputs.start, await readBody(request)));
        case "report":
          return ai.report(key, parse(inputs.report, await readBody(request)));
        case "finish":
          return ai.finish(key);
        case "get":
          return ai.get(key);
      }
    });
}
