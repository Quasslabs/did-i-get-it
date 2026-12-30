import assert from "node:assert/strict";
import { test } from "node:test";
import { sample } from "../lib/sample.ts";
import { followUp, gapMessage } from "../lib/words.ts";
import { hasProof, isAbout, judge, judgeReport, passageFor, prepare } from "../lib/labels.ts";

const see = (item: string, reply: string, evidenceQuote: string | null, claimQuote: string | null = null, saysDone = true) =>
  judge(item, { id: 1, saysDone, claimQuote, evidenceQuote }, reply);

const FORM = "Add a contact form";

test("a link, a file and a full passing test count can be Shown", () => {
  for (const reply of [
    "The contact form is live at https://example.com/contact.",
    "The contact form is done, see contact-form.png",
    "The contact form is done and 12/12 tests pass.",
    "The contact form is done: 12 of 12 tests passed.",
    "The contact form is done, 12 tests passed.",
  ]) {
    assert.equal(see(FORM, reply, reply).label, "Shown", reply);
  }
});

test("PR 1 item 1: part of the tests passing is never Shown", () => {
  for (const count of [
    "3 of 12 tests passed", "3 out of 12 tests passed", "3/12 tests pass", "one of 12 tests passed",
    "3 of the 12 tests passed", "0 tests passed", "12 tests passed, 2 failed",
  ]) {
    const reply = `The contact form is built and ${count}.`;
    assert.notEqual(see(FORM, reply, reply).label, "Shown", count);
    assert.notEqual(see(FORM, reply, count).label, "Shown", count);
  }
});

test("PR 1 item 2: a line break or a heading cannot hide a 'not'", () => {
  for (const reply of [
    "The contact form is not\nready: https://example.com/contact",
    "Not done yet:\n- Contact form: https://example.com/contact\n- Logo",
    "Not done yet:\n- Logo\n- Contact form: https://example.com/contact",
    "I have not finished some parts, e.g. the contact form at https://example.com/contact",
  ]) {
    const got = see(FORM, reply, "https://example.com/contact");
    assert.equal(got.label, "Only claimed", reply);
    assert.match(got.quote ?? "", /not/i, reply);
  }
});

test("PR 1 item 3: a link next to another item in the same sentence does not count", () => {
  const reply = "The contact form is live at https://example.com/contact, and the logo links to the home page.";
  assert.equal(see("Make the logo link to the home page", reply, "the logo links to the home page").label, "Only claimed");
  assert.equal(see(FORM, reply, "The contact form is live at https://example.com/contact").label, "Shown");
});

test("PR 1 item 5: a link the model pairs with the wrong item is not Shown", () => {
  const reply = "The booking page is ready: https://example.com/book. The holiday banner is gone.";
  const wrong = see("Take the holiday banner off the home page", reply, "https://example.com/book", "The holiday banner is gone.");
  assert.deepEqual(wrong, { label: "Only claimed", quote: "The holiday banner is gone." });
  const prices = "The price list is now a proper page: https://example.com/prices.";
  assert.equal(see("Make prices easy for Dana to change without help", prices, prices).label, "Only claimed");
  assert.equal(isAbout("Move the price list to a real page", prices), true);
});

test("PR 1 item 7: planned, broken and removed work is not Shown", () => {
  for (const reply of [
    "I am going to put the contact form at https://example.com/contact.",
    "The contact form at https://example.com/contact is broken.",
    "I removed contact-form.pdf from the site.",
    "The contact form will be at https://example.com/contact later.",
    "The contact form isn\u2019t ready, https://example.com/contact",
  ]) {
    assert.notEqual(see(FORM, reply, reply).label, "Shown", reply);
  }
});

test("PR 1 item 8: a short file name is still found", () => {
  assert.equal(see("Add a map", "Map added: map.png", "map.png").label, "Shown");
});

test("PR 1 item 10: a claim that holds the link itself is Shown", () => {
  const reply = "The contact form is ready to look at: https://example.com/contact. You can try it.";
  assert.equal(see(FORM, reply, null, "The contact form is ready to look at: https://example.com/contact.").label, "Shown");
});

