// Area pages (the leapfrog plan's county pages, Dec 22): one page per region Kalling actually
// works in, naming its counties, so an owner or their assistant who asks Google or a chat
// assistant about selling in their county lands on a true, citable answer. The regions and the
// counties they cover are Kalling's own service-area definition; the state rules named on the
// pages come from the sale guide's sourced sections; no market figures are invented.
import {regions, regionState, type Region} from './brokerage.ts';

export type RegionPage = {slug: string; region: Region; state: 'NJ' | 'NY'; stateName: 'New Jersey' | 'New York'; counties: string[]; countyWord: 'County' | 'borough'; meta: {title: string; description: string}};

const countiesByRegion: Record<Region, string[]> = {
  'North Jersey': ['Bergen', 'Essex', 'Hudson', 'Passaic', 'Morris', 'Sussex', 'Warren'],
  'Central Jersey': ['Middlesex', 'Somerset', 'Union', 'Hunterdon', 'Mercer'],
  'South Jersey': ['Camden', 'Burlington', 'Gloucester', 'Salem', 'Cumberland'],
  'Jersey Shore': ['Monmouth', 'Ocean', 'Atlantic', 'Cape May'],
  'New York City': ['Manhattan', 'Brooklyn', 'Queens', 'the Bronx', 'Staten Island'],
  'Long Island': ['Nassau', 'Suffolk'],
  'Hudson Valley': ['Putnam', 'Orange', 'Dutchess', 'Ulster', 'Sullivan', 'Columbia', 'Greene'],
  'Westchester & Rockland': ['Westchester', 'Rockland'],
};

const slugFor = (r: Region) => r.toLowerCase().replace(/ & /g, '-').replace(/ /g, '-');
export const listNames = (names: string[], word: string) => names.length === 1 ? names[0] + ' ' + word : names.slice(0, -1).join(', ') + ' and ' + names.at(-1) + (word ? ' ' + (word === 'County' ? 'counties' : word === 'borough' ? 'boroughs' : word) : '');

export const regionPages: RegionPage[] = regions.map(region => {
  const state = regionState(region), stateName = state === 'NJ' ? 'New Jersey' : 'New York';
  const counties = countiesByRegion[region], countyWord = region === 'New York City' ? 'borough' as const : 'County' as const;
  return {slug: slugFor(region), region, state, stateName, counties, countyWord, meta: {
    title: `Sell an HVAC business in ${region} | Kalling`,
    description: `Selling a heating, cooling or refrigeration company in ${region}: a free private valuation from your own numbers, the state filings, and verified buyers.`,
  }};
});

export const regionPageBySlug = (slug: string) => regionPages.find(p => p.slug === slug);
