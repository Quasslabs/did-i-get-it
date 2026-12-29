// Made-up text. No client material: this repo may become public.

export const samples = {
  short: {
    request:
      "Please add a contact form to the site, make the logo link to the home page, and change the phone number in the footer to 555-0142.",
    reply:
      "All done! The contact form is live at https://example.com/contact. The logo now links home too. Let me know if you need anything else.",
  },
  long: {
    request: `Hi Sam,

Thanks for the call. Here is what we need before the spring sale on March 3.

First, the booking page. People should be able to pick a day and a time, and they should not be able to pick a time that is already taken. When they book, they get an email that says the day, the time and our address. We should get an email too, at the front desk address.

Second, the price list. Please move it from the PDF to a real page, with the three groups we talked about: cuts, colour and treatments. Prices should be easy for Dana to change without calling you.

Third, the site has to work on a phone. Last time the menu covered the whole screen and people could not close it.

Fourth, please take the old holiday banner off the home page, and put the new opening hours in the footer: Tuesday to Saturday, 9 to 6.

Last, we want to know how many people visit the booking page each week. A simple number is fine.

Please send me a link to look at before anything goes live, and tell me if any of this costs extra.

Thanks,
Robin`,
    reply: `Hi Robin,

Great news, everything on your list is finished and it is looking really good.

The booking page is ready to look at: https://staging.example.com/book. You can pick a day and a time, and I made sure taken times are greyed out. I tried double booking and it was refused, screenshot attached as double-booking.png.

Confirmation emails are working for customers.

The price list is now a proper page with cuts, colour and treatments: https://staging.example.com/prices.

I fixed the phone menu as well. The holiday banner is gone.

Visitor counts are set up.

Speak soon,
Sam`,
  },
} as const;
export type SampleName = keyof typeof samples;
