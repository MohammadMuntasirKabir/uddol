// Original Uddol copy. Legal documents are plain-language working drafts
// pending review by qualified counsel; no third-party text is reused.

export const about = {
  title: "We are building a calmer way to travel.",
  lead: "Uddol is a travel company from Dhaka, starting with flight search for travel agencies and a plain-spoken promise: show the whole price, explain the rules, and be clear about what is not live yet.",
  paragraphs: [
    "Uddol started with a simple observation: buying a ticket should not feel like decoding a contract. The fare on the card is rarely the fare you pay, the rules are buried several clicks deep, and the page that looks finished is often waiting on a partner that has not been connected. We wanted to build the opposite of that — a travel site that reads like a well-kept ledger.",
    "The name comes from the Bengali word উড়াল — the moment a bird or a plane leaves the ground. It felt right for a company whose first job is the flight itself, and for the tone we want to keep: light, careful and unhurried.",
    "We are starting with air tickets from Dhaka and Chattogram to the places people actually fly — Cox's Bazar, Sylhet, Bangkok, Dubai, Kuala Lumpur and Jeddah — using sample inventory while our booking partner is connected. Stays, holidays, Umrah and visa support are open as clearly marked sample previews while real partners are prepared; none of them can be booked or paid for yet.",
    "The work is being built in Dhaka. This preview build runs on sample data: flight search, individual and agency sign-up, sign-in and a demo booking flow can all be tried, and every page is written to say what is real and what is still on the way. Live agency registration stays paused until our legal terms are finalised, and when live booking arrives the same rule will apply: the price you see, the rules you read and the support you can reach will all be real.",
  ],
  principles: [
    {
      title: "The whole price, once",
      body: "One total for the party you searched, with base fare, taxes and our fee already inside it. If an optional extra costs money, it is priced before you choose it, not after.",
    },
    {
      title: "Rules in plain words",
      body: "Fare family, baggage allowance, change cost and refund status belong next to the price. We would rather use a short, exact sentence than a link to a PDF.",
    },
    {
      title: "What is live, said plainly",
      body: "Sample fares carry a sample stamp. A step that is not connected says so, and a support channel that is not staffed is not offered. Honesty is part of the interface, not a footnote.",
    },
  ],
  glance: [
    { label: "Based in", value: "Dhaka, Bangladesh" },
    { label: "Open today", value: "Sample flight search · preview accounts" },
    { label: "Next", value: "Live fares, booking and provider sign-in" },
    { label: "Later", value: "Live stays, holidays and visa services" },
  ],
  bengali: { label: "Bengali name", word: "উড়াল", meaning: "a taking-off" },
};

export const contact = {
  title: "The inbox is being set up.",
  lead: "Support is not staffed yet. While the inbox and phone line are being connected, the Help centre is the reliable place to find answers — and the honest place to check what is live.",
  status: {
    eyebrow: "Support status",
    title: "Support is being connected.",
    body: "Uddol is still in its launch phase. There is no staffed inbox, phone line or office counter yet, and no contact form that would quietly disappear into an unread mailbox. The Help centre and FAQ cover what works today; when real channels open, they will be listed here with hours and response expectations.",
    note: "Please do not send booking, passport, payment or other personal details to the placeholder addresses shown on this page. They are not monitored.",
  },
  channelNotes: {
    email: "Placeholder address — not monitored. Do not use for bookings, documents or personal data.",
    phone: "Placeholder number — the phone line is not connected.",
    office: "Street address and map will be published once the Dhaka office is confirmed.",
  },
  placeholderNote:
    "These details are shown only so the page is honest about what is not connected. None of them reaches a person today.",
  agency: {
    title: "Registering a travel agency",
    body: "In this preview build, agency and individual sign-up are open on the sign-up page: enter your details, then verify the one-time code. After verification you can sign in with the email and password you chose. Live agency registration is paused until our legal terms complete final review; preview accounts are demo accounts held only in memory.",
  },
  help: {
    title: "Questions about a route or a partnership",
    body: "Route ideas, corrections and partnership notes are welcome once a staffed inbox is live. Until then, the Help centre is the best place to check what is published; the Contact page will change as soon as a real channel opens.",
  },
};

export type FaqCategoryId =
  | "booking"
  | "payments"
  | "changes-refunds"
  | "baggage"
  | "visa"
  | "account";

export type FaqCategory = { id: FaqCategoryId; label: string; blurb: string };

export type FaqItem = { id: string; category: FaqCategoryId; q: string; a: string };

export const faqCategories: FaqCategory[] = [
  {
    id: "booking",
    label: "Booking",
    blurb: "Search, sample fares and what can be booked today.",
  },
  {
    id: "payments",
    label: "Payments",
    blurb: "Methods, totals and what happens to card details.",
  },
  {
    id: "changes-refunds",
    label: "Changes & refunds",
    blurb: "Cancellation, date changes, refunds and sample promo codes.",
  },
  {
    id: "baggage",
    label: "Baggage",
    blurb: "Allowances, extras and where the numbers come from.",
  },
  {
    id: "visa",
    label: "Visa",
    blurb: "Visa support status, checklists and passports.",
  },
  {
    id: "account",
    label: "Account",
    blurb: "Preview registration, sign-in and your data.",
  },
];

