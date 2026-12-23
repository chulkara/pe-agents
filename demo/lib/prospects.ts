// Owners to consider, with every reason sourced. Builds on rankProspects (sourcing.ts): the license record's
// reasons stay as they are, and the other public sources add or take away points. Code computes every number;
// each signal carries the record or the exact words it came from.
import {rankProspects,type Prospect,type SourcingState,type Tier as BaseTier} from './sourcing.ts';
import {linkSources,emptySources,foundingFact,type Linked,type SourceRef,type WebFact} from './prospectSources.ts';
import type {Buyer,Region} from './brokerage.ts';

export type Tier=BaseTier|'Check first';
export type Signal={key:string;text:string;points:number;tone:'toward'|'against'|'check'|'info';source:SourceRef};
export type SizeBand={low:number;high:number;count:number;unit:'technicians'|'service vehicles';input:NamedInput;source:SourceRef};
export type SizeRange='In range'|'Likely under $1M'|'Likely over $5M'|'Likely over $8M'|'Size unknown';
export type SizeFilter='target'|'stretch'|'all';
export type RichProspect=Omit<Prospect,'tier'>&{tier:Tier;links:Linked;signals:Signal[];size:SizeBand|null;range:SizeRange;business:string;
  /** Set when the owner's name comes from the linked state filing because the record itself names only the business. */
  ownerFromFiling?:boolean};

/** A figure Kalling assumes, named and sourced so it can be checked and changed. */
export type NamedInput={label:string;low:number;high:number;source:{title:string;url:string}};
const simpro={title:'Simpro, "20+ HVAC Industry Statistics 2026" (June 15, 2026)',url:'https://simprogroup.com/blog/hvac-industry-statistics-2026'};
export const revenuePerTechnician:NamedInput={label:'Revenue per field technician',low:150000,high:250000,source:simpro};
export const revenuePerVehicle:NamedInput={label:'Revenue per service truck',low:290000,high:310000,source:simpro};
/** Kalling's range: heating and cooling companies with $1M to $5M in revenue. Up to $8M when an owner wants Kalling
 *  to run the sale (Karan, Dec 16), but letters aim at $1M to $5M. */
export const targetRevenue={low:1000000,high:5000000,most:8000000};

