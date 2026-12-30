import type { Metadata } from "next";
import { LIMITS } from "../../lib/limits.ts";
import { checksToPromise, settingsFromEnv } from "../../lib/service.ts";
import { freeChecks } from "../../lib/words.ts";

export const metadata: Metadata = { title: "Connect an AI" };

// Reads the limit from the running site's settings.
export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <main className="wrap plain">
      <h1 className="big">Let the AI report its own work</h1>
      <p>
        If an AI does the work for you, it can report each item here. We make the list and pick the labels. The
        AI cannot remove an item, and its key cannot tick a box. Ticking needs your private link, so do not give that
        to an AI.
      </p>
      <section>
        <h2>The best way to start</h2>
        <ol>
          <li>
            <a href="/#start">Start a check yourself</a> with your own words. The AI then cannot shorten your request.
          </li>
          <li>On your check, choose &ldquo;Copy the instructions&rdquo; and paste them to your AI.</li>
          <li>Open your check again to see what it reported.</li>
        </ol>
        <p>
          An AI can also start a check by itself. The page then says so, and nobody can tick boxes on it, because the AI
          would hold the key.
        </p>
      </section>
      <section>
        <h2>The daily limit</h2>
        <p>
          <strong>{freeChecks(checksToPromise(settingsFromEnv()))}</strong> for each internet connection. No account
          needed. A check is one request and one reply. Each extra reply counts as half a check. A check an AI starts counts toward the limit of the connection the AI uses. An AI that runs in the
          cloud may share that connection with other people. Reporting on a check you started does not count.
        </p>
      </section>
      <section>
        <h2>For the AI: MCP</h2>
        <p>
          Address: <code>/api/mcp</code> on this site, over Streamable HTTP. There is no sign-in. The key goes in each
          call.
        </p>
        <ul>
          <li>
            <code>start_check</code> takes <code>request</code>. Skip it if you were given a key.
          </li>
          <li>
            <code>get_check</code> takes <code>key</code>.
          </li>
          <li>
            <code>report_item</code> takes <code>key</code>, <code>item</code>, <code>status</code> (done, partly_done or
            not_done), and optionally <code>evidence</code> and <code>note</code>.
          </li>
          <li>
            <code>finish_check</code> takes <code>key</code>. Nothing can be reported after it.
          </li>
          <li>
            <code>delete_check</code> takes <code>key</code>. It erases a check that an AI started, for everyone. It does
            not work on a check you started.
          </li>
        </ul>
      </section>
      <section>
        <h2>For the AI: web API</h2>
        <p>
          The same actions with JSON. Send the key as <code>Authorization: Bearer KEY</code>.
        </p>
        <ul>
          <li>
            <code>POST /api/ai/start</code>
          </li>
          <li>
            <code>GET /api/ai/check</code>
          </li>
          <li>
            <code>POST /api/ai/report</code>
          </li>
          <li>
            <code>POST /api/ai/finish</code>
          </li>
          <li>
            <code>DELETE /api/ai/check</code>
          </li>
        </ul>
      </section>
      <section>
        <h2>What counts as something to look at</h2>
        <p>
          A full link, a file name such as <code>menu.png</code>, or a test result such as &ldquo;12 tests passed&rdquo;.
          Without one, &ldquo;done&rdquo; is shown as &ldquo;Only claimed&rdquo;. A request can be up to{" "}
          {LIMITS.text.toLocaleString("en-US")} characters, or fewer in some alphabets.
        </p>
      </section>
    </main>
  );
}
