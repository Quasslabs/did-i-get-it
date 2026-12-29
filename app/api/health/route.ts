import { visitorOf } from "../../../lib/http.ts";

export const dynamic = "force-dynamic";

// `you` is the caller's own address, to confirm on the live site that the visitor limit
// counts real visitors. It is removed before pasting is switched on.
export function GET(request: Request) {
  const hops = request.headers.get("x-forwarded-for")?.split(",").length ?? 0;
  return Response.json({ ok: true, at: new Date().toISOString(), you: visitorOf(request.headers), hops });
}
