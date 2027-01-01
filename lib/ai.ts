import { z } from "zod";
import { answer, bearer, personalKey, readBody, visitorOf } from "./http.ts";
import { ServiceError, type Service, type State } from "./service.ts";

// The things an AI can do. The MCP server and the plain web API both call these.

export const inputs = {
  start: z.object({
    request: z.string().describe("The person's original request, word for word and complete. Do not shorten or summarise it."),
  }),
  report: z.object({
    item: z.number().int().positive().max(1000).describe("The item's number on the list"),
    status: z.enum(["done", "partly_done", "not_done"]),
    evidence: z
      .string()
      .optional()
      .describe("Something the person can look at: a full link, a file name or a test result such as '12 tests passed'"),
    note: z.string().optional().describe("One plain sentence for the person"),
  }),
};

export const pageLink = (origin: string, view: string) => `${origin}/check#${view}`;

// The address comes from a setting. Headers and the request's own address can both be made up by
// the caller. With no setting, links are given without a site name.
export function siteOrigin(env: Record<string, string | undefined> = process.env): string {
  const set = env.SITE_ORIGIN ?? "";
  if (/^https:\/\/[a-z0-9.-]+$/.test(set)) return set;
  return env.NODE_ENV === "production" ? "" : "http://localhost:3000";
}

const forAgent = (s: State) => ({
  request: s.request,
  started_by: s.startedBy,
  finished: s.finished,
  update: s.update,
  items: s.items.map((i) => ({
    item: i.n,
    text: i.text,
    label: i.checked ? "Ticked by hand" : i.label,
    evidence: i.quote,
    note: i.note,
  })),
});

export function aiActions(service: Service, origin: string, visitor: string, aiKey?: string) {
  return {
    async start(input: z.infer<typeof inputs.start>) {
      const { key, view, items } = await service.startForAgent(input.request, visitor, aiKey);
      return {
        key,
        page: pageLink(origin, view),
        items,
        next: aiKey
          ? "Report every item with report_item and the key given here, then call finish_check. Tell the person this check is on their private page, where they can tick boxes and delete it. The page link given here is a copy that can only be read. Keep the key to yourself."
          : "Report every item with report_item, then call finish_check and give the person the page link. Keep the key to yourself. If the person wants this check erased, call delete_check: their link cannot delete it.",
      };
    },
    report: (key: unknown, input: z.infer<typeof inputs.report>) => service.report(key, input),
    async finish(key: unknown) {
      const { state, view } = await service.finish(key);
      return { ...forAgent(state), page: pageLink(origin, view) };
    },
    async remove(key: unknown) {
      await service.remove(key);
      return { deleted: true };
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

export function aiRoute(service: Service, action: "start" | "report" | "finish" | "get" | "delete") {
  return (request: Request) =>
    answer(async () => {
      const ai = aiActions(service, siteOrigin(), visitorOf(request.headers), personalKey(request));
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
        case "delete":
          return ai.remove(key);
      }
    });
}
