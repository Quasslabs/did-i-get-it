import { answer, bearer, readBody, visitorOf } from "../../../../lib/http.ts";
import { service } from "../../../../lib/live.ts";

export const POST = (request: Request) =>
  answer(async () =>
    service.pasteReply(bearer(request), (await readBody(request)).reply, visitorOf(request.headers)),
  );
