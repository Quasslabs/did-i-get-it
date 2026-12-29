import { answer, bearer, readBody } from "../../../../lib/http.ts";
import { service } from "../../../../lib/live.ts";

export const POST = (request: Request) =>
  answer(async () => {
    const { n, checked, seen } = await readBody(request);
    return service.setChecked(bearer(request), n, checked, seen);
  });
