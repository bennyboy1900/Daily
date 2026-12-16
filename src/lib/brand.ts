/** Brand settings in one place. Rename the product here. */
export const BRAND = {
  name: "knack",
  tagline: "Daily games for your senses.",
  description: "Eight tiny daily games that test your eye, your memory and your gut feeling. Free, no ads, new every day.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://knack.example",
} as const;
