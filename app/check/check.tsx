"use client";

import { useCallback, useEffect, useState } from "react";
import { LIMITS } from "../../lib/limits.ts";
import type { State } from "../../lib/service.ts";
import { aiInstructions } from "../../lib/words.ts";
import { call, messageOf } from "../call.ts";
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

  // The key sits after the # in the address, which browsers never send to a server or a log.
  const load = useCallback(async () => {
    const found = window.location.hash.slice(1);
    setKey(found);
    setState(null);
    setError("");
    try {
      setState(await call<State>("/api/check", { key: found || "none" }));
    } catch (e) {
      setError(messageOf(e));
    }
  }, []);
  useEffect(() => {
    void load();
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, [load]);

  async function run(what: string, work: () => Promise<State>) {
    setBusy(what);
    setError("");
    setReplyFailed(what === "reply");
    try {
      setState(await work());
      return true;
    } catch (e) {
      setError(messageOf(e));
      return false;
    } finally {
      setBusy("");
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
        const ok = await run("reply", () =>
          call<State>("/api/check/reply", { method: "POST", key: key!, body: { reply } }),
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
                  const ok = await run("tick", () => call<State>("/api/check/items", { method: "POST", key: key!, body }));
                  // The item may have changed, so show what is there now and keep the message.
                  if (!ok) await call<State>("/api/check", { key: key! }).then(setState, () => {});
                }
              : undefined
          }
        />
        {yours && state.reply && replyForm}
      </div>

      <div className="side">
        {mine && (
          <section>
            <h2>Keep this page to yourself</h2>
            <p>Your AI started this check. This address opens your private page too, so do not share it.</p>
            <a className="button" href={mine}>
              All my checks
            </a>
          </section>
        )}
        {yours && state.keys && (
          <>
            <section>
              <h2>Keep this page to yourself</h2>
              <p>
                Bookmark it now. This address is the only way back to your copy, and anyone who has it can tick boxes
                and delete the check.
              </p>
              <CopyButton text={window.location.href}>Copy my private link</CopyButton>
            </section>
            <section>
              <h2>Share a copy</h2>
              <p>The shared copy is pink. People can read all of it, including both texts, but cannot change it.</p>
              <CopyButton text={`${origin}/check#${state.keys.view}`}>Copy the link to share</CopyButton>
            </section>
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
          </>
        )}
        <Source state={state} />
        {state.canDelete && (
          <section>
            <h2>Delete this check</h2>
            <p>
              This erases both texts and the list for everyone who has a link. It cannot be undone. If you do nothing,
              it closes on{" "}
              {new Date(state.expiresAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.
            </p>
            <button
              type="button"
              className="danger"
              disabled={busy !== ""}
              onClick={async () => {
                if (!window.confirm("Delete this check for good?")) return;
                setBusy("delete");
                setError("");
                setReplyFailed(false);
                try {
                  await call("/api/check", { method: "DELETE", key: key! });
                  setGone(true);
                } catch (e) {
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
