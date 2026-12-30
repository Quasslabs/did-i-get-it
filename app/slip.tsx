"use client";

import { useState } from "react";
import { proofs } from "../lib/labels.ts";
import type { Item, State } from "../lib/service.ts";
import { gapMessage, MEANING } from "../lib/words.ts";
import { Box, Legend, type Mark } from "./parts.tsx";

type Kind = "yours" | "shared" | "sample";
const NAMES: Record<Kind, string> = { yours: "Your copy", shared: "Shared copy", sample: "Sample copy" };

export function CopyButton({ text, children }: { text: string; children: string }) {
  const [said, setSaid] = useState("");
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setSaid("Copied");
        } catch {
          setSaid("Could not copy. Select the text instead.");
        }
        setTimeout(() => setSaid(""), 2500);
      }}
    >
      <span aria-live="polite">{said || children}</span>
    </button>
  );
}

const LINK = /https?:\/\/[^\s<>"')\]|\u2013\u2014\u2022\u2026\u2192\u3002]+/gi;

// The whole address stays visible, so nobody has to guess where a link goes.
function WithLinks({ text }: { text: string }) {
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(LINK)) {
    const url = m[0].replace(/[.,;:!?]+$/, "");
    parts.push(
      text.slice(at, m.index),
      <a key={m.index} href={url} target="_blank" rel="noopener noreferrer nofollow">
        {url}
      </a>,
    );
    at = m.index + url.length;
  }
  return (
    <>
      {parts}
      {text.slice(at)}
    </>
  );
}

// An AI's reply is full of stars and back ticks. They mean nothing to most readers.
const tidy = (text: string) => text.replace(/\*\*|`/g, "");

// "Gave you nothing to look at" would be untrue above a quote that holds a link.
const meaning = (item: Item, mark: Mark) =>
  mark === "Only claimed" && item.quote && proofs(item.quote).length > 0
    ? "They said it is done. We could not tell whether the link, file or test they gave belongs to this."
    : MEANING[mark];

const linksIn = (text: string | null) => new Set((text?.match(LINK) ?? []).map((l) => l.replace(/[.,;:!?]+$/, "")));

export function Slip({
  state,
  kind,
  onTick,
  busy = false,
}: {
  state: State;
  kind: Kind;
  onTick?: (item: Item, checked: boolean) => void;
  busy?: boolean;
}) {
  const reported = state.finished || state.reply !== null || state.items.some((i) => i.source !== null);
  const gaps = state.items.filter((i) => i.ask !== null);
  const message = gapMessage(gaps);
  const uses = new Map<string, number>();
  for (const i of state.items) for (const l of linksIn(i.quote)) uses.set(l, (uses.get(l) ?? 0) + 1);

  return (
    <article className={`slip ${kind === "yours" ? "" : kind}`}>
      <p className="copyname">
        <span>{NAMES[kind]}</span>
        <span>
          {new Date(state.createdAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}
        </span>
      </p>
      <h1 className="update" id="result" tabIndex={-1}>
        {state.update}
      </h1>
      {reported && message && (
        <div className="row">
          <CopyButton text={message}>Copy a message that asks about the rest</CopyButton>
        </div>
      )}
      {reported && onTick && (
        <p className="hint" style={{ marginTop: "1rem" }}>
          When you have looked at something yourself, tick its box.
        </p>
      )}

      <ol className="items">
        {state.items.map((item) => {
          const mark: Mark = item.checked ? "You checked it" : item.label;
          const again = Math.max(0, ...[...linksIn(item.quote)].map((l) => uses.get(l) ?? 0));
          return (
            <li className="item" key={item.n}>
              {onTick ? (
                <button
                  type="button"
                  className="box"
                  role="checkbox"
                  aria-checked={item.checked}
                  aria-label={`I checked this myself: ${item.text}`}
                  disabled={busy}
                  onClick={() => onTick(item, !item.checked)}
                >
                  <Box mark={reported || item.checked ? mark : "Not mentioned"} />
                </button>
              ) : (
                <span className="box">
                  <Box mark={mark} />
                </span>
              )}
              <div className="body">
                <h3>{item.text}</h3>
                {(reported || item.checked) && (
                  <p>
                    <span className="label">{item.checked && kind !== "yours" ? "Ticked by hand" : mark}.</span>{" "}
                    {item.checked && kind !== "yours"
                      ? "Whoever holds the private link to this check ticked this one."
                      : meaning(item, mark)}
                  </p>
                )}
                {item.quote && (
                  <blockquote className={item.quote.length > 400 ? "long" : undefined} tabIndex={item.quote.length > 400 ? 0 : undefined}>
                    <WithLinks text={tidy(item.quote)} />
                  </blockquote>
                )}
                {item.note && <p>Their note: {item.note}</p>}
                {again > 2 && <p className="hint">The same link was given for {again} items.</p>}
                {!item.checked && (
                  <p>
                    <strong>Try this:</strong> {item.howToCheck}
                  </p>
                )}
                {reported && item.ask && (
                  <details>
                    <summary>Ask them about it</summary>
                    <p className="message">{item.ask}</p>
                    <CopyButton text={item.ask}>Copy this message</CopyButton>
                  </details>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <div className="row" style={{ marginTop: "1.5rem" }}>
        <CopyButton text={state.update}>Copy the summary line</CopyButton>
      </div>
    </article>
  );
}

export function Source({ state }: { state: State }) {
  return (
    <>
      <section>
        <h2>What was asked for</h2>
        <p className="pasted" tabIndex={0} role="region" aria-label="What was asked for">
          {state.request}
        </p>
        <p>
          {state.startedBy === "person"
            ? "This check was started on the website with this text. Our list was made from it before any reply was read."
            : "An AI started this check and sent this text. It could have shortened it, so compare it with what you really asked for."}
        </p>
      </section>
      {state.reply && (
        <section>
          <h2>What they said</h2>
          <p className="pasted" tabIndex={0} role="region" aria-label="What they said">
            {state.reply}
          </p>
        </section>
      )}
      <section>
        <h2>What the boxes mean</h2>
        <Legend />
        <p>Our list is made with an AI model and can miss something. Compare it with the request above.</p>
      </section>
    </>
  );
}
