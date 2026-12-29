import { answer, bearer } from "../../../lib/http.ts";
import { service } from "../../../lib/live.ts";

export const GET = (request: Request) => answer(() => service.read(bearer(request)));
export const DELETE = (request: Request) => answer(() => service.remove(bearer(request)));
