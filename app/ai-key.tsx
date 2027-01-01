import { ASK_YOUR_AI, aiSetup } from "../lib/words.ts";
import { CopyButton } from "./slip.tsx";

// The AI key with everything needed to use it. Shown once, when a key is made or replaced.
export function AiKey({ aiKey, replaced = false }: { aiKey: string; replaced?: boolean }) {
  const setup = aiSetup(window.location.origin, aiKey);
  return (
    <div className="setup">
      <p>
        This one goes into your AI app. It can start checks and report on them. It cannot tick a box, open your private
        page or delete anything. Anyone who has it can put checks on your page and use up your daily limit.
      </p>
      <p className="key" tabIndex={0} role="region" aria-label="Your AI key">
        {aiKey}
      </p>
      <CopyButton text={aiKey}>Copy the key</CopyButton>

      <h3>Claude Code</h3>
      {replaced && (
        <>
          <p>Remove the old key first.</p>
          <p className="key">claude mcp remove did-i-get-it --scope user</p>
        </>
      )}
      <p>Run this once in a terminal. It works in all your projects.</p>
      <p className="key">{setup.claudeCode}</p>
      <CopyButton text={setup.claudeCode}>Copy the command</CopyButton>

      <h3>Another AI app</h3>
      <p>
        Add this to the app&rsquo;s MCP settings file. Some apps use other names for these fields, so look at their help
        page if it does not connect.
      </p>
      <p className="key">{setup.json}</p>
      <CopyButton text={setup.json}>Copy the settings</CopyButton>

      <h3>Without MCP</h3>
      <p>
        This starts a check from a Mac, Linux or Git Bash terminal. The answer holds a key for that one check, which
        reports the items.
      </p>
      <p className="key">{setup.curl}</p>
      <CopyButton text={setup.curl}>Copy the example</CopyButton>

      <h3>Then tell your AI</h3>
      <p className="message">{ASK_YOUR_AI}</p>
      <CopyButton text={ASK_YOUR_AI}>Copy this message</CopyButton>
    </div>
  );
}
