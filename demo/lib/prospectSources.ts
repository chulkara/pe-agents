// Public sources beyond the NJ license list: state business filings (NJ and NY), New York City home
// improvement licenses, company websites and review listings. Everything here is read by code, never by a
// model: each fact keeps the exact words it came from and where they were found, so a person can check it.
// Only fictional files are loaded in this cut (see sourcingSample.ts). Real lists wait for Karan and the attorney.
import {clean,csvRows,splitLine,titleCase,isoDate,type LicenseRecord} from './sourcing.ts';

/** `state` is the state whose records the filing comes from; `addressState` is where its address is. They differ for a
 *  New York filing of a business located in New Jersey, for example. */
export type FilingRecord={entityId:string;name:string;type:string;formed:string;status:string;state:'NJ'|'NY';agent:string;principal:string;address:string;city:string;zip:string;county:string;lastReport:string;source:string;addressState:string};
export type WebsitePage={url:string;title:string;retrievedAt:string;text:string};
/** chosenFor: an advisor added this site for one owner (the license or filing number), so it links to that owner alone. */
export type WebsiteSnapshot={site:string;businessName:string;pages:WebsitePage[];chosenFor?:string;chosenBy?:string};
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

function table(text:string){
  const lines=csvRows(text);if(lines.length<2)throw Error('The file needs a header row and at least one row.');
  const sep=lines[0].includes('\t')?'\t':',',head=splitLine(lines[0],sep).map(h=>clean(h,80));
  return {head,rows:lines.slice(1,50001).map(l=>splitLine(l,sep))};
}
/** The first column whose header matches, trying the patterns in order of preference. */
function find(head:string[],...patterns:RegExp[]){for(const re of patterns){const i=head.findIndex(h=>re.test(h));if(i>=0)return i;}return -1;}

const STATES:Record<string,string>={ALABAMA:'AL',ALASKA:'AK',ARIZONA:'AZ',ARKANSAS:'AR',CALIFORNIA:'CA',COLORADO:'CO',CONNECTICUT:'CT',DELAWARE:'DE','DISTRICT OF COLUMBIA':'DC',FLORIDA:'FL',GEORGIA:'GA',HAWAII:'HI',IDAHO:'ID',ILLINOIS:'IL',INDIANA:'IN',IOWA:'IA',KANSAS:'KS',KENTUCKY:'KY',LOUISIANA:'LA',MAINE:'ME',MARYLAND:'MD',MASSACHUSETTS:'MA',MICHIGAN:'MI',MINNESOTA:'MN',MISSISSIPPI:'MS',MISSOURI:'MO',MONTANA:'MT',NEBRASKA:'NE',NEVADA:'NV','NEW HAMPSHIRE':'NH','NEW JERSEY':'NJ','NEW MEXICO':'NM','NEW YORK':'NY','NORTH CAROLINA':'NC','NORTH DAKOTA':'ND',OHIO:'OH',OKLAHOMA:'OK',OREGON:'OR',PENNSYLVANIA:'PA','RHODE ISLAND':'RI','SOUTH CAROLINA':'SC','SOUTH DAKOTA':'SD',TENNESSEE:'TN',TEXAS:'TX',UTAH:'UT',VERMONT:'VT',VIRGINIA:'VA',WASHINGTON:'WA','WEST VIRGINIA':'WV',WISCONSIN:'WI',WYOMING:'WY','PUERTO RICO':'PR'};
const CODES=new Set(Object.values(STATES));
/** The state a ZIP code belongs to, for the states around Kalling's market; '' for any other ZIP. */
export function zipState(zip:string){
  const z=Number(zip.replace(/\D/g,'').slice(0,3));if(!/^\d{5}/.test(zip.trim()))return '';
  // ZIP codes that cross a state line: Fishers Island, NY uses 06390, and 005 is New York (Holtsville).
  const five=zip.trim().slice(0,5);if(five==='06390')return 'NY';if(z===5)return 'NY';
  return z>=70&&z<=89?'NJ':z>=100&&z<=149?'NY':z>=150&&z<=196?'PA':z>=60&&z<=69?'CT':z>=10&&z<=27?'MA':'';
}
/** A US state as its two-letter code, from the code or the full name; '' when it is neither. */
export function usState(s:string){const t=s.replace(/\s+/g,' ').trim().toUpperCase();return CODES.has(t)?t:STATES[t]||'';}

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
    county:find(head,/^county$/i,/county/i),
    lastReport:find(head,/annual\s*report|last\s*report|biennial/i),
  };
  if(c.id<0)throw Error('Could not find an entity ID column (for example "DOS ID" or "Business ID").');
  if(c.name<0)throw Error('Could not find the business name column.');
  if(c.formed<0)throw Error('Could not find the date the business was formed (for example "Initial DOS Filing Date").');
  // Each address is a group of columns (street, city, state, zip). Groups are tried in order for every row, and the
  // first with a street is used whole, so a blank location falls back to the next address, never to a mix of two.
  // New York's file has full Location, CEO and DOS Process groups; New Jersey's pairs "Main Business Address" with
  // plain City, State and Zip columns, so only those groups borrow the plain columns.
  const plain={city:find(head,/^city$/i),state:find(head,/^state$/i),zip:find(head,/^zip(\s*code)?$/i,/^postal/i)};
  const group=(prefix:string,borrow:boolean)=>{const m=(re:string)=>find(head,new RegExp('^'+prefix+'\\s*'+re+'$','i'));
    const own={city:m('city'),state:m('state'),zip:m('zip(\\s*code)?')};
    return {street:m('address(\\s*1)?'),city:own.city>=0||!borrow?own.city:plain.city,state:own.state>=0||!borrow?own.state:plain.state,zip:own.zip>=0||!borrow?own.zip:plain.zip};};
  const groups=[group('location',false),group('(main\\s*)?business',true),group('principal',true),group('ceo',false),group('dos\\s*process',false),group('',true),
    {street:find(head,/^street$/i),...plain}].filter(x=>x.street>=0);
  const g=(r:string[],i:number,max=200)=>i<0?'':clean(r[i],max);
  const filings:FilingRecord[]=[];let skipped=0;const seen=new Set<string>();
  for(const r of rows){
    const entityId=g(r,c.id,40).toUpperCase(),name=g(r,c.name),formed=isoDate(g(r,c.formed));
    if(!entityId||!name||!formed||seen.has(entityId)){skipped++;continue;}
    seen.add(entityId);
    // A complete address wins over a partial one, wherever it sits in the order: street, town, ZIP and a state, written
    // or settled by the ZIP code; then any with a street. A blank state is never the filing's
    // state: "Boston, [blank], 02108" is Massachusetts by its ZIP (re-review of #108).
    const stateOf=(x:typeof groups[number])=>usState(g(r,x.state,30))||(g(r,x.state,30)?'':zipState(g(r,x.zip,10)));
    const a=groups.find(x=>g(r,x.street)&&g(r,x.city)&&g(r,x.zip)&&stateOf(x))||groups.find(x=>g(r,x.street))||{street:-1,city:-1,state:-1,zip:-1};
    const addressState=a.street>=0?stateOf(a):'';
    filings.push({entityId,name:businessCase(name),type:g(r,c.type,80),formed,status:g(r,c.status,80)||'Active',state,agent:titleCase(g(r,c.agent,120)),principal:titleCase(g(r,c.principal,120)),
      address:titleCase(g(r,a.street)),city:titleCase(g(r,a.city,80)),zip:g(r,a.zip,10).slice(0,5),addressState,county:titleCase(g(r,c.county,60).replace(/\s+county$/i,'')),lastReport:isoDate(g(r,c.lastReport,40)),source:clean(source,120)});
  }
  return {filings,skipped};
}