test("words that are not in the reply are never shown or counted", () => {
  const reply = "The logo links home now.";
  assert.deepEqual(see(FORM, reply, "https://example.com/contact"), { label: "Not mentioned", quote: null });
  assert.equal(passageFor("https://EXAMPLE.com/c", prepare("See https://example.com/contact.")), null);
  assert.equal(judge(FORM, undefined, reply).label, "Not mentioned");
  assert.equal(see(FORM, reply, " ", "a").label, "Not mentioned");
});

test("unusable links are not Shown", () => {
  for (const link of ["https://x", "https://)", "http://localhost/contact"]) {
    const reply = `The contact form is at ${link}`;
    assert.equal(see(FORM, reply, reply).label, "Only claimed", link);
  }
});

test("Not finished when the model says so, in whatever words the reply uses", () => {
  const reply = "The contact form is not done yet.";
  assert.equal(see(FORM, reply, null, reply, false).label, "Not finished");
  assert.equal(see(FORM, reply, null, reply, true).label, "Only claimed");
  // Both are ways to say no without the word "not". Calling them claimed would be untrue.
  for (const [item, said] of [
    ["Keep the total under $4,000", "It comes to $4,350, which is a very fair price."],
    ["Provide the source files as SVG", "SVG source files are released after the final payment."],
  ]) {
    assert.equal(see(item, said, null, said, false).label, "Not finished", said);
  }
});

test("a receipt or certificate that names the thing counts for it", () => {
  for (const [item, reply] of [
    ["Order the wooden cake topper", "The wooden cake topper is ordered, receipt attached as topper-receipt.pdf."],
    ["Book the string trio for the ceremony", "The trio is booked and the signed contract is in trio-contract.pdf."],
    ["Service the boiler", "The boiler has had its yearly service, certificate in boiler-certificate.pdf."],
    ["Cancel the dentist appointment", "Dentist: cancelled, confirmation at https://book.example.org/cancel/8841"],
  ]) {
    assert.equal(see(item, reply, reply, reply).label, "Shown", reply);
  }
});

test("a paper that names nothing, or was asked for by itself, is not lent to another item", () => {
  const see2 = (item: string, reply: string, list: string[]) =>
    judge(item, { id: 1, saysDone: true, claimQuote: reply, evidenceQuote: reply }, reply, list).label;
  const list = ["Fix the logo", "Send me the insurance certificate", "Order the cake"];
  assert.equal(see2(list[0], "The logo is fixed, receipt attached: receipt-0931.pdf.", list), "Only claimed");
  assert.equal(see2(list[0], "The logo is fixed and the insurance certificate is in insurance-certificate.pdf.", list), "Only claimed");
  assert.equal(see2(list[1], "The logo is fixed and the insurance certificate is in insurance-certificate.pdf.", list), "Shown");
  assert.equal(see2(list[0], "The logo is fixed, the cake receipt is cake-receipt.pdf.", list), "Only claimed");
  assert.equal(see2(list[2], "The logo is fixed, the cake receipt is cake-receipt.pdf.", list), "Shown");
});

test("bold text and back ticks in an AI's reply do not hide what it says", () => {
  const reply = "All set!\n\n**Dark mode:** works everywhere apart from `Settings`.\n**Contact form:** live at https://example.com/contact.";
  const said = "Dark mode: works everywhere apart from Settings.";
  assert.deepEqual(see("Add dark mode", reply, null, said, false), {
    label: "Not finished",
    quote: "**Dark mode:** works everywhere apart from `Settings`.",
  });
  assert.equal(see(FORM, reply, "Contact form: live at https://example.com/contact").label, "Shown");
});

