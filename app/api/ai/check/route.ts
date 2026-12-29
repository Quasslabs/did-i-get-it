import { aiRoute } from "../../../../lib/ai.ts";
import { service } from "../../../../lib/live.ts";

export const GET = aiRoute(service, "get");
export const DELETE = aiRoute(service, "delete");
