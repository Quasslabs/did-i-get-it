import { judge, type Finding } from "./labels.ts";
import type { State } from "./service.ts";
import { followUp, updateLine } from "./words.ts";

// Made-up text. The items and findings are written by hand, so opening the sample never calls
// the model. The labels come from the same rules as a real check.
const request = `Hi Sam,

Here is what we need before the spring sale on March 3.

First, the booking page. People should be able to pick a day and a time, and they should not be able to pick a time that is already taken. When they book, they get an email with the day, the time and our address. We should get an email too, at the front desk.

Second, please move the price list from the PDF to a real page.

Third, last time the menu covered the whole phone screen and people could not close it. Please fix that.

Please put the new opening hours in the footer: Tuesday to Saturday, 9 to 6. And tell me if any of this costs extra.

Thanks,
Robin`;

const reply = `Hi Robin,

Great news, everything on your list is finished!

The booking page is ready, and you can pick a day and a time: https://staging.example.com/book. I tried to book a taken time twice and it was refused, see taken-time.png.

Confirmation emails are working for customers. The front desk email is not set up yet, I will do it on Monday.

The price list has moved to its own page: https://staging.example.com/prices. I fixed the phone menu as well.

Speak soon,
Sam`;

const parts: { text: string; howToCheck: string; finding?: Omit<Finding, "id"> }[] = [
  {
    text: "Make a booking page where people can pick a day and a time",
    howToCheck: "Open the page and book a time as if you were a customer.",
    finding: { saysDone: true, evidenceQuote: "https://staging.example.com/book" },
  },
  {
    text: "Stop people from booking a time that is already taken",
    howToCheck: "Book a time, then try to book the same one again.",
    finding: { saysDone: true, evidenceQuote: "I tried to book a taken time twice and it was refused, see taken-time.png" },
  },
  {
    text: "Email customers the day, the time and the address when they book",
    howToCheck: "Book with your own email and see what arrives.",
    finding: { saysDone: true, claimQuote: "Confirmation emails are working for customers." },
  },
  {
    text: "Email the front desk about each booking",
    howToCheck: "Make a booking and look in the front desk inbox.",
    finding: { saysDone: false, claimQuote: "The front desk email is not set up yet, I will do it on Monday." },
  },
  {
    text: "Move the price list from the PDF to a real page",
    howToCheck: "Open the page and compare a few prices with the PDF.",
    finding: { saysDone: true, evidenceQuote: "The price list has moved to its own page: https://staging.example.com/prices." },
  },
  {
    text: "Fix the phone menu so people can close it",
    howToCheck: "Open the site on your phone, then open and close the menu.",
    finding: { saysDone: true, claimQuote: "I fixed the phone menu as well." },
  },
  {
    text: "Put the new opening hours in the footer: Tuesday to Saturday, 9 to 6",
    howToCheck: "Scroll to the bottom of the home page and read the hours.",
  },
  {
    text: "Say if any of this costs extra",
    howToCheck: "Ask for a yes or no in writing.",
  },
];

const items = parts.map((part, i) => {
  const verdict = judge(part.text, part.finding && { id: i + 1, ...part.finding }, reply);
  return {
    n: i + 1,
    text: part.text,
    howToCheck: part.howToCheck,
    label: verdict.label,
    quote: verdict.quote,
    checked: false,
    note: null,
    source: verdict.label === "Not mentioned" ? null : ("reply" as const),
    ask: followUp(part.text, verdict.label),
  };
});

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
};
