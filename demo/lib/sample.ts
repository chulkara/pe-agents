// Seeds a fictional owner portal (Pat Russo, Russo Heating & Air) entirely in memory, through the same
// store calls an advisor and an owner make, so the one-tap sample shows the real product, not a mock-up.
import {localPortalStore,memoryBytes} from './portalStore.ts';
import type {SaleReadyInput} from './saleReady.ts';

export const OWNER={name:'Pat Russo',email:'pat@russohvac.test'},ADVISOR={name:'Karan',email:'karan@kalling.test'};
const due=(days:number)=>new Date(Date.now()+days*864e5).toISOString().slice(0,10);
export function memoryKV(){const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);}};}

/** One figure the sample's records genuinely do not support: the commercial vs residential revenue
 *  split. The sale-ready page shows the "Missing - ask the seller" state with this ask, and the
 *  portal's Coming up list carries the matching follow-up step, so both trace to this one record. */
export const sampleMissingSplit={
  label:'Commercial share of revenue',
  ask:'What share of your revenue is commercial work? A rough split from your job list or invoices is fine.',
  step:'Tell us your commercial vs residential revenue split',
} as const;

export const sampleSaleReady=(requests:{title:string;status:string}[]):SaleReadyInput=>({
  businessName:'Russo Heating & Air',
  // commercialPct is unanswered: the sample's records do not show the split, so it is 0 here,
  // listed in `unanswered` (it moves nothing) and shown as a missing figure with its ask.
  inputs:{revenue:2600000,ownerPay:168000,netProfit:243000,addBacks:0,maintenancePct:30,agreements:420,commercialPct:0,newConstructionPct:10,technicians:6,ownerRole:'runs-everything',topCustomerPct:9,years:19,trend:'growing',licenseHolder:'owner-only'},
  addBacks:[{item:'One-time legal settlement',amount:40000,evidence:'pl-2025.pdf, page 1'},{item:'Personal vehicle',amount:12000,evidence:''}],
  basisSources:{revenue:'pl-2025.pdf, page 1',netProfit:'pl-2025.pdf, page 1',ownerPay:'tax-return-2025.pdf, page 3'},
  unanswered:['commercialPct'],
  missing:[{label:sampleMissingSplit.label,ask:sampleMissingSplit.ask}],
  requests,asOf:new Date().toISOString().slice(0,10),
  buyerFit:{total:9,strong:4,byType:{'Owner-operator':4,'Strategic HVAC operator':3,'Search fund':2},basis:'listing'},
});

/** The records Kalling asks the sample owner for, and where each stands. seedSample builds the portal's
 *  document requests from this list, and the public valuation page's numbers band counts it (lib/sampleNumbers.ts),
 *  so both always describe the same fictional sample. */
export const sampleRequests=[
  {title:'Profit and loss statements, 2023 to 2025',needed:'Your yearly profit and loss statements.',why:'Buyers and lenders start here.',sharing:'Shared with approved buyers after they sign an NDA.',status:'Accepted'},
  {title:'Business tax returns, 2023 to 2025',needed:'The full returns, all pages.',why:'Lenders check the returns against the statements.',sharing:'Shared with buyers after a letter of intent.',status:'Accepted'},
  {title:'Year-to-date financials for 2026',needed:'This year so far.',why:'Shows the business is still on track.',sharing:'Shared with approved buyers.',status:'Open'},
  {title:'Maintenance agreement list',needed:'A list or export of active plans. Customer names can be hidden.',why:'Agreements are a big part of the price.',sharing:'Shared with approved buyers.',status:'Accepted'},
  {title:'Licenses and insurance',needed:'Your master HVACR license and current insurance certificates.',why:'Buyers check who holds the license.',sharing:'Shared with buyers after a letter of intent.',status:'Open'},
  {title:'Team overview',needed:'Roles and years with you. No names needed.',why:'Buyers want to know who stays.',sharing:'Shared with approved buyers.',status:'Accepted'},
] as const;

