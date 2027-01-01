"use client";

import { useCallback, useEffect, useState } from "react";
import { LIMITS } from "../../lib/limits.ts";
import type { State } from "../../lib/service.ts";
import { aiInstructions } from "../../lib/words.ts";
import { call, keyInAddress, messageOf, sameVisit } from "../call.ts";
import { CopyButton, Slip, Source } from "../slip.tsx";

export function Check() {
  const [key, setKey] = useState<string | null>(null);
  const [state, setState] = useState<State | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  // Which form the error belongs to, so it is shown beside the button that was pressed.
  const [replyFailed, setReplyFailed] = useState(false);
  const [reply, setReply] = useState("");
  const [gone, setGone] = useState(false);

  // Another link in the same tab is another check, so nothing of the last one stays.
  const load = useCallback(async () => {
    const found = keyInAddress();
    const still = sameVisit(found);
    setKey(found);
    setState(null);
    setError("");
    setBusy("");
    setReply("");
    setGone(false);
    try {
      const answer = await call<State>("/api/check", { key: found || "none" });
      if (still()) setState(answer);
    } catch (e) {
      if (still()) setError(messageOf(e));
    }
  }, []);
  useEffect(() => {
    void load();
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, [load]);

  // True when it worked, false when it did not, and nothing when another check is open by now.
  async function run(what: string, work: (key: string) => Promise<State>): Promise<boolean | undefined> {
    const asked = key!;
    const still = sameVisit(asked);
    setBusy(what);
    setError("");
    setReplyFailed(what === "reply");
    try {
      const answer = await work(asked);
      if (!still()) return;
      setState(answer);
      setBusy("");
      return true;
    } catch (e) {
      if (!still()) return;
      setError(messageOf(e));
      setBusy("");
      return false;
    }
  }

  if (gone) {
    return (
      <main className="wrap plain">
        <h1 className="big">Deleted.</h1>
        <p>The text and the list are gone. A backup can keep them for about a day longer.</p>
        <p>
          {state?.onPage ? (
            <a className="button" href={`/mine#${key!.split(".")[0]}`}>
              All my checks
            </a>
          ) : (
            <a className="button" href="/">
              Start a new check
            </a>
          )}
        </p>
      </main>
    );
  }
  if (!state) {
    return (
      <main className="wrap plain">
        <h1 className="big">{error ? "We could not open this check." : "Opening your check"}</h1>
        <p role="status">{error || "This takes a moment the first time."}</p>
        {error && (
          <p className="row">
            <button type="button" onClick={() => void load()}>
              Try again
            </button>
            <a className="button" href="/">
              Start a new check
            </a>
          </p>
        )}
      </main>
    );
  }

  const yours = state.role === "person";
  // On a private page the AI started the check and reports on it, so there is no reply to paste.
  const mine = yours && state.onPage ? `/mine#${key!.split(".")[0]}` : "";
  const origin = window.location.origin;

  const replyForm = (
    <form
      className="reply"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!reply.trim()) {
          document.getElementById("reply")?.focus();
          setReplyFailed(true);
          return setError("Paste their reply first.");
        }
        const ok = await run("reply", (key) =>
          call<State>("/api/check/reply", { method: "POST", key, body: { reply } }),
        );
        if (ok) {
          setReply("");
          // The answer is what they came for, so take them to it.
          requestAnimationFrame(() => document.getElementById("result")?.focus());
        }
      }}
    >
      {!state.reply && <p className="step">Step 2 of 2</p>}
      <label className="ask" htmlFor="reply">
        {state.reply ? "Did they send more? Paste the new reply" : "Now paste what they told you"}
      </label>
      <p className="hint" id="reply-hint" style={{ marginBottom: "0.5rem" }}>
        This text is stored and sent to an AI model too. Leave out passwords and private details.
      </p>
      <textarea
        id="reply"
        style={state.reply ? { minHeight: "5rem" } : undefined}
        aria-describedby={error && replyFailed ? "reply-hint reply-error" : "reply-hint"}
        aria-invalid={error && replyFailed ? true : undefined}
        maxLength={LIMITS.text}
        value={reply}
        onChange={(e) => setReply(e.target.value)}
        placeholder="Hi, all done! The booking page is live at..."
      />
      {error && replyFailed && (
        <p className="error" id="reply-error" role="alert" style={{ marginTop: "1rem" }}>
          {error}
        </p>
      )}
      <div className="row" style={{ marginTop: "1rem" }}>
        <button className={state.reply ? "" : "main"} type="submit" disabled={busy !== ""}>
          {busy === "reply" ? "Reading their reply..." : "Compare it with my list"}
        </button>
      </div>
    </form>
  );

  return (
    <main className="wrap sheet">
      <div>
        {yours && !mine && !state.reply && replyForm}
        {error && !replyFailed && (
          <p className="error" role="alert" style={{ marginBottom: "1rem" }}>
            {error}
          </p>
        )}
        <Slip
          state={state}
          kind={yours ? "yours" : "shared"}
          busy={busy !== ""}
          onTick={
            state.canCheck
              ? async ({ n, label, quote, note }, checked) => {
                  const body = { n, checked, seen: { label, quote, note } };
                  const ok = await run("tick", (key) => call<State>("/api/check/items", { method: "POST", key, body }));
                  // The item may have changed, so show what is there now and keep the message.
                  if (ok === false) {
                    const still = sameVisit(key!);
                    const now = await call<State>("/api/check", { key: key! }).catch(() => null);
                    if (now && still()) setState(now);
                  }
                }
              : undefined
          }
        />
        {yours && state.reply && replyForm}
      </div>

      <div className="side">
        {yours && state.keys && (
          <>
            {mine ? (
              <section>
                <h2>Never share this address</h2>
                <p>
                  <strong>It opens your whole private page,</strong> with every check on it. Anyone who has it can tick
                  boxes and delete everything. To show somebody this check, use the link to share below.
                </p>
                <a className="button" href={mine}>
                  All my checks
                </a>
              </section>
            ) : (
              <section>
                <h2>Keep this page to yourself</h2>
                <p>
                  Bookmark it now. This address is the only way back to your copy, and anyone who has it can tick boxes
                  and delete the check.
                </p>
                <CopyButton text={window.location.href}>Copy my private link</CopyButton>
              </section>
            )}
            <section>
              <h2>Share a copy</h2>
              <p>
                The shared copy is pink. People can read all of it, including{" "}
                {mine ? "the request your AI sent" : "both texts"}, but cannot change it
                {mine ? " or see your other checks" : ""}.
              </p>
              <CopyButton text={`${origin}/check#${state.keys.view}`}>Copy the link to share</CopyButton>
            </section>
            {state.keys.agent && (
              <section>
                <h2>Let your AI report here</h2>
                <p>
                  If an AI does the work, give it these instructions. Its key can report items but cannot tick a
                  box.
                </p>
                <details>
                  <summary>Show the instructions</summary>
                  <p className="key">{aiInstructions(origin, state.keys.agent)}</p>
                </details>
                <CopyButton text={aiInstructions(origin, state.keys.agent)}>Copy the instructions</CopyButton>
              </section>
            )}
          </>
        )}
        <Source state={state} />
        {state.canDelete && (
          <section>
            <h2>Delete this check</h2>
            <p>
              This erases {mine ? "the request" : "both texts"} and the list for everyone who has a link. It cannot be undone. If you do nothing,
              it closes on{" "}
              {new Date(state.expiresAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.
            </p>
            <button
              type="button"
              className="danger"
              disabled={busy !== ""}
              onClick={async () => {
                if (!window.confirm("Delete this check for good?")) return;
                const asked = key!;
                const still = sameVisit(asked);
                setBusy("delete");
                setError("");
                setReplyFailed(false);
                try {
                  await call("/api/check", { method: "DELETE", key: asked });
                  if (!still()) return;
                  setGone(true);
                } catch (e) {
                  if (!still()) return;
                  setError(messageOf(e));
                }
                setBusy("");
              }}
            >
              Delete it
            </button>
          </section>
        )}
        {!state.canDelete && (
          <section>
            <h2>Deleting this check</h2>
            <p>
              {state.role === "viewer" && "This link can only read. "}
              {state.startedBy === "ai" && !state.onPage
                ? "To erase the check, ask the AI that started it to delete it. If that AI no longer has its key, nobody can erase it early."
                : state.onPage
                  ? "To erase the check, ask the person it was made for. They can delete it from their private page."
                  : "To erase the check, ask the person who started it."}{" "}
              If nobody does, it closes on{" "}
              {new Date(state.expiresAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
