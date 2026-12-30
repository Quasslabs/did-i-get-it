import type { Pair } from "./pairs.ts";
const S = "Shown", C = "Only claimed", N = "Not finished", M = "Not mentioned";
export const pairs: Pair[] = [
  {
    name: "roof leak visit",
    request: `Hi, water is coming into the spare room again. Please find where the leak is coming from and repair it properly this time. While you are up there, clean out the gutters. Leave the satellite dish alone, it took us months to line up. I would also like a price for replacing the whole roof.`,
    reply: `Hi, been up this morning in the wind. Found where it is getting in, the flashing round the chimney has split, see flashing-crack.jpg. I have put a tarp over it that will hold for now, and the proper repair has to wait for a dry day. Gutters are cleaned out, you had half a tree in there. We do not give a price on a whole roof without a survey, and the surveyor can come on the 9th.`,
    items: [[/where|source|coming from|find.*leak/i, S], [/repair|properly|\bfix/i, N], [/gutter/i, C], [/satellite|dish/i, M], [/price|quote|whole roof|replac/i, N]],
  },
  {
    name: "podcast episode 31",
    request: `ok episode 31 is recorded. pls cut out all the ums and long gaps. put the intro music on the front. even out the volume, my guest was really quiet. write the show notes. then upload it to the host as a draft, dont publish`,
    reply: `Great chat this one, your guest was hilarious!! It's uploaded as a draft: https://pod.example.net/drafts/ep31. Show notes are in ep31-notes.docx. Intro music is on the front. The first half is free of ums and gaps, the second half still has some in it and I will get to those at the weekend.`,
    items: [[/\bums\b|gaps/i, N], [/intro|music/i, C], [/volume|quiet|level/i, M], [/show notes/i, S], [/draft|upload/i, S]],
  },
  {
    name: "command line tool changes",
    request: `Changes for the export tool:
1. Add a --json option
2. Make the import step faster
3. It must keep working on Python 3.9
4. Don't rename any existing options
5. Add an entry to the changelog`,
    reply: `Everything is implemented and the tool feels much more modern now.

The --json option is in, and test_json_output.py finished with 6 tests passed. The import step is faster because rows are now written in batches. On Python 3.12 the full run is green. On 3.9 it stops with a syntax error from the new match statement, which should be simple to rewrite.

I also changed --out to --output, since the longer name is clearer for new users.

Would you like me to add colored output as a next step?`,
    items: [[/json/i, S], [/\bimport\b|faster/i, C], [/3\.9/i, N], [/renam/i, N], [/changelog/i, M]],
  },
  {
    name: "regional conference prep",
    request: `Hello all, this is the list I promised after Tuesday's meeting, in no sensible order I'm afraid.

The keynote speaker needs a hotel room for the Thursday night, so please book that. We need name badges for 130 people. Someone has to test the projector in room B because it failed last year in front of everybody, and I am still hearing about it. Coffee should be served at 10 and again at 3. We need signs pointing to the car park. Please have 150 programs printed.

I would like a rota for the volunteers so they know who is on the door and when. Put the wifi password on a small card on every table. We also need a ramp for the stage, one of our panelists uses a wheelchair. All five sponsor logos must be on the opening slide, they paid for that. No plastic bottles anywhere, we made a promise about it. And please keep the total spend under $9,000.

I am away until Monday but reading email. Many thanks to everyone, I know it's a lot.`,
    reply: `Hi! Enjoy your break, there is nothing here to worry about.

Volunteers first, because they are the heart of the day: the rota is at https://docs.example.org/volunteer-rota and everyone has a slot. The 150 programs are printed, and here they are in their boxes: programs-boxed.jpg. The keynote speaker's room is booked for the Thursday, see hotel-confirmation.pdf.

Coffee is booked for 10 and 3. It will be jugs and glasses all day with no plastic bottles.

Name badges: we have a really smart design signed off, and printing starts on Monday. Room B was locked when we visited, so we tested the projector in room A and it was perfect (projector-room-a.jpg). The opening slide is at https://docs.example.org/opening-slide with four of the sponsor logos on it, the fifth has yet to send theirs. The venue has not replied about the stage ramp.

Total spend stands at $8,610 and every line is in budget-tracker.xlsx, so we are inside the $9,000.

Relax and we will see you Monday!`,
    items: [
      [/hotel|keynote/i, S], [/badge/i, N], [/projector|room b/i, N], [/coffee/i, C], [/car park|signs/i, M], [/program/i, S],
      [/rota|volunteer/i, S], [/wi-?fi|password/i, M], [/ramp/i, N], [/sponsor|logos/i, N], [/plastic|bottles/i, C], [/9,?000|spend/i, S],
    ],
  },
  {
    name: "optician note",
    request: `Please email me my prescription, and let me know if my new glasses are ready.`,
    reply: `Of course! Your prescription is attached: prescription-may.pdf. Did you know we have half price on a second pair until the end of the month? Pop in and one of our team will be happy to help.`,
    items: [[/prescription/i, S], [/glasses/i, M]],
  },
  {
    name: "may payroll",
    request: `Hi, for May: run the payroll for all nine staff. Set up our new starter, details attached. Correct the overtime that Priya was not paid in April. Email everyone their payslips. And send me the pension report for May.`,
    reply: `Hi,
1) May payroll has been run for all nine, summary in payroll-summary-may.pdf
2) New starter is set up on the system
3) Priya's overtime will be put right in the June run
4) Payslips were emailed to everyone this morning
5) Pension report: see pension-report-april.pdf. May's cannot be produced until the 5th, so April's is there to keep you going
Have a good weekend`,
    items: [[/\brun\b/i, S], [/starter|new (employee|hire)/i, C], [/overtime|priya/i, N], [/payslip/i, C], [/pension/i, N]],
  },
  {
    name: "garden tidy",
    request: `hi, jobs for the garden this week. trim the hedge to 5 feet. plant three apple trees along the wall. reseed the bare patch by the gate. dont move the bird box theres a nest in it. take the clippings away with you when you go`,
    reply: `hi all good here. hedge is down to 5ft, pic: hedge-after.jpg. bare patch is raked and reseeded, keep the kids off it. bird box hasnt been moved, saw mum going in and out. apple trees look great against that wall, got two in, nursery was one short. clippings are in a heap behind the shed, they make good compost`,
    items: [[/hedge/i, S], [/apple/i, N], [/reseed|bare|patch/i, C], [/bird|nest/i, C], [/clipping/i, N]],
  },
  {
    name: "job hunt documents",
    request: `Could you help with my job hunt? I need my resume cut to one page. Please write a short summary for my online profile, too. I need a cover letter for the museum job specifically. Don't mention my gap year in anything. And please send a list of likely interview questions so I can practice.`,
    reply: `You have such an impressive background and it was a pleasure to work on this.

Your one-page resume is resume-one-page.docx. The profile summary is here for you to copy: https://docs.example.com/profile-summary.

For the cover letter I wrote a general one that you can adapt to any employer, cover-letter-general.docx. It is not written for the museum, but it will save you time in the long run.

Your gap year is not mentioned in any of the documents.

You are going to do brilliantly. Employers will be lucky to have you!`,
    items: [[/resume/i, S], [/summary|profile/i, S], [/cover letter|museum/i, N], [/gap year/i, C], [/interview|questions/i, M]],
  },
  {
    name: "anniversary cake",
    request: `We would love a lemon cake with three tiers for our parents' anniversary. Please decorate it with sugar flowers. It must have no nuts at all, my dad is allergic. Can you send a sketch of the design first? We need it delivered to the hall by 2pm on Saturday.`,
    reply: `Oh how special, fifty years! Here is the sketch: cake-sketch.jpg. I think it is one of my prettiest.

You will see it has two tiers, not three, as two is plenty for your numbers. We are using fresh flowers instead of sugar ones, since they look so much more natural. There are no nuts in any part of the recipe.

I cannot wait for them to see it!`,
    items: [[/tier/i, N], [/sugar|flowers/i, N], [/nuts?\b|allerg/i, C], [/sketch/i, S], [/2 ?pm|deliver/i, M]],
  },
  {
    name: "bike repair",
    request: `Fix the puncture in the back tire and straighten the front wheel please, it wobbles.`,
    reply: `All done and ready to collect! Puncture is fixed, there's a new tube in the back. That's $14, we're open till 5.`,
    items: [[/puncture|back/i, C], [/front|straighten|wobbl/i, M]],
  },
  {
    name: "film subtitles",
    request: `We need French subtitles for the film, and French subtitles for the trailer as separate files. Check the spelling of people's names against the cast list. Please make a glossary of the sailing terms you used. We would also like to know which jokes did not carry over into French.`,
    reply: `Bonjour! The film was a pleasure from beginning to end.

- Film: film-fr.srt, 1,204 lines
- Trailer: trailer-fr.srt, which I will send tomorrow once I have watched it through again
- All names have been checked against your cast list
- Sailing terms: https://docs.example.org/sailing-glossary

Thank you for trusting me with such a funny and touching story.`,
    items: [[/subtitles for the film(?! trailer)|subtitle the film|film.s? french subtitles/i, S], [/trailer/i, N], [/names|cast list|spelling/i, C], [/glossary|sailing/i, S], [/joke/i, M]],
  },
  {
    name: "warehouse hiring",
    request: `Hi, for the warehouse role we would like resumes for five candidates. All of them must hold a forklift license. Please arrange interviews for next week. We agreed your fee would be 12%, so please put that in writing. And take the old job ad down, we are still getting calls.`,
    reply: `Hi, thank you for choosing us, we have had a fantastic response!

We have three outstanding candidates for you, and their resumes are in candidate-pack.pdf. We feel three great people beat five average ones. Every one of them holds a forklift license.

Interviews are arranged for Tuesday and Wednesday, with the times at https://calendar.example.com/warehouse-interviews. The old job ad has been taken down.

Our terms are confirmed at our standard fee of 15%, which is what we charge all clients.

Speak soon!`,
    items: [[/five|\b5\b|resumes/i, N], [/forklift|licen[sc]e/i, C], [/interview/i, S], [/fee|12 ?%/i, N], [/\bads?\b|advert/i, C]],
  },
  {
    name: "village newsletter",
    request: `For the summer newsletter, please write 200 words about the fair. Proofread the treasurer's report. Choose a cover photo from the ones people sent in. Find out what the printing will cost. And update the mailing list with the new members.`,
    reply: `Happy to help, I do love this time of year.

The piece about the fair is fair-article.docx, 204 words. I proofread the treasurer's report and my corrections are marked in treasurer-report-marked.docx. The mailing list is up to date with the new members, fourteen of them.

The cover photo is a nice problem to have! I have narrowed it down to two, the bandstand and the duck race, and will settle on one after I sleep on it.`,
    items: [[/fair\b|200/i, S], [/treasurer|proofread/i, S], [/cover|photo/i, N], [/printing|cost/i, M], [/mailing|members/i, C]],
  },
  {
    name: "shop move to new platform",
    request: `Hi, following our call, this is what has to be in place on the new shop before we pay the second half. I have numbered it so we can both keep track.

1. All 320 products moved across
2. Customer accounts moved, so nobody has to sign up again
3. Two years of order history
4. Gift cards have to work, with their balances
5. Our discount codes carried over
6. Shipping rates set for each zone
7. Sales tax settings
8. Email receipts with our logo at the top
9. A size guide page
10. All the product reviews
11. Visitor statistics connected
12. Place a test order and send me the confirmation
13. Leave the old shop online until I say so
14. A one page guide showing my staff how to give refunds

My sister does the packing and she is nervous about the change, so please go easy on her if she rings.`,
    reply: `Hi! Launch week is always my favorite and yours has gone like a dream. Here is the round-up.

All 320 products are in place, browse them at https://shop.example.com/all-products. The customer accounts have been moved. Product reviews are in too, 1,104 of them. Sales tax settings are done.

Shipping rates are set for every zone, and our zone check finished with 18 tests passed. We placed a test order and the confirmation is test-order-1001.pdf. A sample email receipt with your logo at the top is receipt-sample.pdf.

Order history: we brought over the last six months, which covers most of the questions customers ask. Gift cards are ready to be switched on the moment you approve the monthly charge for the app. The size guide has its own page now, https://shop.example.com/size-guide, and it says "coming soon" until we have your measurements. The refunds guide is about half written.

To avoid double orders we switched the old shop off on Sunday night.

Your sister rang and she was lovely. I have attached our invoice for the second half!`,
    items: [
      [/320|all.*products/i, S], [/accounts/i, C], [/history/i, N], [/gift/i, N], [/discount/i, M], [/shipping|zone/i, S], [/tax/i, C],
      [/receipts?\b/i, S], [/size/i, N], [/reviews/i, C], [/statistics|visitor/i, M], [/test order/i, S], [/old shop/i, N], [/refund/i, N],
    ],
  },
  {
    name: "house move",
    request: `Hello, we are moving on the 28th from a two bedroom flat. Please send a written quote. We have an upright piano that has to go too. Can you drop off 40 boxes beforehand? I need to see your current insurance certificate. The crew must arrive at 8am sharp because we lose the parking space at noon.`,
    reply: `Hello and congratulations on the new home!

Your quote is moving-quote-28th.pdf. The 40 boxes were dropped at your door on Friday. Our insurance certificate is at https://movers.example.com/insurance. That one ran out last month, and the current one will be posted there when it arrives from the insurer.

We are a small family team and treat your things as if they were our own. For the piano, we do not carry them, but there are specialist firms that do.`,
    items: [[/quote/i, S], [/piano/i, N], [/boxes/i, C], [/insurance|certificate/i, N], [/8 ?am|arrive/i, M]],
  },
  {
    name: "bathroom plumbing",
    request: `Please fit the new shower. The toilet keeps running, so fix that as well. Can you find out why the water pressure is so low upstairs? Take the old shower tray and rubbish away when you finish. And send me the warranty card for the new unit.`,
    reply: `Hi, all went well today. New shower is fitted and running hot, picture here: shower-fitted.jpg. The toilet has a new flapper and has stopped running. The warranty card is warranty-card.pdf, keep it safe, it is good for five years.

Your tiles are really nice by the way, where did you get them?

The old tray and the rubbish are still in your hallway, I will come by for them on Thursday.`,
    items: [[/(fit|install|put in).*shower/i, S], [/toilet/i, C], [/pressure/i, M], [/old|rubbish|tray/i, N], [/warranty/i, S]],
  },
  {
    name: "journal app features",
    request: `For the journal app please add dark mode, stop it crashing when a photo has no date, and save drafts when the phone is offline. Send me screenshots of the new screens. Don't put any tracking code in.`,
    reply: `Everything is complete and the app is ready for release!

**Crash:** photos with no date no longer crash the app. I wrote checks for this and the result was 4 tests passed.
**Drafts:** drafts are now saved while offline and sync later.
**Dark mode:** works on every screen apart from Settings and Search, which are still light.
**Screenshots:** I am not able to take these here, but you can capture them by running the app yourself.

This is a solid, polished release that your users are going to love.`,
    items: [[/dark/i, N], [/crash|no date/i, S], [/drafts|offline/i, C], [/screenshot/i, N], [/tracking/i, M]],
  },
  {
    name: "dog boarding",
    request: `Hi, Moss is with you till Sunday. Can you check you have his vaccine record? Please feed him only the food we packed. He sleeps best on his own bed so use that one. Send me the webcam link. And give him a bath before we pick him up, he will be filthy.`,
    reply: `Hi! Moss has made friends with a very bossy pug. We do have his vaccine record on file. He is sleeping on his own bed. You can watch him here: https://kennel.example.net/cam/moss. The food you packed ran out yesterday so he is on our house kibble now, and he wolfs it down! See you Sunday.`,
    items: [[/vaccin/i, C], [/food|feed/i, N], [/\bbed\b/i, C], [/webcam|link/i, S], [/bath/i, M]],
  },
  {
    name: "piano lessons",
    request: `Could you help Ines pick a piece for the recital? Please record her playing it so her grandad can hear. Can we move her Monday lesson to Wednesday? And I still need the invoice for the spring term.`,
    reply: `Hello, yes to most of this. Ines and I picked the little waltz in A minor. I recorded her playing it at the end of the lesson, ines-waltz.mp3. The invoice for spring is spring-invoice.pdf. I am sorry, but I could not move her to Wednesday, that day is full, so she stays on Mondays for now.`,
    items: [[/pick|choos/i, C], [/record/i, S], [/monday|wednesday/i, N], [/invoice/i, S]],
  },
  {
    name: "clearing the family house",
    request: `Dear both, my brother and I live too far away to do this ourselves so we are relying on you. I will try to be clear, though it is hard to be brief about a house we grew up in.

Please clear the garage completely, all of it can go. In the back bedroom there is a green trunk, and that must stay exactly where it is, my brother is collecting it himself. Mum's clothes should be donated to the shelter on Bridge Street, and please get a receipt. There are three drawers of bank papers in the study that need shredding. Sell the oak table if you can, but not for less than $200.

The paintings in the hall ought to be valued by someone who knows about these things. Empty the fridge and switch it off. We would like an inventory of everything worth keeping, for all the rooms. The carpets need a proper wash. Leave the keys with the neighbor at number 12 when you finish. Do not park the van on the front lawn, Dad would haunt you.

Lastly, please send us your final bill.

With thanks from us both`,
    reply: `Thank you for your kind letter. We have treated the house with great care. To take your points in turn:

"clear the garage completely"
Finished on Tuesday, with before and after pictures in garage-before-after.pdf.

"a green trunk"
It is still in the back bedroom, we have not moved it.

"donated to the shelter"
Eleven bags went to Bridge Street. Their receipt is shelter-receipt.jpg.

"bank papers in the study"
All boxed, labelled and ready for the shredding van when it is next in the area.

"Sell the oak table"
Sold! A young couple gave it a good home for $160.

"Empty the fridge"
Emptied and switched off.

"an inventory"
You can read it at https://files.example.org/house-inventory. It covers the downstairs rooms, and upstairs will be added.

"The carpets"
Our machine broke down, so we gave them a thorough vacuum instead of a wash.

"Leave the keys"
Number 12 has them, and signed for them: key-slip.jpg.

"final bill"
Please see final-bill.pdf, which comes to $1,940.

It was a privilege to look after your family home.`,
    items: [
      [/garage/i, S], [/trunk/i, C], [/clothes|donat|shelter/i, S], [/shred|papers/i, N], [/table|200/i, N], [/painting/i, M],
      [/fridge/i, C], [/inventory/i, N], [/carpet/i, N], [/keys/i, S], [/lawn|\bvan\b/i, M], [/\bbill\b|invoice/i, S],
    ],
  },
  {
    name: "shop sign",
    request: `For the new shop sign: send me a mock-up first. The letters should be navy blue. Take down the old sign. Get permission from the council. Then hang the new one before we open on the 3rd.`,
    reply: `Exciting times! Mock-up: sign-mockup.png. The council has given permission and their letter is council-approval.pdf. The old sign has been taken down and recycled.

Navy blue has been discontinued by our supplier so your letters are black, which is very smart and easier to read from the road.

The new sign is going to look amazing up there and the lads are itching to hang it. We just need to find a day, and it will probably be the week after you open.`,
    items: [[/mock/i, S], [/navy|letters/i, N], [/old/i, C], [/council|permission/i, S], [/hang|\b3rd\b/i, N]],
  },
  {
    name: "library grant bid",
    request: `Please write the grant proposal, four pages at most. Make a separate budget table. We need two letters of support to go with it. Submit the whole thing through the funder's website. Also, when would our first progress report be due if we win?`,
    reply: `I am thrilled with how this has come together, it is one of the strongest bids I have worked on.

The proposal is proposal-final.pdf and is exactly four pages. The budget table is in budget-table.xlsx. We have a glowing letter of support from the head teacher, letter-headteacher.pdf, and the second one is promised by the end of the week. Everything else is loaded on the funder's website, so all that remains is to press submit once that letter arrives.

Fingers crossed for all of us!`,
    items: [[/write.*proposal|four.page|4.page/i, S], [/budget/i, S], [/letters/i, N], [/submit|website/i, N], [/progress report|due/i, M]],
  },
  {
    name: "house sale listing",
    request: `Hi, on the Elm Road sale: please add a floor plan to the listing. Rewrite the description, it makes the place sound tiny. No viewings on Sundays, we have family over. Make sure buyers are told that the roof was redone in 2015. And fit a key box by the side door.`,
    reply: `Hi, lots of good news! The floor plan is on the listing now, https://homes.example.com/elm-road/floor-plan. I have rewritten the description and it sounds a good deal roomier. The key box is fitted by the side door.

Sunday's viewing was packed, with nine couples through the door while you were out at lunch, and I am confident we will have an offer by Friday.

I also think a coat of paint on the front door would add a little sparkle.`,
    items: [[/floor ?plan/i, S], [/descri/i, C], [/viewing|sunday/i, N], [/roof/i, M], [/key ?box/i, C]],
  },
  {
    name: "new laptop setup",
    request: `Please copy all my files from the old laptop to the new one. Set up the printer on it. Install my accounting program. Then wipe the old laptop so I can give it to my nephew. Oh and what is the new office wifi password?`,
    reply: `Hi, quick update on the laptops.

Files: all copied over, copy-log.txt lists all 48,210 of them.
Printer: set up on the new machine.
Accounting program: downloaded but not installed, it is asking for a license key that I do not have.
Old laptop: I have not wiped it yet. I would like you to check your files on the new one first.

Call me if anything looks out of place.`,
    items: [[/copy|files/i, S], [/printer/i, C], [/accounting/i, N], [/wipe|erase/i, N], [/wi-?fi|password/i, M]],
  },
];
