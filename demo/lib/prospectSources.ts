// Public sources beyond the NJ license list: state business filings (NJ and NY), New York City home
// improvement licenses, company websites and review listings. Everything here is read by code, never by a
// model: each fact keeps the exact words it came from and where they were found, so a person can check it.
// Only fictional files are loaded in this cut (see sourcingSample.ts). Real lists wait for Karan and the attorney.
import {clean,splitLine,titleCase,isoDate,type LicenseRecord} from './sourcing.ts';

export type FilingRecord={entityId:string;name:string;type:string;formed:string;status:string;state:'NJ'|'NY';agent:string;principal:string;address:string;city:string;zip:string;county:string;lastReport:string;source:string};
export type WebsitePage={url:string;title:string;retrievedAt:string;text:string};
export type WebsiteSnapshot={site:string;businessName:string;pages:WebsitePage[]};
export type ReviewExcerpt={date:string;text:string};
export type ReviewListing={businessName:string;zip:string;listing:string;url:string;retrievedAt:string;count:number;rating:number;lastReview:string;excerpts:ReviewExcerpt[]};
export type ProspectSources={filings:FilingRecord[];websites:WebsiteSnapshot[];reviews:ReviewListing[];labels:string[]};
export const emptySources=():ProspectSources=>({filings:[],websites:[],reviews:[],labels:[]});

/** Where a fact came from. `quote` is the exact text, `url` the page or `ref` the record. */
export type SourceRef={kind:'License record'|'State filing'|'City license'|'Company website'|'Review listing'|'Named input';label:string;ref:string;url?:string;quote?:string;date?:string};

/** A business name from an all-capitals state file, in ordinary case, keeping legal suffixes and acronyms. */
export function businessCase(s:string){
  const t=clean(s,200);if(t!==t.toUpperCase())return t;
  return titleCase(t).replace(/\b(Llc|Pllc|Llp|Lp|Pc|Hvacr?|Nyc|Nj|Ny|Usa)\b/g,m=>m.toUpperCase()).replace(/\bA\/c\b/g,'A/C');
}
/** Business names that point to heating and cooling work. Used to keep HVAC firms from lists that cover every trade. */
export const hvacName=/\b(heating|cooling|air[\s-]*condition\w*|a\/c|hvacr?|mechanical|refrigeration|comfort|climate|boilers?|furnaces?)\b/i;
/** Comparable form of a business or person name: no punctuation, legal suffixes or "and"/"&". */
export function nameKey(s:string){
  return clean(s,200).toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9 ]/g,' ')
    .replace(/\b(llc|l l c|inc|incorporated|corp|corporation|co|company|ltd|pc|pllc|the|and)\b/g,' ').replace(/\s+/g,' ').trim();
}
const streetKey=(s:string)=>clean(s,200).toLowerCase().replace(/\b(road)\b/g,'rd').replace(/\b(lane)\b/g,'ln').replace(/\b(drive)\b/g,'dr').replace(/\b(street)\b/g,'st').replace(/\b(avenue)\b/g,'ave').replace(/\b(court)\b/g,'ct').replace(/[^a-z0-9]/g,'');

function table(text:string){
  const lines=text.replace(/^﻿/,'').split(/\r?\n/).filter(l=>l.trim());if(lines.length<2)throw Error('The file needs a header row and at least one row.');
  const sep=lines[0].includes('\t')?'\t':',',head=splitLine(lines[0],sep).map(h=>clean(h,80));
  return {head,rows:lines.slice(1,50001).map(l=>splitLine(l,sep))};
}
/** The first column whose header matches, trying the patterns in order of preference. */
function find(head:string[],...patterns:RegExp[]){for(const re of patterns){const i=head.findIndex(h=>re.test(h));if(i>=0)return i;}return -1;}

