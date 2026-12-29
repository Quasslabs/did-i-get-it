import { aiRoute } from "../../../../lib/ai.ts";
import { service } from "../../../../lib/live.ts";

export const POST = aiRoute(service, "report");