export const faqs: FaqItem[] = [
  {
    id: "what-works",
    category: "booking",
    q: "What works on Uddol today?",
    a: "This preview build runs in mock mode: flight search uses sample inventory, individual and agency sign-up work with a demo verification code, and you can sign in, reset a password and walk through a demo booking with sample payment. Nothing is charged and no real ticket is issued. Live fares, real booking and payment, and provider-side account validation are not connected yet; live agency registration is paused until our legal terms are finalised.",
  },
  {
    id: "sample-fares",
    category: "booking",
    q: "Are the fares on this site real?",
    a: "No. Every fare is drawn from a fixed sample inventory and labelled as a sample, and prices are illustrative. In mock mode you can complete a demo booking with sample payment and get a sample PNR, but it is not a real ticket and no payment is taken.",
  },
  {
    id: "book-now",
    category: "booking",
    q: "Can I book a flight right now?",
    a: "You can walk through the full booking flow in this mock preview: choose a sample fare, enter passenger details, pick extras and confirm with demo payment. The result is a sample booking reference, not a ticket, and no money moves. Real booking opens once live inventory, payment and ticketing are connected.",
  },
  {
    id: "routes",
    category: "booking",
    q: "Which routes can I search?",
    a: "Sample search starts with departures from Dhaka and Chattogram, including Cox's Bazar, Sylhet, Bangkok, Dubai, Kuala Lumpur and Jeddah. The list grows with live inventory; if a route has no sample results, the results page says so instead of inventing one.",
  },
  {
    id: "fare-rules",
    category: "booking",
    q: "Where can I see fare rules and refund terms?",
    a: "Each sample result names its fare family, whether it is refundable and sample rules for baggage and changes. Binding fare rules, baggage and change fees from the airline will appear before payment once live inventory is connected. The draft cancellation policy explains how live cancellations and changes will be handled.",
  },
  {
    id: "payments",
    category: "payments",
    q: "Which payment methods will be supported?",
    a: "bKash, Nagad and the major card schemes are planned, with bank transfer and instalments under review. No live payment method is connected yet. In mock preview every method completes as a demo confirmation with no real charge; live methods are listed only when they are actually connected.",
  },
  {
    id: "price-total",
    category: "payments",
    q: "Does the price include everything?",
    a: "The flight card shows one total for the whole party: base fare, taxes and our disclosed fee in one number. Optional extras such as extra baggage or seat selection will be priced separately and shown before you confirm.",
  },
  {
    id: "card-details",
    category: "payments",
    q: "Will Uddol store my card details?",
    a: "No. The mock preview does not collect card numbers. When live payments open, card payments will be handled by a licensed payment provider, and Uddol will keep only the reference needed to match a payment to a booking. Card numbers will not be stored on our servers.",
  },
  {
    id: "emi",
    category: "payments",
    q: "Will instalment plans be available?",
    a: "Instalments are being explored with banks. If they go live, every monthly amount, bank charge and total payable will be shown before you confirm, never as a footnote after payment.",
  },
  {
    id: "cancel-change",
    category: "changes-refunds",
    q: "How will I cancel or change a booking?",
    a: "In the mock preview you can view sample bookings in your account, but no real cancellation or date-change request is processed. Once live booking opens, requests will start from your account so they are tied to the ticket; the draft cancellation and refund policy sets out the steps we are building.",
  },
  {
    id: "refund-time",
    category: "changes-refunds",
    q: "How long will refunds take?",
    a: "Refund timing depends on the airline and the original payment method. The draft policy describes the expected flow: airline approval first, then our service fee deducted, then the balance returned to the original channel. Specific timelines will be published before live payments open.",
  },
  {
    id: "promo-codes",
    category: "changes-refunds",
    q: "Can I use a promo code from the Offers page?",
    a: "No. Every offer and promo code on the Offers page is sample content for demonstration. Codes are not redeemable in the preview or at live checkout, no discount is applied, and the page carries a sample notice for that reason.",
  },
  {
    id: "baggage-included",
    category: "baggage",
    q: "Is baggage included in the fare?",
    a: "Each fare family will state its carry-on and checked allowance in kilograms and pieces. Sample fares already name their family; exact allowances arrive with live fare rules from the airline.",
  },
  {
    id: "extra-baggage",
    category: "baggage",
    q: "Can I add extra baggage?",
    a: "Extra baggage is among the optional extras in the mock preview booking flow, priced from sample data. When live booking opens, it will be offered only when the airline provides a price, shown before payment; anything the airline does not price will not be offered.",
  },
  {
    id: "visa-services",
    category: "visa",
    q: "Does Uddol process visas?",
    a: "Visa support is a sample preview: the Visa page lists requirements, documents and steps for sample services, and its inquiry form records a sample reference only. No application is submitted or filed, no payment is taken and approval is never promised. Live visa services are not connected yet.",
  },
  {
    id: "visa-documents",
    category: "visa",
    q: "What documents will I need for a visa?",
    a: "It depends on your nationality, destination and visa type. As a rule, expect a passport valid for at least six months, photographs, proof of funds and travel dates. Always confirm the current list with the embassy or consulate — our sample checklists are guidance, not a guarantee.",
  },
  {
    id: "agency-account",
    category: "account",
    q: "How do I register a travel agency?",
    a: "Use the Agency sign-up page in this preview: enter the agency, licence and identity details the form asks for, verify the demo one-time code, then sign in with the email and password you chose. Preview accounts live in memory only. Live agency registration is paused under our PH-01 legal safeguard until the Terms and Privacy policy complete final legal review.",
  },
  {
    id: "individual-account",
    category: "account",
    q: "Can individual travellers create an account?",
    a: "Yes in this mock preview: individual sign-up is open alongside agency sign-up, with email verification and sign-in. Live individual provider signup is not connected yet; traveller accounts for live retail booking will arrive with live booking.",
  },
  {
    id: "sign-in",
    category: "account",
    q: "Can I sign in now?",
    a: "Sign-in works in this preview with the account you verified and a session checked by Uddol's API; a Google demo sign-in is also available. Preview accounts reset when the API restarts. Live provider sign-in is not connected: until the provider supplies its login endpoint and credentials, live sign-in, forgot-password and reset answer 501.",
  },
  {
    id: "data-rights",
    category: "account",
    q: "How do I ask about my data?",
    a: "The draft Privacy policy explains what is collected during agency and individual registration — including trade and civil-aviation licence numbers, NID and passport numbers where the form asks for them — how data is shared with our booking partner FlyBookingBD, retention and the rights you will have. A monitored privacy contact is still a placeholder, not a live channel; please do not send identity documents or personal data to the address shown on the Contact page. Live agency registration remains paused until final legal review.",
  },
];

