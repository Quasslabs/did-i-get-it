import { hasProof, type Label } from "./labels.ts";

export const MEANING: Record<Label | "You checked it", string> = {
  Shown: "They gave you something to look at. That does not mean it is right.",
  "Only claimed": "They said it is done and gave you nothing to look at.",
  "Not finished": "Their own words say it is not done, only partly done, or not done the way you asked.",
  "Not mentioned": "You asked for it and they said nothing about it.",
  "You checked it": "You looked at it yourself.",
};

// For a claim that came with a link or file that may be about something else, or with doubtful words.
export const UNSURE = "They said it is done and gave something, but it is not clear that it shows this.";

type Counted = { label: Label; checked: boolean };

function list(parts: string[]): string {
  return parts.length < 2 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}

// One line a person can paste into a message. Written by rules, not by the model.
export function updateLine(items: Counted[], reported: boolean, yours = true): string {
  const total = items.length;
  const asked = `You asked for ${total} ${total === 1 ? "thing" : "things"}.`;
  if (!reported && !items.some((i) => i.checked)) return `${asked} No reply has been read yet.`;
  const count = (label: Label) => items.filter((i) => !i.checked && i.label === label).length;
  const checked = items.filter((i) => i.checked).length;
  const say = (n: number, one: string, many: string) => (n === 0 ? [] : [`${n} ${n === 1 ? one : many}`]);
  const parts = [
    // On a shared copy "you" is somebody else, so it says only what happened.
    ...(yours && checked ? [`you checked ${checked} yourself`] : []),
    ...(yours ? [] : say(checked, "was ticked by hand", "were ticked by hand")),
    ...say(count("Shown"), "has something to look at", "have something to look at"),
    ...say(count("Only claimed"), "is only claimed", "are only claimed"),
    ...say(count("Not finished"), "is not finished", "are not finished"),
    ...say(count("Not mentioned"), "was not mentioned", "were not mentioned"),
  ];
  const line = list(parts);
  return `${asked} ${line[0].toUpperCase()}${line.slice(1)}.`;
}

export function followUp(item: string, label: Label, quote: string | null = null): string | null {
  const thing = `"${item.replace(/[.\s]+$/, "")}"`;
  switch (label) {
    case "Shown":
      return null;
    case "Only claimed":
      if (hasProof(quote)) {
        return `Thanks for the update. You said this is done: ${thing}. I could not tell which part of what you sent shows it. Could you point me to it?`;
      }
      return `Thanks for the update. You said this is done: ${thing}. Could you send me a link or a picture so I can see it?`;
    case "Not finished":
      return `Thanks for the update. From what you wrote, this does not look finished the way I asked: ${thing}. What is the plan for it?`;
    case "Not mentioned":
      return `Thanks for the update. I did not see anything about this: ${thing}. Is it done? If so, could you send me a link or a picture?`;
  }
}

// Every gap in one message, for people who would rather send one email than five.
export function gapMessage(items: { text: string; label: Label; quote: string | null }[]): string | null {
  const lines = (label: Label, proof?: boolean) =>
    items
      .filter((i) => i.label === label && (proof === undefined || hasProof(i.quote) === proof))
      .map((i) => `- ${i.text.replace(/[.\s]+$/, "")}`);
  const groups = [
    ["You said these are done. Could you send me a link or a picture for each?", lines("Only claimed", false)],
    ["You said these are done too. Which link, file or test shows each one?", lines("Only claimed", true)],
    ["I did not see anything about these. Are they done?", lines("Not mentioned")],
    ["From what you wrote, these do not look finished the way I asked. What is the plan for each?", lines("Not finished")],
  ] as const;
  const parts = groups.filter(([, l]) => l.length > 0).map(([ask, l]) => `${ask}\n${l.join("\n")}`);
  return parts.length === 0 ? null : `Thanks for the update.\n\n${parts.join("\n\n")}\n\nThank you!`;
}

export function aiInstructions(origin: string, key: string): string {
  return `Report your work on my check, item by item, so I can see what I got.

Use the MCP server at ${origin}/api/mcp
Your AI key: ${key}

1. Call get_check with the key to read my request and the list of items.
2. Call report_item for every item: done, partly_done or not_done. For "done", add evidence I can look at, such as a full link, a file name or a test result.
3. Call finish_check when every item is reported.

If you cannot use MCP, use the web API described at ${origin}/connect`;
}

// What a person copies into their own AI app. The Claude Code command was checked against
// https://code.claude.com/docs/en/mcp on 2027-01-01. --header takes a list, so it goes last.
export function aiSetup(origin: string, key: string) {
  const url = `${origin}/api/mcp`;
  const headers = { Authorization: `Bearer ${key}` };
  return {
    claudeCode: `claude mcp add --transport http did-i-get-it ${url} --scope user --header "Authorization: Bearer ${key}"`,
    json: JSON.stringify({ mcpServers: { "did-i-get-it": { type: "http", url, headers } } }, null, 2),
    curl: `curl -X POST ${origin}/api/ai/start \\
  -H "Authorization: Bearer ${key}" \\
  -H "Content-Type: application/json" \\
  -d '{"request": "Add a contact form and change the phone number."}'`,
  };
}

export const ASK_YOUR_AI =
  "When you finish work for me, use did-i-get-it. Call start_check with my request, word for word. Call report_item for every item, with a link, a file name or a test result I can look at. Then call finish_check.";

export const freeChecks = (n: number, when = "a day") => `${n} free ${n === 1 ? "check" : "checks"} ${when}`;

// The server says "midnight UTC". A page can say it in the visitor's own time.
export const RESET_WORDS = "at midnight UTC";

export function inLocalTime(message: string, resetsAt: string, now = new Date(), timeZone?: string): string {
  const reset = new Date(resetsAt);
  const day = (d: Date) => d.toLocaleDateString("en-US", { timeZone });
  const time = reset.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone });
  return message.replace(RESET_WORDS, `${day(reset) === day(now) ? "today" : "tomorrow"} at ${time}`);
}

export const ENGLISH_ONLY = "This works with English text only for now, so we did not make a list.";
export const ENGLISH_ONLY_REPLY = "This works with English text only for now, so we could not compare that reply.";
