// Placeholder copy — final content to be supplied by the client.

export const hero = {
  eyebrow: "Dhaka · Bangladesh",
  titleLead: "A little lift for",
  titleEm: "every journey.",
  blurb:
    "Flight search first, built for travel agencies: sample fares you can explore now, with live booking and traveller accounts rolling out from here.",
  stampTop: "উড়াল",
  stampBottom: "take off, gently",
  sampleChip: "Sample fares",
  asideNote: "Illustrative sample inventory — nothing is bookable or charged yet.",
  audienceNote:
    "Agency registration is open today. Traveller accounts, live fares and booking open as the booking partner is connected.",
};

export const trustPoints = [
  {
    n: "01",
    title: "The full fare, up front",
    body: "Every result shows one total for your whole party — what you see on the card is the number you compare.",
  },
  {
    n: "02",
    title: "Fare rules in plain words",
    body: "Each sample fare names its family and says whether it is refundable, before you pick it.",
  },
  {
    n: "03",
    title: "Straight about what's live",
    body: "Sample fares are labelled, and steps that aren't connected yet say so instead of pretending.",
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
  { code: "CXB", city: "Cox's Bazar", line: "Sea air, 65 minutes away", from: 4690, tone: "sun" },
  { code: "ZYL", city: "Sylhet", line: "Tea hills and monsoon rain", from: 4480, tone: "moss" },
  { code: "BKK", city: "Bangkok", line: "Street food, late nights", from: 34350, tone: "clay" },
  { code: "DXB", city: "Dubai", line: "Desert skies, four hours", from: 53050, tone: "ink" },
];

export const offers = [
  {
    id: "first-trip",
    title: "A soft landing on your first trip",
    body: "An example of the shape a welcome offer could take: a modest credit towards a first international booking.",
    valid: "Sample — not redeemable",
  },
  {
    id: "weekender",
    title: "Dhaka to the coast, before Sunday",
    body: "An illustrative weekend fare idea for Thursday-afternoon seats to Cox's Bazar and Chattogram.",
    valid: "Sample — not redeemable",
  },
  {
    id: "flexible",
    title: "Change of plan? Breathe.",
    body: "A sketch of how flexible fares could work: clear rebooking costs shown before you pay, not after.",
    valid: "Sample — not redeemable",
  },
];