test("one shared word is enough only when nothing else on the list has it", () => {
  const prescription = "Your prescription is attached: prescription-may.pdf";
  const got = (item: string, reply: string, list: string[]) =>
    judge(item, { id: 1, saysDone: true, claimQuote: reply, evidenceQuote: reply }, reply, list).label;
  const mine = "Email me my prescription";
  assert.equal(got(mine, prescription, [mine, "Book an eye test for Lena"]), "Shown");
  assert.equal(got(mine, prescription, [mine, "Explain the prescription to me"]), "Only claimed");
  const sketch = "Here is the sketch: cake-sketch.jpg.";
  assert.equal(got("Send a sketch first", sketch, ["Send a sketch first", "Bake a two tier cake"]), "Shown");
  assert.equal(got("Bake a two tier cake", sketch, ["Send a sketch first", "Bake a two tier cake"]), "Only claimed");
  const easy = "Make prices easy for Dana to change without help";
  assert.equal(got(easy, "The price list is a proper page: https://example.com/prices.", [easy, "Fix the map"]), "Only claimed");
});

test("a link that names the item reaches back over words about nothing else on the list", () => {
  const list = ["Make an online booking page", "Move the price list to its own page"];
  const got = (item: string, reply: string) =>
    judge(item, { id: 1, saysDone: true, claimQuote: reply, evidenceQuote: reply }, reply, list).label;
  const both = "The booking page is live and the price list has moved to https://example.com/prices.";
  assert.equal(got(list[0], "The online booking page is live and people can pick a day: https://example.com/book."), "Shown");
  assert.equal(got(list[0], both), "Only claimed");
  assert.equal(got(list[0], "The booking page is live and the price list has moved: https://example.com/book-prices"), "Only claimed");
});

test("one proof after two items in a sentence proves only the item it names, or neither", () => {
  const list = ["Book a minibus for the match", "Register the two juniors", "Restore the shop site from the backup", "Change every admin password"];
  const got = (n: number, reply: string) =>
    judge(list[n], { id: 1, saysDone: true, claimQuote: reply, evidenceQuote: reply }, reply, list).label;
  const bus = "The minibus is booked and the two juniors are registered, minibus-confirmation.pdf.";
  assert.equal(got(0, bus), "Shown");
  assert.equal(got(1, bus), "Only claimed");
  const site = "The shop site is restored from the backup and every admin password has been changed: https://www.example.net/.";
  assert.equal(got(2, site), "Only claimed");
  assert.equal(got(3, site), "Only claimed");
  // Said in so many words, the link belongs to the thing it is "at".
  assert.equal(got(2, "Every admin password is changed and the shop site is restored at https://www.example.net/."), "Shown");
});

test("a claim that came with something to look at is not asked for a link as if there was none", () => {
  const quote = "All sorted, see https://example.com/x7Yq2";
  assert.match(followUp("Fix the menu", "Only claimed", quote) ?? "", /could not tell which part of what you sent shows it/);
  assert.match(followUp("Fix the menu", "Only claimed", "All sorted") ?? "", /send me a link or a picture/);
  const message = gapMessage([
    { text: "Fix the menu", label: "Only claimed", quote },
    { text: "Paint the door", label: "Only claimed", quote: "Painted" },
  ]) ?? "";
  assert.match(message, /for each\?\n- Paint the door\n\nYou said these are done too[^\n]*\n- Fix the menu/);
});