export const help = {
  eyebrow: "Help centre",
  lead: "Search the questions travellers and agencies ask most — what works today, what is still being connected, and what to expect when booking opens.",
  contactTitle: "Still need a person?",
  contactBody:
    "A staffed inbox and phone line are being connected, so there is no live support queue yet. The Help centre and FAQ are the reliable places to check what is real today; the Contact page shows the exact status of every channel.",
};

export const flightsHub = {
  eyebrow: "Flights",
  lead: "Search sample fares from Dhaka and Chattogram, compare fare families in plain words, and see whether a ticket can be changed or refunded before you choose. A mock preview lets you walk through booking with demo payment; live booking is still being connected and nothing is charged today.",
  sampleNote:
    "Sample inventory only. Fares are illustrative; preview bookings use demo payment and issue no real ticket, and no payment is taken.",
  routes: [
    { code: "CXB", city: "Cox's Bazar", note: "Sea air, under two hours from Dhaka." },
    { code: "ZYL", city: "Sylhet", note: "Tea hills and a slower weekend." },
    { code: "BKK", city: "Bangkok", note: "Street food and late nights, a short hop away." },
    { code: "DXB", city: "Dubai", note: "Desert skies and a four-hour flight." },
  ],
  points: [
    {
      title: "One total, up front",
      body: "Each result shows a single total for the whole party, with base fare, taxes and our fee already inside it.",
    },
    {
      title: "Fare families in plain words",
      body: "Every sample fare names its family and says whether it is refundable, so the trade-off is visible before you pick.",
    },
    {
      title: "Honest about what is live",
      body: "Sample fares are stamped as samples. Preview booking, sign-in and password reset work in mock mode with demo data; live booking and payment are still being connected, and each step says so until it is real.",
    },
  ],
};

