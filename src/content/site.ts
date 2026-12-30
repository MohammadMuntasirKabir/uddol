// Placeholder copy — final content and media to be supplied by the client.

export type NavItem = { label: string; href: string };

export type FooterLink = { label: string; href: string };
export type FooterColumn = { title: string; links: FooterLink[] };

type Contact = {
  email: string;
  emailHref?: string;
  phone: string;
  phoneHref?: string;
  address: string;
};

// Add emailHref / phoneHref (mailto: / tel: targets) only once the inbox and line are staffed;
// the UI renders plain text until a real target exists.
const contact: Contact = {
  email: "hello@uddol.example",
  phone: "+880 1XXX-XXXXXX",
  address: "Dhaka, Bangladesh",
};

// Only routes that exist (or are being built alongside this header) belong here. Nothing carries
// a "soon" chip any more: a nav entry is a promise that the destination loads.
const nav: NavItem[] = [
  { label: "Flights", href: "/#search-ticket" },
  { label: "Stays", href: "/stays" },
  { label: "Holidays", href: "/holidays" },
  { label: "Visa", href: "/visa" },
  { label: "Umrah", href: "/umrah" },
  { label: "Offers", href: "/offers" },
  { label: "Help", href: "/help" },
];

export type Proof = { label: string; value: string; issuer?: string; url?: string };

// Client to supply registration / licence details (with issuer) before any claim is rendered.
export const proofs: Proof[] = [];

export const site = {
  name: "Uddol",
  bengali: "উড়াল",
  tagline: "Flight search for travel agencies, built in Dhaka.",
  nav,
  footer: {
    statement: "The world is wide. Go see it.",
    note: "A Bangladesh-based travel platform starting with flight search for travel agencies.",
    contactHeading: "Say hello",
    contactNote:
      "Placeholder details, shown for layout only. The support inbox and phone line are not staffed yet; they will be published here once confirmed.",
    columns: [
      {
        title: "Book & plan",
        links: [
          { label: "Flights", href: "/#search-ticket" },
          { label: "Stays", href: "/stays" },
          { label: "Holidays", href: "/holidays" },
          { label: "Visa", href: "/visa" },
          { label: "Umrah", href: "/umrah" },
          { label: "Offers", href: "/offers" },
        ],
      },
      {
        title: "Help & company",
        links: [
          { label: "Help centre", href: "/help" },
          { label: "FAQ", href: "/faq" },
          { label: "Contact", href: "/contact" },
          { label: "About Uddol", href: "/about" },
        ],
      },
      {
        title: "Legal",
        links: [
          { label: "Terms & conditions", href: "/terms" },
          { label: "Privacy policy", href: "/privacy" },
          { label: "Cancellation policy", href: "/policies/cancellation" },
        ],
      },
    ] satisfies FooterColumn[],
  },
  contact,
  payments: ["bKash", "Nagad", "Visa", "Mastercard"],
};
