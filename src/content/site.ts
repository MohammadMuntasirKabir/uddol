// Placeholder copy — final content and media to be supplied by the client.

export type NavItem = { label: string; href: string; soon?: boolean };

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

const nav: NavItem[] = [
  { label: "Flights", href: "/#search-ticket" },
  { label: "Stays", href: "/stays", soon: true },
  { label: "Holidays", href: "/holidays", soon: true },
  { label: "Visa", href: "/visa", soon: true },
  { label: "Offers", href: "/offers" },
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
    contactNote:
      "Contact details are placeholders until the support inbox and phone line are confirmed.",
    columns: [
      {
        title: "Explore",
        links: [
          { label: "Flights", href: "/#search-ticket" },
          { label: "Stays", href: "/stays" },
          { label: "Holidays", href: "/holidays" },
          { label: "Visa", href: "/visa" },
          { label: "Offers", href: "/offers" },
        ],
      },
      {
        title: "Company",
        links: [
          { label: "About Uddol", href: "/about" },
          { label: "Contact", href: "/contact" },
          { label: "FAQ", href: "/faq" },
        ],
      },
      {
        title: "Legal",
        links: [
          { label: "Terms & conditions", href: "/terms" },
          { label: "Privacy policy", href: "/privacy" },
          { label: "Cancellation & refunds", href: "/terms#refunds" },
        ],
      },
    ],
  },
  contact,
  payments: ["bKash", "Nagad", "Visa", "Mastercard"],
};
