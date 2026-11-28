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

// Which shared offers belong to a finished sale. They fold under "Offers you compared"; any offer received
// after that sale began (a newer listing, before or after its own sale starts) stays open to compare.
export function archivedOfferIds(offers:Pick<SharedOffer,'id'|'receivedAt'>[],txs:Pick<Transaction,'state'|'offerId'|'createdAt'>[]):Set<string>{
  const closed=txs.filter(t=>t.state==='Closed');if(!closed.length)return new Set();
  const began=Math.max(...closed.map(t=>Date.parse(t.createdAt)||0));
  return new Set(offers.filter(o=>closed.some(t=>t.offerId===o.id)||(Date.parse(o.receivedAt)||0)<=began).map(o=>o.id));
}
