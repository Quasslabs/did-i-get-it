export const dynamic = "force-dynamic";

// Temporary, for finding the header that holds the real visitor. Send your own address and it
// says where that appears, never what else is there. Removed before pasting is switched on.
export async function POST(request: Request) {
  const { ip } = (await request.json()) as { ip?: string };
  if (typeof ip !== "string" || ip.length < 7) return Response.json({ error: "Send your address." }, { status: 400 });
  const found: Record<string, number[]> = {};
  for (const [name, value] of request.headers) {
    const parts = value.split(",").map((p) => p.trim());
    const at = parts.flatMap((p, i) => (p === ip || p.startsWith(`${ip}:`) ? [i - parts.length] : []));
    if (at.length) found[name] = at;
  }
  return Response.json({ found });
}

export function GET() {
  return Response.json({ ok: true, at: new Date().toISOString() });
}
