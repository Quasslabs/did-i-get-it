# How accuracy was measured

All conversations are made up. Each has a request, a reply and an answer key. A separate AI agent wrote sets B to E from a written brief, without seeing the code or the older set. No client material was used. The model is Claude Haiku 4.5, and all runs are from 2026-12-29.

- **Found**: things asked for that made it onto the list.
- **False "Shown"**: marks that say there is something to look at when there is not, for that item. The worst mistake.
- **Right mark**: of the items found, how many got the mark in the answer key.

## Before and after

| Set | Used for | Found | False "Shown" | Right mark, old code | Right mark, new code |
|---|---|---|---|---|---|
| A, 20 conversations | The first version was tuned on it | 99 of 99 | 0 | 94% | 96% |
| B, 24 | Finding problems | 133 of 134 | 0 | 68% | 92% |
| C, 24 | Sealed, then opened | 135 of 136 | old 1, new 0 | 70% | 82%, and 91% after more fixes |
| D, 24 | Sealed, then opened | 136 of 137 | old 2, new 2, then 0 | 68% | 90%, and 92% after more fixes |
| **E, 24** | **Sealed. Never used to improve anything** | **135 of 136** | **0** | not run | **87%** |

**Set E is the fair number.** It was opened once, on finished code: 0 of 22 "Shown" marks were wrong and 87.4% of marks were right. A code review then found replies outside these sets that could still trick the rules, so they were made stricter. The saved answers of set E judged by the final rules give 0 of 21 and 86.7%.

The other sets were used to find and fix problems, so they flatter the new code. The "after more fixes" figures are the saved model answers judged again by the final rules.

## What was wrong

1. **A "no" without the word "not" was called a claim.** "It comes to $4,350" when the limit was $4,000, or "SVG files are released after the final payment". The rules wanted a word such as "not". Now the model's reading is enough for "Not finished".
2. **Receipts were ignored.** "The cake is ordered, receipt attached as topper-receipt.pdf" was "Only claimed", because the words next to the file were about the receipt.
3. **Bold text hid whole answers.** AI replies are full of stars. The model leaves them out when it quotes, so the quote was not found and the item became "Not mentioned".
4. **Two items, one proof.** "The minibus is booked and the juniors are registered, minibus-confirmation.pdf" marked the juniors as Shown too. A shared proof now counts only for the item it names.

## What is still wrong

- **Real proof is often not credited.** The key of set E has 38 items with proof, and the app marked 21 of them "Shown". The other 17 became "Only claimed". Usually the page then says that it is not clear what the link or file shows. The rules are strict on purpose, because a wrong "Shown" is worse than a missed one.
- **A wrong "Shown" is still possible.** The test sets have none left, but a reviewer who tried to trick the rules found some. In "I hired a DJ, his playlist is at LINK", the link is about the DJ and does not prove the booking. That is why every item also has a check to try yourself.
- One called an unfinished item "Only claimed".
- Every conversation here was written by an AI. Real ones are messier, and nobody has measured those yet.