export const terms = {
  title: "Terms & conditions",
  updated: "Draft pending legal review · Last revised 31 December 2026",
  sections: [
    {
      id: "about",
      heading: "1. About these terms",
      body: "These terms describe how Uddol will provide flight search and travel booking services in Bangladesh. They are a working draft prepared for review and are not final legal text, and they will be replaced before live booking or payment opens. This preview build runs in mock mode with sample inventory, demo accounts and a demo booking/payment flow; no real ticket is issued and no money moves.",
      points: [
        "Live agency registration stays paused under the PH-01 legal safeguard until these terms and the Privacy policy complete final legal review.",
        "They apply from the date the final version is published and accepted by you.",
        "Where an airline, hotel or visa provider has its own rules, those rules also apply to the service you buy.",
        "If a term conflicts with mandatory Bangladeshi law, the law prevails.",
      ],
    },
    {
      id: "eligibility",
      heading: "2. Who may use Uddol",
      body: "Uddol is intended for travellers and travel agencies who can enter a binding contract under Bangladeshi law.",
      points: [
        "You must be at least 18 years old to hold an account or complete a booking.",
        "Information you give us must be accurate, current and complete.",
        "Agency accounts require a valid agency name, contactable email address, and the trade licence, civil-aviation licence, NID and passport details requested on the sign-up form.",
        "You may not use the service where doing so would break sanctions, aviation security rules or local law.",
      ],
    },
    {
      id: "accounts",
      heading: "3. Agency accounts and registration",
      body: "In this mock preview, agency and individual registration, sign-in and account management work with demo accounts held in memory. Live agency registration stays paused under our PH-01 legal safeguard until these terms and the Privacy policy complete final legal review. You are responsible for the details submitted and for keeping your login details confidential.",
      points: [
        "Preview accounts are demonstration accounts only; they can be removed when the preview service restarts.",
        "One person should not maintain more than one agency account for the same business.",
        "You must tell us promptly if you believe an account has been accessed without permission.",
        "An agency is responsible for bookings made by its staff through its account.",
        "We may ask for evidence of identity or licence details before enabling booking features.",
      ],
    },
    {
      id: "bookings",
      heading: "4. Search, sample data and bookings",
      body: "Flight search currently uses a fixed sample inventory. Sample fares are illustrative and are not offered for sale. In mock mode the booking flow ends in a sample booking reference with demo payment; that preview is not a ticket and does not create a contract. A binding booking will arise only when live inventory is connected and we confirm the ticket in writing.",
      points: [
        "A search result is an invitation to inquire, not an offer capable of acceptance.",
        "A booking is confirmed only after the fare is ticketed and the confirmation is sent to you.",
        "If a fare or seat cannot be confirmed after payment, we will offer an alternative or a refund of the amount paid for that booking.",
        "You are responsible for checking passenger names, dates, routes and documents before confirming.",
      ],
    },
    {
      id: "fares",
      heading: "5. Fares, taxes and the price you see",
      body: "The price shown for a flight will be one total for the whole party searched, including base fare, taxes and Uddol's disclosed fee. Optional extras will be priced separately before you select them.",
      points: [
        "Fare families describe baggage, change and refund conditions in plain words; the airline's fare rules remain the governing terms.",
        "Taxes and carrier charges can change until a ticket is issued.",
        "Currency conversion, where offered, will show the rate and any charge before payment.",
        "We do not add a mandatory charge that was not shown before you confirmed.",
      ],
    },
    {
      id: "payments",
      heading: "6. Payments and currency",
      body: "No live payment is connected yet. In the mock preview every payment method completes as a demo confirmation and no money moves. When live payments open, they will be collected in Bangladeshi taka through the methods listed at checkout, each marked as available only when live.",
      points: [
        "Prices are quoted in BDT unless another currency is shown before payment.",
        "Card details will be handled by a licensed payment provider; Uddol will not store full card numbers.",
        "A booking is not held until payment unless a real hold has been issued with an expiry time.",
        "Instalment plans, if introduced, will show every monthly amount and charge before confirmation.",
      ],
    },
    {
      id: "tickets",
      heading: "7. Ticketing, confirmation and travel documents",
      body: "Once live booking is connected, your e-ticket and itinerary will be issued after payment and sent to the email address on the booking.",
      points: [
        "Check the ticket immediately and tell us about any error before travel.",
        "You are responsible for holding a valid passport, visa, transit permission and any health documents required by the destination and carrier.",
        "We are not responsible for a missed flight caused by late arrival, an incorrect name or missing documents.",
        "Travel insurance is not included unless expressly shown.",
      ],
    },
    {
      id: "refunds",
      heading: "8. Cancellations, refunds and rescheduling",
      body: "Cancellation, refund and date-change eligibility depends on the fare family and the airline's rules. The draft Cancellation, refund and rescheduling policy sets out the process we are building and forms part of these terms when finalised. No real cancellation, change or refund can be requested or processed in the mock preview.",
      points: [
        "A cancellation or change must be requested before departure and confirmed by us in writing.",
        "Any Uddol service fee will be disclosed in the cancellation quote before you confirm.",
        "Refunds will be returned to the original payment method after the airline's approval, less applicable penalties, taxes and fees.",
        "A no-show may reduce or remove the value of the ticket.",
      ],
    },
    {
      id: "baggage",
      heading: "9. Baggage and airline rules",
      body: "Baggage allowances are set by the airline and the fare family you buy. Each fare family will state its carry-on and checked allowance before you confirm.",
      points: [
        "Excess baggage is charged by the airline and may be added by you only where the airline prices it.",
        "Prohibited items are governed by aviation security rules and the carrier's conditions of carriage.",
        "Baggage delay, loss or damage is the airline's responsibility; we will help you raise a claim where we can.",
      ],
    },
    {
      id: "conduct",
      heading: "10. Acceptable use",
      body: "You agree to use Uddol only for lawful travel purposes and not to interfere with the service or other users.",
      points: [
        "Do not scrape, automate, resell or probe the service without written permission.",
        "Do not submit false passenger data or use another person's identity without their authority.",
        "Do not attempt to bypass payment, rate limits, security controls or access another account.",
        "We may suspend access where misuse is suspected while we investigate.",
      ],
    },
    {
      id: "partners",
      heading: "11. Airline, hotel and visa partners",
      body: "Uddol is a booking intermediary. Airlines, hotels, tour operators and visa providers supply the underlying services and remain responsible for what they provide.",
      points: [
        "The provider's conditions of carriage or service terms apply alongside these terms.",
        "Visa guidance, when offered, is general information and not legal or immigration advice; the embassy or consulate decides each application.",
        "We do not guarantee that a provider will honour a price or schedule affected by a system or fare error; we will offer a refund or alternative where one occurs.",
      ],
    },
    {
      id: "liability",
      heading: "12. Our responsibility",
      body: "We will take reasonable care in operating the service. To the extent permitted by law, we are not liable for indirect losses or for events outside our reasonable control.",
      points: [
        "Nothing in these terms excludes liability that cannot be excluded under Bangladeshi law.",
        "We are not liable for delays, cancellations or denied boarding caused by an airline, airport, weather or immigration authority.",
        "Where we are liable, our responsibility for a booking is limited to the service fee we charged for it, except where the law says otherwise.",
      ],
    },
    {
      id: "claims",
      heading: "13. Complaints and claims",
      body: "If something goes wrong, contact us as soon as you can with the booking reference and details. A staffed support channel is being connected; until it is live, the Help centre explains what can be actioned today.",
      points: [
        "Claims about baggage or flight disruption should be raised with the airline as well as with us.",
        "We will acknowledge a written complaint once a live support channel exists and aim to resolve it within a reasonable period.",
        "Please keep receipts, boarding passes and correspondence.",
      ],
    },
    {
      id: "termination",
      heading: "14. Suspension and termination",
      body: "We may suspend or close an account for material breach of these terms, suspected fraud, or where required by law or a provider.",
      points: [
        "Where practical, we will tell you why an account is suspended and how to ask for review.",
        "Existing bookings will be handled under the airline's rules and these terms despite account closure.",
        "You may ask us to close your account once account management is live.",
      ],
    },
    {
      id: "changes",
      heading: "15. Changes to these terms",
      body: "We may update these terms as the service changes. Material changes will be announced on this page with a new revision date before they take effect.",
      points: [
        "The version in force when you book applies to that booking, unless the law or a provider requires otherwise.",
        "Continuing to use the service after an update means you accept the revised terms.",
      ],
    },
    {
      id: "law",
      heading: "16. Governing law and disputes",
      body: "These terms are governed by the laws of Bangladesh. The courts of Dhaka will have jurisdiction, subject to any right you have to bring a claim in a court that is competent under mandatory consumer law.",
      points: [
        "We will try to resolve a dispute with you in good faith before proceedings begin.",
        "The final version of these terms will name the legal entity, registration details and registered office.",
      ],
    },
    {
      id: "contact",
      heading: "17. Contact",
      body: "Questions about these terms can be checked against the Help centre and FAQ while a staffed support inbox is being connected. The email address and phone number on the Contact page are placeholders and are not monitored.",
    },
  ],
};

