import { answer, bearer } from "../../../../lib/http.ts";
import { service } from "../../../../lib/live.ts";

export const POST = (request: Request) => answer(() => service.replaceAiKey(bearer(request)));
