// "Your plan" for buyers (Dec 8, after Zillow's Plan tab): the steps from profile to closing, each marked done from the
// buyer's real records, with exactly one next step. Plain words; computed, never written by a model.
import type {Offer,AccessRequest} from './brokerage.ts';
import type {VerificationState} from './buyerVerification.ts';

export type PlanStatus='done'|'next'|'later';
export type PlanStepKey='profile'|'financing'|'alerts'|'request'|'approved'|'offer'|'close';
export type PlanStep={key:PlanStepKey;title:string;why:string;status:PlanStatus};
export type PlanInput={profile:boolean;financing:VerificationState[];alertsSaved:boolean;access:Pick<AccessRequest,'status'>[];offers:Pick<Offer,'status'>[]};

const steps:[PlanStepKey,string,string][]=[
  ['profile','Create your buyer profile','Advisors use it to approve your requests quickly. Sellers see your buyer type, not your contact details.'],
  ['financing','Show how you’d pay','Upload proof of funds or a lender letter. Owners take verified buyers more seriously.'],
  ['alerts','Save what you’re looking for','Set a price range and regions so matching companies come to you.'],
  ['request','Request a company','Sign the listing’s confidentiality agreement to ask for its name and documents.'],
  ['approved','Get approved','An advisor reviews your request, usually within one business day.'],
  ['offer','Make an offer','Send an indication of interest or a letter of intent from the listing page.'],
  ['close','Close with your advisor','Your advisor coordinates diligence, the lender and the license transfer through closing.'],
];

export function buyerPlan(i:PlanInput):PlanStep[]{
  const live=i.offers.filter(o=>o.status!=='Withdrawn'&&o.status!=='Declined');
  const done:Record<PlanStepKey,boolean>={
    profile:i.profile,
    financing:i.financing.some(s=>s==='Submitted'||s==='In review'||s==='Verified'),
    alerts:i.alertsSaved,
    request:i.access.some(a=>a.status!=='Withdrawn'),
    approved:i.access.some(a=>a.status==='Approved'),
    offer:live.length>0,
    close:live.some(o=>o.status==='Accepted'),
  };
  let next=false;
  return steps.map(([key,title,why])=>{const status:PlanStatus=done[key]?'done':next?'later':(next=true,'next');return {key,title,why,status};});
}
/** "3 of 7 done" */
export const planProgress=(p:PlanStep[])=>`${p.filter(s=>s.status==='done').length} of ${p.length} done`;
