import { answer, readBody, visitorOf } from "../../../lib/http.ts";
import { service } from "../../../lib/live.ts";

export const POST = (request: Request) =>
  answer(async () => service.startForPerson((await readBody(request)).request, visitorOf(request.headers)));