export const privacy = {
  title: "Privacy policy",
  updated: "Draft pending legal review · Last revised 31 December 2026",
  sections: [
    {
      id: "scope",
      heading: "1. About this policy",
      body: "This draft explains how Uddol plans to handle personal data when you browse the site, create a preview or live account, register a travel agency or, in future, book travel. It is a working draft pending legal review.",
      points: [
        "Controller placeholder: Uddol is a working name. The legal entity, registration number and registered office are to be confirmed and will be published before live agency registration or live booking opens.",
        "Legal status (PH-01): live agency registration stays paused until this policy and the Terms complete final legal review and sign-off; the current preview uses mock accounts and sample data only.",
        "A monitored privacy contact has not been published yet. The Contact page addresses are placeholders and are not monitored; do not send personal data or identity documents to them.",
      ],
    },
    {
      id: "collect",
      heading: "2. Data we collect",
      body: "The categories below describe the data we collect during preview and agency registration and the data we expect to collect when live booking opens.",
      points: [
        "Identity and contact data: title, name, email address, mobile number, nationality and address.",
        "Government identity numbers: national identity card (NID) number and passport number, which the agency sign-up form asks for to verify the agency's authorised representative. These are sensitive identifiers; we do not ask for copies through this site.",
        "Agency and licence data: company or agency name, trade licence number, civil aviation licence number, business contact details and registered address.",
        "Account data: account type, one-time verification/OTP status, login references, password hash (never the plain password) and account preferences. Preview accounts are held in memory and normally disappear when the API restarts.",
        "Booking and travel data (preview and live): passenger names, dates of birth, passport details, contact details, itinerary, baggage and seat choices. Demo bookings use sample data.",
        "Payment data: transaction reference, amount, method and status. The mock preview does not collect card numbers; when live payments open, full card numbers are handled by a licensed payment provider, not stored by Uddol.",
        "Technical data: IP address, browser type, device information, pages visited and security logs.",
        "Communications: support questions, complaints and any consent preferences you give us.",
      ],
    },
    {
      id: "sources",
      heading: "3. Where the data comes from",
      body: "We collect data directly from you when you register, search, contact us or use an account. We also receive data from our booking partner FlyBookingBD (flybookingbd.com), which verifies registration, sends one-time codes and, where that live flow is enabled, issues login details; from payment providers; and from cookies or browser storage used to keep the site working. In mock preview, no data is sent to FlyBookingBD.",
    },
    {
      id: "use",
      heading: "4. How we use personal data",
      body: "We use personal data only for the purposes described here, unless the law requires or permits otherwise.",
      points: [
        "To create and verify agency and individual accounts, check licence and identity details (including trade licence, civil aviation licence, NID and passport numbers) and send one-time codes.",
        "To run preview accounts, demo bookings and sample services in mock mode.",
        "To provide flight search, booking, ticketing and customer support when those services are live.",
        "To take and reconcile payments and prevent fraud.",
        "To meet accounting, tax, aviation and consumer-protection obligations.",
        "To improve the service and fix errors, using aggregated or de-identified information where practical.",
        "To send service messages about a booking or account; marketing is sent only with consent.",
      ],
    },
    {
      id: "lawful-basis",
      heading: "5. Lawful basis",
      body: "Where Bangladeshi or other applicable data protection law requires a basis, we rely on the following.",
      points: [
        "Contract and steps before a contract: processing needed to register and verify an account — including checking trade licence, civil aviation licence, NID and passport details — or to provide a booking you request.",
        "Legitimate interests: securing the site, preventing fraud, fixing errors and improving the service, balanced against your rights. We do not use NID or passport data for marketing.",
        "Legal obligation: keeping tax, accounting and travel records and responding to lawful requests.",
        "Consent: marketing messages and any optional feature that asks for it. You may withdraw consent at any time.",
      ],
    },
    {
      id: "sharing",
      heading: "6. Who we share it with",
      body: "We share personal data only where needed to run the service or where the law requires it.",
      points: [
        "FlyBookingBD (flybookingbd.com), our booking and registration partner, receives agency registration data — including name, contact details, trade licence, civil aviation licence, NID and passport numbers — to verify the agency, send one-time codes and, where that live flow is enabled, issue login details.",
        "Airlines, hotels, tour operators and visa providers receive the passenger or traveller details needed to fulfil a live booking.",
        "Payment providers receive the payment details needed to process a live transaction and prevent fraud.",
        "Technology providers such as hosting, email and security services process data on our instructions under confidentiality and security terms.",
        "Regulators, courts or law enforcement receive data where we are legally required to provide it.",
      ],
    },
    {
      id: "transfers",
      heading: "7. International transfers",
      body: "Some partners, including FlyBookingBD (flybookingbd.com) and cloud or technology providers, may process data outside Bangladesh. Where that happens, we will use contractual or other lawful safeguards and require the recipient to protect the data to a standard consistent with this policy and applicable law. The final policy will name the recipient countries and safeguard mechanism once the provider contracts are confirmed.",
    },
    {
      id: "cookies",
      heading: "8. Cookies and local storage",
      body: "Uddol uses essential storage to keep the site secure and, for signed-in users, to remember a session. Analytics will be added only when configured and disclosed here. In the current preview, signing in stores a demo session token and profile in browser storage (sessionStorage unless 'remember me' uses localStorage); Uddol's API validates that token on preview account routes in mock mode. It is not used for advertising.",
      points: [
        "Essential storage cannot be switched off without breaking core functionality.",
        "Optional analytics, if introduced, will be described with a way to decline where required.",
        "We do not sell personal data or use advertising trackers today.",
      ],
    },
    {
      id: "retention",
      heading: "9. How long we keep data",
      body: "We keep personal data only as long as needed for the purpose it was collected, or as required by law. The periods below are draft retention rules and will be confirmed in final legal review.",
      points: [
        "Preview and mock account data: held in memory for the life of the API process and normally cleared on restart; demo bookings are transient sample records.",
        "Agency and individual account data: while the account is active, then only for the period needed to meet legal, accounting or dispute duties. NID, passport and licence numbers are deleted or anonymised when no longer needed for verification or a legal obligation.",
        "Booking and ticket records (live): for the retention period required by aviation, tax and accounting rules after travel, to be confirmed by counsel.",
        "Payment and refund records (live): for the statutory accounting period required by Bangladeshi law.",
        "Support correspondence: for as long as needed to resolve the matter and a reasonable period afterwards.",
        "Security and access logs: normally up to 30 days, unless kept longer to investigate a security incident or where required by law.",
        "Marketing preferences: until you withdraw consent.",
        "Backups are overwritten on a regular cycle, so deleted data disappears from backups within that cycle.",
      ],
    },
    {
      id: "security",
      heading: "10. How we protect data",
      body: "We use access controls, encryption in transit, logging and routine reviews to protect personal data. No system is completely secure, so please use a unique password and tell us if you suspect unauthorised access.",
      points: [
        "Only staff and processors who need access for their role can reach personal data.",
        "Application logs omit passwords, one-time codes, NID/passport numbers and full email addresses.",
        "Card numbers are handled by a licensed payment provider and are not stored on our servers; the mock preview does not collect card numbers.",
        "Please do not send passport copies, NID details or payment details to the placeholder addresses on the Contact page.",
      ],
    },
    {
      id: "rights",
      heading: "11. Your rights",
      body: "Subject to applicable law, you will be able to ask us to take the following actions. A monitored privacy contact is still a placeholder and not a live channel; until one is published, rights requests cannot be actioned and you should not send personal data to the placeholder address. When the final policy takes effect, we will publish the monitored contact and verify your identity before acting on a request.",
      points: [
        "Access: receive a copy of the personal data we hold about you.",
        "Correction: ask us to fix inaccurate or incomplete data.",
        "Deletion: ask us to delete data we no longer need or are not required to keep.",
        "Restriction and objection: ask us to limit or stop certain processing.",
        "Portability: receive data you gave us in a structured, commonly used format where the law provides.",
        "Withdraw consent: opt out of marketing or optional processing at any time.",
        "Complaint: raise a concern with us first, and with a competent authority where the law allows.",
      ],
    },
    {
      id: "choices",
      heading: "12. Marketing and preferences",
      body: "We do not send marketing today. If marketing starts, it will be opt-in, will identify Uddol as the sender, and will include a way to unsubscribe. Service messages about an account or booking are not marketing and will still be sent.",
    },
    {
      id: "children",
      heading: "13. Children",
      body: "Uddol is not directed at children. Accounts are for people aged 18 or over, and we do not knowingly collect personal data from a child. If you believe a child has given us data, contact us once a monitored privacy channel is published so we can remove it; do not send identity documents today.",
    },
    {
      id: "changes",
      heading: "14. Changes to this policy",
      body: "We will revise this policy as the service changes and will update the revision date above. A material change will be announced on this page before it takes effect. Where the law requires consent, we will ask for it. This draft will be replaced by the final policy after legal review and before live agency registration or live booking opens.",
    },
    {
      id: "contact",
      heading: "15. Contact about privacy",
      body: "Monitored privacy contact placeholder: no monitored privacy inbox, postal address or data-protection contact has been published yet. The email address and phone number on the Contact page are clearly marked placeholders and are not monitored; nothing sent to them reaches a person. Before live agency registration or live booking opens, a monitored privacy contact and postal address will be published here and in the final policy. Until then, do not send identity documents or personal data to any placeholder address, and check the Help centre for what is published.",
    },
  ],
};

