import { judge, type Finding } from "./labels.ts";
import type { State } from "./service.ts";
import { followUp, updateLine } from "./words.ts";

// Made-up text. The items and findings are written by hand, so opening the sample never calls
// the model. The labels come from the same rules as a real check.
const request = `Hi Sam,

Here are the five things we need before the spring sale on March 3.

1. An online booking page, so people can pick a day and a time.
2. An email to the front desk every time somebody books.
3. The price list moved out of the PDF and onto its own page.
4. The phone menu fixed. Last time it covered the whole screen and nobody could close it.
5. The new opening hours in the footer: Tuesday to Saturday, 9 to 6.

Thanks,
Robin`;

const reply = `Hi Robin,

Great news, everything on your list is finished! It has been a big week and I am really proud of how this turned out.

The online booking page is live and people can pick a day and a time: https://salon.example.com/book. It is quick, clean and feels just like your brand. Behind the scenes I also tidied up the code, so the whole site is faster and easier to look after.

The price list has its own page now and it looks fantastic. The phone menu is fixed too, and it is a much nicer experience all round.

Front desk emails are wired up and will start as soon as I have connected the mail service, which is a small job for next week.

I also picked a warmer shade for the buttons, which I think you will love. It has been a pleasure as always!

Sam`;

const parts: { text: string; howToCheck: string; finding?: Omit<Finding, "id"> }[] = [
  {
    text: "Make an online booking page",
    howToCheck: "Open the page and book a time as if you were a customer.",
    finding: {
      saysDone: true,
      evidenceQuote: "The online booking page is live and people can pick a day and a time: https://salon.example.com/book.",
    },
  },
  {
    text: "Email the front desk about every booking",
    howToCheck: "Make a booking and look in the front desk inbox.",
    finding: {
      saysDone: false,
      claimQuote: "Front desk emails are wired up and will start as soon as I have connected the mail service, which is a small job for next week.",
    },
  },
  {
    text: "Move the price list to its own page",
    howToCheck: "Ask for the address, then compare a few prices with the PDF.",
    finding: { saysDone: true, claimQuote: "The price list has its own page now and it looks fantastic." },
  },
  {
    text: "Fix the phone menu so it closes",
    howToCheck: "Open the site on your phone, then open and close the menu.",
    finding: { saysDone: true, claimQuote: "The phone menu is fixed too, and it is a much nicer experience all round." },
  },
  {
    text: "Put the new opening hours in the footer",
    howToCheck: "Scroll to the bottom of the home page and read the hours.",
  },
];

const items = parts.map((part, i) => {
  const verdict = judge(part.text, part.finding && { id: i + 1, ...part.finding }, reply, parts.map((p) => p.text));
  return {
    n: i + 1,
    text: part.text,
    howToCheck: part.howToCheck,
    label: verdict.label,
    quote: verdict.quote,
    checked: false,
    note: null,
    source: verdict.label === "Not mentioned" ? null : ("reply" as const),
    ask: followUp(part.text, verdict.label, verdict.quote),
  };
});

// The line the home page quotes.
export const sampleBoast = "Great news, everything on your list is finished!";

export const sample: State = {
  role: "viewer",
  startedBy: "person",
  request,
  reply,
  createdAt: "2027-01-04T15:00:00.000Z",
  expiresAt: "2027-02-03T15:00:00.000Z",
  finished: false,
  update: updateLine(items, true),
  items,
  canCheck: false,
  canDelete: false,
  onPage: false,
};
