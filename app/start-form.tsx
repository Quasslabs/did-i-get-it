"use client";

import { useState } from "react";
import { freeChecks } from "../lib/words.ts";
import { call, messageOf } from "./call.ts";

export function StartForm({ open, max, perDay }: { open: boolean; max: number; perDay: number }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!open) {
    return (
      <div className="slip" id="start">
        <h2 className="update">New checks are switched off for now.</h2>
        <p>You can still see how it works.</p>
        <p style={{ marginTop: "1rem" }}>
          <a className="button" href="/sample">
            Open the sample
          </a>
        </p>
      </div>
    );
  }

  return (
    <form
      className="slip"
      id="start"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!text.trim()) {
          document.getElementById("request")?.focus();
          return setError("Paste what you asked for first.");
        }
        setBusy(true);
        setError("");
        try {
          const { key } = await call<{ key: string }>("/api/checks", { method: "POST", body: { request: text } });
          window.location.assign(`/check#${key}`);
        } catch (e) {
          setError(messageOf(e));
          setBusy(false);
        }
      }}
    >
      <p className="step">Step 1 of 2</p>
      <label className="ask" htmlFor="request">
        Paste what you asked for
      </label>
      <p className="hint" id="request-hint" style={{ marginBottom: "0.5rem" }}>
        An email, a quote, a list, or what you told an AI. You add their reply next. English only for now.
      </p>
      <textarea
        id="request"
        aria-describedby="request-hint before-you-paste"
        aria-invalid={error ? true : undefined}
        maxLength={max}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Hi Sam, before the sale on March 3 we need..."
      />
      <div className="notice" id="before-you-paste">
        <p>
          <strong>Before you paste.</strong> Your text is sent to an AI model on Amazon Web Services and stored here,
          where the people who run this site could read it. Leave out passwords, private details about people, and
          anything you are not allowed to share.
        </p>
        <details>
          <summary>How long we keep it</summary>
          <p>
            You can delete a check at any time. After 30 days nobody can open it, and it is erased the next time the
            site is used. A backup can keep it for about a day longer.
          </p>
        </details>
      </div>
      <p className="status error" role="alert">
        {error}
      </p>
      <div className="row">
        <button className="main" type="submit" disabled={busy}>
          {busy ? "Making your list..." : "Make my list"}
        </button>
        <p>
          <strong>{freeChecks(perDay)}.</strong> No account needed.
        </p>
      </div>
    </form>
  );
}
