// Placeholder copy — final content to be supplied by the client.

export const hero = {
  eyebrow: "Dhaka · Bangladesh",
  titleLead: "A little lift for",
  titleEm: "every journey.",
  blurb:
    "Flights, stays, holidays and visas — arranged with care, priced in full, and backed by people who pick up the phone.",
  stampTop: "উড়াল",
  stampBottom: "take off, gently",
  asideNote: "Sample fares on this site are illustrative until live inventory is connected.",
};

export const trustPoints = [
  {
    n: "01",
    title: "The full fare, up front",
    body: "Taxes and fees sit inside the price from the very first search — not as a surprise at checkout.",
  },
  {
    n: "02",
    title: "A human on the line",
    body: "Questions about a route, a bag or a rebooking? You reach a person, not a ticket queue.",
  },
  {
    n: "03",
    title: "Licensed & accountable",
    body: "We work with accredited airlines and licensed travel partners, and say so in writing.",
  },
];

export type DestinationTone = "sun" | "moss" | "clay" | "ink";

export const destinations: {
  code: string;
  city: string;
  line: string;
  from: number;
  tone: DestinationTone;
}[] = [
  { code: "CXB", city: "Cox's Bazar", line: "Sea air, 65 minutes away", from: 5600, tone: "sun" },
  { code: "ZYL", city: "Sylhet", line: "Tea hills and monsoon rain", from: 5100, tone: "moss" },
  { code: "BKK", city: "Bangkok", line: "Street food, late nights", from: 39000, tone: "clay" },
  { code: "DXB", city: "Dubai", line: "Desert skies, four hours", from: 62000, tone: "ink" },
];

export const offers = [
  {
    code: "FIRSTLIFT",
    title: "A soft landing on your first trip",
    body: "A modest welcome credit on your first international booking made through Uddol.",
    valid: "Sample offer · terms to be confirmed",
    accent: "marigold",
  },
  {
    code: "WEEKENDER",
    title: "Dhaka to the coast, before Sunday",
    body: "Thursday-afternoon seats to Cox's Bazar and Chattogram, held at a friendlier fare.",
    valid: "Sample offer · terms to be confirmed",
    accent: "moss",
  },
  {
    code: "STEADY",
    title: "Change of plan? Breathe.",
    body: "Flexible fares with clear rebooking costs shown before you pay, not after.",
    valid: "Sample offer · terms to be confirmed",
    accent: "clay",
  },
];
