// Metadata copy per route. Swappable with the final content pack.

export type SeoRoute = {
  path: string;
  title: string;
  description: string;
  absoluteTitle?: boolean;
  noindex?: boolean;
};

const seoEntries = {
  home: {
    path: "/",
    title: "Uddol — flights, stays and visas from Bangladesh",
    description:
      "Uddol is a Bangladesh-based travel platform for flights, stays, holidays and visas — sample fares are clearly labelled while live booking is connected.",
    absoluteTitle: true,
  },
  offers: {
    path: "/offers",
    title: "Launch offers & rewards (sample)",
    description:
      "A first look at Uddol travel credits and seasonal fare ideas. Every offer on this page is a sample and not redeemable until live booking opens.",
  },
  about: {
    path: "/about",
    title: "About Uddol — a calmer way to travel",
    description:
      "Uddol is a Bangladesh-based travel company building a calmer way to book flights, stays, holidays and visas. Here is what we are starting with and why.",
  },
  contact: {
    path: "/contact",
    title: "Contact Uddol — talk to the team",
    description:
      "Questions about a route, a booking or a partnership? Here is how to reach the Uddol team in Dhaka, and the hours we aim to be around to help.",
  },
  faq: {
    path: "/faq",
    title: "Flight, booking and account FAQs",
    description:
      "Answers to common questions about Uddol: whether flight search is live, how agency accounts work, which payment methods are planned, and refund rules.",
  },
  help: {
    path: "/help",
    title: "Help centre — booking, payments, baggage and visas",
    description:
      "Search answers about Uddol flight search, planned payments, changes and refunds, baggage, visa guidance and agency accounts.",
  },
  flights: {
    path: "/flights",
    title: "Flights from Bangladesh — search sample fares",
    description:
      "Search sample fares from Dhaka and Chattogram, compare fare families in plain words and see what is live before booking opens.",
  },
  stays: {
    path: "/stays",
    title: "Stays in Bangladesh — sample hotels and resorts",
    description:
      "Search sample hotels, resorts and guesthouses across Bangladesh — Cox's Bazar, Sylhet, Dhaka, Bandarban and more. Rates are illustrative and hotel booking is not connected yet.",
  },
  holidays: {
    path: "/holidays",
    title: "Small-group holidays from Bangladesh",
    description:
      "Short breaks and longer itineraries across Bangladesh and the region, with transport, stays and a local host. Packages and dates will appear here.",
  },
  visa: {
    path: "/visa",
    title: "Visa support and document checklists",
    description:
      "Document checklists, appointment guidance and application support for popular destinations are being prepared. Visa services are not open yet.",
  },
  umrah: {
    path: "/umrah",
    title: "Umrah packages from Bangladesh (sample)",
    description:
      "Sample Umrah packages to Makkah and Madinah with day-by-day itineraries, inclusions and departure dates. Prices are illustrative and nothing is bookable yet.",
  },
  terms: {
    path: "/terms",
    title: "Terms & conditions",
    description:
      "The draft terms for using Uddol: how bookings, fare rules, cancellations, refunds and agency accounts will work once live flights open to travellers.",
  },
  privacy: {
    path: "/privacy",
    title: "Privacy policy",
    description:
      "What Uddol collects when you register an agency account, how those details are shared for verification, and the choices you will have over your data.",
  },
  cancellation: {
    path: "/policies/cancellation",
    title: "Cancellation, refund and rescheduling policy (draft)",
    description:
      "Draft policy for cancelling, refunding or rescheduling an Uddol booking, including airline rules, service charges, refund timing and no-shows.",
  },
  flightsSearch: {
    path: "/flights/search",
    title: "Flight search",
    description:
      "Search sample fares from Dhaka and Chattogram. Results use sample inventory until the live booking connection is switched on.",
    noindex: true,
  },
  flightsBook: {
    path: "/flights/book",
    title: "Passenger details",
    description:
      "Review your selected sample flight and enter passenger details. Booking is not connected yet; this step is a preview only.",
    noindex: true,
  },
  account: {
    path: "/account",
    title: "Your account",
    description:
      "Your Uddol account page. Sign-in and account management open once login is connected.",
    noindex: true,
  },
  signup: {
    path: "/auth/signup",
    title: "Create an agency account",
    description:
      "Register a travel agency with Uddol: agency and licence details, a one-time code sent to your email, and sign-in details to follow.",
    noindex: true,
  },
  login: {
    path: "/auth/login",
    title: "Sign in",
    description: "Sign in to your Uddol account. Login opens once the sign-in service is connected.",
    noindex: true,
  },
  forgotPassword: {
    path: "/auth/forgot-password",
    title: "Forgot password",
    description:
      "Password reset for Uddol agency accounts. This step opens once password reset is connected.",
    noindex: true,
  },
  resetPassword: {
    path: "/auth/reset-password",
    title: "Reset password",
    description: "Choose a new password for your Uddol account.",
    noindex: true,
  },
  notFound: {
    path: "/404",
    title: "Page not found",
    description:
      "The page you were looking for could not be found. Head back to Uddol to search sample flights or browse offers.",
    noindex: true,
  },
} as const satisfies Record<string, SeoRoute>;

export type SeoKey = keyof typeof seoEntries;

export const seo: Record<SeoKey, SeoRoute> = seoEntries;