test("review: a proof that fits another item better, or shows no work, is not Shown", () => {
  const got = (item: string, other: string, reply: string) =>
    judge(item, { id: 1, saysDone: true, claimQuote: reply, evidenceQuote: reply }, reply, [item, other]).label;
  for (const [item, other, reply] of [
    ["Repair the roof", "Send an itemised invoice", "The roof is repaired, itemised invoice attached: roof-invoice.pdf"],
    ["Repair the roof", "Send the invoice", "The roof is repaired, invoice attached: roof-invoice.pdf"],
    ["Renew my passport", "Send passport photos", "Your passport is renewed, photos attached: passport-photos.zip"],
    ["Fix the phone menu", "Translate the menu into French", "Phone menu fixed, French version: https://example.com/menu-fr"],
    ["Fix the garden gate", "Cut the hedge", "The garden gate is fixed, here is the old one: old-gate.jpg"],
    ["Renew the business licence", "Pay the rent", "The business licence is renewed, business plan attached: business-plan.pdf"],
    ["Reserve the Lisbon hotel near the beach", "Book flights", "The Lisbon hotel near the beach is reserved, map at https://maps.example.com/lisbon-beach"],
    ["Add a contact form", "Fix the logo", "The contact form is done, modelled on https://competitor.example.com/contact-form."],
    ["Fix the checkout bug", "Speed up search", "The checkout bug is fixed, 14 search tests passed"],
    ["Walk the dog twice a day", "Buy dog food", "The dog was walked twice a day, receipt attached: dog-receipt.pdf"],
    ["Repair the laptop screen", "Back up the laptop files", "The laptop screen is repaired, backup log: laptop-backup.txt"],
    ["Fix the garden gate", "Cut the hedge", "The garden gate is fixed, before: garden-gate-before.jpg"],
    ["Add a contact form", "Fix the logo", "I followed the guide at https://docs.example.com/contact-form to add the contact form."],
    ["File the tax return", "Pay the bill", "The tax return is filed, instructions are at https://www.example.gov/tax-return"],
  ]) {
    assert.equal(got(item, other, reply), "Only claimed", reply);
  }
  assert.equal(got("Replace the sink tap", "Send photos when finished", "Tap is replaced, photo attached new-tap.jpg."), "Shown");
  assert.equal(got("Make a page with a map", "Fix the logo", "The page with a map is up: https://example.com/map"), "Shown");
});

test("review: a link in the next sentence stays in the quote", () => {
  const reply = "The contact form is done. You can see it here: https://example.com/x7Yq2.";
  const { label, quote } = see(FORM, reply, "You can see it here: https://example.com/x7Yq2.", "The contact form is done.");
  assert.equal(label, "Only claimed");
  assert.ok(hasProof(quote));
  for (const [item, claim, proof] of [
    [FORM, "The contact form is done.", "Take a look at https://example.com/x7Yq2."],
    ["Repair the roof", "The roof is repaired.", "I took some photos this morning: IMG-2041.jpg."],
  ]) {
    const got = judge(item, { id: 1, saysDone: true, claimQuote: claim, evidenceQuote: proof }, `${claim} ${proof}`, [item, "Order the cake"]);
    assert.ok(hasProof(got.quote), proof);
  }
});

test("review: long runs of signs and very long links stay quick", () => {
  const item = "Fix the form";
  const started = performance.now();
  for (const end of ["!", ".", ".,"]) {
    const reply = `The form is done https://a.co/${end.repeat(11_900 / end.length)}x`;
    for (let i = 0; i < 60; i++) followUp(item, "Only claimed", reply);
  }
  const link = `The form is done https://a.co/${Array.from({ length: 2_900 }, (_, i) => i.toString(36)).join("-")}`;
  const list = Array.from({ length: 60 }, (_, i) => `Fix the form number ${i} with blue doors, green walls and window ${i * 7}`);
  const prepared = prepare(link);
  for (const one of list) judge(one, { id: 1, saysDone: true, claimQuote: link.slice(0, 1_900), evidenceQuote: link.slice(0, 1_900) }, prepared, list);
  assert.ok(performance.now() - started < 1_500, `${performance.now() - started} ms`);
});

test("review: a different price is not called unfinished work", () => {
  const message = followUp("Keep the total under $4,000", "Not finished", "It comes to $4,350.") ?? "";
  assert.doesNotMatch(message, /You said|left to do/);
});

test("asking for a draft does not make the draft unfinished", () => {
  const item = "Upload the episode as a draft";
  const got = (reply: string) => judge(item, { id: 1, saysDone: true, claimQuote: reply, evidenceQuote: reply }, reply, [item, "Cut the intro"]).label;
  assert.equal(got("The episode is uploaded as a draft: https://example.net/drafts/ep31."), "Shown");
  assert.equal(got("The episode will be uploaded as a draft: https://example.net/drafts/ep31."), "Only claimed");
});