/** A state business filing list: New Jersey's business records shape or New York's "Active Corporations" open data. */
export function parseFilingList(text:string,state:'NJ'|'NY',source:string):{filings:FilingRecord[];skipped:number}{
  const {head,rows}=table(text);
  const c={
    id:find(head,/^dos\s*id$/i,/^(business|entity)\s*(id|number)$/i,/^id$/i),
    name:find(head,/^current\s*entity\s*name$/i,/^(business|entity|corporation)\s*name$/i,/^name$/i),
    type:find(head,/^(business|entity)\s*type$/i,/^type$/i),
    formed:find(head,/^initial\s*dos\s*filing\s*date$/i,/original\s*filing/i,/formation|incorporat/i,/filing\s*date|date\s*filed/i),
    status:find(head,/^(entity|business)?\s*status$/i),
    agent:find(head,/^registered\s*agent(\s*name)?$/i),
    principal:find(head,/^ceo\s*name$/i,/^(principal|owner|managing\s*member)(\s*name)?$/i),
    address:find(head,/^location\s*address(\s*1)?$/i,/^(main\s*)?business\s*address$/i,/^principal\s*address$/i,/^ceo\s*address\s*1$/i,/^dos\s*process\s*address\s*1$/i,/^address(\s*1)?$/i,/^street$/i),
    city:find(head,/^location\s*city$/i,/^city$/i,/^ceo\s*city$/i,/^dos\s*process\s*city$/i),
    zip:find(head,/^location\s*zip/i,/^zip/i,/^ceo\s*zip/i,/^dos\s*process\s*zip/i,/postal/i),
    county:find(head,/^county$/i,/county/i),
    lastReport:find(head,/annual\s*report|last\s*report|biennial/i),
  };
  if(c.id<0)throw Error('Could not find an entity ID column (for example "DOS ID" or "Business ID").');
  if(c.name<0)throw Error('Could not find the business name column.');
  if(c.formed<0)throw Error('Could not find the date the business was formed (for example "Initial DOS Filing Date").');
  const g=(r:string[],i:number,max=200)=>i<0?'':clean(r[i],max);
  const filings:FilingRecord[]=[];let skipped=0;const seen=new Set<string>();
  for(const r of rows){
    const entityId=g(r,c.id,40).toUpperCase(),name=g(r,c.name),formed=isoDate(g(r,c.formed));
    if(!entityId||!name||!formed||seen.has(entityId)){skipped++;continue;}
    seen.add(entityId);
    filings.push({entityId,name:businessCase(name),type:g(r,c.type,80),formed,status:g(r,c.status,80)||'Active',state,agent:titleCase(g(r,c.agent,120)),principal:titleCase(g(r,c.principal,120)),
      address:titleCase(g(r,c.address)),city:titleCase(g(r,c.city,80)),zip:g(r,c.zip,10).slice(0,5),county:titleCase(g(r,c.county,60).replace(/\s+county$/i,'')),lastReport:isoDate(g(r,c.lastReport,40)),source:clean(source,120)});
  }
  return {filings,skipped};
}

/** New York City's licensed home improvement contractors whose business name points to heating and cooling.
 *  New York has no statewide HVAC license, so in the city this list and the state filings stand in for one. */
