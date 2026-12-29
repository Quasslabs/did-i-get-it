import { LIMITS } from "../lib/limits.ts";
import { checksToPromise, settingsFromEnv } from "../lib/service.ts";
import { Legend } from "./parts.tsx";
import { StartForm } from "./start-form.tsx";

export const dynamic = "force-dynamic";

export default function Home() {
  const settings = settingsFromEnv();
  return (
    <main className="wrap">
      <div className="hero">
        <div>
          <h1 className="big">They said it is all done. Is it?</h1>
          <p className="lead">
            Paste what you asked for, then what they told you. You get your list back with a mark beside each thing.
          </p>
        </div>
        <StartForm open={settings.pasting} max={LIMITS.text} perDay={checksToPromise(settings)} />
        <section className="marks">
          <h2>What the marks mean</h2>
          <Legend />
          <p>
            We do not open links or test anything. We compare what was asked with what was said, so you know where to
            look.
          </p>
        </section>
      </div>
    </main>
  );
}