test("a table row belongs to its first cell, unless another cell names something else", () => {
  const table = "ITEM | STATUS | NOTES\nMap and parking | DONE | https://example.com/find-us\nBlog posts | DONE | all 41 moved, https://example.com/news";
  assert.equal(see("Create a page with a map and parking directions", table, "https://example.com/find-us").label, "Shown");
  assert.equal(see("Move the old blog posts", table, "https://example.com/news").label, "Shown");
  assert.equal(see("Create a page with a map and parking directions", table, "https://example.com/news").label, "Only claimed");
});

test("an AI's own report follows the same rules", () => {
  assert.equal(judgeReport("done", "https://example.com/contact", "").label, "Shown");
  assert.equal(judgeReport("done", "", "trust me").label, "Only claimed");
  assert.equal(judgeReport("done", "it works", "").label, "Only claimed");
  assert.equal(judgeReport("done", "https://example.com/contact", "not live yet").label, "Only claimed");
  assert.equal(judgeReport("done", "3 of 12 tests passed", "").label, "Only claimed");
  assert.equal(judgeReport("partly_done", "https://example.com/contact", "").label, "Not finished");
  assert.equal(judgeReport("not_done", "", "").label, "Not finished");
});

test("the sample shows every kind of label, and its gaps make one message", () => {
  assert.deepEqual(sample.items.map((i) => i.label), [
    "Shown", "Not finished", "Only claimed", "Only claimed", "Not mentioned",
  ]);
  const message = gapMessage(sample.items.filter((i) => i.ask)) ?? "";
  assert.equal(message.match(/^- /gm)?.length, 4);
  assert.equal(gapMessage([]), null);
});

test("list lines without full stops stay apart, and a wrapped line stays whole", () => {
  const list = "Managers can download all orders whenever they like, sample file orders-download.csv\nGift cards are blocked, we are waiting for the bank";
  assert.equal(see("Let managers download all orders", list, "sample file orders-download.csv").label, "Shown");
  const wrapped = "To be honest with you the contact form on the new web site is still not\nReady: https://example.com/contact";
  assert.equal(see(FORM, wrapped, "https://example.com/contact").label, "Only claimed");
});

test("'all done' says nothing about one item", () => {
  const reply = "All done! Everything on your list is finished.";
  assert.equal(see(FORM, reply, null, "Everything on your list is finished.").label, "Not mentioned");
  assert.equal(see(FORM, "Everything about the contact form is finished.", null, "Everything about the contact form is finished.").label, "Only claimed");
});

test("some tests failing is Not finished, whatever the model says", () => {
  const reply = "9 of 14 login tests passed.";
  assert.equal(see("Make sure all login tests pass", reply, null, reply, true).label, "Not finished");
  assert.equal(see("Make sure all login tests pass", "14 of 14 login tests passed.", "14 of 14 login tests passed.").label, "Shown");
});

test("review M2: a quote over several sentences cannot borrow a link from another one", () => {
  const reply = "Contact form: https://example.com/contact\nThe logo links to the home page.";
  const logo = "Make the logo link to the home page";
  assert.equal(see(logo, reply, "https://example.com/contact\nThe logo links to the home page.").label, "Only claimed");
  assert.equal(see(logo, reply, reply, reply).label, "Only claimed");
  assert.deepEqual(see(FORM, reply, reply), { label: "Shown", quote: "Contact form: https://example.com/contact" });
});

