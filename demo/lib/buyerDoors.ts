import type {BuyerType} from './brokerage.ts';

/** The six buyer doors: one page per kind of buyer, in their own language, over the same listings, confidentiality
 *  agreement, review and fee (Karan, Dec 22: all six at once). Every door leads to the same buyer profile; `type` is
 *  the profile choice that fits, and the co-buyers door explains how a pair buys as one. The site pages
 *  (src/site/BuyerDoors.tsx) and the built page files (lib/siteMeta.ts, vite.config.mjs) all draw from this list, so
 *  the words stay in one place. Facts only: nothing here promises a feature the product does not have. */
export type BuyerDoor = {
  slug: string;
  /** The card name on the buy page. */
  name: string;
  /** The profile choice that fits this door, or null where each person picks their own (co-buyers). */
  type: BuyerType | null;
  title: string;
  lede: string;
  /** What their room and the listings show first: product facts, in their order of interest. */
  leads: {head: string; text: string}[];
  /** What Kalling checks before an owner sees their name. */
  verify: string[];
  /** Why this kind of buyer picks Kalling, one short paragraph. */
  why: string;
  /** The one line on the buy page's card. */
  card: string;
  meta: {title: string; description: string};
};

export const buyerDoors: BuyerDoor[] = [
  {
    slug: 'search-funds',
    name: 'Search funds',
    type: 'Search fund',
    title: 'Buying through Kalling as a search fund',
    lede: 'You are looking for one company to run for the next decade, and your search has a clock on it. Kalling answers requests within one business day, and every figure in a listing traces to a document and page, so your investor update writes itself.',
    leads: [
      {head: 'Financing reality, computed', text: 'The buy page runs the loan math on live listings, in code from each company\u2019s own numbers: the down payment, what the earnings must cover, what is left. You know whether the debt can work before you ask for a name.'},
      {head: 'The searcher questions, answered in the memorandum', text: 'Why the owner is selling, who holds the license after closing, and how the company runs day to day, in the owner\u2019s own answers, so your first meeting starts past page one.'},
      {head: 'Saved searches', text: 'Set your box once, by region and size, and new listings that fit come to you.'},
    ],
    verify: [
      'Who you are, and that your search capital is real: committed capital or your investor list.',
      'Your timeline, so sellers with a clock of their own are matched to buyers who are ready.',
      'The confidentiality agreement, signed per listing, before any name is shown.',
    ],
    why: 'Most searchers lose months to brokers who never write back. Kalling is built by people who have worked in search funds: requests are answered within one business day, the records are organized before you ask, and the owner has been told what a search fund is before you walk in.',
    card: 'A searcher and their investors, looking for one company to buy and run.',
    meta: {
      title: 'Buy an HVAC company as a search fund | Kalling',
      description: 'HVAC companies for sale in New Jersey and New York for search funds: sourced numbers, owner-dependence read from the records, and requests answered in one business day.',
    },
  },
  {
    slug: 'owner-operators',
    name: 'First-time buyers',
    type: 'Owner-operator',
    title: 'Buying your first company',
    lede: 'A good HVAC company is a job that pays like ownership. You do not need to have bought a business before: a named advisor walks you from first look to closing day, in plain words.',
    leads: [
      {head: 'Plain words everywhere', text: 'Every step says what happens next. If a term shows up, it is explained where it stands, not in a glossary.'},
      {head: 'What buying actually costs', text: 'The buy page shows the math on real listings: the down payment, the loan the earnings must carry, and what is left for you, computed from each company\u2019s own numbers.'},
      {head: 'Loan-sized listings', text: 'Most companies here sell with a government-backed loan. Each listing shows whether its earnings can cover one, before you fall in love with it.'},
      {head: 'A person who answers', text: 'One advisor by name, from your first request to the closing table.'},
    ],
    verify: [
      'Who you are and where your down payment comes from. Sellers hand their life\u2019s work to someone real.',
      'Your timeline, honestly stated. \u201cJust looking\u201d is a fine answer and is treated as one.',
      'The confidentiality agreement, signed per listing.',
    ],
    why: 'Listing sites leave you alone with a classified ad and a phone number. Kalling reviews your request within one business day, shows you the same organized records every other buyer sees, and never makes you pretend to know a term you have not met yet.',
    card: 'Buying the company you will run, often with a government-backed loan and a seller note.',
    meta: {
      title: 'Buy your first business: HVAC companies in NJ and NY | Kalling',
      description: 'First-time buyers get plain words, a named advisor, and per-listing loan math computed from the company\u2019s own numbers. HVAC companies for sale in New Jersey and New York.',
    },
  },
  {
    slug: 'hvac-companies',
    name: 'HVAC companies',
    type: 'Strategic HVAC operator',
    title: 'Adding a neighbor\u2019s book to yours',
    lede: 'You already run crews. What you are buying is a book of maintenance agreements, a bench of technicians and a territory that borders yours, and you want those facts first.',
    leads: [
      {head: 'The agreements, first', text: 'How much revenue repeats, and how the rest splits between service and installs, drawn from the company\u2019s own records.'},
      {head: 'The bench', text: 'How many technicians, how the team is shaped, and who holds the license, because you know exactly why that matters.'},
      {head: 'The territory', text: 'Where the company works, next to where you do, with every listing filtered by state and region.'},
      {head: 'Keep the name or fold it in', text: 'Your call, and your advisor has seen both go well. Sellers often care about this more than price, so it is worth deciding early.'},
    ],
    verify: [
      'Your company and its license, which also tells the seller their techs land somewhere real.',
      'How you plan to pay, so the offer you make is one you can close.',
      'The confidentiality agreement, signed per listing, and the owner approves each request before the name is shown, which matters when the buyer is a competitor.',
    ],
    why: 'Kalling speaks the trade: maintenance agreements, not portfolio synergies. Listings show the numbers a contractor actually checks, and the advisor has already asked the seller the questions you would ask.',
    card: 'An HVAC company adding a territory, a crew or a book of maintenance agreements.',
    meta: {
      title: 'Buy another HVAC company near yours | Kalling',
      description: 'For HVAC companies expanding in New Jersey and New York: maintenance agreements, technician bench and territory shown first, with every figure from the company\u2019s records.',
    },
  },
  {
    slug: 'private-equity',
    name: 'Private equity',
    type: 'Private equity / family office',
    title: 'Add-ons in New Jersey and New York',
    lede: 'You are building density, and your analysts\u2019 time is the scarce resource. Every figure in a Kalling data room traces to a document and page, so nothing gets checked twice.',
    leads: [
      {head: 'Pipeline by state and region', text: 'Filter listings to where your platform sits, so tuck-ins next door surface first.'},
      {head: 'Recurring revenue up front', text: 'The split between agreement revenue, service and installs is on the listing, from the company\u2019s own records.'},
      {head: 'A data room that cites itself', text: 'Figures carry their source document and page. Anything that did not tie was flagged to a person before you ever saw it.'},
      {head: 'Saved searches', text: 'Set your box by county and size; new fits come to you.'},
    ],
    verify: [
      'The fund and its committed capital, and the platform you are adding to where there is one.',
      'Who signs, so diligence conversations start with the right person.',
      'The confidentiality agreement, signed per listing.',
    ],
    why: 'Sellers at this size pick certainty and respect over the highest letter. Kalling prepares owners properly, keeps the process honest in both directions, and hands your team records that are already reconciled.',
    card: 'Funds building a group of service companies, with their own operators.',
    meta: {
      title: 'HVAC add-on acquisitions in NJ and NY | Kalling',
      description: 'Private equity add-ons: HVAC listings by county with recurring-revenue splits and data rooms where every figure cites its document and page.',
    },
  },
  {
    slug: 'family-offices',
    name: 'Family offices',
    type: 'Private equity / family office',
    title: 'A durable company, held longer',
    lede: 'You are not assembling a roll-up on a fund clock. You want one well-run company that compounds quietly, and a process that respects how you decide.',
    leads: [
      {head: 'Fewer, deeper briefs', text: 'The whole picture in one place: earnings over the years, management depth, and how the company runs when the owner is away.'},
      {head: 'License succession, answered', text: 'Who holds the license after closing is asked of the owner up front and answered in the memorandum, not discovered in diligence.'},
      {head: 'The earnings story', text: 'Years of records reconciled against each other, every figure with its source.'},
      {head: 'No countdown clocks', text: 'Take the time your process needs. Sellers are told honestly where things stand.'},
    ],
    verify: [
      'Source of funds and who decides, so the seller knows the offer is real and the process will not stall.',
      'Your intended hold and operator plan, in a sentence. Sellers care who runs it after them.',
      'The confidentiality agreement, signed per listing.',
    ],
    why: 'A direct line to the advisor, records that hold up, and no pressure theater. The companies Kalling lists are the kind worth holding: recurring revenue, real teams, owners who built something durable.',
    card: 'Patient capital holding one durable company, with its own operator.',
    meta: {
      title: 'Buy a durable HVAC company for the long hold | Kalling',
      description: 'For family offices: HVAC companies in New Jersey and New York with reconciled multi-year records, license succession settled, and a process without countdown clocks.',
    },
  },
  {
    slug: 'co-buyers',
    name: 'Buying together',
    type: null,
    title: 'Buying together',
    lede: 'A searcher and an operator. A family office and the manager who will run it. Two technicians and a backer. Pairs buy companies this size every day, and Kalling treats a pair as one buyer with two names.',
    leads: [
      {head: 'One deal, named roles', text: 'Who operates and who funds is named in the offer letter your advisor drafts with you, so the seller and the lender read the same story.'},
      {head: 'Both of you verified', text: 'Each of you is verified separately, and the seller sees both names and both checks before saying yes.'},
      {head: 'One advisor for the pair', text: 'Your advisor runs the offer as one: one price, one letter, both signatures.'},
      {head: 'Honest with the seller', text: 'Sellers like pairs: an operator who stays and capital that closes. Saying so plainly is part of the pitch.'},
    ],
    verify: [
      'Each buyer separately: identity, funds or capital, and timeline.',
      'That your agreement to buy together exists, in whatever form your lawyer gave it.',
      'The confidentiality agreement, signed per listing by each of you.',
    ],
    why: 'Marketplaces assume one buyer per deal, so pairs end up smuggled through a single account. Here, create a profile each, pick the buyer type that fits each of you, and tell your advisor you are buying together: from then on you are handled as one.',
    card: 'A pair, like a searcher and an operator, handled as one buyer with two names.',
    meta: {
      title: 'Buy a business together: co-buyers | Kalling',
      description: 'How two buyers acquire one HVAC company through Kalling: both verified, roles named in the offer, one advisor for the pair. New Jersey and New York.',
    },
  },
];

export const buyerDoorBySlug = (slug: string) => buyerDoors.find(d => d.slug === slug) || null;