/** Builds Pat Russo's fictional portal through the same store calls a real advisor and owner make. */
export async function seedSample(kv:ReturnType<typeof memoryKV>){
  const bytes=memoryBytes(),common={firmId:'sample',firmName:'Kalling',team:[ADVISOR.name],kv,bytes};
  const firm=localPortalStore({...common,actor:{side:'firm',name:ADVISOR.name,email:ADVISOR.email}});
  const owner=localPortalStore({...common,actor:{side:'seller',name:OWNER.name,email:OWNER.email}});
  const id=await firm.create({companyId:'sample-russo',businessName:'Russo Heating & Air',ownerName:OWNER.name,ownerEmail:OWNER.email,help:{name:ADVISOR.name,email:ADVISOR.email},welcome:'Pat, welcome. Everything about your sale happens here, privately. Start with the questions about your business, then send the records on the list when you can.'});
  await owner.acceptInvite(OWNER.email,await firm.invite(id));
  await firm.setRequestsHidden(id,false);
  const contact={name:ADVISOR.name,email:ADVISOR.email};
  for(const {title,needed,why,sharing} of sampleRequests)await firm.saveRequest(id,{title,needed,why,sharing,contact,due:due(14)});
  const b=await firm.load(id);
  for(const r of b.requests){const s=sampleRequests.find(x=>x.title===r.title)?.status;if(s==='Accepted')await firm.review(r.id,'Accepted','');}
  await owner.saveAnswers(id,{history:'My father started the business in 2007 with one van out of our garage in Green Brook. I took it over in 2014 and we have grown to six technicians.',services:'Mostly residential service and replacement across Somerset and Middlesex counties, from Green Brook out to Bridgewater and Edison, about 420 maintenance plans, and a few small commercial accounts.'});
  await firm.saveBuyer(id,{name:'Buyer 1, owner-operator',summary:'A licensed HVAC service manager from Central Jersey, planning to buy with an SBA loan.',stage:'Reviewing information'});
  await firm.saveBuyer(id,{name:'Buyer 2, regional company',summary:'A heating and cooling company expanding into Somerset County.',stage:'Under NDA'});
  await firm.saveSteps(id,[{text:'Answer the questions about your business',owner:'You',due:due(7),done:false},{text:'Send year-to-date financials for 2026',owner:'You',due:due(10),done:false},{text:sampleMissingSplit.step,owner:'You',due:due(12),done:false},{text:'Introductory call with Buyer 1, with Karan on the line',owner:'Firm',due:due(5),done:false}]);
  const after=await firm.load(id);
  await firm.shareSaleReady(id,sampleSaleReady(after.requests.map(r=>({title:r.title,status:r.status}))),'Pat, here is where the business stands this month. Our estimate is the range above. The single biggest thing you can work on is the master HVACR license: if a second licensed contractor joins the team, buyers see much less risk. Four of six records are in, so we are close. This is an estimate to plan with, not an appraisal or an offer.');
  return {id,owner};
}


/** Fictional offers for the home page's "Selling with Kalling" panel. Each price is a stated share of the sample
 *  valuation's middle (worked out by saleReadyReport from the inputs above), so every figure shown traces to these
 *  named inputs. They are labelled Sample wherever they appear. */
export const sampleOfferTerms=[
  {buyer:'Buyer 1',kind:'Owner-operator',shareOfMid:1.0,cashAtClosingPct:80,sellerNotePct:20},
  {buyer:'Buyer 4',kind:'HVAC company',shareOfMid:1.04,cashAtClosingPct:90,sellerNotePct:10},
  {buyer:'Buyer 7',kind:'Search fund',shareOfMid:0.97,cashAtClosingPct:75,sellerNotePct:25},
] as const;

/** The sample offers with their prices: each is its share of the valuation's middle, rounded to the nearest $10,000. */
export function sampleOffers(valuationMid:number){
  return sampleOfferTerms.map(o=>({...o,price:Math.round(valuationMid*o.shareOfMid/10000)*10000}));
}