/** New York City's licensed home improvement contractors whose business name points to heating and cooling.
 *  New York has no statewide HVAC license, so in the city this list and the state filings stand in for one. */
export function parseCityLicenses(text:string,source:string):{records:LicenseRecord[];skipped:number}{
  const {head,rows}=table(text);
  const c={
    no:find(head,/^(dca\s*)?licen[cs]e\s*(no|num|number|#)$/i),business:find(head,/^business\s*name$/i),dba:find(head,/^business\s*name\s*2$/i,/dba|trade\s*name|doing\s*business/i),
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
  return filings.filter(f=>f.state==='NY'&&hvacName.test(f.name)).map(f=>({licenseNo:'NYDOS-'+f.entityId,name:f.principal||f.name,address:f.address,city:f.city,state:f.addressState,zip:f.zip,county:f.county,
    firstLicensed:f.formed,expires:'',status:f.status,kind:'NY business filing' as const,business:f.name}));
}

/** Every owner to consider, once each: NJ licensees, New York City licensees, then New York filings that are
 *  not already on the city list under the same business name. */
export function combineAnchors(nj:LicenseRecord[],city:LicenseRecord[],nyFilings:FilingRecord[]):LicenseRecord[]{
  // A filing is the same owner as a city license only when the name and the place agree (same ZIP or same street
  // address); then the city record carries the filing's id as an alias, so an opt-out under either holds. Otherwise
  // both stay, for a person to see (Codex review of #108).
  const street=(r:LicenseRecord)=>r.address.toLowerCase().replace(/\b(street|st|avenue|ave|road|rd|boulevard|blvd|drive|dr|lane|ln|place|pl)\b\.?/g,'').replace(/[^a-z0-9]/g,'');
  // City licenses are indexed by name once, so matching tens of thousands of filings stays quick on the page's own
  // thread (Codex review of #112).
  const merged=city.map(r=>({...r,aliases:[...(r.aliases||[])]})),rest:LicenseRecord[]=[];
  const byName=new Map<string,{r:LicenseRecord;st:string}[]>();
  for(const r of merged){const k=nameKey(r.business||r.name),list=byName.get(k)||[];list.push({r,st:street(r)});byName.set(k,list);}
  for(const f of filingProspects(nyFilings)){
    const fs=street(f),same=byName.get(nameKey(f.business||''))?.find(({r,st})=>(!!r.zip&&r.zip===f.zip)||(!!st&&st===fs))?.r;
    if(same)same.aliases!.push(f.licenseNo);else rest.push(f);
  }
  return [...nj,...merged.map(r=>r.aliases!.length?r:{...r,aliases:undefined}),...rest];
}

// ----- Websites -----------------------------------------------------------------------------------------
export type WebFact={key:'copyright'|'founded'|'family'|'successor'|'technicians'|'trucks'|'employees'|'hiring'|'area'|'service';value:string;num?:number;quote:string;url:string;retrievedAt:string};
export const serviceLines:[string,RegExp][]=[
  ['Installation and replacement',/\b(install(ation|s|ing)?|replac(e|ement|ing))\b/i],['Repair',/\brepairs?\b/i],
  ['Maintenance plans',/\b(maintenance|service|comfort)\s+(plans?|agreements?|programs?|club|memberships?)\b|\btune-?ups?\b/i],
  ['Commercial work',/\bcommercial\b/i],['Refrigeration',/\brefrigerat\w*|walk-?in (coolers?|freezers?)/i],['Boilers and hydronic heat',/\b(boilers?|hydronic|radiant)\b/i],
  ['Ductless and mini-splits',/\b(ductless|mini-?splits?)\b/i],['Heat pumps',/\bheat pumps?\b/i],['Indoor air quality',/\b(indoor air|air quality|air purif\w*|humidif\w*)\b/i],
];
/** Sentences as they appear on the page, word for word (line breaks included), for quoting. Matching uses `flat`. */
/** A line break ends a sentence too, so a heading on a real page never runs into the sentence after it. */
/** A line that stands alone: a heading ("# About us", "Our Story", "SERVICES"), a list item, or one that ends a
 *  sentence. Any other line is prose wrapped onto the next one, and is read together with it, so "We are hiring\n20
 *  technicians." keeps its context (Codex review of #113). */
const standsAlone=(line:string)=>{
  const t=line.trim();if(!t)return true;
  if(/^(#{1,6}\s|[-*•–]\s|\d+[.)]\s)/.test(t)||/[.!?:;]["')\]]?$/.test(t))return true;
  const words=t.split(/\s+/);
  return words.length<=8&&(t===t.toUpperCase()&&/[A-Z]/.test(t)||words.every(w=>!/^[a-z]{4,}/.test(w)));
};
const unwrap=(t:string)=>{
  const out:string[]=[];let cur='';
  for(const line of t.split(/\r?\n/)){
    const l=line.trim();if(!l){if(cur)out.push(cur);cur='';continue;}
    cur=cur?cur+'\n'+l:l;// The page's own line break is kept, so a quote stays word for word.
    if(standsAlone(l)){out.push(cur);cur='';}
  }
  if(cur)out.push(cur);
  return out;
};
const sentences=(t:string)=>unwrap(t).flatMap(p=>p.split(/(?<=[.!?])\s+/)).map(s=>s.trim()).filter(s=>s.length>=8&&s.length<=360);
const flat=(s:string)=>s.replace(/\s+/g,' ');
/** A whole number as written, commas included ("1,003"), or NaN for anything else. Never part of a longer number. */
const count=(s:string)=>/^\d{1,3}(,\d{3})*$|^\d+$/.test(s)?Number(s.replace(/,/g,'')):NaN;
const N=String.raw`(?<![\d,.])(\d{1,3}(?:,\d{3})+|\d+)(?![\d.,]\d)`;
const YEAR=String.raw`((?:19|20)\d\d)\b`;
/** The year a sentence says the business started, or ''. Only wording about the business itself counts: founded,
 *  established, in business, serving, family owned, "the neighborhood heating company since". A year that dates
 *  something else ("payment plans since 2020", "certified since 2015") is never a start date. */
/** "We", "our company" or "the company" as the subject, followed only by words like "was", "proudly" or "first": never
 *  "the company's installation division" or "its installation division" (sixth review of #108). */
const SELF_HEAD=/\b(we|we've|we're|our (?:company|business|family business|shop|firm|team|family)|the (?:company|business|shop|firm)|it|it's)(?![’'\w])([^.]{0,30})$/i;
const SELF_TAIL=/^(was|were|is|are|has|have|had|been|being|proudly|first|originally|officially|lovingly|initially|also|then|and|so|,)$/i;
function selfSubject(before:string){
  const m=before.match(SELF_HEAD);if(!m)return false;
  return m[2].trim().split(/\s+/).filter(Boolean).every(w=>SELF_TAIL.test(w.replace(/,$/,''))||w===',');
}
/** The business's own name as the subject, followed only by words like "was" or "proudly": never "Fictional Heating
 *  LLC's installation division" (seventh review of #108). */
function namedSubject(before:string,business:string){
  if(!business)return false;
  const toks=before.trim().split(/\s+/),want=nameKey(business);
  // The name opens the subject (after "the" at most): never "the predecessor of Fictional Heating LLC" (eighth review).
  for(const i of /^the$/i.test(toks[0]||'')?[0,1]:[0])for(let j=i+1;j<=Math.min(toks.length,i+8);j++){
    if(/['’]s$/i.test(toks[j-1].replace(/[.,;:!]+$/,'')))break;
    if(nameKey(toks.slice(i,j).join(' ').replace(/[.,;:!]+$/,''))!==want)continue;
    if(toks.slice(j).every(w=>SELF_TAIL.test(w.replace(/,$/,''))||w===','))return true;
  }
  return false;
}
export function founding(s:string,business=''){
  const start=[
    String.raw`\b(?:established|founded|est\.?|opened\s+(?:our|its|their)\s+doors|started\s+(?:the\s+business|out|our\s+business))(?:\s+in)?\s+`+YEAR,
    String.raw`\b(?:in\s+business|in\s+operation|operating|family[- ](?:owned|operated|run)(?:\s+and\s+operated)?|locally\s+owned(?:\s+and\s+operated)?|small\s+and\s+local|serving\b[^.,;]{0,60}?)\s+since\s+`+YEAR,
    String.raw`\b(?:company|business|contractor|firm|shop)\s+since\s+`+YEAR,
    String.raw`^since\s+`+YEAR+String.raw`,\s+[^.]{0,80}?\b(?:has|have)\s+(?:served|been\s+(?:serving|in\s+business|family[- ]owned|the\b))`,
  ];
  // The subject must be the business: no subject ("Founded in 2004"), we, our company, the business or its name. A
  // supplier, partner or anyone else founded in some year is not this business (re-review of #108).
  for(const re of start){
    const m=s.match(new RegExp(re,'i'));if(!m)continue;
    const before=s.slice(0,m.index).trim();
    if(OTHER_PARTY.test(before))continue;
    if(!before||/^(proudly|lovingly|family|locally|independently|and)\b/i.test(before)||selfSubject(before)
      ||namedSubject(before,business)||ownSubject(before,business)||/\b(company|business|contractor|shop|firm)\b/i.test(m[0]))return m[1];
  }
  return '';
}
const OTHER_PARTY=/\b(supplier|vendor|manufacturer|distributor|partner|parent company|brand|carrier|lender|bank|client|customer|they|their|his|her)\b/i;
/** The founding year the website gives: the fact when every page agrees, 'conflict' when pages give different years
 *  (then nothing is claimed in a letter and the brief shows the years for a person to check; follow-up from Codex's
 *  review of #108), or null when no page says. */
export function foundingFact(facts:WebFact[]):WebFact|'conflict'|null{
  const f=facts.filter(x=>x.key==='founded');if(!f.length)return null;
  return new Set(f.map(x=>x.value)).size>1?'conflict':f[0];
}
/** A count that belongs to someone else: the clause before it names another party ("our supplier has 40
 *  technicians") and no "we" or "our team" comes after that party (follow-up from Codex's review of #108). */
function othersCount(before:string){
  // "As a certified equipment partner, our 12 technicians…": "our" right before the count, with no other party between,
  // is the business's own (Codex review of #126).
  const own=before.match(/\b(?:our|we have|we employ|we run|we've got)\s+((?:[\w'’-]+\s+){0,2})$/i);if(own&&!OTHER_PARTY.test(own[1]))return false;
  const clause=before.split(/[;:]/).at(-1)||'',hits=[...clause.matchAll(new RegExp(OTHER_PARTY.source,'gi'))];if(!hits.length)return false;
  const last=hits.at(-1)!;return !/\b(we|us|our (team|company|business|crew|staff|shop))\b/i.test(clause.slice(last.index!+last[0].length));
}
/** Facts a person can check on the page: the sentence each came from is kept word for word. */
export function readWebsite(w:WebsiteSnapshot):WebFact[]{
  const out:WebFact[]=[];const add=(f:Omit<WebFact,'url'|'retrievedAt'>,p:WebsitePage)=>{if(!out.some(x=>x.key===f.key&&x.value===f.value))out.push({...f,url:p.url,retrievedAt:p.retrievedAt});};
  for(const p of w.pages)for(const raw of sentences(p.text)){const s=flat(raw),q=raw;
    let m=s.match(/(?:©|\(c\)|copyright)\s*(?:(?:19|20)\d\d\s*[-–]\s*)?((?:19|20)\d\d)/i);
    if(m)add({key:'copyright',value:m[1],num:+m[1],quote:q},p);
    const started=founding(s,w.businessName);
    if(started)add({key:'founded',value:started,num:+started,quote:q},p);
    if(/\bfamily[- ](owned|operated|run)\b/i.test(s))add({key:'family',value:'Family owned',quote:q},p);
    if(/(&|\band)\s+sons?\b|\b(second|third|next)[- ]generation\b|\b(my|our)\s+(son|daughter|nephew|niece)s?\b[^.]{0,80}\b(runs?|manages?|leads?|took over|will take over|is taking over|joined|now oversees)\b/i.test(s))add({key:'successor',value:'A family successor is mentioned',quote:q},p);
    // Counts are read whole, commas included, so "1,003 technicians" is 1,003, never 3.
    m=s.match(new RegExp(N+String.raw`\s+(?:(?:licensed|certified|full[- ]time|experienced|nate[- ]certified|trained|skilled)\s+)*(?:service\s+)?(?:technicians|techs|installers)\b`,'i'));
    // A hiring target is not today's staff: "we are hiring 20 technicians" (Codex review of #108).
    if(m&&/\b(hiring|hire|recruit\w*|looking for|seeking|wanted|openings?|positions?|join (our|the) team|need|adding|grow(ing)? to)\b/i.test(s))m=null;
    if(m&&othersCount(s.slice(0,m.index)))m=null;
    let n=m?count(m[1]):NaN;if(n>0)add({key:'technicians',value:n.toLocaleString('en-US')+' technicians',num:n,quote:q},p);
    m=s.match(new RegExp(String.raw`\bfleet of `+N+'|'+N+String.raw`\s+(?:service\s+)?(?:trucks|vans|vehicles)\b`,'i'));
    if(m&&othersCount(s.slice(0,m.index)))m=null;
    n=m?count(m[1]||m[2]):NaN;if(n>0)add({key:'trucks',value:n.toLocaleString('en-US')+' service vehicles',num:n,quote:q},p);
    m=s.match(new RegExp(String.raw`\bteam of `+N+'|'+N+String.raw`\s+employees\b`,'i'));
    if(m&&othersCount(s.slice(0,m.index)))m=null;
    n=m?count(m[1]||m[2]):NaN;if(n>0)add({key:'employees',value:n.toLocaleString('en-US')+' people',num:n,quote:q},p);
    if(/\b(now hiring|we('| a)re hiring|join our team|open positions)\b/i.test(s))add({key:'hiring',value:'Hiring',quote:q},p);
    m=s.match(/\b(?:serving|service area[^.]{0,10}|we serve)\b[^.]{0,140}?\b([A-Z][a-z]+(?:,\s*[A-Z][a-z]+)*(?:,?\s*and\s+[A-Z][a-z]+)?\s+[Cc]ount(?:y|ies))/);
    if(m)add({key:'area',value:m[1].replace(/\s+/g,' '),quote:q},p);
    for(const [label,re] of serviceLines)if(re.test(s))add({key:'service',value:label,quote:q},p);
  }
  // The latest copyright year on the site is the one that says when it was last touched.
  const years=out.filter(f=>f.key==='copyright');if(years.length>1){const keep=years.reduce((a,b)=>(b.num||0)>(a.num||0)?b:a);return out.filter(f=>f.key!=='copyright'||f===keep);}
  return out;
}

// ----- Matching sources to an owner ----------------------------------------------------------------------
export type LinkBasis='Same address and owner'|'Same address and business name'|'Owner named in the filing, same town'|'Same business name and town'|'Address on the website'|'Same business name'|'Same filing'|'Added by an advisor';
export type Linked={filing?:{record:FilingRecord;basis:LinkBasis};website?:{snapshot:WebsiteSnapshot;basis:LinkBasis;facts:WebFact[]};reviews?:{listing:ReviewListing;basis:LinkBasis};notes:string[]};
/** Words of an address or page, lowercased, with common street words shortened, so "12 Fictional Road" and
 *  "12 fictional rd" compare equal and "12" never matches inside "112". */
const words=(s:string)=>clean(s,100000).toLowerCase().replace(/\broad\b/g,'rd').replace(/\blane\b/g,'ln').replace(/\bdrive\b/g,'dr').replace(/\bstreet\b/g,'st').replace(/\bavenue\b/g,'ave').replace(/\bcourt\b/g,'ct').replace(/\bboulevard\b/g,'blvd').split(/[^a-z0-9]+/).filter(Boolean);
const hasRun=(hay:string[],needle:string[])=>needle.length>0&&hay.some((_,i)=>needle.every((w,j)=>hay[i+j]===w));
const sameAddress=(a:{address:string;zip:string},b:{address:string;zip:string})=>!!a.address&&!!b.address&&!!a.zip&&a.zip===b.zip&&words(a.address).join(' ')===words(b.address).join(' ');
const inTown=(f:{zip:string;city:string},r:LicenseRecord)=>(!!f.zip&&f.zip===r.zip)||(!!f.city&&!!r.city&&f.city.toLowerCase()===r.city.toLowerCase());

const OWN_PLACE=/\b(located|our (office|shop|showroom|address|headquarters|location|building)|offices? (is|are)|visit us|find us|address|headquarter(ed|s)|based in|come see us|stop by|mailing address)\b/i;
const SERVED=/\b(serv(e|es|ed|ing)|service areas?|areas? we|we cover|coverage|nearby|surrounding)\b/i;
const STREET_LINE=/\b\d{1,6}\s+[A-Za-z0-9.'-]+(\s+[A-Za-z0-9.'-]+){0,4},?\s+[A-Za-z .'-]+,\s*[A-Z]{2}\b/;
const OWNER_ROLE=/\b(owner|owned|owns|founder|founded|president|proprietor|principal|started|runs|run by|ceo)\b/i;
// Clauses within a sentence: an office address and a list of places served are separate claims.
const clauses=(f:string)=>f.split(/;|\s+(?:and|but|while|plus|as well as|also)\s+/i).map(x=>x.trim()).filter(Boolean);
const ROLE_NOUN=/\b(owner|founder|co-founder|president|proprietor|principal|ceo)\b/i;
const ROLE_VERB=/\b(owns|owned|founded|started|runs|run by|opened)\b\s+(.{0,60})/i;
// The business as a whole: never "the property", "our installation division" or "it" (fifth review of #108).
const WHOLE='(the|this|our) (family )?(shop|company|business|firm)';
const OWN_REF=new RegExp(`^${WHOLE}\\b`,'i');
const BUSINESS_WORD=/\b(heating|cooling|air|hvac|plumbing|electric|mechanical|llc|inc|co|company|corp|services?|contractors?)\b/i;
/** A sentence about who owns the site's own business: the owner named with a title and no other business, or as
 *  owning, founding or running "the company", "our…", or the site's own name (fourth review of #108). */
// A past or ended role is not ownership now: "no longer owns", "former owner", "sold the company" (seventh review of #108).
const NOT_NOW=/\b(no longer|not|never|formerly|former|previously|used to|once|retired|sold|late|emeritus|until|was|were|had)\b|n['’]t\b/i;
/** The owner is the one who owns: the name opens the clause (after a title at most, or "by"), and is not followed by
 *  "'s" ("Fictional Owner's brother owns the company"; eighth review of #108). */
function ownerIsSubject(c:string,person:string[]){
  const m=c.match(new RegExp(person.map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join(String.raw`[\s.,'’-]+`),'i'));if(!m)return false;
  const before=c.slice(0,m.index).trim(),after=c.slice(m.index!+m[0].length);
  if(/^['’]s\b/i.test(after))return false;
  return !before||/^((meet|our|the|owner|founder|co-founder|president|ceo|proprietor|principal|and|[,:–—-])\s*)+$/i.test(before)||/\bby$/i.test(before);
}
function ownsThis(f:string,person:string[],siteName:string){
  return clauses(f).some(c=>{
    if(!hasRun(words(c),person)||MERE_MENTION.test(c)||NOT_NOW.test(c.replace(/\bwas (founded|started|established) by\b/gi,' '))||!ownerIsSubject(c,person))return false;
    const v=c.match(ROLE_VERB);
    // The object of owning, founding or running must name this business: the site's name, or the company as a whole.
    // The whole object, not just its first words: "the company's building" names a building (sixth review of #108).
    const names=(obj:string)=>{
      const toks=obj.trim().split(/\s+/);
      for(let k=1;k<=Math.min(8,toks.length);k++){
        const head=toks.slice(0,k).join(' '),last=toks[k-1];
        if(/['’]s$/i.test(last.replace(/[.,;:!]+$/,'')))return false;
        if(!(new RegExp(`^${WHOLE}[.,;:!]?$`,'i').test(head)||(!!siteName&&nameKey(head.replace(/[.,;:!]+$/,''))===nameKey(siteName))))continue;
        const rest=/[.,;:!]$/.test(last)?'':toks.slice(k).join(' ');
        if(!rest||/^(in|since|with|for|back|alongside|together|from|over|almost|nearly|more|about|after|when|and|,)\b/i.test(rest))return true;
      }
      return false;
    };
    // "The company was founded by Fictional Owner": the business is the subject, before "was founded by".
    const pas=c.match(/^(.*?)\s+was\s+(founded|started|established)\s+by\b/i);if(pas)return names(pas[1].trim());
    if(v)return names(v[2].trim());
    if(!ROLE_NOUN.test(c))return false;
    const of=c.match(/\b(owner|founder|co-founder|president|proprietor|principal|ceo)\s+(of|at)\s+(.{0,60})/i);
    if(of)return names(of[3].trim());
    const rest=c.replace(new RegExp(person.join('\\W+'),'i'),'');
    return !BUSINESS_WORD.test(rest.replace(new RegExp(siteName.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i'),''))||(!!siteName&&nameKey(rest).includes(nameKey(siteName)));
  });
}
/** The subject before "is", "was" or "has been" names this business, or no one else (fourth review of #108). */
function ownSubject(before:string,business:string){
  const m=before.match(/^(.*?)\s*\b(is|are|was|has been|have been)$/i);if(!m)return false;
  const subj=m[1].trim();
  return !subj||/^we$/i.test(subj)||new RegExp(`^${WHOLE}$`,'i').test(subj)||namedSubject(subj,business);
}
const MERE_MENTION=/\b(work(s|ed|ing)?|partner(s|ed|ing)?|team(s|ed)? up)\s+with\b|\bthanks? to\b|\brecommend/i;

/** Finds the filing, website and review listing that belong to an owner. Every link needs two things that agree:
 *  an address and the owner or business named, or a name and the town. A shared address alone, a name alone, or two
 *  equally good candidates means no link, with a note for a person to check. */
// Filings looked up by ID and by place, built once per list. Every tier below needs the same ZIP code or the same
// town, so an owner is only ever compared with the filings there: 50,000 filings rank in moments, not minutes.
// Filings looked up by ID, by address and by the names in them, built once per list with each name and address
// tidied once. Every tier below needs one of those to agree, so an owner is compared only with the few filings that
// could match: a list where thousands share one town still ranks in moments (third review of #112).
type FilingIndex={byId:Map<string,FilingRecord>;byAddress:Map<string,FilingRecord[]>;byPerson:Map<string,FilingRecord[]>;byBusiness:Map<string,FilingRecord[]>};
const indexes=new WeakMap<FilingRecord[],FilingIndex>();
const addressKey=(state:string,zip:string,address:string)=>zip&&address?state+'|'+zip+'|'+words(address).join(' '):'';
function filingIndex(fs:FilingRecord[]):FilingIndex{
  let x=indexes.get(fs);if(x)return x;
  x={byId:new Map(),byAddress:new Map(),byPerson:new Map(),byBusiness:new Map()};
  const put=(m:Map<string,FilingRecord[]>,k:string,f:FilingRecord)=>{if(!k)return;const l=m.get(k);if(l){if(!l.includes(f))l.push(f);}else m.set(k,[f]);};
  for(const f of fs){
    x.byId.set(f.entityId,f);put(x.byAddress,addressKey(f.addressState,f.zip,f.address),f);
    for(const n of [nameKey(f.agent),nameKey(f.principal)])if(n)put(x.byPerson,f.addressState+'|'+n,f);
    const b=nameKey(f.name);if(b)put(x.byBusiness,f.addressState+'|'+b,f);
  }
  indexes.set(fs,x);return x;
}
export function linkSources(r:LicenseRecord,src:ProspectSources):Linked{
  const notes:string[]=[];let filing:Linked['filing'];
  const ix=filingIndex(src.filings);
  if(r.kind==='NY business filing'){const f=ix.byId.get(r.licenseNo.replace(/^NYDOS-/,''));if(f&&f.state==='NY')filing={record:f,basis:'Same filing'};}
  else{
    const person=nameKey(r.name),business=nameKey(r.business||'');
    const here=[...new Set([...(ix.byAddress.get(addressKey(r.state,r.zip,r.address))||[]),...(person?ix.byPerson.get(r.state+'|'+person)||[]:[]),...(business?ix.byBusiness.get(r.state+'|'+business)||[]:[])])];
    const names=(f:FilingRecord)=>!!person&&(nameKey(f.agent)===person||nameKey(f.principal)===person);
    const isBusiness=(f:FilingRecord)=>!!business&&nameKey(f.name)===business;
    const tiers:[FilingRecord[],LinkBasis][]=[
      [here.filter(f=>sameAddress(f,r)&&names(f)),'Same address and owner'],
      [here.filter(f=>sameAddress(f,r)&&isBusiness(f)),'Same address and business name'],
      [here.filter(f=>names(f)&&inTown(f,r)),'Owner named in the filing, same town'],
      [here.filter(f=>isBusiness(f)&&inTown(f,r)),'Same business name and town'],
    ];
    const hit=tiers.find(([xs])=>xs.length);
    if(hit){const [xs,basis]=hit;if(xs.length===1)filing={record:xs[0],basis};else notes.push(`${xs.length} state filings could belong to this owner, so none was used. Check them by hand.`);}
    const others=here.filter(f=>sameAddress(f,r)&&f!==filing?.record&&!names(f)&&!isBusiness(f));
    if(others.length)notes.push(`${others.length===1?`A state filing for ${others[0].name} is`:`${others.length} other state filings are`} at the same address but ${others.length===1?'names':'name'} a different owner, so ${others.length===1?'it was':'they were'} not used.`);
  }
  const business=filing?.record.name||r.business||'';
  let website:Linked['website'];
  // A site's own location: the owner's ZIP code, or the town with its state ("Edison, NJ"), in a sentence that says
  // where the business is (an address, "visit us", "located in", "based in"). A place named only among places served
  // is not where the business is (re-review of #108).
  const place=(f:string)=>{const t=words(f);return (!!r.zip&&t.includes(r.zip))||(!!r.city&&!!r.state&&hasRun(t,[...words(r.city),r.state.toLowerCase()]));};
  // Matched clause by clause, so "our office is in Trenton, NJ 08608, and we serve Edison" places the business in Trenton.
  const ownSentences=(w:WebsiteSnapshot)=>w.pages.flatMap(p=>sentences(p.text).map(flat).flatMap(clauses)).filter(f=>!SERVED.test(f)&&(OWN_PLACE.test(f)||STREET_LINE.test(f)));
  const town=(w:WebsiteSnapshot)=>ownSentences(w).some(place);
  // Who the site is: the same business name; a sentence that says the owner owns, founded or runs it (not a mention
  // such as "we work with"); or, when no business name is on record, a site named after the owner's family.
  const person=words(r.name),surname=person.length>1?person[person.length-1]:'';
  const ownerSays=(w:WebsiteSnapshot)=>person.length>1&&w.pages.some(p=>sentences(p.text).map(flat).some(f=>ownsThis(f,person,w.businessName)));
  const same=(w:WebsiteSnapshot)=>(!!business&&nameKey(w.businessName)===nameKey(business))||ownerSays(w)
    ||(!business&&surname.length>2&&words(w.businessName).includes(surname));
  // A site an advisor added for this owner is theirs; a site added for another owner is never matched to this one.
  const chosen=src.websites.find(w=>w.chosenFor===r.licenseNo);
  const open=src.websites.filter(w=>!w.chosenFor);
  const named=business?open.filter(w=>nameKey(w.businessName)===nameKey(business)):[];
  const byName=named.filter(town),street=words(r.address);
  const atAddress=street.length>1&&r.zip?open.filter(w=>ownSentences(w).some(f=>{const t=words(f);return hasRun(t,street)&&t.includes(r.zip);})):[];
  const byAddr=atAddress.filter(same);
  const strangers=atAddress.filter(w=>!same(w));
  if(strangers.length)notes.push(`${strangers.length===1?`The website ${strangers[0].site} is`:`${strangers.length} websites are`} at the same address but ${strangers.length===1?'names':'name'} a different business, so ${strangers.length===1?'it was':'they were'} not used.`);
  const site=byName.length===1?{s:byName[0],basis:'Same business name and town' as LinkBasis}:byName.length===0&&byAddr.length===1?{s:byAddr[0],basis:'Address on the website' as LinkBasis}:null;
  if(chosen){website={snapshot:chosen,basis:'Added by an advisor',facts:readWebsite(chosen)};
    if(!town(chosen))notes.push(`The website ${chosen.site} does not give an address in ${r.city?`${r.city}, ${r.state}`:'this town'} or ${r.zip||'this ZIP code'}. Check it is the right business before relying on it.`);}
  else if(site)website={snapshot:site.s,basis:site.basis,facts:readWebsite(site.s)};
  else if(byName.length>1||byAddr.length>1)notes.push('More than one website could belong to this owner, so none was used.');
  else if(named.length)notes.push(`A website for ${business} does not give an address in ${r.city?`${r.city}, ${r.state}`:'this town'} or ${r.zip||'this ZIP code'}, so it was not used.`);
  // A review listing is linked only through a website or filing that was itself confirmed, and only in the same ZIP code.
  const name=website?.snapshot.businessName||(filing?business:'');
  const rv=name?src.reviews.filter(x=>nameKey(x.businessName)===nameKey(name)&&!!r.zip&&x.zip===r.zip):[];
  const reviews=rv.length===1?{listing:rv[0],basis:'Same business name and town' as LinkBasis}:undefined;
  // Two listings that both fit are shown as a question, never silently dropped (Codex review of #108).
  if(rv.length>1)notes.push(`${rv.length} review listings match ${name} in ${r.zip}, so none was used. Check which is this business.`);
  return {filing,website,reviews,notes};
}
