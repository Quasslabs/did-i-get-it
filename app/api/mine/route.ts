import { answer, bearer, readBody, visitorOf } from "../../../lib/http.ts";
import { service } from "../../../lib/live.ts";

export const POST = (request: Request) =>
  answer(async () => {
    // The body is empty. Asking for JSON keeps another website from sending this for a visitor.
    await readBody(request);
    return service.createPage(visitorOf(request.headers));
  });
export const GET = (request: Request) => answer(() => service.readPage(bearer(request)));
export const DELETE = (request: Request) => answer(() => service.deletePage(bearer(request)));
