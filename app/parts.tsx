import type { Label } from "../lib/labels.ts";
import { MEANING } from "../lib/words.ts";

export type Mark = Label | "You checked it";

// One checkbox in five states, so the difference never depends on colour alone.
export function Box({ mark }: { mark: Mark }) {
  const dashed = mark === "Not mentioned";
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true">
      <rect
        className="frame"
        x="5"
        y="5"
        width="34"
        height="34"
        fill={mark === "Shown" ? "#14213a" : "none"}
        stroke="#14213a"
        strokeWidth="3"
        strokeDasharray={dashed ? "5 4.7" : undefined}
      />
      {mark === "Shown" && (
        <g fill="none" stroke="#fff" strokeWidth="2.6">
          <path d="M11 22c3-5 7-7.300 11-7.300S30 17 33 22c-3 5-7 7.300-11 7.300S14 27 11 22Z" />
          <circle cx="22" cy="22" r="2.800" fill="#fff" />
        </g>
      )}
      {mark === "Only claimed" && (
        <path
          fill="#14213a"
          d="M13 27v-5c0-4 2-6.500 6-7.500v3c-1.700.6-2.500 1.700-2.500 3.500H19v6h-6Zm12 0v-5c0-4 2-6.500 6-7.500v3c-1.700.6-2.500 1.700-2.500 3.500H31v6h-6Z"
        />
      )}
      {mark === "Not finished" && <path fill="#14213a" d="M5 39 39 5v34H5Z" />}
      {mark === "You checked it" && <path className="tick" d="M11 23c3 3 5 6 7.500 10C23 22 30 11 41 2" />}
    </svg>
  );
}

export const MARKS: Mark[] = ["Shown", "Only claimed", "Not finished", "Not mentioned", "You checked it"];

export function Legend() {
  return (
    <ul className="legend">
      {MARKS.map((mark) => (
        <li key={mark}>
          <span className="box">
            <Box mark={mark} />
          </span>
          <span>
            <strong>{mark}.</strong> {MEANING[mark]}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Top() {
  return (
    <header className="wrap top">
      <a className="name" href="/">
        Did I get what I asked for?
      </a>
      <nav aria-label="Main">
        <a href="/sample">Sample</a>
        <a href="/connect">Connect an AI</a>
      </nav>
    </header>
  );
}
