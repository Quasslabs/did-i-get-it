import { LIMITS } from "../lib/limits.ts";
import { sample, sampleBoast } from "../lib/sample.ts";
import { checksToPromise, settingsFromEnv } from "../lib/service.ts";
import { Box, Legend } from "./parts.tsx";
import { StartForm } from "./start-form.tsx";

export const dynamic = "force-dynamic";

// The whole idea in one look: what they said, then what was really there.
function Example() {
  return (
    <section className="slip sample example" aria-labelledby="example">
      <h2 className="copyname" id="example">
        <span>Sam replied</span>
        <span>A made-up example</span>
      </h2>
      <p className="boast">&ldquo;{sampleBoast}&rdquo;</p>
      <ul className="short">
        {sample.items.map((item) => (
          <li key={item.n}>
            <span className="box">
              <Box mark={item.label} />
            </span>
            <span>{item.text}</span>
            <strong>{item.label}</strong>
          </li>
        ))}
      </ul>
      <div className="row">
        <a className="button" href="/sample">
          Open this example
        </a>
        <a href="#start">Check your own</a>
      </div>
    </section>
  );
}

export default function Home() {
  const settings = settingsFromEnv();
  return (
    <main className="wrap">
      <div className="hero">
        <div>
          <h1 className="big">You asked for five things. Which ones really got done?</h1>
          <p className="lead">
            Paste what you asked for and the reply you got. We go through it item by item, so you know what to ask about.
          </p>
        </div>
        <Example />
        <StartForm open={settings.pasting} max={LIMITS.text} perDay={checksToPromise(settings)} />
      </div>
      <section className="marks">
        <h2>What the marks mean</h2>
        <Legend />
        <p>We do not open links or test anything. We compare what you asked for with what they said.</p>
      </section>
    </main>
  );
}
