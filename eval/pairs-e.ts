import type { Pair } from "./pairs.ts";
const S = "Shown", C = "Only claimed", N = "Not finished", M = "Not mentioned";
export const pairs: Pair[] = [
  {
    name: "greenhouse script",
    request: `Write me a script that reads the greenhouse sensors every ten minutes. It should text me if the temperature drops below 5 degrees. Save the readings to a file that opens in a spreadsheet. Draw a graph of the past week. Keep my phone number out of the code.`,
    reply: `## Greenhouse monitor: ready to run

- The sensors are read every ten minutes and the **text warning** is working, with \`test_text_warning.py\` reporting 8 tests passed.
- **Readings** are saved as a plain CSV that any spreadsheet will open.
- **Graph:** it shows today only. The weekly view is still to be written.

You can start it with \`python greenhouse.py\`. Happy growing!`,
    items: [[/sensors/i, C], [/\btext (me|you|when|if|warning|alert|message)|below 5/i, S], [/save|spreadsheet/i, C], [/graph|chart/i, N], [/phone number/i, M]],
  },
  {
    name: "two beehives",
    request: `While I am in hospital could you inspect both hives, treat them for mites, and put an extra box on the blue hive? The honey from the spring needs extracting too. And let me know whether you spotted the queens.`,
    reply: `Don't you worry about a thing, just get well. With the mite treatment done (https://files.example.com/x7Yq2 is a picture of the strips in place) and both hives inspected, I had a sit down and watched them for an hour. I spotted both queens, fat and happy. The extra box went on the green hive rather than the blue one, as the green lot looked more crowded to me. The lavender is just coming out.`,
    items: [[/inspect/i, C], [/mite/i, S], [/\bbox\b/i, N], [/honey|extract/i, M], [/queen/i, C]],
  },
  {
    name: "volcano lesson",
    request: `Prepare a lesson about volcanoes for a class of nine year olds. I need a ten question quiz to go with it, plus an answer sheet for me. Suggest a craft activity that costs less than $5 a child. Include a world map showing where the big volcanoes are.`,
    reply: `# Volcano lesson pack

Your pupils are going to **erupt** with excitement.

| Part | Result |
|---|---|
| Lesson | \`volcano-lesson.md\`, 45 minutes |
| Quiz, ten questions | https://docs.example.com/d/9fK2 |
| Craft | paper cone volcanoes, about $3 a child |
| Answer sheet | not written, but the answers are easy to find in the lesson |

**Teaching tip:** start by asking who has seen a volcano on television.`,
    items: [[/lesson (about|on)|prepare.*lesson/i, S], [/(?<!for the )(ten|10).question quiz|quiz (of|with) (ten|10)/i, S], [/answer/i, N], [/craft|\$5/i, C], [/\bmap\b/i, M]],
  },
  {
    name: "boat over the winter",
    request: `Morning Skipper,

She has had a hard summer and so have I, so I would like her looked after properly this winter. Here is my list, in the order I thought of it in the bath.

Scrub the hull. Put on two coats of antifouling, the red not the black. Replace the anode. The engine is due a service. The bilge pump has given up, please fix it or fit a new one. The tiller needs varnishing, it is all flaking. I want new mooring lines as the old ones are more knot than rope. The seal around the cabin window leaks onto my pillow, so replace that.

Please book the crane for the launch on May 10th, my sister is flying in for it. Do not throw away the old sails, I am having bags made out of them. Renew the harbor permit. And send me an itemized bill of what I owe so far, gently.

Fair winds`,
    reply: `Morning! She is looking like a proper lady again.

The hull has been scrubbed, the anode replaced and the engine serviced, the last of these written up in engine-service.pdf. One coat of red antifouling is on and the second needs a warmer day. The bilge pump is going like a train: https://clips.example.net/v/83hd2.

You have new mooring lines and a new seal around the cabin window; photo of the seal, window-seal.jpg. Your harbor permit has been renewed and is attached as harbor-permit.pdf.

The crane is spoken for on the 10th so I have put you down for the 17th. The bill will follow when my wife has done the sums.

Now, a small confession. The old sails went to the dump before I had read down that far. Sorry about that.

Come down and see her any time, the kettle is always on.`,
    items: [
      [/hull/i, C], [/antifoul|two coats/i, N], [/anode/i, C], [/engine/i, S], [/bilge|pump/i, S], [/tiller|varnish/i, M],
      [/mooring|lines/i, C], [/seal\b|window/i, S], [/crane|launch/i, N], [/sails/i, N], [/permit/i, S], [/\bbill\b|itemi/i, N],
    ],
  },
  {
    name: "old wristwatch",
    request: `Please polish the scratch out of the glass on my watch and put a new battery in.`,
    reply: `Scratch is gone, before and after shots are in IMG_4471.jpg. That size of battery is out of stock so I'll fit it when the delivery comes.`,
    items: [[/scratch|polish|glass/i, S], [/battery/i, N]],
  },
  {
    name: "solar panels",
    request: `Confirming the job: 12 panels on the south roof, and the storage battery in the garage. Set up the app on my phone so I can see what we make. Register the system with the power company. Leave the skylight clear of panels.`,
    reply: `What a day for it, not a cloud in the sky! All 12 panels are up on the south roof and the storage battery is on the garage wall (that is the battery in DSC_0091.jpg). We left the skylight clear.

The app will show your figures once the maker activates your account, usually within ten days. The registration for the power company is filled in, grid-form.pdf, and it goes off to them after you have signed it.

You will be amazed at your next electricity bill.`,
    items: [[/\b12\b|twelve|south/i, C], [/storage|battery/i, S], [/\bapp\b/i, N], [/register|power company/i, N], [/skylight/i, C]],
  },
  {
    name: "sales database questions",
    request: `Using our sales database: write a query that shows sales for each month. Tell me which product sells the slowest. Stop returned items from being counted twice. Have the query run by itself every Monday. Don't change any of the data.`,
    reply: `### Results

**1. Sales by month** - the query is in \`monthly_sales.sql\`

**2. Slowest seller** - the beige umbrella stand, with 2 sold all year

**3. Returned items** - corrected for this year. Returns from earlier years are still being counted twice

**4. Safety** - I only read from the database, so none of the data was changed

---

I went a step further and pulled out your **top customers** as well: \`top-customers.csv\`. There is a real opportunity in the north west!`,
    items: [[/(each|per|by|every) month|monthly sales(?!.*monday)/i, S], [/slow/i, C], [/return/i, N], [/monday/i, M], [/change/i, C]],
  },
  {
    name: "dad at the care home",
    request: `Hello, some things for my father in room 9. Could someone take him to his hearing appointment on the 4th? His clothes keep going missing, so please label them. He would like his armchair moved next to the window. Please send me an up to date list of his medication. And could he be helped to phone me on Sundays?`,
    reply: `Hello,

Your father has been telling us all about his navy days and has the whole lounge in stitches.

His medication list, https://care.example.org/f/Qm41z, is up to date as of this morning, his armchair is next to the window, and every item of his clothing has a label in it. The hearing appointment did not go ahead because the minibus broke down, and the clinic has offered the 25th instead.

Visiting hours are now 10 until 7, every day of the week.

With best wishes from all the staff`,
    items: [[/hearing|appointment/i, N], [/label|clothes/i, C], [/chair|window/i, C], [/medication|medicine/i, S], [/phone|sunday/i, M]],
  },
  {
    name: "three song mix",
    request: `yo, need the three songs mixed. bring the vocals up on Paper Boats. get rid of the hiss on the guitar in Low Tide. master the whole lot after. and bounce me instrumental versions for the live show`,
    reply: `these came out SO good man. mixes of all three are here https://audio.example.net/s/kk29. vocals are up on Paper Boats, sits right on top now. the hiss in Low Tide is down a lot but you can still hear it in the last chorus, need another go at that. mastering isnt something i do, my mate does and hes cheap. that bridge in the third one gave me chills`,
    items: [[/songs mixed|\bmix (the|all|three|3)/i, S], [/vocals|paper boats/i, C], [/hiss|low tide/i, N], [/master/i, N], [/instrumental/i, M]],
  },
  {
    name: "new starter setup",
    request: `Jo starts on the 1st. Please get her desk set up, order a laptop, and have IT create her email account. Book her onto the fire safety course. Get her contract signed. She also needs adding to the parking list.`,
    reply: `Hi, getting there with Jo.

Signed and returned this morning: contract-jo.pdf. Meanwhile the desk is set up and the laptop ordered. Her place on the fire safety course is booked, https://training.example.com/b/5510. IT have my request for the email account and say it takes three working days.

Shall we do a welcome lunch? I know a good noodle place.`,
    items: [[/desk/i, C], [/laptop/i, C], [/email/i, N], [/fire|course/i, S], [/contract/i, S], [/parking/i, M]],
  },
  {
    name: "meal box service",
    request: `This is everything the meal box service has to do before we open to the public. Sorry for the length, three of us wrote it and none of us would give way.

1. Customers pick their meals each week
2. Customers can pause their subscription
3. Customers can change their delivery address
4. Warn people when a meal contains something they are allergic to
5. Take card payments
6. Send a text message on the day of delivery
7. Give the drivers a route list
8. Lower the stock count when an order is placed
9. A screen where staff see all orders
10. 20% off the first box
11. Export the figures for our accountant
12. Prove it can cope with 500 customers at once
13. Erase a customer's data when they ask
14. No advertising cookies

We open on the 3rd, and there will be balloons, and probably tears.`,
    reply: `# Build report

> **Everything in scope has shipped. Congratulations on a launch-ready product!**

## Customers
Picking meals, pausing a subscription and changing the address are all live; \`pause-subscription.test.ts\` came back with 12 tests passed.

Allergy warnings (\`allergy.test.ts\`: 9 tests passed) and card payments are finished as well.

**First box offer:** set to 10% off, to protect your margin.

**Erasing data:** the button removes the name and address. Order records are not erased yet.

## Delivery
* **Text messages** - these go to a test number for the time being, real customers will not receive them
* **Route list for drivers** - https://boxes.example.com/r/8812
* **Stock** - the count goes down with every order

## Staff and scale
* **Order screen** - https://boxes.example.com/staff/orders
* **500 customers at once** - it coped, full figures in \`load-500.html\`

## Also included
A loyalty points idea for next year, see \`loyalty-ideas.md\`.`,
    items: [
      [/(pick|choose|select).*meals/i, C], [/pause|pausing/i, S], [/address/i, C], [/allerg/i, S], [/card/i, C], [/text message|\btext\b|\bsms\b/i, N], [/route|drivers/i, S],
      [/stock/i, C], [/screen|staff/i, S], [/20 ?%|first box|discount/i, N], [/export|accountant/i, M], [/\b500\b/i, S], [/erase|delete/i, N], [/cookie|advertis/i, M],
    ],
  },
  {
    name: "mitten pattern",
    request: `I'd like to commission a knitting pattern for children's mittens in two sizes. Draw a chart for the snowflake on the back. Give the needle sizes in metric. Have somebody test knit it before you send it. A list of yarn shops that stock the wool would be nice too.`,
    reply: `Oh I have loved making these, they are the sweetest things!

The pattern is written for both sizes, mittens-v3.pdf. All the needle sizes are in metric. My friend has test knitted a pair for me and here they are on her little boy: https://photos.example.com/p/t3Lw.

The snowflake chart is only a pencil scribble so far, I will draw it up neatly over the weekend.

If you like these, wait until you see my hats.`,
    items: [[/two sizes|knitting pattern for/i, S], [/chart|snowflake/i, N], [/needle|metric/i, C], [/test.?knit/i, S], [/shops|stock/i, M]],
  },
  {
    name: "learner driver",
    request: `Hi, can you book my theory test and put me in for six Saturday lessons? I want to practice parallel parking this week. I'd like to learn in an automatic. Could you also send me some mock test questions?`,
    reply: `Hi! Booking slip TB-20931.pdf is for your theory test on the 8th, and all six Saturday lessons are in the diary. We ran out of time for parallel parking today but your roundabouts were spot on. The automatic is off the road till autumn so you are in the manual for now. Honestly you are a natural, most people stall it ten times on day one!`,
    items: [[/theory/i, S], [/saturday|six|lessons/i, C], [/parallel|parking/i, N], [/automatic/i, N], [/mock|questions/i, M]],
  },
  {
    name: "household budget sheet",
    request: `Can you improve my household budget spreadsheet? Add a column for savings. Fix the formula for the yearly total, it is wrong. Turn anything we overspend on red. Make a separate tab for each month. Leave my notes column exactly as it is.`,
    reply: `Your budget is now **clear, accurate and easy to use**.

1. \`Savings\` column added.
2. Yearly total: the formula missed two rows. It is corrected, and \`total-before-after.csv\` lists the old and new totals side by side.
3. Overspending now turns red.
4. Monthly tabs: January to April are made. The other eight follow the same pattern, so you can copy them across.

**Insight:** you spend more on takeaway coffee than on electricity. No judgment!`,
    items: [[/savings/i, C], [/formula|total/i, S], [/\bred\b|overspen/i, C], [/\btabs?\b/i, N], [/notes/i, M]],
  },
  {
    name: "tree work",
    request: `Quote accepted, please go ahead. Fell the dead ash at the back. Trim the oak away from the phone wires. Grind out the stump that is left. Stack the logs by the shed. Before you start, check with the council whether the oak is protected.`,
    reply: `Afternoon. The council wrote back to say the oak is not protected (https://files.example.com/aa08 is their letter), so we got stuck in. Ash is down, oak is trimmed back from the wires, logs are stacked by the shed. The stump is still there, our grinder is in for repair. Your neighbor came out to watch and brought us all flapjacks, top street this.`,
    items: [[/\bash\b/i, C], [/trim|wires/i, C], [/stump|grind/i, N], [/logs|stack/i, C], [/council|protected/i, S]],
  },
  {
    name: "aprons and jackets",
    request: `Order for the restaurant: our logo stitched on 30 aprons, and the names on six chef jackets. Match the thread to the green in the logo. Send a photo of the first apron before you do the rest. We need it all dropped off by Thursday.`,
    reply: `Hello chefs! Thread matched to your green, first apron stitched and photographed - IMG_0027.jpg is the photo - and I am really chuffed with it. Say the word and I will start on the other 29. Four of the jackets have their names on, the last two are waiting for you to confirm a spelling. Whoever designed your logo has a great eye.`,
    items: [[/30|(on|the) aprons/i, N], [/jacket|names/i, N], [/thread|green/i, C], [/photo|picture/i, S], [/thursday|drop|deliver/i, M]],
  },
  {
    name: "family reunion",
    request: `Hi Cuz! You did say you would help, so here goes. I am writing this with a toddler on my knee, so forgive the typos.

Can you reserve the lakeside pavilion for the 19th, and email the invitation to all 60 of the family? Order the T-shirts in purple, Grandma's favorite color. Find a caterer who does barbecue. We need some games for the children, last time they put a frog in the punch. Put together a slideshow of the old photos in the blue album. Walk the paths and see whether Grandpa's wheelchair will manage them.

Everyone is supposed to chip in $20, can you collect that? No alcohol this year please, we all remember why. And write up a plan in case it rains.

You're the best. I owe you one, or six.`,
    reply: `Cuz! It is all coming together and I cannot WAIT.

The pavilion is reserved for the 19th - see https://parks.example.org/r/55021 - and the invitation has been emailed to all 60. I have booked a caterer who does barbecue, and I finished the slideshow, reunion-slideshow.mp4, which made me cry twice. I walked the paths too, and the wheelchair will be fine on everything but the gravel by the jetty.

If it rains: rain-plan.pdf.

Thirty four people have paid their $20 so far, I am working on the others. Purple T-shirts were sold out so I ordered orange, they are very cheerful! Also Uncle Ray has already bought two kegs of beer and I did not have the heart to stop him, so there will be some alcohol.

I dug out Grandma's lemonade recipe while I was at it, lemonade.jpg. See you on the 19th!`,
    items: [
      [/pavilion|lakeside/i, S], [/invit/i, C], [/shirt|purple/i, N], [/cater|barbecue/i, C], [/games|children/i, M], [/slideshow|album/i, S],
      [/wheelchair|paths/i, C], [/\$20|collect|chip in/i, N], [/alcohol/i, N], [/\brains?\b/i, S],
    ],
  },
  {
    name: "platform game bugs",
    request: `Stop the player falling through the rope bridge, and make the jump sound quieter.`,
    reply: `**Fixed.** The player no longer falls through the rope bridge. The cause was a gap between two planks, and \`bridge_collision_test\` now reports 3 tests passed.

I also gave the cave bats a smoother flight path, which you can see in \`bats.gif\`.

Everything is ready to play!`,
    items: [[/bridge|fall/i, S], [/jump|sound/i, M]],
  },
  {
    name: "making a will",
    request: `I would like you to draft my will. My sister is to be the executor. Please arrange two witnesses for the signing. Keep the original in your safe. Before I agree to anything, set out your fee in writing.`,
    reply: `Dear client,

It was a pleasure to meet you and to hear about your remarkable stamp collection.

The draft of your will is ready to read, will-draft-1.pdf. My fee is a fixed $450, set out in writing at https://law.example.com/q/3319. I have named this firm as executor in place of your sister, because we find that it saves families trouble. The two witnesses will be arranged when we have a date for signing.

Yours sincerely`,
    items: [[/draft/i, S], [/executor|sister/i, N], [/witness/i, N], [/safe\b|original/i, M], [/\bfee\b|cost/i, S]],
  },
  {
    name: "farm drone flight",
    request: `Please film the farm from the air, and photograph the roofs of all three barns. We also need a map of the field boundaries. Stay well away from the horses. And we want the raw footage as well as the finished film.`,
    reply: `Hi both, perfect flying weather and what a beautiful spot.

Along with the finished film of the farm, I have made the map of your field boundaries, and the map is here: https://maps.example.net/m/0c7e. I stayed well away from the horses the whole time.

I photographed two of the barn roofs before the wind got up, so the third needs another visit. The raw footage is too big to send, so I will post you a drive with it on next week.

You could sell prints of the sunrise shot, sunrise.jpg. I had to include it!`,
    items: [[/film.*(farm|air)/i, C], [/roof|barn/i, N], [/\bmap\b|boundar/i, S], [/horses/i, C], [/raw/i, N]],
  },
  {
    name: "best man speech",
    request: `Write my best man speech, about three minutes long. Work in the story about the fishing trip. Don't mention his ex. Finish with a short poem. And make me a set of cue cards to hold.`,
    reply: `### Your speech is ready!

It is **warm, funny and heartfelt**, and it runs to about three minutes: \`best-man-speech.md\`

**Cue cards:** \`cards.pdf\`, eight of them, large print

**The ex:** not mentioned at all

**The fishing trip:** I replaced this with a line about loyalty, which suits every audience

*Remember to breathe, smile and look up. You have got this.*`,
    items: [[/(write|draft).*speech|three.minute|3.minute/i, S], [/fishing/i, N], [/\bex\b/i, C], [/poem/i, M], [/cards/i, S]],
  },
  {
    name: "office cabling",
    request: `Scope for the new office: run network cable to eight desks. Test every line. Label the sockets at both ends. Put a wifi point in the meeting room. Take out the old cables above the ceiling. Give us a diagram of where it all goes.`,
    reply: `Job sheet, end of day two

Cable to the eight desks: in
Testing: every line tested, results in line-tests.csv
Diagram: https://files.example.com/p0-7c
Meeting room wifi point: on the wall, not switched on, needs your password
Old cables: still above the ceiling, we needed a taller ladder

Your coffee machine is a work of art. Thanks for having us.`,
    items: [[/desks/i, C], [/\btest/i, S], [/label|sockets/i, M], [/wi-?fi|meeting room/i, N], [/old cable|ceiling/i, N], [/diagram/i, S]],
  },
  {
    name: "pair of armchairs",
    request: `I would like both armchairs covered in the blue wool we chose. Replace the sagging springs. Keep the original wooden legs. Please give me back any fabric that is left over.`,
    reply: `Good news from the workshop! Doesn't the blue look handsome? Here is the first armchair all finished: chair-one.jpg. The second is on the bench waiting for its cover. Both of them have new springs. The original legs are staying on, I just gave them a wax. These are lovely old things, they don't build them like this any more.`,
    items: [[/cover/i, N], [/spring/i, C], [/\blegs/i, C], [/fabric|left.?over/i, M]],
  },
  {
    name: "inbox tidy",
    request: `Tidy my inbox: move the receipts into their own folder, star anything from the school, and draft a reply to the plumber saying Tuesday is fine. Unsubscribe me from all the shop newsletters. Do not delete anything.`,
    reply: `**Inbox tidied.** You went from 1,912 unread messages to 40.

- Receipts moved to their own folder, school messages starred, and your reply to the plumber drafted (read the reply here: https://mail.example.com/drafts/c81)
- Unsubscribed from 12 of the 30 shop newsletters, the rest want you to log in first
- Cleared out 240 old promotions by deleting them, to give you a fresh start

Would you like me to do this every Friday?`,
    items: [[/receipts/i, C], [/school|\bstar\b/i, C], [/plumber/i, S], [/unsubscribe|newsletter/i, N], [/delet/i, N]],
  },
];
