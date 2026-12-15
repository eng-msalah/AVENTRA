import type { Dictionary } from '../types';

/** Faq namespace — public FAQ and support pages. */
export const enFaq = {
  'faq.footer.faq': 'FAQ',
  'faq.hero.badge': 'KNOWLEDGE BASE // OPERATIONS DESK',
  'faq.hero.sync': 'OPS SYNC: OK',
  'faq.hero.docRef': 'DOC-REF #FAQ-2025.10',
  'faq.hero.audit': 'RESPONSES VERIFIED',
  'faq.hero.title': 'Frequently Asked Questions',
  'faq.hero.subtitle':
    'Rapid operational resolution for hotel allocations, flight blocks, escrow settlements, and partner agency workflows.',
  'faq.stat.sla.label': 'SLA Resolution',
  'faq.stat.sla.value': '99.4%',
  'faq.stat.response.label': 'Avg Response',
  'faq.stat.response.value': '< 180s',
  'faq.stat.sops.label': 'Verified SOPs',
  'faq.stat.sops.value': '148 Docs',
  'faq.stat.escrow.label': 'Escrow Protocol',
  'faq.stat.escrow.value': 'T+1 Fast',
  'faq.search.label': 'Search the knowledge base',
  'faq.search.placeholder':
    'Search for answers, error codes, PNRs, or policies... (e.g. \'refund policy\', \'PNR cancellation\')',
  'faq.search.clear': 'Clear search',
  'faq.search.results': 'Showing {count} of {total} questions',
  'faq.search.reset': 'Reset filters',
  'faq.search.empty': 'No answers match "{query}".',
  'faq.search.emptyHint': 'Try a shorter keyword, or pick a different category.',
  'faq.filter.label': 'Filter by category',
  'faq.group.count': '{count} Questions',
  'faq.group.hotels': 'Hotel Bookings & Room Allocations',
  'faq.group.payments': 'Payments, Settlements & Escrow',
  'faq.group.flights': 'Flight Charters & Passenger Manifests',
  'faq.group.security': 'Account, Security & Data Privacy',
  'faq.q.hotels.1': 'How do I modify dates, room occupancy, or cancel a confirmed hotel booking?',
  'faq.a.hotels.1':
    'Modifications can be processed directly through the Enterprise Bookings manifest up to 48 hours prior to check-in without penalty for Flexible Tier partner rates. For Non-Refundable inventory, date shifts require hotel supplier authorization. Cancellations trigger automated refund calculations based on the partner property’s contractual SLA window.',
  'faq.steps.hotels.1': 'Bookings → Select PNR → Modify Itinerary',
  'faq.chip.verified': 'Verified answer',
  'faq.chip.hotels.policy': 'Policy Ref: #HTL-MOD-402',
  'faq.chip.hotels.updated': 'Updated 3 days ago',
  'faq.q.hotels.2':
    'What is the exact distinction between Half Board (HB), Full Board (FB), and All-Inclusive (AI) packages?',
  'faq.a.hotels.2':
    'Half Board (HB) covers daily breakfast and dinner (beverages charged separately). Full Board (FB) includes breakfast, lunch, and dinner. All-Inclusive (AI) covers all scheduled meals, snacks, and local alcoholic/non-alcoholic refreshments across designated resort outlets as cataloged in your partner voucher metadata.',
  'faq.q.hotels.3': 'Can our agency request guaranteed adjoining rooms or specific high-floor room allocations?',
  'faq.a.hotels.3':
    'Special requests (e.g. adjoining suites, high-floor, king bedding) can be transmitted via the Special Remarks (OSI) field during checkout. While noted immediately on the hotel reservation system, binding guarantees apply solely to specific unit SKUs tagged as “Guaranteed Allocation” in the fleet rate grid.',
  'faq.q.hotels.4': 'What happens if a guest arrives at the property and the booking is not reflected in the hotel PMS?',
  'faq.a.hotels.4':
    'Every booking carries a direct Hotel Confirmation Number (HCN) alongside the Aviora PNR. If the front desk PMS fails to match the HCN, use “Instant Desk Dispatch” in the booking drawer. Our API will re-push the reservation telegraph in real time or trigger immediate re-accommodation under our Supplier Relocation Guarantee.',
  'faq.q.payments.1': 'What payment gateways are supported for client settlement and corporate billing?',
  'faq.a.payments.1':
    'We support enterprise virtual multi-currency credit lines via corporate Amex / Visa, SWIFT wire settlement (USD/EUR/GBP), Fawry Corporate Pay, and direct Agency Escrow balance drawdowns. Direct invoicing accounts require pre-cleared treasury collateral.',
  'faq.q.payments.2': 'How long do escrow releases and refund wire transfers typically take?',
  'faq.a.payments.2':
    'Escrow funds for cleared bookings are released according to your agency tier settlement cycle (T+1 for Enterprise Gold, T+3 for Standard Tier). Wire refunds processed via corporate card or SWIFT reflect within 2 to 5 business days. A cryptographic tracking token is minted for every wire reversal to provide instant visibility.',
  'faq.chip.payments.sla': 'FinOps SLA: 48-72h',
  'faq.chip.payments.reconciliation': 'Automated Reconciliation',
  'faq.chip.payments.audit': 'Real-time ledger audit active',
  'faq.q.payments.3': 'How does the dual-currency pricing (EGP / USD Equivalent) calculate daily exchange rates?',
  'faq.a.payments.3':
    'Rates are tied to the Central Bank mid-market fix and re-benchmarked every 60 minutes. Bookings created under locked escrow maintain an exchange rate guarantee for 24 hours from the creation timestamp, shielding your agency against intra-day forex volatility.',
  'faq.q.payments.4': 'Can we issue partial invoices or split charges between multiple corporate accounts?',
  'faq.a.payments.4':
    'Yes. Within the Billing Module, select “Split Billing” to divide an itinerary’s cost across up to 5 distinct corporate entities, or separate room folio charges from charter seat allotments. Separate VAT invoices are automatically generated.',
  'faq.q.flights.1': 'How do I issue emergency name corrections or passport number updates on charter flight tickets?',
  'faq.a.flights.1':
    'Charter passenger manifests freeze 6 hours before scheduled flight departure. Name corrections under 3 typographic characters can be pushed automatically with zero penalty via the Manifest editor. Full passenger substitutions require an urgent re-ticketing fee and validation against the Civil Aviation APIS security roster.',
  'faq.q.flights.2': 'What is the baggage allowance protocol for charter aircraft (e.g. Airbus A321 Sharm El Sheikh routes)?',
  'faq.a.flights.2':
    'Standard charter blocks allocate 1 piece × 20kg checked baggage plus 1 piece × 7kg cabin baggage per seat. Excess luggage slots must be pre-booked 24 hours prior via the Fleet logistics tab to ensure cargo trim balancing.',
  'faq.q.security.1': 'How do I configure role-based access control (RBAC) and two-factor authentication (2FA) for agency agents?',
  'faq.a.security.1':
    'Agency Administrators can define seat privileges under Settings → Team & Permissions. Enforce mandatory Hardware Token or TOTP 2FA for all booking desks. Custom roles allow restriction of margin overrides, refund releases, and bulk charter downloads.',
  'faq.steps.security.1': 'Settings → Team & Permissions',
  'faq.q.security.2': 'Is client passport and credit card data encrypted in transit and at rest?',
  'faq.a.security.2':
    'All customer telemetry, biometric passport records, and payment tokens are sealed utilizing AES-256-GCM encryption at rest and TLS 1.3 in transit. Payment instruments are vaulted directly inside Level 1 PCI-compliant hardware security modules (HSM) with strict zero-knowledge logging.',
  'faq.support.title': 'Still have questions or need immediate dispatch help?',
  'faq.support.badge': '24/7/365',
  'faq.support.body':
    'Our Enterprise Operations Desk is active around the clock. Average response time: under 3 minutes.',
  'faq.support.cta': 'Contact Operations Support',
  'faq.support.whatsapp': 'WhatsApp Emergency Desk',
  'faq.support.unavailable':
    'Support channels shown as unavailable have not been configured for this deployment.',
  'faq.res.manual.tag': 'V4.2 PDF',
  'faq.res.manual.title': 'Agency Operations Manual',
  'faq.res.manual.body':
    'Full walkthrough of our booking engine, PNR reconciliation, and multi-currency billing guidelines.',
  'faq.res.manual.cta': 'Download Handbook',
  'faq.res.api.tag': 'REST / GraphQL',
  'faq.res.api.title': 'Developer API Documentation',
  'faq.res.api.body':
    'Endpoints, webhooks, and rate limits for seamless flight-inventory caching and PMS booking integrations.',
  'faq.res.api.cta': 'Explore API Specs',
  'faq.res.sla.tag': 'SLA Rules',
  'faq.res.sla.title': 'Cancellation & Refund Matrices',
  'faq.res.sla.body':
    'Detailed penalty timetables, charter seat reallocation clauses, and hotel force majeure policies.',
  'faq.res.sla.cta': 'Review SLA Policy',
  'faq.resource.unavailable': 'This resource is not available in this deployment.',
} satisfies Dictionary;

/** Every translation key owned by the `faq` namespace. */
export type EnFaqKey = keyof typeof enFaq;