export function parseCityLicenses(text:string,source:string):{records:LicenseRecord[];skipped:number}{
  const {head,rows}=table(text);
  const c={
    no:find(head,/^(dca\s*)?licen[cs]e\s*(no|num|number|#)$/i),business:find(head,/^business\s*name$/i),dba:find(head,/dba|trade\s*name/i),
    category:find(head,/^business\s*category$/i,/^industry$/i,/licen[cs]e\s*category/i),status:find(head,/^licen[cs]e\s*status$/i,/^status$/i),
    issued:find(head,/initial\s*issuance/i,/licen[cs]e\s*creation/i,/first\s*issue/i),expires:find(head,/expir/i),
    building:find(head,/^address\s*building$/i),street:find(head,/^address\s*street(\s*name)?$/i,/^street$/i,/^address$/i),
    city:find(head,/^address\s*city$/i,/^city$/i),zip:find(head,/^address\s*zip/i,/^zip/i),borough:find(head,/borough/i),
  };
  if(c.no<0||c.business<0)throw Error('Could not find the license number and business name columns.');
  if(c.category<0)throw Error('Could not find the business category column, so home improvement contractors cannot be told apart.');
  if(c.issued<0)throw Error('Could not find the date each license was first issued.');
  const g=(r:string[],i:number,max=200)=>i<0?'':clean(r[i],max);
  const boroughCounty:Record<string,string>={brooklyn:'Kings',queens:'Queens',manhattan:'New York',bronx:'Bronx','staten island':'Richmond'};
  const records:LicenseRecord[]=[];let skipped=0;const seen=new Set<string>();
  for(const r of rows){
    const name=g(r,c.business),dba=g(r,c.dba),licenseNo=g(r,c.no,40).toUpperCase(),first=isoDate(g(r,c.issued,40));
    if(!/home\s*improvement/i.test(g(r,c.category))||!(hvacName.test(name)||hvacName.test(dba))||!licenseNo||!first||seen.has(licenseNo)){skipped++;continue;}
    seen.add(licenseNo);const borough=g(r,c.borough,40).toLowerCase();
    records.push({licenseNo,name:businessCase(dba||name),address:titleCase([g(r,c.building,20),g(r,c.street)].filter(Boolean).join(' ')),city:titleCase(g(r,c.city,80)||borough),state:'NY',zip:g(r,c.zip,10).slice(0,5),
      county:boroughCounty[borough]||'',firstLicensed:first,expires:isoDate(g(r,c.expires,40)),status:g(r,c.status,60),kind:'NYC home improvement license',business:businessCase(dba||name)});
  }
  return {records,skipped};
}

/** New York heating and cooling businesses from the state filings, as owners to consider. The owner is the
 *  CEO named in the filing when there is one; otherwise the letter goes to the business. */
export function filingProspects(filings:FilingRecord[]):LicenseRecord[]{
  return filings.filter(f=>f.state==='NY'&&hvacName.test(f.name)).map(f=>({licenseNo:'NYDOS-'+f.entityId,name:f.principal||f.name,address:f.address,city:f.city,state:'NY',zip:f.zip,county:f.county,
    firstLicensed:f.formed,expires:'',status:f.status,kind:'NY business filing' as const,business:f.name}));
}

/** Every owner to consider, once each: NJ licensees, New York City licensees, then New York filings that are
 *  not already on the city list under the same business name. */
export function combineAnchors(nj:LicenseRecord[],city:LicenseRecord[],nyFilings:FilingRecord[]):LicenseRecord[]{
  const onCityList=new Set(city.map(r=>nameKey(r.business||r.name)));
  return [...nj,...city,...filingProspects(nyFilings).filter(r=>!onCityList.has(nameKey(r.business||'')))];
}

// ----- Websites -----------------------------------------------------------------------------------------
export type WebFact={key:'copyright'|'founded'|'family'|'successor'|'technicians'|'trucks'|'employees'|'hiring'|'area'|'service';value:string;num?:number;quote:string;url:string;retrievedAt:string};
export const serviceLines:[string,RegExp][]=[
  ['Installation and replacement',/\b(install(ation|s|ing)?|replac(e|ement|ing))\b/i],['Repair',/\brepairs?\b/i],
  ['Maintenance plans',/\b(maintenance|service|comfort)\s+(plans?|agreements?|programs?|club|memberships?)\b|\btune-?ups?\b/i],
  ['Commercial work',/\bcommercial\b/i],['Refrigeration',/\brefrigerat\w*|walk-?in (coolers?|freezers?)/i],['Boilers and hydronic heat',/\b(boilers?|hydronic|radiant)\b/i],
  ['Ductless and mini-splits',/\b(ductless|mini-?splits?)\b/i],['Heat pumps',/\bheat pumps?\b/i],['Indoor air quality',/\b(indoor air|air quality|air purif\w*|humidif\w*)\b/i],
];
const sentences=(t:string)=>(t.replace(/\s+/g,' ').match(/[^.!?]+(?:[.!?]+|$)/g)||[]).map(s=>s.trim()).filter(s=>s.length>=8&&s.length<=360);
/** Facts a person can check on the page: the sentence each came from is kept word for word. */
export function readWebsite(w:WebsiteSnapshot):WebFact[]{
  const out:WebFact[]=[];const add=(f:Omit<WebFact,'url'|'retrievedAt'>,p:WebsitePage)=>{if(!out.some(x=>x.key===f.key&&x.value===f.value))out.push({...f,url:p.url,retrievedAt:p.retrievedAt});};
  for(const p of w.pages)for(const s of sentences(p.text)){
    let m=s.match(/(?:©|\(c\)|copyright)\s*(?:(?:19|20)\d\d\s*[-–]\s*)?((?:19|20)\d\d)/i);
    if(m)add({key:'copyright',value:m[1],num:+m[1],quote:s},p);
    m=s.match(/\b(?:since|established(?:\s+in)?|founded(?:\s+in)?|in business since|serving[^.]{0,60}?since)\s+((?:19|20)\d\d)\b/i);
    if(m)add({key:'founded',value:m[1],num:+m[1],quote:s},p);
    if(/\bfamily[- ](owned|operated|run)\b/i.test(s))add({key:'family',value:'Family owned',quote:s},p);
    if(/(&|\band)\s+sons?\b|\b(second|third|next)[- ]generation\b|\b(my|our)\s+(son|daughter|nephew|niece)s?\b[^.]{0,80}\b(runs?|manages?|leads?|took over|will take over|is taking over|joined|now oversees)\b/i.test(s))add({key:'successor',value:'A family successor is mentioned',quote:s},p);
    m=s.match(/\b(\d{1,3})\s+(?:(?:licensed|certified|full[- ]time|experienced|nate[- ]certified|trained|skilled)\s+)*(?:service\s+)?(?:technicians|techs|installers)\b/i);
    if(m&&+m[1]>0)add({key:'technicians',value:m[1]+' technicians',num:+m[1],quote:s},p);
    m=s.match(/\bfleet of (\d{1,3})\b|\b(\d{1,3})\s+(?:service\s+)?(?:trucks|vans|vehicles)\b/i);
    if(m&&+(m[1]||m[2])>0)add({key:'trucks',value:(m[1]||m[2])+' service vehicles',num:+(m[1]||m[2]),quote:s},p);
    m=s.match(/\bteam of (\d{1,3})\b|\b(\d{1,3})\s+employees\b/i);
    if(m&&+(m[1]||m[2])>0)add({key:'employees',value:(m[1]||m[2])+' people',num:+(m[1]||m[2]),quote:s},p);
    if(/\b(now hiring|we('| a)re hiring|join our team|open positions)\b/i.test(s))add({key:'hiring',value:'Hiring',quote:s},p);
    m=s.match(/\b(?:serving|service area[^.]{0,10}|we serve)\b[^.]{0,140}?\b([A-Z][a-z]+(?:,\s*[A-Z][a-z]+)*(?:,?\s*and\s+[A-Z][a-z]+)?\s+[Cc]ount(?:y|ies))/);
    if(m)add({key:'area',value:m[1].replace(/\s+/g,' '),quote:s},p);
    for(const [label,re] of serviceLines)if(re.test(s))add({key:'service',value:label,quote:s},p);
  }
  // The latest copyright year on the site is the one that says when it was last touched.
  const years=out.filter(f=>f.key==='copyright');if(years.length>1){const keep=years.reduce((a,b)=>(b.num||0)>(a.num||0)?b:a);return out.filter(f=>f.key!=='copyright'||f===keep);}
  return out;
}

// ----- Matching sources to an owner ----------------------------------------------------------------------
export type LinkBasis='Same address'|'Owner named in the filing'|'Same business name'|'Address on the website';
export type Linked={filing?:{record:FilingRecord;basis:LinkBasis};website?:{snapshot:WebsiteSnapshot;basis:LinkBasis;facts:WebFact[]};reviews?:{listing:ReviewListing;basis:LinkBasis};notes:string[]};
const sameAddress=(a:{address:string;zip:string},b:{address:string;zip:string})=>!!a.address&&!!b.address&&a.zip===b.zip&&streetKey(a.address)===streetKey(b.address);

/** Finds the filing, website and review listing that belong to an owner. A match needs the same address, or
 *  the owner named in the filing in the same town. Two equally good candidates means no match: a person decides. */
export function linkSources(r:LicenseRecord,src:ProspectSources):Linked{
  const notes:string[]=[];let filing:Linked['filing'];
  if(r.kind==='NY business filing'){const f=src.filings.find(x=>'NYDOS-'+x.entityId===r.licenseNo);if(f)filing={record:f,basis:'Same business name'};}
  else{
    const byAddress=src.filings.filter(f=>f.state===r.state&&sameAddress(f,r));
    const person=nameKey(r.name),byName=src.filings.filter(f=>f.state===r.state&&(nameKey(f.agent)===person||nameKey(f.principal)===person)&&(f.zip===r.zip||(!!f.city&&f.city===r.city)));
    const byBusiness=r.business?src.filings.filter(f=>f.state===r.state&&nameKey(f.name)===nameKey(r.business||'')):[];
    const pick=(xs:FilingRecord[],basis:LinkBasis)=>{if(xs.length===1)filing={record:xs[0],basis};else if(xs.length>1)notes.push(`${xs.length} state filings could belong to this owner, so none was used. Check them by hand.`);};
    if(byAddress.length)pick(byAddress,'Same address');else if(byName.length)pick(byName,'Owner named in the filing');else if(byBusiness.length)pick(byBusiness,'Same business name');
  }
  const business=filing?.record.name||r.business||'';
  let website:Linked['website'];
  const byName=business?src.websites.filter(w=>nameKey(w.businessName)===nameKey(business)):[];
  const street=streetKey(r.address),byAddr=street?src.websites.filter(w=>w.pages.some(p=>streetKey(p.text).includes(street)&&p.text.includes(r.zip))):[];
  const site=byName.length===1?{s:byName[0],basis:'Same business name' as LinkBasis}:byName.length===0&&byAddr.length===1?{s:byAddr[0],basis:'Address on the website' as LinkBasis}:null;
  if(site)website={snapshot:site.s,basis:site.basis,facts:readWebsite(site.s)};
  else if(byName.length>1||byAddr.length>1)notes.push('More than one website could belong to this owner, so none was used.');
  const name=website?.snapshot.businessName||business;
  const rv=name?src.reviews.filter(x=>nameKey(x.businessName)===nameKey(name)&&x.zip===r.zip):[];
  const reviews=rv.length===1?{listing:rv[0],basis:'Same business name' as LinkBasis}:undefined;
  return {filing,website,reviews,notes};
}
