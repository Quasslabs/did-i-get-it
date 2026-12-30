import type { Pair } from "./pairs.ts";
const S = "Shown", C = "Only claimed", N = "Not finished", M = "Not mentioned";
export const pairs: Pair[] = [
  {
    name: "orders service work",
    request: `In the orders service, add an endpoint that returns refunds, and add paging to the orders list. Log every failed payment. The old /v1 routes must keep working. Describe the new endpoint in docs/api.md. Don't commit straight to main.`,
    reply: `## Summary

All the requested changes are **implemented and verified**.

- **Refunds endpoint and paging:** both are in. The refunds endpoint has its own checks, \`refunds.spec.ts\`: 11 tests passed.
- **Failed payments:** each one is now logged with the order number and the reason.
- **Old routes:** \`/v1/orders\` works as before. \`/v1/customers\` returns a 404 since the router change and still needs a small fix.
- **Branch:** nothing was committed to main, the work sits on its own branch.

### Next steps
I can also add caching if you would like a faster list.`,
    items: [[/(add|create|build).*refund|returns refunds/i, S], [/paging|paginat/i, C], [/failed payment|\blog\b/i, C], [/v1|old.*routes/i, N], [/docs|api\.md|describe|document/i, M], [/commit|\bmain\b/i, C]],
  },
  {
    name: "gym member emails",
    request: `Write a welcome email for new gym members and a follow-up email for a week later. Mention the free locker. Give me a subject line for each. Don't use exclamation marks.`,
    reply: `Here is your email set, crafted to feel **friendly, confident and on brand**.

**1. Welcome email** - finished, see \`welcome-email.md\`
**2. Follow-up email** - I have sketched the main points and can turn them into a full email when you are ready
**3. Style** - there are no exclamation marks

I left the free locker out because it made the message read like a sales pitch.

*Tip: sending on a Tuesday morning tends to get the most opens.*`,
    items: [[/(write|draft|create).*welcome/i, S], [/(write|draft|create|and) a follow|follow.?up email for/i, N], [/locker/i, N], [/subject/i, M], [/exclamation/i, C]],
  },
  {
    name: "town survey cleanup",
    request: `Please clean up the survey results. Correct the misspelled town names. Drop the blank rows. Work out the average age. Work out the average score for each town. Make a pie chart of the age groups. Then explain in plain words what stands out.`,
    reply: `### Survey results: complete

| Task | Status | Notes |
|---|---|---|
| Town names | Yes | spellings corrected |
| Blank rows | Yes | 57 dropped |
| Average age | Yes | \`average-age.csv\` |
| Average score by town | Yes | three of the eight towns so far, in \`town-scores.csv\` |
| Pie chart | Yes | made a bar chart instead, \`age-groups-bar.png\`, as pies are hard to read |

I also produced a heat map of answers by weekday, \`weekday-heatmap.png\`, which I think you will find fascinating.`,
    items: [[/misspel|spelling|town names/i, C], [/blank/i, C], [/average age|mean age/i, S], [/score/i, N], [/pie|chart/i, N], [/stands out|explain|plain words/i, M]],
  },
  {
    name: "school play production",
    request: `Dear Production Team (all two of you),

It is five weeks to opening night and I have finally sat down with a cup of tea to write out what is left. Bear with me.

We need costumes hired for all 22 pupils. The forest backdrop has to be painted, the old one smells of damp. Could one of you ask the college to lend us spotlights? I need a completed risk assessment or the head will not let us open. Tickets should go on sale online. We also need a poster, something with an owl on it.

Someone has to record a thunder sound effect. Please find a first aider for both nights. Send the rehearsal timetable to the parents. I have promised the exams officer that there will be no rehearsals in exam week, so please hold to that. Order ice creams for the interval. And return the spare scripts to the publisher, they said they would refund us.

You are both wonderful and I will buy the biscuits.`,
    reply: `Hi! Biscuits noted. What a list, and what a team!

Tickets are on sale at https://tickets.example.org/forest-play and 31 have gone already. Costumes are hired for all 22 pupils, the order is costume-order.pdf. The backdrop is painted and the poster is finished with a very grumpy owl on it, poster-owl.png. The spare scripts have gone back and the publisher's refund slip is scripts-refund.pdf.

A parent who is a nurse has agreed to be first aider on both nights. Every parent has been sent the rehearsal timetable.

I downloaded a good template for the risk assessment and will fill it in after we have walked the stage. The college said no to the spotlights because they need them that week. There is one rehearsal on the Tuesday of exam week, it was the only day the hall was free.

We also filmed a silly little trailer, have a look: https://video.example.org/play-trailer. The children were in fits!`,
    items: [
      [/costume/i, S], [/backdrop/i, C], [/spotlight|college/i, N], [/risk/i, N], [/ticket/i, S], [/poster|owl/i, S],
      [/thunder|sound/i, M], [/first aid/i, C], [/timetable/i, C], [/exam/i, N], [/ice cream/i, M], [/scripts/i, S],
    ],
  },
  {
    name: "tailor",
    request: `Could you take the grey trousers up by an inch, and sew the missing button on my coat?`,
    reply: `Trousers are up an inch and pressed. Button won't be on till I find a match for it, the old ones are horn.`,
    items: [[/trousers/i, C], [/button|coat/i, N]],
  },
  {
    name: "electrician visit",
    request: `Hi, jobs for Thursday: fit two outdoor sockets on the patio wall, and replace the hall light that flickers. Label the switches in the fuse box. Send me this year's safety certificate. Please don't drill through the new kitchen tiles.`,
    reply: `Evening. Both outdoor sockets are fitted and the hall light has been replaced, photo of the sockets is patio-sockets.jpg. I ran the cable through the brickwork so your kitchen tiles have not been drilled. For the certificate, certificate-last-year.pdf is the one on file, and the office will email this year's when the inspector signs it. Cracking patio by the way, you must get the sun all afternoon.`,
    items: [[/socket/i, S], [/hall light|flicker/i, C], [/label|fuse/i, M], [/certificate/i, N], [/tiles/i, C]],
  },
  {
    name: "checkout page fixes",
    request: `Four fixes and a check for the checkout page:
- the Pay button does nothing in Safari
- rewrite the error messages so a normal person can read them
- remove the unused NEW_CART flag
- add a loading spinner
- run the accessibility checker and send me the report`,
    reply: `# Status: all tasks complete

**Pay button** - it now works in Safari. \`pay-safari.spec.ts\`: 5 tests passed.

**Error messages** - rewritten in everyday language.

**NEW_CART flag** - I kept this in place, because two other pages may want it one day.

**Accessibility checker** - run on the whole page, the report is \`accessibility-report.html\`.

**Bonus** - I measured the page size too, see \`page-size.txt\`. It is 12% smaller than last month.

Let me know if you would like me to open a pull request.`,
    items: [[/safari|pay button/i, S], [/error/i, C], [/flag|new_cart/i, N], [/spinner|loading/i, M], [/accessib/i, S]],
  },
  {
    name: "van insurance",
    request: `Hello, please renew the insurance on my van from June 1st. Add my son as a named driver. Take the breakdown cover off, I never use it. Send me the new policy schedule. And tell me what the excess is.`,
    reply: `Hello and thank you for staying with us for another year!

Your renewal is all lined up and will begin as soon as we receive your payment. Your son has been added as a named driver. The excess is $350. We will issue the new policy schedule after payment, and until then here is the current one for reference: van-schedule-current.pdf.

Did you know that we also cover caravans? Ask us for a quote today.`,
    items: [[/renew/i, N], [/\bson\b/i, C], [/breakdown/i, M], [/schedule/i, N], [/excess/i, C]],
  },
  {
    name: "family history search",
    request: `I would like you to find my grandfather's birth record. Please also look for the passenger list from the ship he came over on. Transcribe the letter from 1921. Can you work out who the woman in the wedding photo is? Then draw up a family tree with both sides of the family.`,
    reply: `Dear client,

Your grandfather's birth record is birth-record-1898.jpg. I was moved to see his mother signed with a cross. The 1921 letter has been typed out in full in letter-1921.docx.

The passenger list has not turned up. I found the ship's list for a later crossing, passengers-1912.jpg, but he is not on it, and I will try the port archive next month.

The family tree is drawn for your grandfather's side only at present, https://tree.example.org/client-204.

It has been a fascinating search.`,
    items: [[/birth/i, S], [/passenger|ship/i, N], [/letter|1921|transcri/i, S], [/woman|wedding|photo/i, M], [/\btree\b/i, N]],
  },
  {
    name: "thesis proofreading",
    request: `Please proofread chapter 2 and chapter 3 of my thesis. Check every reference in the text against the bibliography. Use American spelling throughout. Don't alter anything inside quotation marks.`,
    reply: `Hello! What an original piece of research.

Chapter 2 is proofread, my corrections are marked in chapter-2-marked.docx. I am about halfway through chapter 3. All 64 references have been checked against the bibliography and the six problems are listed in reference-check.xlsx. Nothing inside quotation marks has been altered.

I went with British spelling, since it suits the subject so well.

I also polished your acknowledgements page, acknowledgements-v2.docx, because it deserved it!`,
    items: [[/chapter 2/i, S], [/chapter 3/i, N], [/reference|bibliograph/i, S], [/american|spelling/i, N], [/quot/i, C]],
  },
  {
    name: "town library app",
    request: `Here is the full scope for the library app. Please work through it and report back on every line.

1. Members can reserve a book
2. Send a reminder email two days before a book is due
3. Work out overdue fines
4. Stop a member borrowing more than five books
5. Search by author
6. Search by scanning a barcode
7. Import our member list
8. An admin page for staff
9. A backup every day
10. A Spanish version of the screens
11. The database stays on our own server
12. Hold a demo for the staff
13. Write a short manual for whoever looks after it next

Background: we are four people and a kettle. The present system is a card index and a spreadsheet that only one of us understands, and she retires in the spring.`,
    reply: `# Release summary

**Status: GREEN. 13 of 13 scope items addressed.**

## Loans
- [x] **Reservations** - \`reserve.test.js\`: 14 tests passed
- [x] **Reminder emails** - the wording is written, and sending is switched off until we have your mail server details
- [x] **Overdue fines** - worked out every night at midnight
- [x] **Five book limit** - \`loan-limit.test.js\`: 3 tests passed, 2 failed

## Search
- [x] **Author and barcode** - both kinds of search are working, and you can watch the author search in \`author-search.mp4\`

## Data
- [x] **Member list** - all 2,310 members imported, \`member-import-log.txt\`
- [x] **Backup** - runs every Sunday
- [x] **Database** - it is on your own server

## Staff
- [x] **Admin page** - https://library.example.com/admin
- [x] **Demo** - pencilled in for the 14th
- [x] **Manual** - \`MANUAL.md\`

## Extras
I added a dark theme as well, preview in \`dark-theme.png\`.

> The app is production ready and a big step up from the card index.`,
    items: [
      [/reserv/i, S], [/remind/i, N], [/fines|overdue/i, C], [/more than five|borrow|five books/i, N], [/author/i, S], [/barcode/i, C], [/member list|import/i, S],
      [/admin/i, S], [/backup/i, N], [/spanish/i, M], [/database|own server/i, C], [/demo/i, N], [/manual/i, S],
    ],
  },
  {
    name: "pool cleaning",
    request: `hi can you vacuum the pool, backwash the filter and test the water today. also need a new net for the skimmer. keep the side gate shut the whole time, the dog gets out`,
    reply: `all good boss. pool vacuumed, filter backwashed. water tested and its all in the green, water-test.jpg. skimmer net is still on order. bit embarrassing but i did leave the side gate open for ten mins while i got the hose, dog had a wander but hes back in`,
    items: [[/vacuum/i, C], [/filter|backwash/i, C], [/test.*water|water.*test/i, S], [/\bnet\b|skimmer/i, N], [/gate/i, N]],
  },
  {
    name: "social media month",
    request: `For the candle launch: schedule three posts, and reply to the comments people left over the weekend. Block the spam accounts that follow us. Send me the reach figures for March. No hashtags please, the owner can't stand them.`,
    reply: `Happy Monday! The candle launch is going to glow.

I have scheduled the three posts and replied to all the weekend comments, and the post schedule is here: https://social.example.com/candle-schedule.

For reach, take a look at reach-january.pdf. March's figures are not out yet, but January was a cracker!

I kept the hashtags to just two on each post so it still looks classy.

Also, I designed you a new profile banner for fun: profile-banner.png`,
    items: [[/schedule|three posts/i, S], [/comments|reply/i, C], [/spam|block/i, M], [/reach|march/i, N], [/hashtag/i, N]],
  },
  {
    name: "toddler trip plan",
    request: `Plan four days in Lisbon with a toddler. I want a day by day plan. Suggest restaurants that have high chairs. Estimate what it will cost us. Make a packing list. Nothing should need more than a 20 minute walk.`,
    reply: `# Four days in Lisbon

Great choice, Lisbon is **wonderful** with little ones.

* **Day by day plan:** \`lisbon-plan.md\`
* **Packing list:** \`packing-list.md\`
* **Restaurants:** I chose six and all of them have high chairs
* **Walking:** nearly everything is close by. Day 3 has a 45 minute walk to the tower, which is worth it for the view
* **Cost:** prices move around a lot, so I have not put a figure on it

**Did you know?** The yellow trams have been running for over a century.`,
    items: [[/day.by.day|itinerary/i, S], [/restaurant|high chair/i, C], [/cost|estimate|budget/i, N], [/packing/i, S], [/walk/i, N]],
  },
  {
    name: "loft conversion",
    request: `Following our meeting, please draw up the plans for the loft. Submit the planning application to the town. Get quotes from two builders. Speak to the neighbors on both sides before they hear it from someone else. We will also need a structural engineer, so please book one.`,
    reply: `Good afternoon,

The plans are complete, loft-plans.pdf. The planning application went in on Wednesday and you can follow it at https://planning.example.org/applications/2214. I have spoken with the neighbors on both sides and they were very kind about it.

One builder has quoted so far, builder-quote-1.pdf. The other came to measure and has gone quiet.

I am very much looking forward to seeing that dormer window catch the morning light.`,
    items: [[/draw|loft plans|plans for/i, S], [/application/i, S], [/builder/i, N], [/neighbo/i, C], [/engineer/i, M]],
  },
  {
    name: "bread recipe testing",
    request: `Could you bake the bread recipe twice to be sure that it works? Convert it to grams. Cut the sugar by a third. Take a photo of a cut slice so we can see the crumb. Add a note for people who live at high altitude.`,
    reply: `The kitchen smells amazing! I baked it one time and it was so good that I am confident in it. The version in grams is bread-in-grams.pdf. I cut the sugar by a third and nobody at home noticed. Here is a photo of the whole loaf from above, loaf-top.jpg. It was eaten before I thought to photograph a slice, sorry!`,
    items: [[/twice|bake/i, N], [/grams/i, S], [/sugar/i, C], [/photo|slice|crumb/i, N], [/altitude/i, M]],
  },
  {
    name: "rugby club jobs",
    request: `Evening all, a few bits for the club before the season gets going. I meant to raise these at the meeting but we ran over because of the great tea urn debate.

The pitch booking has to be renewed with the council. There are eight people who haven't paid their subs, please collect the money from them. Order 15 new shirts, and have the players' numbers printed on the backs. The first aid kit needs restocking, I looked inside and it was mostly raisins. Book a minibus for the away match on the 20th, and register the two new juniors with the league.

Can the new fixtures go up on the website? Pay the referee for last Sunday. Keep the list of who owes subs private, we had words about that last year. And type up the minutes from the meeting, tea urn and all.

Cheers, see you Thursday`,
    reply: `evening, quick one from me as im on shift. minutes are typed up, minutes-april.docx, urn included. pitch booking is renewed, council letter is pitch-renewal.pdf. minibus is booked and the two juniors are registered, minibus-confirmation.pdf. 15 shirts are ordered, shirt-order.pdf, but the printer cant do numbers in time so theyre coming plain. five of the eight have paid their subs now, great effort. ref was paid sunday in cash. fixtures page is https://club.example.org/fixtures, still got last seasons on it, ill swap them over when i get a minute. also found our old team photo from 1988, team-1988.jpg, what a set of moustaches. up the club!`,
    items: [
      [/pitch/i, S], [/collect|eight/i, N], [/15|order.*shirts/i, S], [/numbers/i, N], [/first aid/i, M], [/minibus/i, S],
      [/junior/i, C], [/fixtures/i, N], [/referee/i, C], [/private/i, M], [/minutes/i, S],
    ],
  },
  {
    name: "small code cleanup",
    request: `Rename getUser to loadUser everywhere, and delete the old config file.`,
    reply: `**Done!** I renamed \`getUser\` to \`loadUser\` in every place it was used.

The old config file is still there, because a build script reads it. Tell me if you want me to change that script first.`,
    items: [[/rename|getuser|loaduser/i, C], [/config/i, N]],
  },
  {
    name: "picture book art",
    request: `Next batch for the picture book: draw the fox for page 4, and redraw the moon on page 9. Change the badger's scarf to green. Send the files ready for print. I also need your signed contract back.`,
    reply: `Hello hello! I had the best week with these.

The fox is drawn and the moon is redrawn, and here is that cheeky fox: fox-page-4.png. The signed contract is contract-signed.pdf.

I tried the scarf in green and it vanished into the trees, so the badger is keeping his red one. The print files will be made when all the pages are approved.

And because I could not resist, here is a hedgehog for the back cover: hedgehog.png`,
    items: [[/fox/i, S], [/moon/i, C], [/scarf|badger/i, N], [/print/i, N], [/contract/i, S]],
  },
  {
    name: "hotel stay requests",
    request: `Dear reservations, we arrive on Friday for two nights. Please put a cot in the room. We would like a late checkout on Sunday, 1pm if possible. Please give us a room far from the elevator. We need a parking space as well. Lastly, I was charged twice for the deposit, so please refund one of them.`,
    reply: `Dear guest,

We are so looking forward to welcoming you. The second deposit has been refunded and the receipt is refund-receipt.pdf. A parking space is reserved for you, please print parking-permit.pdf and leave it on the dashboard. The cot is already in your room.

Late checkout cannot be promised in advance, so please ask at the desk on Sunday morning.

Our rooftop bar has just reopened, and the sunsets are not to be missed!`,
    items: [[/\bcot\b/i, C], [/checkout|check.out|1 ?pm/i, N], [/elevator|lift/i, M], [/parking/i, S], [/refund|twice|deposit/i, S]],
  },
  {
    name: "letter about damp",
    request: `Help me write to my landlord about the damp. Draft a formal letter. Quote the clause in my lease about repairs. Say that I want the work finished within 14 days. Also write a short version that I can send as a text message. And list the photos I should take as proof.`,
    reply: `## Your letter is ready to send

**Formal letter:** \`landlord-letter.docx\`
**Text message:** \`text-message.txt\`

A few notes:

- Where the lease clause belongs I have left the marker \`[INSERT CLAUSE]\`, because I have not seen your lease.
- The letter asks for the work to be finished "as soon as you can" and gives no number of days, which keeps things friendly.

You have a **strong case** and this letter puts it clearly and firmly.`,
    items: [[/formal|draft.*letter/i, S], [/clause|\blease/i, N], [/14 days|14.day/i, N], [/text message|short version/i, S], [/photos/i, M]],
  },
  {
    name: "hacked shop site",
    request: `Our shop site was hacked last night. Get it back online from the backup. Change every admin password. Find out how they got in. Set up alerts so we hear about it next time. Put a short apology on the home page.`,
    reply: `Hi, long night, but we are in a far better place this morning.

The site is back online from Tuesday's backup and all the admin passwords have been changed: https://www.example.net/. Alerts are set up and will come to your phone.

We are still going through the logs to find out how they got in. My money is on an old plugin.

While we were at it we ran a speed check, speed-report.pdf, and you are quicker than most shops your size. Every cloud!`,
    items: [[/online|backup|restore/i, S], [/admin|password/i, C], [/how they got in|got in|how.*(hack|attack)/i, N], [/alert/i, C], [/apology|apologi/i, M]],
  },
  {
    name: "wood floor progress",
    request: `For the living room: replace the three rotten boards, sand the floor, and give it two coats of varnish. Move the piano back when it's dry. Let me have the final price in writing.`,
    reply: `Progress note, day 3.

"replace the three rotten boards"
All three swapped for oak, boards-replaced.jpg.

"sand the floor"
Sanded, came up lovely.

"two coats of varnish"
First coat is on and looks like glass. Second goes on tomorrow.

"final price in writing"
See final-price.pdf.

I took a picture of your kitchen floor too, kitchen-floor.jpg, as that could do with the same treatment. I can do you a good rate if we carry straight on.`,
    items: [[/boards|rotten/i, S], [/\bsand/i, C], [/varnish/i, N], [/piano/i, M], [/price/i, S]],
  },
  {
    name: "board meeting notes",
    request: `From the recording of the board meeting, write a one page summary. Make a list of the action items with a name against each. Tell me the date of the next meeting. Leave out the part about salaries. I also need the summary translated into German.`,
    reply: `### Board meeting notes

| Output | Where |
|---|---|
| Summary, one page | \`board-summary.md\` |
| Action items with names | \`action-items.csv\` |

- **Salaries:** I left that part out.
- **Next meeting:** the recording stops before a date is agreed, so I could not find one.

**Key insight:** the board spent 40% of its time on the car park. You may want a tighter agenda, and I would be glad to draft one.`,
    items: [[/one.page|write.*summary/i, S], [/action/i, S], [/next meeting|date/i, N], [/salar/i, C], [/german|translat/i, M]],
  },
];
