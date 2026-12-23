// One page on an owner before anyone writes to them: who they are, why now, what the business looks like,
// roughly how big it is, who might buy it, what to ask, and where every line came from. Built in code from the
// linked public sources; nothing is written by a model, and every number is computed here.
import {tenurePhrase,type LetterDetails} from './sourcing.ts';
import {serviceLines,foundingFact,type SourceRef,type WebFact} from './prospectSources.ts';
import {usd,buyerInterest,targetRevenue,type RichProspect} from './prospects.ts';
import {describeTypes} from './matching.ts';
import type {Buyer} from './brokerage.ts';

export type Cited={text:string;src:number[]};
export type OwnerBrief={
  title:string;owner:string;place:string;recordId:string;tier:string;
  whyNow:Cited[];watch:Cited[];facts:{label:string;value:string;src:number[]}[];services:Cited[];
  size:Cited&{range:string};buyers:Cited;questions:string[];sources:(SourceRef&{n:number})[];matching:string[];
};

/** A buyer-list source line, so buyer counts trace to something a person can open. */
const buyerListRef=(n:number,region:string):SourceRef=>({kind:'Named input',label:"Kalling's buyer list",ref:`${n} registered buyer${n===1?'':'s'} who chose ${region}`});

export function ownerBrief(p:RichProspect,buyers:Buyer[],today=new Date().toISOString().slice(0,10)):OwnerBrief{
  const sources:(SourceRef&{n:number})[]=[];
  const cite=(s:SourceRef)=>{const k=[s.kind,s.ref,s.quote||''].join('|');const hit=sources.find(x=>[x.kind,x.ref,x.quote||''].join('|')===k);if(hit)return hit.n;const n=sources.length+1;sources.push({...s,n});return n;};
  const r=p.record,f=p.links.filing?.record,w=p.links.website,rv=p.links.reviews?.listing,facts=w?.facts||[];
  const lic:SourceRef={kind:r.kind==='NY business filing'?'State filing':r.kind==='NYC home improvement license'?'City license':'License record',label:r.kind||'NJ master HVACR license',ref:r.licenseNo.replace(/^NYDOS-/,'DOS ID '),date:r.firstLicensed};
  const licN=cite(lic);
  const filingRef=f?{kind:'State filing' as const,label:`${f.state} business filing`,ref:`${f.state==='NY'?'DOS ID':'Business ID'} ${f.entityId}`,date:f.formed}:null;
  const filingN=filingRef?cite(filingRef):0;
  const web=(x:WebFact):SourceRef=>({kind:'Company website',label:new URL(x.url).hostname.replace(/^www\./,''),ref:x.url,url:x.url,quote:x.quote,date:x.retrievedAt.slice(0,10)});
  const fact=(k:WebFact['key'])=>facts.find(x=>x.key===k);

  const whyNow=p.signals.filter(s=>s.tone==='toward').map(s=>({text:s.text,src:[cite(s.source)]}));
  const watch=p.signals.filter(s=>s.tone==='against'||s.tone==='check'||(s.tone==='info'&&['owner-named','hiring','report','shared'].includes(s.key))).map(s=>({text:s.text,src:[cite(s.source)]}));
  if(p.range==='Likely under $1M'||p.range==='Likely over $8M')watch.push({text:`${p.range} in revenue, outside the $1M to $8M Kalling takes on`,src:p.size?[cite(p.size.source)]:[]});
  if(p.range==='Likely over $5M')watch.push({text:`Likely over $5M in revenue${p.size?` (about ${usd(p.size.low)} to ${usd(p.size.high)})`:''}: above Kalling's usual $1M to $5M. Kalling takes on up to $8M when the owner wants it to run the sale, so confirm the size on the first call.`,src:p.size?[cite(p.size.source)]:[]});

  const out:OwnerBrief['facts']=[];const add=(label:string,value:string,src:number[])=>{if(value)out.push({label,value,src});};
  add('Owner',r.name,[p.ownerFromFiling&&filingN?filingN:licN]);
  add(r.kind==='NY business filing'?'State filing':'License',`${r.kind||'NJ master HVACR license'} ${r.licenseNo.replace(/^NYDOS-/,'')}. ${tenurePhrase(r,p.years)}`,[licN]);
  if(f&&filingRef){const n=filingN;add('Business',`${f.name}${f.type?`, ${f.type}`:''}, formed ${f.formed.slice(0,4)}. Status: ${f.status}`,[n]);
    if(f.agent&&f.agent!==r.name)add('Registered agent',f.agent,[n]);}
  else if(p.business)add('Business',p.business,[licN]);
  if(w){const page=w.snapshot.pages[0];add('Website',new URL(page.url).hostname.replace(/^www\./,''),[cite({kind:'Company website',label:new URL(page.url).hostname.replace(/^www\./,''),ref:page.url,url:page.url,date:page.retrievedAt.slice(0,10)})]);}
  // Pages that disagree on the founding year: every year is shown with its page, marked for a person to check.
  const fy=foundingFact(facts);
  if(fy==='conflict'){const all=facts.filter(x=>x.key==='founded');add('On the website since',`The pages disagree: ${[...new Set(all.map(x=>x.value))].join(' or ')}. Check before using either`,all.map(x=>cite(web(x))));}
  else if(fy)add('On the website since',fy.value,[cite(web(fy))]);
  for(const [k,label] of [['family','Ownership'],['technicians','Technicians'],['trucks','Service vehicles'],['employees','Team'],['area','Service area']] as const){
    const x=fact(k);if(x)add(label,x.value,[cite(web(x))]);
  }
  add('Address',[r.address,r.city,r.county&&r.county+' County',r.state].filter(Boolean).join(', '),[licN]);
  if(rv)add('Reviews',`${rv.count} on ${rv.listing}, ${rv.rating.toFixed(1)} average, latest ${rv.lastReview}`,[cite({kind:'Review listing',label:rv.listing,ref:rv.url,url:rv.url,date:rv.retrievedAt.slice(0,10)})]);

  const services=serviceLines.map(([label])=>facts.find(x=>x.key==='service'&&x.value===label)).filter((x):x is WebFact=>!!x).map(x=>({text:x.value,src:[cite(web(x))]}));

  const size:OwnerBrief['size']=p.size?{
    text:`About ${usd(p.size.low)} to ${usd(p.size.high)} in revenue: ${p.size.count} ${p.size.unit} on the website at ${usd(p.size.input.low)} to ${usd(p.size.input.high)} each (${p.size.input.label.toLowerCase()}). ${p.range==='In range'?`Inside Kalling's ${usd(targetRevenue.low)} to ${usd(targetRevenue.high)} range.`:p.range+'.'}`,
    src:[cite(p.size.source),cite({kind:'Named input',label:p.size.input.label,ref:p.size.input.source.title,url:p.size.input.source.url})],range:p.range}
    :{text:'Not enough public information to estimate size. Ask how many technicians and trucks they run.',src:[],range:p.range};

  const bi=buyerInterest(buyers,p.region);
  const buyersLine:Cited=!p.region?{text:'Region not known, so buyer interest cannot be counted.',src:[]}
    :bi.total?{text:`${bi.total} registered buyer${bi.total===1?'':'s'} look in ${p.region}: ${describeTypes(bi.byType)}. ${bi.soon} plan${bi.soon===1?'s':''} to buy within 6 months; ${bi.verified} verified.`,src:[cite(buyerListRef(bi.total,p.region))]}
    :{text:`No registered buyers look in ${p.region} yet.`,src:[]};

  const has=(k:string)=>p.signals.some(s=>s.key===k),svc=(l:string)=>services.some(s=>s.text===l);
  const questions=[
    has('successor')?'Is a family member taking over, or would you consider a sale too?':'If you stepped back tomorrow, who would run the business?',
    svc('Maintenance plans')?'How many customers are on a maintenance plan, and how many renew each year?':'Do customers sign up for yearly maintenance?',
    !p.size?'Roughly how many technicians and trucks do you run?':'',
    svc('Commercial work')?'How much of your work is commercial, and is any of it under contract?':'',
    has('owner-named')?'Which customers still ask for you personally?':'',
    'What would matter most to you for your team and customers after a sale?',
  ].filter(Boolean).slice(0,5);

  const matching=[
    p.links.filing?`State filing matched by: ${p.links.filing.basis.toLowerCase()}.`:'',
    w?`Website matched by: ${w.basis.toLowerCase()}.`:'',
    p.links.reviews?`Review listing matched by: ${p.links.reviews.basis.toLowerCase()}.`:'',
    ...p.links.notes,
  ].filter(Boolean);

  return {title:p.business||r.name,owner:r.name,place:[r.city,p.region].filter(Boolean).join(', '),recordId:r.licenseNo,tier:p.tier,
    whyNow,watch,facts:out,services,size,buyers:buyersLine,questions,sources,matching};
}

/** What the first letter may say, taken from the brief's public records only. */
export function letterDetails(p:RichProspect):LetterDetails&{mentions:string[]}{
  const f=p.links.filing?.record,fy=foundingFact(p.links.website?.facts||[]),founded=fy==='conflict'?null:fy;
  const business=p.business||undefined;
  // "In business since" only when the business's own website says so, and only one year; a filing date is not a claim
  // about service.
  const since=founded?.value;
  const mentions=[
    p.record.kind==='NY business filing'?`Registered in New York since ${p.record.firstLicensed.slice(0,4)} (state filing, DOS ID ${p.record.licenseNo.replace(/^NYDOS-/,'')})`:`License year ${p.record.firstLicensed.slice(0,4)} (${p.record.kind||'NJ master HVACR license'} ${p.record.licenseNo})`,
    business?`Business name "${business}" (${f?'state filing':p.links.website?'website':'license record'})`:'',
    business&&since?`In business since ${since} (website: "${founded!.quote.replace(/\s+/g,' ')}")`:'',
    p.record.city?`Town: ${p.record.city} (license record)`:'',
  ].filter(Boolean);
  return {business,since,mentions};
}
