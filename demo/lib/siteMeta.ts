/** One place for every public page's title and description. The browser sets them while people browse
 *  (src/site/BrokerSite.tsx), and the build writes them into each page's own HTML file (vite.config.mjs), so
 *  search and answer engines read the right words without running the app. Plain words, under 160 characters. */

import {buyerDoors} from './buyerDoors.ts';
import {publishedArticles} from './articles.ts';
import {regionPages} from './regionPages.ts';

export const SITE_ORIGIN = 'https://kalling.co';

export type PageMeta = {title: string; description: string};

export const pageMeta: Record<string, PageMeta> = {
  '': {
    title: 'Kalling: sell or buy an HVAC company in New Jersey and New York',
    description:
      'Kalling brokers HVAC and refrigeration companies in New Jersey and New York: a free private valuation, confidential listings and vetted buyers. You pay only if it sells.',
  },
  sell: {
    title: 'Sell your HVAC company | Kalling',
    description:
      'How selling with Kalling works: a free private valuation, your records organized, an anonymous listing, vetted buyers and offers compared by what you take home.',
  },
  maximize: {
    title: 'Maximize your HVAC company\u2019s value | Kalling',
    description:
      'Raise what your HVAC company is worth before you sell: steady social posts, lighter office work, search visibility, branding and a website that books visits.',
  },
  plans: {
    title: 'Buyer plans: Free and Plus | Kalling',
    description:
      'Kalling buyer plans: browse teaser listings free, or go Plus for the whole marketplace and the right to request information on any listing.',
  },
  guide: {
    title: 'Selling an HVAC company in NJ and NY: the guide | Kalling',
    description:
      'The free guide to selling a heating and cooling company in New Jersey and New York: licenses, state filings, SBA financing and what buyers check, with sources.',
  },
  resources: {
    title: 'Resources for HVAC owners and buyers | Kalling',
    description:
      'Plain-words guides and tools for owners selling and buyers acquiring HVAC companies in New Jersey and New York, each checked against its sources.',
  },
  press: {
    title: 'Press | Kalling',
    description: 'Press information for Kalling, the brokerage for HVAC companies in New Jersey and New York.',
  },
  customers: {
    title: 'Customers | Kalling',
    description:
      'Fictional sample stories showing how a sale runs on Kalling, from the first estimate to closing day. Real owner stories will live here as sales close.',
  },
  'how-kalling-works': {
    title: 'How Kalling works | Kalling',
    description:
      'The five steps of a sale with Kalling: a private valuation, checked records, an anonymous teaser, offers side by side and a prepared close. A person approves every step.',
  },
  'license-check': {
    title: 'Who holds the license after you sell? | Kalling',
    description:
      'Check what happens to the master HVACR license when a New Jersey or New York heating and cooling company is sold, and what a buyer will ask.',
  },
  value: {
    title: 'What is my HVAC company worth? | Kalling',
    description:
      'A free private valuation for HVAC companies in New Jersey and New York, worked out from your own numbers, with what would raise the price. Never published.',
  },
  listings: {
    title: 'HVAC companies for sale in NJ and NY | Kalling',
    description:
      'Anonymous listings of heating and cooling companies for sale in New Jersey and New York. Every listing is published by an advisor with the owner\u2019s approval.',
  },
  buy: {
    title: 'Buy an HVAC company | Kalling',
    description:
      'How buying with Kalling works for search funds, owner-operators, HVAC companies and investors: one profile, confidential listings and sourced numbers to closing day.',
  },
  account: {
    title: 'Your buyer account | Kalling',
    description: 'Saved listings, confidentiality agreements and documents for Kalling buyers.',
  },
  stories: {
    title: 'Owner stories | Kalling',
    description: 'Stories from owners of one-of-a-kind businesses around New Jersey and New York.',
  },
};

for (const d of buyerDoors) pageMeta['buy/' + d.slug] = d.meta;
for (const a of publishedArticles()) pageMeta['resources/' + a.slug] = {title: a.title + ' | Kalling', description: a.summary};
for (const r of regionPages) pageMeta['sell/' + r.slug] = r.meta;

/** Pages whose built file carries a JSON-LD card, so answer engines read who wrote what and when. */
export const pageJsonLd: Record<string, object> = {};
for (const a of publishedArticles()) {
  const url = SITE_ORIGIN + '/resources/' + a.slug;
  pageJsonLd['resources/' + a.slug] = {
    '@context': 'https://schema.org', '@type': 'Article',
    headline: a.title, description: a.summary, url, mainEntityOfPage: url,
    datePublished: a.published, dateModified: [a.published, a.checkedOn].sort().at(-1),
    author: {'@type': 'Organization', name: 'Kalling', url: SITE_ORIGIN + '/'},
  };
}

/** The sitemap date per page: an article moves when it is checked or published, the rest with the build. */
export const lastmodFor = (page: string, buildDay: string) => {
  const a = page.startsWith('resources/') ? publishedArticles().find(x => 'resources/' + x.slug === page) : null;
  return a ? [a.published || '', a.checkedOn].sort().at(-1) || buildDay : buildDay;
};

/** The pages the sitemap lists: public, stable and meant to be found. Account pages and token links stay out. */
export const indexedPages: string[] = ['', 'sell', ...regionPages.map(r => 'sell/' + r.slug), 'maximize', 'value', 'guide', 'license-check', 'resources', ...publishedArticles().map(a => 'resources/' + a.slug), 'buy', ...buyerDoors.map(d => 'buy/' + d.slug), 'listings', 'plans', 'press', 'customers', 'how-kalling-works'];
