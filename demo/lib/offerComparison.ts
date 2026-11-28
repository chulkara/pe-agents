// The rows of the offer comparison, shared by the owner's and the advisor's views.
import {extraTerms,offerMath,type SharedOffer} from './offerVersions.ts';
import {money} from './hvacValuation.ts';
import type {Transaction} from './transactions.ts';
export const termLabels:Record<typeof extraTerms[number],string>={expiresOn:'Offer expires on',noteInterest:'Seller-note interest',noteTerm:'Seller-note term',noteRepayment:'Seller-note repayment schedule',noteSecurity:'Seller-note security or subordination',earnoutPeriod:'Earnout period',earnoutConditions:'Earnout performance conditions',earnoutPayment:'Earnout payment timing',financingConditions:'Outstanding financing conditions',financingDeadline:'Financing deadline',transition:'Owner transition or involvement'};
const value=(s?:string)=>s?.trim()||'Not provided';
export const comparisonRows:[string,(o:SharedOffer)=>string][]=[['Headline maximum consideration',o=>money(o.terms.price)],['Fixed consideration',o=>money(offerMath(o.terms).fixed)],['Cash at close',o=>money(o.terms.cashAtClose)+` (${offerMath(o.terms).cashPercent}%)`],['Seller-note principal',o=>money(o.terms.sellerNote)],['Maximum contingent earnout',o=>money(o.terms.earnout)],['Offer type',o=>o.terms.kind],['Closing timeline',o=>o.terms.closeDays+' days from the agreed start, to be confirmed'],['Diligence and other conditions',o=>value(o.terms.conditions)],['Financing method',o=>value(o.terms.financing)],...extraTerms.map(k=>[termLabels[k],(o:SharedOffer)=>value(o.terms[k])] as [string,(o:SharedOffer)=>string]),['Received',o=>new Date(o.receivedAt).toLocaleDateString()],['Advisor note shared with you',o=>value(o.note)]];
// Owners read the same rows in plain words, and rows no shared offer fills in are left out.
const ownerLabels:Record<string,string>={'Headline maximum consideration':'Most it could pay, with the full earnout','Fixed consideration':'Price, not counting any earnout','Cash at close':'Cash at closing','Seller-note principal':'Seller note','Maximum contingent earnout':'Earnout, the most it can pay','Diligence and other conditions':'Conditions'};
export function ownerComparisonRows(offers:SharedOffer[]):[string,(o:SharedOffer)=>string][]{return comparisonRows.filter(([,fn])=>offers.some(o=>fn(o)!=='Not provided')).map(([label,fn])=>[ownerLabels[label]??label,fn]);}

// Which shared offers belong to a finished sale: every offer on a listing whose sale has closed, including
// backup offers received while that sale ran. Offers on any other listing stay open to compare, whenever they
// arrived. Offers from before listings were recorded on them fall back to the closed sale's own offer.
export function archivedOfferIds(offers:Pick<SharedOffer,'id'|'listingId'>[],txs:Pick<Transaction,'state'|'offerId'|'listingId'>[]):Set<string>{
  const closed=txs.filter(t=>t.state==='Closed'),listings=new Set(closed.map(t=>t.listingId).filter(Boolean));
  return new Set(offers.filter(o=>o.listingId?listings.has(o.listingId):closed.some(t=>t.offerId===o.id)).map(o=>o.id));
}

// A saved comparison choice only applies within one group of offers. If it picks nothing in this group
// (for example it names only an offer from a finished sale), the whole group shows.
export function visibleOffers<T extends {id:string}>(list:T[],selected:string[]|null):T[]{
  const sel=selected?.filter(id=>list.some(o=>o.id===id));return !sel?.length?list:list.filter(o=>sel.includes(o.id));
}