export const cancellation = {
  title: "Cancellation, refund & rescheduling policy",
  updated: "Draft pending legal review · Last revised 31 December 2026",
  sections: [
    {
      id: "about",
      heading: "1. About this draft policy",
      body: "This policy explains how Uddol plans to handle cancellations, refunds and date changes for live flight bookings. It is a working draft prepared for review and does not yet describe a live service: the current mock preview has demo bookings and demo payments only, and no live booking or payment is connected. The final version will replace this draft before live booking opens.",
    },
    {
      id: "scope",
      heading: "2. What this policy covers",
      body: "It applies to flight tickets bought through Uddol once live booking is connected.",
      points: [
        "Voluntary cancellation by the traveller or agency.",
        "Date changes and rescheduling of an existing ticket.",
        "Refunds, including taxes and fee deductions.",
        "Same-day voids where the airline permits them.",
        "No-shows and airline-initiated schedule changes.",
      ],
    },
    {
      id: "airline-rules",
      heading: "3. Airline fare rules come first",
      body: "Every ticket is issued under the airline's fare rules and conditions of carriage. Those rules decide whether a ticket can be cancelled or changed, what penalty applies and whether taxes are refundable. Uddol cannot offer a refund or change that the airline does not allow.",
    },
    {
      id: "requesting",
      heading: "4. How to request a cancellation or change",
      body: "Once live booking is connected, requests will start from your Uddol account so the request is tied to the ticket and passenger record. Preview bookings are demo records only and cannot be cancelled, changed or refunded.",
      points: [
        "Open the booking and choose Cancel, Change date or Refund request.",
        "Review the quote showing the airline penalty, any fare difference, taxes and Uddol's service fee before you confirm.",
        "Confirm in writing. A request is not final until you accept the quote and we send a confirmation.",
        "While live booking is not connected, there is no real ticket to cancel or change and no request can be submitted.",
      ],
    },
    {
      id: "fees",
      heading: "5. Uddol service charges",
      body: "Uddol may charge a service fee for processing a cancellation, refund or date change. The exact amount will be shown in the quote before you confirm and is separate from the airline's penalty and any fare difference.",
      points: [
        "Service fees are disclosed in BDT and are not deducted secretly from a refund.",
        "A fee may vary by cabin, route or whether the request is handled online or with assistance.",
        "Government taxes are passed through according to the airline's rules; Uddol does not keep them.",
      ],
    },
    {
      id: "refunds",
      heading: "6. Refund calculation and timing",
      body: "A refund is calculated from the amount the airline authorises, less any airline penalty, non-refundable taxes and Uddol's disclosed fee. The balance is returned to the original payment method.",
      points: [
        "Refunds are processed only after the airline approves the cancellation.",
        "Timing depends on the airline and the payment provider; a realistic estimate will be shown in the quote.",
        "Cash-out or payment-provider charges on mobile financial services may be deducted where the provider applies them.",
        "A refund cannot be paid to a different card or mobile wallet than the one used to pay.",
      ],
    },
    {
      id: "reschedule",
      heading: "7. Date changes and rescheduling",
      body: "A date change is subject to the fare family, seat availability on the new flight and the airline's change rules. The cost is the airline's change fee, any fare difference and Uddol's disclosed service fee.",
      points: [
        "The new date must be on the same routing and passenger booking unless the fare allows otherwise.",
        "A cheaper new fare does not produce a cash refund of the difference.",
        "If the new fare is more expensive, the difference is payable before the change is confirmed.",
        "A changed ticket keeps the rules attached to the original fare family where the airline requires it.",
      ],
    },
    {
      id: "void",
      heading: "8. Same-day void",
      body: "Where an airline allows a same-day void, a ticket issued and voided on the same calendar day may be cancelled without the normal cancellation penalty, less any Uddol service fee. Void availability differs by carrier and fare, and will be shown when you request it.",
    },
    {
      id: "no-show",
      heading: "9. No-shows",
      body: "If a passenger does not check in or board a flight, the airline may treat the ticket as a no-show. A no-show can reduce the refundable value or cancel the remaining segments, so tell us before departure if plans change. Any no-show fee is set by the airline.",
    },
    {
      id: "involuntary",
      heading: "10. Airline changes and cancellations",
      body: "If an airline changes or cancels a schedule, or denies boarding, the airline's rules determine whether you are rebooked or refunded. Uddol will explain the options and help raise the request, but the airline makes the decision.",
    },
    {
      id: "other-services",
      heading: "11. Hotels, holidays and visa services",
      body: "Stays, holidays, Umrah and visa support are sample previews only and cannot be booked or paid for; the visa inquiry form records a sample reference only. When live services open, each will have its own cancellation and refund terms shown before purchase. Visa fees are commonly non-refundable once an application is submitted, and any such rule will be stated clearly before payment.",
    },
    {
      id: "contact",
      heading: "12. Questions and disputes",
      body: "The Help centre and FAQ explain what is live today. A staffed support inbox and phone line are being connected; the contact details displayed on the Contact page are placeholders and are not monitored. Nothing in this policy removes a right you have under mandatory consumer law.",
    },
  ],
};

