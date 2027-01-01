"use client";

import { useCallback, useEffect, useState } from "react";
import type { Page } from "../../lib/service.ts";
import { AiKey } from "../ai-key.tsx";
import { call, messageOf } from "../call.ts";
import { Box, MARKS } from "../parts.tsx";
import { CopyButton } from "../slip.tsx";

const day = (date: string) =>
  new Date(date).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

export function Mine() {
  const [key, setKey] = useState("");
  const [page, setPage] = useState<Page | null>(null);
  const [newKey, setNewKey] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [gone, setGone] = useState(false);

  // An answer only counts while the address is still the one it was asked for. Otherwise one
  // page's checks could be shown above another page's delete button.
  const still = (asked: string) => window.location.hash.slice(1) === asked;

  // The key sits after the # in the address, which browsers never send to a server or a log.
  const load = useCallback(async () => {
    const found = window.location.hash.slice(1);
    setKey(found);
    setError("");
    setBusy("load");
    try {
      const answer = await call<Page>("/api/mine", { key: found || "none" });
      if (!still(found)) return;
      setPage(answer);
    } catch (e) {
      if (!still(found)) return;
      setError(messageOf(e));
    }
    setBusy("");
  }, []);
  useEffect(() => {
    // Another link in the same tab is another page. Nothing of the last one may stay on screen.
    const change = () => {
      setPage(null);
      setNewKey("");
      setGone(false);
      void load();
    };
    change();
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, [load]);

  async function run(what: string, work: () => Promise<void>) {
    setBusy(what);
    setError("");
    try {
      await work();
    } catch (e) {
      if (still(key)) setError(messageOf(e));
    }
    if (still(key)) setBusy("");
  }

  if (gone) {
    return (
      <main className="wrap plain">
        <h1 className="big">Deleted.</h1>
        <p>
          Your page, its checks and the AI key are gone. A backup can keep them for about a day longer. You can take
          did-i-get-it out of your AI app now.
        </p>
      </main>
    );
  }
  if (!page) {
    return (
      <main className="wrap plain">
        <h1 className="big">{error ? "We could not open this page." : "Opening your page"}</h1>
        <p role="status">{error || "This takes a moment the first time."}</p>
        {error && (
          <p className="row">
            <button type="button" onClick={() => void load()}>
              Try again
            </button>
            <a className="button" href="/connect">
              Make a new AI key
            </a>
          </p>
        )}
      </main>
    );
  }

  return (
    <main className="wrap sheet">
      <div>
        <article className="slip">
          <p className="copyname">
            <span>Your private page</span>
            <span>
              {page.checks.length} {page.checks.length === 1 ? "check" : "checks"}
            </span>
          </p>
          <h1 className="update">What your AI says it did</h1>
          {page.checks.length === 0 ? (
            <p>Nothing here yet. Give your AI its key, then ask it to report its work. Its checks show up here.</p>
          ) : (
            <p className="hint">Newest first. Open one to see the proof and tick what you have looked at yourself.</p>
          )}
          <ol className="items">
            {page.checks.map((check) => (
              <li className="mine" key={check.id}>
                <h2>
                  <a href={`/check#${key}.${check.id}`}>{check.title}</a>
                </h2>
                <p className="hint">
                  {day(check.createdAt)}. {check.finished ? "The report is finished." : "The report is not finished yet."}
                </p>
                <ul className="counts">
                  {MARKS.map((mark) => (
                    <li key={mark} className={check.counts[mark] === 0 ? "none" : undefined}>
                      <span className="box">
                        <Box mark={mark} />
                      </span>
                      <span>
                        <strong>{check.counts[mark]}</strong> {mark}
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <div className="row" style={{ marginTop: "1.5rem" }}>
            <button type="button" disabled={busy !== ""} onClick={() => void load()}>
              {busy === "load" ? "Looking..." : "Look for new checks"}
            </button>
          </div>
        </article>
      </div>

      <div className="side">
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <section>
          <h2>Keep this page to yourself</h2>
          <p>
            Bookmark it now. This address is the only way back. Anyone who has it can read your checks, tick boxes and
            delete everything, so never give it to an AI.
          </p>
          <CopyButton text={`${typeof window === "undefined" ? "" : window.location.origin}/mine#${key}`}>
            Copy my private link
          </CopyButton>
        </section>
        <section>
          <h2>Your AI key</h2>
          <p>
            {page.keyWorks
              ? `It works until ${day(page.keyExpiresAt)}.`
              : "It is out of date. Replace it to go on using this page."}{" "}
            We cannot show it again. If you lost it or somebody else got it, replace it. The old key stops at once, and so
            does any report your AI has not finished. Read-only links to checks it already made keep working. Delete a
            check to stop its link.
          </p>
          <button
            type="button"
            disabled={busy !== ""}
            onClick={() => {
              if (!window.confirm("Replace the AI key? The old one stops working at once.")) return;
              void run("replace", async () => {
                const { aiKey } = await call<{ aiKey: string }>("/api/mine/key", { method: "POST", key });
                if (!still(key)) return;
                setNewKey(aiKey);
                const answer = await call<Page>("/api/mine", { key });
                if (still(key)) setPage(answer);
              });
            }}
          >
            {busy === "replace" ? "Replacing..." : "Replace the AI key"}
          </button>
          <div role="status">{newKey && <p><strong>Here is your new key. We show it only this once.</strong></p>}</div>
          {newKey && <AiKey aiKey={newKey} replaced />}
        </section>
        <section>
          <h2>What is stored</h2>
          <p>
            For each check: the request your AI sent, our list, what it reported and your ticks. The people who run this
            site could read those. Your private link and your AI key are stored only as one-way codes.
          </p>
          <p>Each check closes 30 days after it started. This page closes when your key and all its checks have.</p>
        </section>
        <section>
          <h2>Delete everything</h2>
          <p>This erases this page, its AI key and every check on it, for everyone who has a link. It cannot be undone.</p>
          <button
            type="button"
            className="danger"
            disabled={busy !== ""}
            onClick={() => {
              if (!window.confirm("Delete this page and every check on it for good?")) return;
              void run("delete", async () => {
                await call("/api/mine", { method: "DELETE", key });
                if (still(key)) setGone(true);
              });
            }}
          >
            Delete everything
          </button>
        </section>
      </div>
    </main>
  );
}
