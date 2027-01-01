"use client";

import { useEffect, useRef, useState } from "react";
import { AiKey } from "../ai-key.tsx";
import { call, messageOf } from "../call.ts";
import { CopyButton } from "../slip.tsx";

export function MakeKey({ open }: { open: boolean }) {
  const [made, setMade] = useState<{ page: string; aiKey: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), [made]);

  if (!open) return <p>New AI keys are switched off for now.</p>;

  if (!made) {
    return (
      <>
        <p className="error" role="alert">
          {error}
        </p>
        <button
          type="button"
          className="main"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              setMade(await call("/api/mine", { method: "POST", body: {} }));
            } catch (e) {
              setError(messageOf(e));
            }
            setBusy(false);
          }}
        >
          {busy ? "Making your key..." : "Make my AI key"}
        </button>
      </>
    );
  }

  const link = `${window.location.origin}/mine#${made.page}`;
  return (
    <>
      <p>
        <strong>Save both now.</strong> We show them only this once and cannot find them again for you.
      </p>
      <div className="slip">
        <p className="copyname">
          <span>1. For you only</span>
          <span>Shown once</span>
        </p>
        <h3 className="update" ref={heading} tabIndex={-1}>
          Your private page
        </h3>
        <div className="setup">
          <p>
            Every check your AI makes shows up here, and here you can tick the boxes. Open it and bookmark it. Never give
            this link to an AI: whoever has it can tick boxes and delete everything.
          </p>
          <p className="key">{link}</p>
          <div className="row">
            <a className="button" href={link} target="_blank" rel="noopener noreferrer">
              Open my private page
            </a>
            <CopyButton text={link}>Copy my private link</CopyButton>
          </div>
        </div>
      </div>
      <div className="slip shared">
        <p className="copyname">
          <span>2. For your AI</span>
          <span>Shown once</span>
        </p>
        <h3 className="update">Your AI key</h3>
        <AiKey aiKey={made.aiKey} />
      </div>
    </>
  );
}