export const verticals = {
  stays: {
    title: "Stays",
    kicker: "Hotels, resorts and quiet guesthouses",
    body: "A hand-picked set of places to sleep — from Cox's Bazar beachfronts to Sylhet tea bungalows — is being prepared with hotel partners. Sample stays are open as a preview with search, filters and detail pages; room booking is not connected yet.",
  },
  holidays: {
    title: "Holidays",
    kicker: "Small-group trips, planned properly",
    body: "Short breaks and longer itineraries across Bangladesh and the region, with transport, stays and a local host included. Sample packages and dates are open as a preview; enquiry and booking are not connected yet.",
  },
  visa: {
    title: "Visa",
    kicker: "Paperwork, without the headache",
    body: "Document checklists, appointment guidance and application support for popular destinations. Sample visa services are open as a preview, and the inquiry form records a sample reference only; no application is submitted and visa services are not live yet.",
  },
};

export const verticalNotes = [
  {
    n: "01",
    title: "What opens first",
    body: "Mock-mode preview booking with sample fares and demo payment works now; live inventory and booking arrive as the booking partner is connected.",
  },
  {
    n: "02",
    title: "What stays the same",
    body: "Full prices, fare families in plain words and refund status shown on every result.",
  },
  {
    n: "03",
    title: "Open today",
    body: "Preview accounts (agency and individual), sample flight search and sample Stays, Holidays, Umrah and Visa pages are open. Live agency registration is paused until legal review.",
  },
];