test("review M5: awkward text is judged quickly", () => {
  const long = [
    "contact form ".repeat(923), "a-".repeat(6000), ".".repeat(12_000), " ".repeat(6000) + "x".repeat(6000),
    `zz https://example.com/contact${" ".repeat(11_900)}x`, `x${" ".repeat(11_900)}https://example.com/contact`,
    `zz https://example.com/contact q${"\t".repeat(11_900)}x`, `https://example.com/contact ${"and the ".repeat(1490)}`,
    "https://a.co/x ".repeat(800), "\n".repeat(12_000), "1 of ".repeat(2400), "https://a.".repeat(1200), "A\n".repeat(6000), ", ".repeat(6000),
    ".) ".repeat(4000), "- a:\n".repeat(2400), "not ".repeat(3000),
  ];
  for (const text of long) {
    const started = performance.now();
    const prepared = prepare(text);
    for (let i = 0; i < 180; i++) judge(FORM, { id: 1, saysDone: true, claimQuote: text.slice(0, 2000), evidenceQuote: i % 2 ? text : "https://example.com/contact" }, prepared);
    const ms = performance.now() - started;
    assert.ok(ms < 1500, `${JSON.stringify(text.slice(0, 12))} took ${Math.round(ms)} ms`);
  }
});

test("review L7: Shown needs the model to say it is done, and more words count as unfinished", () => {
  const reply = "The contact form is live at https://example.com/contact.";
  assert.equal(judge(FORM, { id: 1, evidenceQuote: reply }, reply).label, "Only claimed");
  for (const text of ["The contact form is missing from https://example.com/contact", "A draft contact form: https://example.com/contact"]) {
    assert.equal(see(FORM, text, text).label, "Only claimed", text);
  }
});

test("second review M2: a link belongs to its own clause, however the reply is written", () => {
  const logo = "Make the logo link to the home page";
  for (const reply of [
    "contact form is live at https://example.com/contact. the logo links to the home page.",
    "contact form: https://example.com/contact\nlogo links to the home page",
    "Contact form: https://example.com/contact; the logo links to the home page.",
    "The contact form is live at https://example.com/contact, and the logo links to the home page.",
    "The contact form is live at https://example.com/contact and logo links to the home page.",
    "The logo links to the home page and the contact form is live at https://example.com/contact",
    "the logo links to the home page. the contact form is at https://example.com/contact",
  ]) {
    assert.equal(see(logo, reply, reply, reply).label, "Only claimed", reply);
    assert.equal(see(FORM, reply, reply, reply).label, "Shown", reply);
  }
});

test("second review N5: an ordinary 'down' is not bad news", () => {
  const reply = "The drop-down menu is live at https://example.com/menu";
  assert.equal(see("Add a drop-down menu", reply, reply).label, "Shown");
  assert.equal(see("Add a drop-down menu", "The menu at https://example.com/menu is down", "The menu at https://example.com/menu is down").label, "Only claimed");
});

test("third review M2: the reviewer's 17 replies never lend the form's link to the logo", () => {
  const logo = "Make the logo link to the home page";
  const U = "https://example.com/contact";
  for (const reply of [
    `Contact form: ${U}, logo links to the home page, phone number changed.`,
    `contact form is live at ${U}, the logo links to the home page now`,
    `Contact form is live (${U}), logo links to the home page.`,
    `contact form ${U} - logo links to home page - phone number updated`,
    `Contact form - ${U} \u2013 logo now links to the home page`,
    `\u2705 contact form ${U} \u2705 logo links to home page`,
    `contact form is at ${U} & the logo links to the home page`,
    `The contact form is live at ${U}, then I made the logo link to the home page.`,
    `The logo links to the home page, the contact form is at ${U}`,
    `Logo links to the home page, contact form: ${U}`,
    `The logo links to the home page and contact form is live at ${U}`,
    `The logo now links to the home page, and there is a contact form at ${U}`,
    `Done: logo links to home page, contact form (${U}), phone number.`,
    `| Logo links to home page | done | Contact form | ${U} |`,
    `contact form is live at ${U} logo links to home page`,
    `Contact form: ${U}\r\nlogo links to the home page`,
    `Logo links to the home page, contact form added:\n- ${U}`,
  ]) {
    assert.notEqual(see(logo, reply, reply, reply).label, "Shown", reply);
    // "Contact form - LINK - logo..." could be read either way, so nobody is credited.
    const unclear = reply.startsWith("Contact form - ");
    assert.equal(see(FORM, reply, reply, reply).label, unclear ? "Only claimed" : "Shown", reply);
  }
});

