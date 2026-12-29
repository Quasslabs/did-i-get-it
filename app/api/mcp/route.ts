import { service } from "../../../lib/live.ts";
import { mcpRoute } from "../../../lib/mcp.ts";

const handler = mcpRoute(service);

export { handler as GET, handler as POST };
