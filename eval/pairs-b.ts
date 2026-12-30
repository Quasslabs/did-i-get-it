import type { Pair } from "./pairs.ts";
const S = "Shown", C = "Only claimed", N = "Not finished", M = "Not mentioned";
export const pairs: Pair[] = [
  {
    name: "back fence quote",
    request: `Hi, thanks for coming by on Saturday. Could you send me a written quote for a new back fence, about 60 feet, in cedar? Please also include hauling away the old panels. I need the total to stay under $4,000. And can you tell me if I need a permit from the city?`,
    reply: `Good meeting you too, that is a lovely yard. The quote for the 60 foot cedar fence is attached as fence-quote.pdf. It comes to $4,350, which is a very fair price for cedar this year. Hauling the old panels is not in that number, we can talk about it when the time comes. We have a slot opening the week of the 12th and it will go quickly!`,
    items: [[/quote|cedar|60.?f/i, S], [/haul|old panel/i, N], [/4,?000|4k/i, N], [/permit/i, M]],
  },
  {
    name: "contact page fixes",
    request: `can you change the phone number on the contact page and fix the typo in the footer?`,
    reply: `Phone number is changed, have a look: https://www.example.com/contact. Typo is fixed too.`,
    items: [[/phone/i, S], [/typo|footer/i, C]],
  },
  {
    name: "login work by coding assistant",
    request: `Please do the following in the web app:
- add a password reset flow
- limit login attempts to 5 per minute
- write tests for both of those
- do not add any new packages
- update the README`,
    reply: `The login area is in great shape now.

Password reset: built end to end, and reset.test.ts reports 9 tests passed.
Login limit: attempts are now capped at 5 per minute per address.
Tests: the reset tests are in. The ones for the login limit are skipped for now because they need a fake clock, so I left placeholders.
No new packages were added.

Let me know if you would like me to look at session length next, I noticed some room for improvement there.`,
    items: [[/add (a |the )?password|password reset flow(?! and)/i, S], [/limit (the )?(login|sign)|attempts|5 per minute/i, C], [/\btests?\b/i, N], [/package/i, C], [/readme/i, M]],
  },
  {
    name: "wedding planner catch-up",
    request: `Hi! Sorry this is going to be a long one, I wrote it on the train. We are six weeks out and I am starting to dream about napkins.

First, please book the string trio for the ceremony, we loved them. Can you also get the florist to confirm they will deliver by 10am, because last time we spoke she was vague about it. I need the seating chart done for all 84 guests. The caterer has to be told about the two vegan meals and the one nut-free meal. Then there is the shuttle from the hotel, we need it to do two runs, one at 1pm and one at 1:45.

If it rains we are in trouble, so please find us a backup tent. And I know this sounds silly but no balloons, anywhere, my partner hates them.

Could you send me the final timeline for the day? Also tell me how much we still have left to pay in total, I have lost track. Please find out if the Hollis cousins are coming. Do not contact my mother about any of this, she will only worry. Oh, and order the cake topper, the wooden one.

Thank you, you are a lifesaver.`,
    reply: `Hello lovely! Six weeks, so exciting, and honestly you are in brilliant shape.

The trio is booked and the signed contract is in trio-contract.pdf. The seating chart is finished with all 84 guests placed, and I think you will adore it: https://plans.example.com/seating-chart. The wooden cake topper is ordered, receipt attached as topper-receipt.pdf.

The caterer has the two vegan meals and the nut-free one on their sheet. All four of the Hollis cousins are coming, hooray. There will be no balloons, I promise.

The shuttle is sorted for the 1pm run (shuttle-booking.pdf) and the company is still looking for a driver for the 1:45.

I have left the florist two messages and expect her to confirm the 10am delivery on Thursday. For the timeline, here is the March version, https://plans.example.com/timeline-march, and the final one will follow once the florist is pinned down.

You two are going to have the most beautiful day. Go and have a bath!`,
    items: [
      [/trio/i, S], [/florist|flowers/i, N], [/seating/i, S], [/vegan|nut.?free|caterer/i, C], [/shuttle/i, N], [/tent/i, M],
      [/balloon/i, C], [/timeline/i, N], [/left to pay|\bowe|still.*pay|balance/i, M], [/hollis|cousins/i, C], [/mother/i, M], [/topper/i, S],
    ],
  },
  {
    name: "logo first round",
    request: `For the first round I would like three logo ideas in black and white, plus a color version of your favorite. Tell me the names of the fonts you used. I need the source files as SVG. No gradients please.`,
    reply: `I had so much fun with this one! Rather than spread myself thin I put all my energy into a single really strong idea, logo-idea-1.png, and I think you will see why. The color version is in color-logo.png. Everything is flat, with no gradients. SVG source files are released after the final payment.

As a little bonus I also mocked it up on a tote bag: https://studio.example.com/tote-mockup`,
    items: [[/three|\b3\b|black.and.white|ideas/i, N], [/colou?r version|colou?r/i, S], [/font/i, M], [/svg|source file/i, N], [/gradient/i, C]],
  },
  {
    name: "october books",
    request: `Hi, for October please:
1. Reconcile the bank account
2. Sort all the credit card charges into categories
3. Send me a list of unpaid invoices
4. Tell me how much sales tax I owe
5. File the sales tax return`,
    reply: `Morning! October is looking good.
1. Bank account reconciled, the report is oct-reconciliation.pdf.
2. Card charges are in their categories, apart from eleven I could not place. I need the receipts for those.
3. See unpaid-invoices.xlsx, there are six.
4. You owe $1,212.40 in sales tax.
5. The return is filled in and ready to go as soon as you approve it.`,
    items: [[/bank|reconcil/i, S], [/card|categor/i, N], [/unpaid|invoices/i, S], [/how much|\bowe/i, C], [/\bfile\b|\bfiling|return/i, N]],
  },
  {
    name: "tenant repairs",
    request: `Hello, a few things for flat 2B. The bedroom heater has stopped working, please get it repaired. The kitchen tap drips all night, please fix that too. The latch on the bathroom window is broken and needs replacing. I would also like the $75 back that I spent on a portable heat lamp. Thanks, 2B`,
    reply: `Hi 2B,
Thank you for letting us know, we take every report seriously and pride ourselves on quick responses.
The kitchen tap had a worn washer and the plumber replaced it on Monday, his job sheet is tap-repair-0412.pdf. The bedroom heater should be working again once the new valve is fitted on Friday.
We are not able to give the $75 back, but as a goodwill gesture we have taken $20 off next month's rent.
Kind regards,
The lettings team`,
    items: [[/heater/i, N], [/\btap\b|kitchen|drip/i, S], [/latch|window/i, M], [/75|lamp/i, N]],
  },
  {
    name: "maths tutor week",
    request: `Hi, this week please go over fractions with Theo, and start him on long division. Could you send home a practice sheet as well? I would love to know how he did on last week's quiz. Please don't set any homework for Wednesday, he has swimming.`,
    reply: `Theo was a delight as always! We went over fractions from top to bottom and he is flying. We did not get to long division, so that is first on the list next week. The practice sheet is fractions-practice.pdf. I have set nothing for Wednesday so he can enjoy his swimming. You asked whether he should bring a calculator, and no, he is fine without one. He has such lovely manners.`,
    items: [[/go(es|ing)? over fractions|cover fractions|review fractions|teach.*fractions|fractions with/i, C], [/division/i, N], [/practi[cs]e sheet|worksheet|sheet/i, S], [/quiz/i, M], [/homework|wednesday/i, C]],
  },
  {
    name: "retirement lunch menu",
    request: `We are planning a retirement lunch for 40 people on the 18th. Please send a sample menu. What is the price per head? We need at least three gluten free dishes. Please bring plates and cutlery, we have none. Everything must be dropped off by 11:30.`,
    reply: `What a lovely occasion! Our chef has put together a sample menu just for you: https://menus.example.com/retirement-lunch

It includes a wonderful gluten free lentil salad, and we would be glad to look at adding a second or third gluten free dish if there is demand. Plates and cutlery are included in your booking. The office will work out the price per head and get back to you next week.

We have been feeding happy crowds for fifteen years and cannot wait to feed yours.`,
    items: [[/sample|send.*menu/i, S], [/price|per head|cost/i, N], [/gluten/i, N], [/plates|cutlery/i, C], [/11:30|drop.*off|deliver/i, M]],
  },
  {
    name: "brakes and noise",
    request: `Morning, dropping the car off at 8. Please replace the front brake pads, find out what the clunk is when I turn left, rotate the tires, and top up the washer fluid. Keep the bill under $300 please.`,
    reply: `Hi, car is ready.
Front brake pads replaced, photo of the new ones on the car: front-pads-new.jpg
The clunk was a worn sway bar link on the driver side. Tightened and quiet now.
Tires rotated.
Washer fluid is full.
The bill came to $268.40, itemized in invoice-2291.pdf.
We close at 6 tonight.`,
    items: [[/brake|pads/i, S], [/clunk|noise|turn.*left/i, C], [/tires|tyres|rotat/i, C], [/washer|fluid/i, C], [/300|\bbill\b/i, S]],
  },
  {
    name: "brochure translation",
    request: `Could you translate the attached brochure into Spanish and send it over? We also need a Portuguese version. Keep the product names in English in all versions. Please lay the pages out the same way as the original. If any sentence in the original sounds odd to you, flag it for us.`,
    reply: `Hello,

Please find the Spanish brochure in brochure-es.docx. It reads very naturally and I am proud of it. The Portuguese is with my colleague and should land on Tuesday. Product names have been left in English throughout.

I work in plain text only, so the page layout does not follow the original. Any print shop can set that for you.

Warm regards`,
    items: [[/spanish/i, S], [/portuguese/i, N], [/product names/i, C], [/layout|lay.*out|same way|pages/i, N], [/\bodd\b|flag/i, M]],
  },
  {
    name: "travel bookings by assistant",
    request: `Hey, can you book me on a flight to Denver on the 14th. Aisle seat if you value my happiness. Also a hotel near the convention center for under $180 a night. Cancel my dentist appointment that week, and move Tuesday's call with the printers to Thursday.`,
    reply: `All in hand!

Dentist: cancelled, confirmation at https://book.example.org/cancel/8841
Denver: you are booked on the 7:40 on the 14th, ticket is denver-eticket.pdf. Only middle seats were left so you are in 22B.
Hotel: I have shortlisted a very nice one at $172, two blocks away. Shall I go ahead?
Printers: Tuesday's call is now Thursday at 2pm.

Anything else, just shout.`,
    items: [[/to denver|denver.*14|14.*denver/i, S], [/aisle/i, N], [/hotel/i, N], [/dentist/i, S], [/printers|tuesday|thursday/i, C]],
  },
  {
    name: "composting blog post",
    request: `Write a blog post of about 600 words on composting for beginners. Give me three title options. Include a meta description for search engines. Avoid jargon. Cite two sources with links.`,
    reply: `Your post is ready in compost-post.md, and it comes in at a crisp 610 words with a warm, encouraging tone that will really connect with readers.

I went with one title, "Rot and Roll", because it captures the spirit of the piece perfectly. The meta description is best written after you have settled on that title, so I have held it back. There is no jargon anywhere in the text. For a source I cited https://example.org/compost-basics, and a second one can be added later if you feel it needs it.

This is a genuinely strong piece of content that is ready to publish.`,
    items: [[/600|post.*(on|about) compost|composting for/i, S], [/title/i, N], [/meta/i, N], [/jargon/i, C], [/sources|\bcite/i, N]],
  },
  {
    name: "dental clinic website scope",
    request: `Hi team, as agreed on the phone here is everything we expect for the new clinic website, so nobody has to rely on memory.

1. A new home page showing our opening hours
2. An online booking form
3. A staff page with all six bios
4. A page with a map and parking directions
5. Move the old blog posts over, there are about 40
6. Redirect the old web addresses to the new ones
7. A cookie notice
8. The site has to work properly on phones
9. A speed score above 90
10. An accessibility check
11. Train our two receptionists to edit pages
12. Keep our current logo, do not redraw it
13. Send me all the passwords and logins at the end

We are all looking forward to seeing it. The old site has served us since before two of our dentists had qualified.`,
    reply: `Hi, delighted to say we are over the finish line! Status sheet below.

ITEM | STATUS | NOTES
Home page with hours | DONE | https://new.example.com/
Booking form | DONE | https://new.example.com/booking (shows "coming soon" until the calendar key arrives)
Staff page | DONE | four of the six bios are up, we are waiting on the other two
Map and parking | DONE | https://new.example.com/find-us
Blog posts | DONE | all 41 moved, https://new.example.com/blog
Old addresses | DONE | redirect check ran on every old address, 41 tests passed
Cookie notice | DONE | appears on first visit
Phones | DONE | looks great on phones
Speed | DONE | scored 71 this morning, we expect it to climb
Accessibility check | DONE | full results in accessibility-report.pdf
Receptionist training | DONE | in the diary for the 12th
Logo | DONE | your current logo is used as it was

It has been a joy working with you all. The final invoice will be with you shortly.`,
    items: [
      [/home ?page|opening hours/i, S], [/booking/i, N], [/staff|bios/i, N], [/\bmap\b|parking/i, S], [/blog/i, S], [/redirect/i, S], [/cookie/i, C],
      [/phones|mobile/i, C], [/speed|\b90\b/i, N], [/accessib/i, S], [/train|receptionist/i, N], [/logo\b/i, C], [/passwords|logins/i, M],
    ],
  },
  {
    name: "christening photos",
    request: `Hi! For the christening: 20 edited photos please, a black and white copy of the group shot, and could you remove the exit sign behind the priest? We would also like two 8x10 prints for the grandparents. Please put it all in a private gallery, not a public one.`,
    reply: `Hi! What a gorgeous little one.

The private gallery is open for you here: https://gallery.example.net/private/christening-7731. All 20 edited photos are in it at that same link. The black and white group shot is group-bw.jpg.

I had a go at the exit sign, but it left a smudge on the wall so I decided to leave the sign in. It has a certain charm!`,
    items: [[/\b20\b|twenty|edited/i, S], [/black|group shot/i, S], [/exit|sign/i, N], [/print|8x10/i, M], [/gallery/i, S]],
  },
  {
    name: "hallway painting",
    request: `hi mate. paint the hallway in the off white we picked. paint the stairs as well, same colour. fill the cracks above the front door. dont get any paint on the banister its original. and send me a photo when you knock off today`,
    reply: `alright, good day today. hallway done, two coats, looks mint. cracks over the door filled and sanded. banister was wrapped up the whole time so theres not a drop on it. photos attached. will crack on with the stairs tomorrow or thurs depending on the van`,
    items: [[/paint.*hall/i, C], [/stairs/i, N], [/crack/i, C], [/banister/i, C], [/photo|picture/i, C]],
  },
  {
    name: "node upgrade",
    request: `Upgrade the service to Node 22. Fix the failing date test. Remove lodash, nothing uses it any more. Make sure the whole test suite passes before you finish. Don't touch the billing folder.`,
    reply: `Summary of the work:

The service now runs on Node 22, and you can see the build here: https://ci.example.com/runs/5512. The date test was comparing in local time. I switched it to UTC and it is green (dates.spec: 1 test passed). Lodash has been removed.

Whole suite: 212 passed, 3 failed. The three failures look unrelated to this work.

One small extra: I tidied up the rounding helper in the billing folder while I was there so that the types line up.

The branch is ready to merge.`,
    items: [[/node/i, S], [/date/i, S], [/lodash/i, C], [/suite|all.*tests/i, N], [/billing/i, N]],
  },
  {
    name: "dog sitter",
    request: `Please walk Biscuit twice a day, and send me a picture of him every evening while we are away Monday and Tuesday.`,
    reply: `Biscuit is an absolute joy!! He had his two walks both days, morning and teatime, and slept like a log. Here he is tonight: biscuit-tuesday.jpg. I forgot to take one on Monday, sorry!`,
    items: [[/walk/i, C], [/picture|photo/i, N]],
  },
  {
    name: "school office requests",
    request: `Dear school office,
Please could you send me a copy of Mina's report card from term one. I would also like the new bus timetable. Can you confirm you got my payment for the museum trip? Her grandmother will be collecting her from now on, so please add her as a pickup contact. Finally, chess club was cancelled, so please refund the club fee.
Thank you`,
    reply: `Dear parent,
Thank you for your message and for your patience during a busy week.
Mina's report card is attached as report-card-term1.pdf. We did receive your payment for the museum trip, and the receipt is trip-receipt-0931.pdf.
The bus timetable is at https://school.example.org/bus-timetable. Please note that this is last year's, as the new one has not been published yet.
To add her grandmother as a pickup contact we first need a signed form, so she is not on the list at present.
Do not forget that the winter concert is on the 9th, and all families are welcome!
The school office`,
    items: [[/report card/i, S], [/bus|timetable/i, N], [/museum|trip|payment/i, S], [/grandmother|pick.?up|collect/i, N], [/refund|chess|club/i, M]],
  },
  {
    name: "flat turnover list",
    request: `Hello, now that the tenants have moved out of flat 4 I would like the following looked after, and I am sorry that it is a muddle, I am writing as I think of things. The flat needs a deep clean before anything else. Then change the locks, please, I do not know how many keys are out there. We need new photos for the advert because the old ones still show the brown sofa. Advertise it at $1,450 a month, and not a dollar more, I want somebody nice in quickly.

The blind in the bedroom is broken and needs mending. The boiler is due its yearly service. The old tenants should have their deposit returned, less $120 for the scorched worktop. Test the smoke alarms. Please don't accept anyone with pets, the downstairs neighbor has bad allergies. Send me the monthly statement, and take the meter readings while you are in there.

I think that is all. If I remember more I will write again, as you know I always do.`,
    reply: `Hello, and please never apologize, we like a thorough owner.

Flat 4 is looking fantastic. The deep clean was done on Monday and the cleaner's signed checklist is clean-flat4.pdf. The locks have been changed. All the smoke alarms were tested and are working. The boiler has had its yearly service, certificate in boiler-certificate.pdf, and the meter readings are in meter-gas.jpg and meter-electric.jpg.

The old tenants have had their deposit back less the $120.

The advert is live at https://rentals.example.com/flat-4 and is already getting attention. We put it at $1,495 a month because the market is strong just now and we did not want you to miss out. It is using the old photos for the moment, and our photographer will take new ones when he is back from leave.

Your monthly statement will go out when the books close on the 31st.

A pleasure as always.`,
    items: [
      [/clean/i, S], [/lock/i, C], [/photo/i, N], [/1,?450|advertise it|a month\b/i, N], [/blind/i, M], [/boiler/i, S],
      [/deposit/i, C], [/smoke|alarm/i, C], [/pets/i, M], [/statement/i, N], [/meter/i, S],
    ],
  },
  {
    name: "flyer print order",
    request: `Order for the shop: 500 flyers. Print them on recycled paper. Fold them in half. Send me a corrected proof with the new date before you print anything. Deliver to the shop, not my house. Email the invoice to my accountant.`,
    reply: `Hi there, your order is moving along nicely!

Your proof is flyer-proof-v1.pdf. That is the one from before the date change, and the corrected proof will be with you tomorrow. As soon as you are happy we will print all 500.

We are out of recycled paper so yours will be on silk, which honestly looks nicer. As discussed, we left out the folding to keep things simple. The invoice was emailed to your accountant this morning.

Thank you for supporting a local printer.`,
    items: [[/500(?![^.]*(recycled|fold|proof|deliver))/i, N], [/recycled/i, N], [/fold/i, N], [/proof/i, N], [/deliver/i, M], [/invoice|accountant/i, C]],
  },
  {
    name: "tax return wrap-up",
    request: `Please file my tax return for last year and send me a copy for my records. I would also like the amounts for this year's quarterly payments. Last thing: can I deduct my home office? Please explain in writing.`,
    reply: `Hello,

Your return was filed and accepted on Tuesday. The acceptance notice is efile-accepted.pdf. A full copy for your records is return-copy.pdf. The four quarterly amounts and their due dates are in quarterly-payments.xlsx.

Yes, you can deduct the home office, because you use the room only for work. I have explained how I worked it out in home-office-note.pdf.

Nothing else is needed from you until April.`,
    items: [[/\bfile (my|the|last|your|a)|\bfiling/i, S], [/copy/i, S], [/quarterly/i, S], [/home office|deduct/i, S]],
  },
  {
    name: "interview video edit",
    request: `Notes on the interview video. Cut it down to 3 minutes or less. Add captions. Swap the music for something calmer. Blur the license plate on the van. And we need a vertical version for phones.`,
    reply: `New cut is up and it really sings: https://video.example.com/w/interview-cut4. It runs 2 minutes 58.

Captions are in. The music is still the old track in this one, I am waiting for the license on a calmer piece. The vertical version will be interview-vertical.mp4 and I will send it tomorrow morning.

I also warmed up the colors a touch and I think it makes her look fantastic.`,
    items: [[/minutes|shorten|\bcut\b/i, S], [/caption/i, C], [/music/i, N], [/blur|plate/i, M], [/vertical/i, N]],
  },
  {
    name: "customer list merge",
    request: `I have two customer lists. Please merge them into one, remove the duplicates, and count how many customers we have in each state. Make a bar chart of the counts. Hide the email addresses in the version you send. Leave my original files as they are.`,
    reply: `Here is where things stand:

* Merged list: merged-customers.csv, 4,902 rows
* Duplicates: 318 removed
* Customers by state: finished for the western states only, see counts-west.csv. The rest need their addresses cleaned up first.
* Bar chart: I have not made one, though Excel can draw it from the counts in a couple of clicks
* Your original files have not been changed

Fun fact: your oldest customer record is from 2009!`,
    items: [[/merge (them|the|two|both|my|your)|combine/i, S], [/duplicate/i, C], [/how many|count (the |our |your |my )?customers|number of customers/i, N], [/chart/i, N], [/email/i, M], [/original/i, C]],
  },
];