const yearsAgo=(iso:string,today:string)=>Math.floor((Date.parse(today+'T12:00:00Z')-Date.parse(iso.slice(0,10)+'T12:00:00Z'))/(365.25*864e5));
const nice=(iso:string)=>new Date(iso.slice(0,10)+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const webRef=(f:WebFact):SourceRef=>({kind:'Company website',label:new URL(f.url).hostname.replace(/^www\./,''),ref:f.url,url:f.url,quote:f.quote,date:f.retrievedAt.slice(0,10)});
export const usd=(n:number)=>n>=1e6?'$'+(n/1e6).toFixed(n%1e6?1:0).replace(/\.0$/,'')+'M':'$'+Math.round(n/1000)+'K';

/** Revenue band from what the website says: technicians first, then service vehicles. Null when it says neither. */
export function sizeBand(facts:WebFact[]):SizeBand|null{
  // Pages that disagree (3 technicians on one, 12 on another) give no band: the size is unknown and shown, never
  // decided by page order (Codex review of #108).
  const one=(k:WebFact['key'])=>{const xs=facts.filter(f=>f.key===k&&f.num);return new Set(xs.map(f=>f.num)).size>1?'conflict':xs[0];};
  const tc=one('technicians'),vc=one('trucks');if(tc==='conflict'||(!tc&&vc==='conflict'))return null;
  const t=tc as WebFact|undefined,v=vc as WebFact|undefined;
  const [f,input,unit]=t?[t,revenuePerTechnician,'technicians' as const]:v?[v,revenuePerVehicle,'service vehicles' as const]:[null,null,null];
  if(!f||!input||!unit||!f.num)return null;
  return {low:f.num*input.low,high:f.num*input.high,count:f.num,unit,input,source:webRef(f)};
}
export function sizeRange(b:SizeBand|null):SizeRange{
  if(!b)return 'Size unknown';
  return b.high<targetRevenue.low?'Likely under $1M':b.low>targetRevenue.most?'Likely over $8M':b.low>targetRevenue.high?'Likely over $5M':'In range';
}

const badStanding=/revoked|dissolved|forfeit|inactive|cancel|not in good standing|withdrawn|suspended|void/i;
const firstName=(full:string)=>full.trim().split(/\s+/)[0]||'';

/** The signals for one owner, from the license record and every linked source. */
export function signalsFor(p:Prospect,links:Linked,today:string):Signal[]{
  const r=p.record,out:Signal[]=[];
  const lic:SourceRef={kind:r.kind==='NY business filing'?'State filing':r.kind==='NYC home improvement license'?'City license':'License record',label:r.kind||'NJ master HVACR license',ref:r.licenseNo.replace(/^NYDOS-/,'DOS ID '),date:r.firstLicensed};
  out.push({key:'tenure',text:p.reason.split('; ')[0],points:0,tone:p.years>=25?'toward':'info',source:lic});
  if(p.sharedAddress===0)out.push({key:'sole',text:'No other licensee at the same address',points:0,tone:'toward',source:{...lic,date:undefined}});
  else out.push({key:'shared',text:`${p.sharedAddress} other licensee${p.sharedAddress===1?'':'s'} at the same address, so a handover may be easier`,points:0,tone:'info',source:{...lic,date:undefined}});
  if(p.renewalDue)out.push({key:'renewal',text:`License renewal due ${nice(r.expires)}`,points:0,tone:'toward',source:{...lic,date:r.expires}});
  const f=links.filing?.record;
  if(f){
    const ref:SourceRef={kind:'State filing',label:`${f.state} business filing`,ref:`${f.state==='NY'?'DOS ID':'Business ID'} ${f.entityId}`,date:f.formed};
    const age=yearsAgo(f.formed,today);
    if(r.kind!=='NY business filing'&&age>=25)out.push({key:'formed',text:`${f.name} formed in ${f.formed.slice(0,4)} (${age} years ago)`,points:8,tone:'toward',source:ref});
    if(badStanding.test(f.status))out.push({key:'standing',text:`The state filing says "${f.status}". Check the business is still trading before writing.`,points:0,tone:'check',source:{...ref,date:undefined}});
    else if(f.lastReport&&yearsAgo(f.lastReport,today)>=2)out.push({key:'report',text:`Last annual report filed ${nice(f.lastReport)}`,points:0,tone:'info',source:{...ref,date:f.lastReport}});
  }
  const business=f?.name||r.business||'';
  const sonsInName=/(&|\band)\s+sons?\b/i.test(business);
  const facts=links.website?.facts||[];
  const successor=facts.find(x=>x.key==='successor');
  if(successor)out.push({key:'successor',text:'The website mentions a family successor, so a sale may not be the plan',points:-20,tone:'against',source:webRef(successor)});
  else if(sonsInName)out.push({key:'successor',text:`"${business}" suggests a family successor, so a sale may not be the plan`,points:-20,tone:'against',source:f?{kind:'State filing',label:`${f.state} business filing`,ref:`${f.state==='NY'?'DOS ID':'Business ID'} ${f.entityId}`}:lic});
  if(links.website){
    const cr=facts.find(x=>x.key==='copyright'),this_=+today.slice(0,4);
    if(cr?.num&&cr.num<=this_-3)out.push({key:'stale',text:`Website last updated in ${cr.num} (its copyright line)`,points:6,tone:'toward',source:webRef(cr)});
    if(!successor&&!sonsInName){const page=links.website.snapshot.pages[0];out.push({key:'nosuccessor',text:'The website names no successor',points:4,tone:'toward',source:{kind:'Company website',label:new URL(page.url).hostname.replace(/^www\./,''),ref:page.url,url:page.url,date:page.retrievedAt.slice(0,10)}});}
    const fy=foundingFact(facts),founded=fy==='conflict'?null:fy;
    if(founded?.num&&this_-founded.num>=25&&!out.some(s=>s.key==='formed')&&r.kind!=='NY business filing')out.push({key:'founded',text:`Serving customers since ${founded.num} (${this_-founded.num} years)`,points:5,tone:'toward',source:webRef(founded)});
    const hiring=facts.find(x=>x.key==='hiring');
    if(hiring)out.push({key:'hiring',text:'Hiring, so the business is still growing',points:0,tone:'info',source:webRef(hiring)});
  }else out.push({key:'nosite',text:'No website found in the loaded lists',points:0,tone:'info',source:{kind:'Company website',label:'Not found',ref:'None of the loaded websites matched this owner'}});
  const rv=links.reviews?.listing;
  if(rv){
    const ref:SourceRef={kind:'Review listing',label:rv.listing,ref:rv.url,url:rv.url,date:rv.retrievedAt.slice(0,10)};
    if(rv.lastReview&&yearsAgo(rv.lastReview,today)>=1)out.push({key:'quiet',text:`No new reviews since ${nice(rv.lastReview)}`,points:3,tone:'toward',source:{...ref,date:rv.lastReview}});
    const first=firstName(r.name),recent=rv.excerpts.filter(e=>yearsAgo(e.date,today)<2);
    const named=first.length>2?recent.filter(e=>new RegExp('\\b'+first.replace(/[^A-Za-z]/g,'')+'\\b','i').test(e.text)):[];
    if(named.length>=3)out.push({key:'owner-named',text:`Customers name ${first} in ${named.length} of the last ${recent.length} reviews, so buyers will ask how the business runs without the owner`,points:0,tone:'info',source:{...ref,quote:named[0].text,date:named[0].date}});
  }
  return out;
}

/** Ranks owners with every source taken into account. Hidden by default: owners clearly outside $1M to $5M. With
 *  'stretch', owners likely between $5M and $8M are shown too, as later letters. */
export function rankWithSignals(s:SourcingState,today=new Date().toISOString().slice(0,10),filter:{region?:Region|'';size?:SizeFilter}={}):{prospects:RichProspect[];hiddenBySize:number}{
  const src=s.sources||emptySources();let hidden=0;const out:RichProspect[]=[];
  for(const p of rankProspects(s,today,{region:filter.region})){
    const links=linkSources(p.record,src),signals=signalsFor(p,links,today),size=sizeBand(links.website?.facts||[]),range=sizeRange(size);
    const outside=range==='Likely under $1M'||range==='Likely over $8M'||(range==='Likely over $5M'&&filter.size!=='stretch');
    if(filter.size!=='all'&&outside){hidden++;continue;}
    const score=p.score+signals.reduce((n,x)=>n+x.points,0);
    const base:BaseTier=score>=70?'Contact first':score>=50?'Worth a letter':'Later';
    // Size first: an owner likely outside $1M to $5M is a later letter even with a filing to check, so the larger
    // owners in the "Up to $8M" view never rank ahead of owners in range (review of #114). The check still shows.
    const inRange=range==='In range'||range==='Size unknown';
    const tier:Tier=!inRange?'Later':signals.some(x=>x.tone==='check')?'Check first':base;
    const business=links.filing?.record.name||links.website?.snapshot.businessName||p.record.business||'';
    const principal=links.filing?.record.principal||'',namesOnlyBusiness=!!p.record.business&&p.record.name.toLowerCase()===p.record.business.toLowerCase();
    const ownerFromFiling=namesOnlyBusiness&&!!principal;
    out.push({...p,record:ownerFromFiling?{...p.record,name:principal}:p.record,score,tier,links,signals,size,range,business,...(ownerFromFiling?{ownerFromFiling}:{})});
  }
  // Owners to check sit right after the first letters: a quick look decides whether to write at all.
  const order:Record<Tier,number>={'Contact first':0,'Check first':1,'Worth a letter':2,'Later':3};
  // Within a tier, owners in range (or of unknown size) come before larger ones, whatever their scores (third review
  // of #114); then the score decides.
  const big=(p:RichProspect)=>p.range==='Likely over $5M'||p.range==='Likely over $8M'?1:0;
  out.sort((a,b)=>order[a.tier]-order[b.tier]||big(a)-big(b)||b.score-a.score||b.years-a.years||a.record.name.localeCompare(b.record.name));
  return {prospects:out,hiddenBySize:hidden};
}

/** Registered buyers who look in the owner's region. Counts only, from the buyer list: no price is guessed. */
export function buyerInterest(buyers:Buyer[],region:Region|null){
  if(!region)return {region,total:0,byType:{} as Record<string,number>,soon:0,verified:0};
  const xs=buyers.filter(b=>b.status!=='Restricted'&&b.regions.includes(region)),byType:Record<string,number>={};
  for(const b of xs)byType[b.type]=(byType[b.type]||0)+1;
  return {region,total:xs.length,byType,soon:xs.filter(b=>b.timeline==='Ready now'||b.timeline==='Within 6 months').length,verified:xs.filter(b=>b.status==='Verified').length};
}