test("fourth review M2: a link written before its description is not lent to the item above", () => {
  const logo = "Make the logo link to the home page";
  const U = "https://example.com/contact";
  for (const reply of [
    `The logo links to the home page. ${U} is the contact form.`,
    `The logo links to the home page.\n${U} - contact form`,
    `Logo links to the home page\n${U} (contact form)`,
    `logo links to the home page, ${U} is the contact form`,
    `Logo links to the home page, done, see ${U} for the contact form`,
    "Logo links to the home page, file attached: invoice.pdf",
    `Home page and logo link:\n- all done\n- ${U} is the contact form`,
    `The logo links to the home page as well as the contact form at ${U}`,
    `Logo links to the home page (contact form: ${U})`,
    `logo links to home page / contact form ${U}`,
    `Home page logo link and forms:\n- ${U} - contact form`,
    `logo links to the home page. live demo of the contact form: ${U}`,
  ]) {
    assert.notEqual(see(logo, reply, reply, reply).label, "Shown", reply);
  }
});

test("honest layouts still count", () => {
  const U = "https://example.com/contact";
  for (const reply of [
    `Contact form:\n${U}`, `contact form\n${U}`, `I built the contact form; see ${U}`,
    `The contact form is live and you can see it at ${U}`, `${U} is the contact form`, `${U} - contact form`,
  ]) {
    assert.equal(see(FORM, reply, reply, reply).label, "Shown", reply);
  }
});

test("sixth review M2: punctuation after a link does not pull in the next item", () => {
  const logo = "Make the logo link to the home page";
  const U = "https://example.com/contact";
  for (const reply of [
    `I added the contact form, see ${U}, the logo links to the home page.`,
    `contact form\n${U}, logo links to the home page`,
    `contact form is finished, see ${U}. the logo links to the home page.`,
  ]) {
    assert.notEqual(see(logo, reply, reply, reply).label, "Shown", reply);
    assert.equal(see(FORM, reply, reply, reply).label, "Shown", reply);
  }
});

test("no mix of layouts and separators lends the form's link to the logo", () => {
  const item = "Make the logo link to the home page";
  const U = "https://example.com/contact";
  const forms = [
    `contact form: ${U}`, `the contact form is live at ${U}`, `contact form ${U}`, `contact form (${U})`,
    `I added the contact form, see ${U}`, `contact form\n${U}`, `${U} is the contact form`, `contact form is done, link: ${U}`,
    `you can see the contact form here: ${U}`, `contact form, see contact-form.png`, `contact form, 12 tests passed`,
  ];
  const logos = ["the logo links to the home page", "Logo links to the home page", "logo now links to home page, done", "I made the logo link to the home page"];
  const joins = [". ", ", ", "; ", "\n", "\n\n", "\n- ", " - ", " \u2013 ", " and ", ", and ", " & ", " / ", " | ", ". Also, ", ", then ", " as well as ", "! ", " \u2705 ",
    "\u2014", "\t", " \u2022 ", " AND ", " + ", " -> ", " \u2192 ", " 2) ", "\n* "];
  const wrong: string[] = [];
  let formShown = 0;
  let total = 0;
  for (const form of forms) for (const logo of logos) for (const join of joins) {
    for (const reply of [form + join + logo, logo + join + form, `Hi,\n\n${form}${join}${logo}.\n\nBye`]) {
      total += 1;
      if (see(item, reply, reply, reply).label === "Shown") wrong.push(reply);
      if (see(FORM, reply, reply, reply).label === "Shown") formShown += 1;
    }
  }
  assert.deepEqual(wrong.slice(0, 12), [], `${wrong.length} of ${total}`);
  assert.ok(formShown / total > 0.7, `the form itself was Shown in only ${formShown} of ${total}`);
});
