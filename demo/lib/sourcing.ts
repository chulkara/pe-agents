// Seller sourcing: rank licensed HVAC owners who may be ready to sell, from public license records,
// and draft a first letter for a person to approve. Code does all the ranking and writes every
// reason from the record itself. Nothing is sent: an advisor approves a letter, mails it by hand,
// and records what happened. Owners who ask not to be contacted are never shown again.
import type {Region} from './brokerage.ts';
import {replyChannels,replyClasses,followUpRule,type ReplyChannel,type ReplyClass} from './replies.ts';
import {emailProblem,isEmailAddress,type Channel} from './emails.ts';

/** What a prospect rests on. New Jersey licenses master HVACR contractors statewide; New York has no statewide
 *  HVAC license, so New York owners come from New York City's home improvement licenses and the state filings. */
export type RecordKind='NJ master HVACR license'|'NYC home improvement license'|'NY business filing';
/** `aliases`: other ids the same owner had in another source (a New York filing merged into a city license), so an
 *  opt-out or decision under any of them still holds (Codex review of #108). */
export type LicenseRecord={licenseNo:string;name:string;address:string;city:string;state:string;zip:string;county:string;firstLicensed:string;expires:string;status:string;kind?:RecordKind;business?:string;aliases?:string[]};
export type ProspectStatus='New'|'Letter drafted'|'Letter approved'|'Mailed'|'Replied'|'Follow up later'|'Follow-up drafted'|'Follow-up approved'|'Not interested'|'Do not contact';
/** What an owner said, as the advisor recorded it, and how it was sorted (see replies.ts). */
export type ReplyRecord={text:string;channel:ReplyChannel;receivedOn:string;kind:ReplyClass;evidence:string;by:'rules'|'person'|'local model'};
export type Decision={status:ProspectStatus;letter?:string;approvedBy?:string;approvedAt?:string;mailedAt?:string;note?:string;updatedBy?:string;updatedAt:string;
  reply?:ReplyRecord;followUpOn?:string;
  /** Replies before the latest, oldest first (the 20 most recent). A new reply never erases the one before it. */
  earlierReplies?:ReplyRecord[];
  /** The last letter actually mailed, word for word. A withdrawn follow-up puts it back as the record's letter. */
  lastMailed?:string;
  /** How the next letter goes: on paper or as an email the advisor sends from their own email app. */
  channel?:Channel;emailTo?:string;
  /** How the last letter actually went out. A withdrawn follow-up puts the channel and address back too. */
  lastChannel?:Channel;lastEmailTo?:string;
  /** Every address this record has emailed, so an opt-out covers all of them. */
  emailedTo?:string[];
  /** Letters mailed to this owner so far, first letter included. */
  letters?:number};
export type SourcingState={source:string;importedAt:string;records:LicenseRecord[];decisions:Record<string,Decision>;doNotContact:string[];sources?:import('./prospectSources.ts').ProspectSources};
export type SourcingDecisions=Pick<SourcingState,'decisions'|'doNotContact'>;
export type Tier='Contact first'|'Worth a letter'|'Later';
/** `record` is the public record as loaded, so the brief cites its own license; `key` is the id the shown decision is
 *  saved under (an alias when the decision was made there), and `ids` every id the owner has. `conflict` lists the
 *  decisions when two ids disagree, so a person checks before writing again (follow-ups from Codex's review of #108). */
export type Prospect={record:LicenseRecord;key:string;ids:string[];region:Region|null;years:number;sharedAddress:number;renewalDue:boolean;score:number;tier:Tier;reason:string;decision?:Decision;
  conflict?:{id:string;status:ProspectStatus;letters:number;followUpOn?:string}[]};

export const njCounties:Record<string,Region>={
  bergen:'North Jersey',essex:'North Jersey',hudson:'North Jersey',morris:'North Jersey',passaic:'North Jersey',sussex:'North Jersey',union:'North Jersey',warren:'North Jersey',
  hunterdon:'Central Jersey',mercer:'Central Jersey',middlesex:'Central Jersey',somerset:'Central Jersey',
  monmouth:'Jersey Shore',ocean:'Jersey Shore',
  atlantic:'South Jersey',burlington:'South Jersey',camden:'South Jersey','cape may':'South Jersey',cumberland:'South Jersey',gloucester:'South Jersey',salem:'South Jersey',
};
export const nyCounties:Record<string,Region>={
  kings:'New York City',queens:'New York City','new york':'New York City',bronx:'New York City',richmond:'New York City',
  nassau:'Long Island',suffolk:'Long Island',westchester:'Westchester & Rockland',rockland:'Westchester & Rockland',
  putnam:'Hudson Valley',dutchess:'Hudson Valley',orange:'Hudson Valley',ulster:'Hudson Valley',sullivan:'Hudson Valley',columbia:'Hudson Valley',greene:'Hudson Valley',
};
export const regionOf=(r:Pick<LicenseRecord,'state'|'county'>):Region|null=>(r.state==='NJ'?njCounties:r.state==='NY'?nyCounties:{})[r.county.toLowerCase()]||null;
/** How long the record shows the owner in business, in the record's own words. */
export function tenurePhrase(r:LicenseRecord,years:number){
  const y=r.firstLicensed.slice(0,4);
  return r.kind==='NY business filing'?`In business since ${y} (${years} years), from the state filing`:r.kind==='NYC home improvement license'?`Licensed in New York City since ${y} (${years} years)`:`Licensed since ${y} (${years} years)`;
}
export const emptySourcing=():SourcingState=>({source:'',importedAt:'',records:[],decisions:{},doNotContact:[]});
/** Characters as people and the database count them (code points), so an emoji is one, never two. */
export const chars=(s:string)=>[...s].length;
export const clean=(s:unknown,max=200)=>{const t=String(s??'').replace(/\s+/g,' ').trim();return t.length<=max?t:[...t].slice(0,max).join('');};
export const titleCase=(s:string)=>s.toLowerCase().replace(/\b([a-z])/g,m=>m.toUpperCase()).replace(/\bMc([a-z])/g,(_,c)=>'Mc'+c.toUpperCase());

/** Dates as they appear in state files: MM/DD/YYYY, YYYY-MM-DD or MM-DD-YYYY. Returns YYYY-MM-DD or ''. */
export function isoDate(s:string){
  const t=clean(s,40);let m=t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);if(m)return `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
  m=t.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);if(m)return `${m[3]}-${m[1].padStart(2,'0')}-${m[2].padStart(2,'0')}`;
  return '';
}
/** Rows of a CSV or tab-separated file. A line break inside a quoted field stays in its row. */
export function csvRows(text:string){
  const out:string[]=[];let cur='',quotes=0;
  for(const piece of text.replace(/^\uFEFF/,'').split(/\r?\n/)){
    cur=quotes%2?cur+'\n'+piece:piece;for(let i=0;i<piece.length;i++)if(piece.charCodeAt(i)===34)quotes++;
    if(quotes%2===0){if(cur.trim())out.push(cur);cur='';quotes=0;}
  }
  if(cur.trim())out.push(cur);
  return out;
}
export function splitLine(line:string,sep:string){
  if(sep==='\t')return line.split('\t');
  const out:string[]=[];let cur='',q=false;
  for(let i=0;i<line.length;i++){const ch=line[i];if(q){if(ch==='"'&&line[i+1]==='"'){cur+='"';i++;}else if(ch==='"')q=false;else cur+=ch;}else if(ch==='"')q=true;else if(ch===','){out.push(cur);cur='';}else cur+=ch;}
  out.push(cur);return out;
}
const want:Record<string,RegExp>={
  licenseNo:/^licen[cs]e\s*(no|num|number|#)|^lic\s*(no|#|num)/i,name:/^(full\s*)?name$|^licensee(\s*name)?$/i,first:/^first(\s*name)?$/i,middle:/^middle/i,last:/^last(\s*name)?$/i,suffix:/suffix/i,
  address:/^(address(\s*(line)?\s*1)?|street)$/i,address2:/^address\s*(line)?\s*2$/i,city:/^city$/i,state:/^state$/i,zip:/^zip|postal/i,county:/^count(y|ies)$/i,
  firstLicensed:/initial|original|first\s*licen|first\s*issue/i,expires:/expir/i,status:/^(license\s*)?status$/i,profession:/profession|licen[cs]e\s*type|board|occupation/i,
};
/** Reads a licensee list (CSV or tab-separated) with any of the usual column names. Keeps master HVACR
 *  contractors when the file covers several professions. */
export function parseLicenseList(text:string,limit=50000):{records:LicenseRecord[];skipped:number}{
  const lines=csvRows(text);if(lines.length<2)throw Error('The file needs a header row and at least one licensee.');
  const sep=lines[0].includes('\t')?'\t':',',head=splitLine(lines[0],sep).map(h=>clean(h,80));
  const col:Record<string,number>={};for(const [k,re] of Object.entries(want)){const i=head.findIndex(h=>re.test(h)&&!(k==='firstLicensed'&&/last|renew|expir/i.test(h)));if(i>=0)col[k]=i;}
  if(col.licenseNo===undefined)throw Error('Could not find a license number column.');
  if(col.name===undefined&&col.last===undefined)throw Error('Could not find a name column.');
  if(col.firstLicensed===undefined)throw Error('Could not find the date each person was first licensed (for example "Date of Initial Licensure").');
  if(col.profession===undefined)throw Error('Could not find a profession or license type column, so master HVACR contractors cannot be told apart.');
  const records:LicenseRecord[]=[];let skipped=0;const seen=new Set<string>();
  for(const line of lines.slice(1,limit+1)){
    const c=splitLine(line,sep),g=(k:string)=>col[k]===undefined?'':clean(c[col[k]]);
    // Letters state a master HVACR license, so only rows that say so are kept.
    if(!(/master/i.test(g('profession'))&&/hvac/i.test(g('profession')))){skipped++;continue;}
    const licenseNo=g('licenseNo').toUpperCase(),firstLicensed=isoDate(g('firstLicensed'));
    const name=titleCase(col.name!==undefined?g('name'):[g('first'),g('middle'),g('last'),g('suffix')].filter(Boolean).join(' '));
    if(!licenseNo||!name||!firstLicensed||seen.has(licenseNo)){skipped++;continue;}
    seen.add(licenseNo);
    records.push({licenseNo,name,address:titleCase([g('address'),g('address2')].filter(Boolean).join(', ')),city:titleCase(g('city')),state:(g('state')||'NJ').toUpperCase().slice(0,2),zip:g('zip').slice(0,5),county:titleCase(g('county').replace(/\s+county$/i,'')),firstLicensed,expires:isoDate(g('expires')),status:g('status')});
  }
  return {records,skipped};
}

const addrKey=(r:LicenseRecord)=>(r.address+'|'+r.zip).toLowerCase().replace(/[^a-z0-9|]/g,'');
const fmt=(iso:string)=>new Date(iso+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
const inactive=(r:LicenseRecord,today:string)=>(r.expires&&r.expires<today)||/expired|inactive|revoked|suspended|retired|surrender/i.test(r.status);

/** The decisions under an owner's ids when they disagree on the step, the letters mailed, or the dates that set the next
 *  letter (contact date, mailing date, latest reply) (Codex
 *  reviews of #129), or undefined. Used when ranking and again just before a letter is released. */
export function disagreement(decisions:Record<string,Decision>,ids:string[]){
  const decided=ids.filter(i=>decisions[i]&&decisions[i].status!=='New');
  // The step, letters mailed, contact date, mailing date and latest reply date: each sets when the next letter is due.
  const sig=(d:Decision)=>[d.status,d.letters||0,d.followUpOn||'',(d.mailedAt||'').slice(0,10),d.reply?.receivedOn||''].join('|');
  return new Set(decided.map(i=>sig(decisions[i]))).size>1?decided.map(i=>({id:i,status:decisions[i].status,letters:decisions[i].letters||0,...(decisions[i].followUpOn?{followUpOn:decisions[i].followUpOn}:{})})):undefined;
}
/** How far along a decision is, to pick the one to show when an owner's ids disagree. */
const stage=(x:ProspectStatus)=>x==='Not interested'?4:['Mailed','Replied','Follow up later','Follow-up drafted','Follow-up approved'].includes(x)?3:x==='Letter approved'?2:x==='Letter drafted'?1:0;
/** Ranks every record that can be contacted. Expired licenses and do-not-contact owners are left out. */
export function rankProspects(s:SourcingState,today=new Date().toISOString().slice(0,10),filter:{region?:Region|''}={}):Prospect[]{
  const shared=new Map<string,number>();for(const r of s.records)if(r.address)shared.set(addrKey(r),(shared.get(addrKey(r))||0)+1);
  const dnc=new Set(s.doNotContact),soon=new Date(Date.parse(today+'T12:00:00Z')+120*864e5).toISOString().slice(0,10);
  const out:Prospect[]=[];
  for(const r of s.records){
    // When decisions exist under more than one id (a draft under the city license, a letter mailed under the state
    // filing), the one furthest along is shown and acted on, so nothing is mailed twice, and the prospect carries the
    // disagreement for a person to check (Codex review of #108).
    const ids=[r.licenseNo,...(r.aliases||[])],decided=ids.filter(i=>s.decisions[i]&&s.decisions[i].status!=='New');
    // Among equal steps, the one with more letters mailed wins, so the unanswered-letter limit is never lost (Codex
    // review of #129); then the latest.
    const rank=(i:string)=>[stage(s.decisions[i].status),s.decisions[i].letters||0,s.decisions[i].updatedAt] as const;
    const ahead=(a:string,b:string)=>{const x=rank(a),y=rank(b);return y[0]!==x[0]?y[0]>x[0]:y[1]!==x[1]?y[1]>x[1]:y[2]>x[2];};
    const key=decided.length?decided.reduce((a,b)=>ahead(a,b)?b:a):s.decisions[r.licenseNo]?r.licenseNo:ids.find(i=>s.decisions[i])||r.licenseNo,d=s.decisions[key];
    const conflict=disagreement(s.decisions,ids);
    // A lapsed license drops an owner from new outreach, but never from a conversation already under way.
    const talking=!!d&&['Letter approved','Mailed','Replied','Follow up later','Follow-up drafted','Follow-up approved'].includes(d.status);
    if(ids.some(i=>dnc.has(i)||s.decisions[i]?.status==='Do not contact')||(inactive(r,today)&&!talking))continue;
    const region=regionOf(r);
    if(filter.region&&region!==filter.region)continue;
    const years=Math.max(0,Math.floor((Date.parse(today)-Date.parse(r.firstLicensed))/(365.25*864e5)));
    const others=r.address?(shared.get(addrKey(r))||1)-1:0,renewalDue=!!r.expires&&r.expires<=soon;
    const tenure=years>=35?40:years>=30?35:years>=25?28:years>=20?20:years>=15?10:3;
    const score=tenure+(others===0?15:8)+(region?15:0)+(renewalDue?10:0);
    const tier:Tier=score>=70?'Contact first':score>=50?'Worth a letter':'Later';
    const parts=[tenurePhrase(r,years),others===0?(r.kind&&r.kind!=='NJ master HVACR license'?'no other licensee at the same address':'no other master HVACR licensee at the same address'):`${others} other licensee${others===1?'':'s'} at the same address, so a handover may be easier`,
      r.county?`${r.county} County${region?', '+region:''}`:'county not listed'];
    if(inactive(r,today))parts.push(r.expires&&r.expires<today?`license expired ${fmt(r.expires)}`:`license status: ${r.status}`);
    else if(renewalDue)parts.push(`license renewal due ${fmt(r.expires)}`);
    // A decision made under an alias keeps its id: the prospect carries that id as `key`, so copying and marking mailed
    // act on the same decision that is shown, while the record keeps its own license for the brief (Codex reviews of #108).
    out.push({record:r,key,ids,region,years,sharedAddress:others,renewalDue,score,tier,reason:parts.join('; ')+'.',decision:d,...(conflict?{conflict}:{})});
  }
  return out.sort((a,b)=>b.score-a.score||b.years-a.years||a.record.name.localeCompare(b.record.name));
}

/** Facts a letter may mention, each from a public record. Signals such as succession, reviews or the state of the
 *  website never go in a letter: they guide whom to write to, not what to say. */
export type LetterDetails={business?:string;since?:string};
/** How a letter to this record opens. */
export const salutationFor=(r:Pick<LicenseRecord,'name'|'business'>)=>r.business&&r.business.toLowerCase()===r.name.toLowerCase()?`Dear owner of ${r.business},`:`Dear ${r.name},`;
/** An approved letter whose opening no longer matches the loaded record: the list now names the owner or business
 *  differently, so a person sends it back for review before it goes out (follow-up from Codex's review of #112). */
export function staleApproval(p:{record:Pick<LicenseRecord,'name'|'business'>;decision?:Decision}):{expected:string;found:string}|null{
  const d=p.decision;if(!d?.letter||(d.status!=='Letter approved'&&d.status!=='Follow-up approved'))return null;
  const norm=(t:string)=>t.replace(/\s+/g,' ').trim().toLowerCase(),found=d.letter.split('\n').map(l=>l.trim()).find(l=>/^dear\b/i.test(l));
  if(!found)return null;const expected=salutationFor(p.record),r=p.record;
  // An advisor may personalize the greeting ("Dear Mr. Fictional Owner,"): it still stands while it names the owner
  // the record names, or the business when the record names no owner (Codex review of #130).
  const who=r.business&&r.business.toLowerCase()===r.name.toLowerCase()?r.business:r.name;
  const named=new RegExp(`(^|[^a-z0-9])${norm(who).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}([^a-z0-9]|$)`).test(norm(found));
  return named?null:{expected,found};
}
/** A first letter built only from the public record. The advisor edits and approves it. */
export function draftLetter(p:Pick<Prospect,'record'>,from:{name:string;firm:string;phone?:string;email?:string},details:LetterDetails={}){
  const r=p.record,town=r.city||'your area',contact=[from.phone,from.email].filter(Boolean).join(' or ');
  const business=details.business?.trim(),since=details.since&&/^(19|20)\d\d$/.test(details.since)?details.since:'';
  const year=r.firstLicensed.slice(0,4),nj=!r.kind||r.kind==='NJ master HVACR license';
  // Each sentence says only what one source states: the license year from the license, "in business since" only from
  // the business's own website, the filing year only as a filing. A town and a year from different records are never joined.
  const record=nj?`You've held your master HVACR license since ${year}`+(business&&since?`, and ${business} has been in business since ${since}.`:'.')
    :r.kind==='NYC home improvement license'?`${business||'Your business'} has been licensed in New York City since ${year}.`
    :since?`${business||'Your business'} has been in business since ${since}.`:`${business||'Your business'} has been registered in New York since ${year}.`;
  // A business with no named owner is written to as its owner, never as "Dear Some Company LLC".
  const salutation=salutationFor(r);
  return [salutation,'',
    `My name is ${from.name}. I'm an advisor at ${from.firm}, a firm that helps owners of heating and cooling businesses in New Jersey and New York plan what comes next: selling in a few years, bringing in a partner, or simply knowing what the business is worth today.`,'',
    `${record} If you have started thinking about the future of your business${nj&&!business?` in ${town}`:''}, it can help to know where you stand.`,'',
    `We offer a free, private sale-ready check: what the business is worth today and the few things that would raise its value. There is no cost and no commitment, and nothing is shared without your permission.`,'',
    contact?`If you'd like one, reach me at ${contact}. ${OPT_OUT}`:`If you'd like one, reply to this letter. ${OPT_OUT}`,'',
    'Sincerely,',from.name,from.firm].join('\n');
}

const now=()=>new Date().toISOString();
/** Kalling's opt-out sentence. Every letter must contain it word for word before it can be approved. */
export const OPT_OUT="If you'd rather not hear from us, tell me and I won't write again.";
/** Decisions only move forward: a mailed, answered or opted-out owner never returns to an earlier step. A follow-up
 *  letter has its own draft and approval, so a mailed letter is never reopened. */
const next_:Record<ProspectStatus,ProspectStatus[]>={
  'New':['Letter drafted','Letter approved','Do not contact'],
  'Letter drafted':['Letter drafted','Letter approved','Do not contact'],
  'Letter approved':['Mailed','Letter drafted','Do not contact'],
  'Mailed':['Replied','Follow up later','Follow-up drafted','Not interested','Do not contact'],
  'Replied':['Replied','Follow up later','Follow-up drafted','Not interested','Do not contact'],
  'Follow up later':['Follow up later','Follow-up drafted','Replied','Not interested','Do not contact'],
  // An owner can answer the last letter while the next one is still a draft or waiting to be mailed. Recording the
  // reply withdraws that pending letter.
  'Follow-up drafted':['Follow-up drafted','Follow-up approved','Replied','Follow up later','Not interested','Do not contact'],
  'Follow-up approved':['Mailed','Follow-up drafted','Replied','Follow up later','Not interested','Do not contact'],
  'Not interested':['Do not contact'],
  'Do not contact':[],
};
const drafting=new Set<ProspectStatus>(['Letter drafted','Letter approved','Follow-up drafted','Follow-up approved']);
/** The steps each kind of reply may be saved with. A request to stop is final; a no or a wrong person ends the letters. */
export const replyStatuses:Record<ReplyClass,ProspectStatus[]>={
  'Remove me':['Do not contact'],
  'Wrong person':['Not interested','Do not contact'],
  'Not interested':['Not interested','Do not contact'],
  'Not now':['Follow up later','Replied','Not interested','Do not contact'],
  'Interested':['Replied','Follow up later','Not interested','Do not contact'],
  'Question':['Replied','Follow up later','Not interested','Do not contact'],
  'Unclear':['Replied','Follow up later','Not interested','Do not contact'],
};
export const EVIDENCE_LIMIT=400;
const isDate=(d:string)=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
export function setDecision(s:SourcingState,licenseNo:string,next:Partial<Decision>&{status:ProspectStatus}):SourcingState{
  if(!s.records.some(r=>r.licenseNo===licenseNo))throw Error('That owner is not in the current list.');
  return {...s,...transitionDecision(s,licenseNo,next)};
}
/** An email address someone asked not to be written to, under any record but this one. */
/** Every complete email address written in a text, so "backoffice@example.com" never stands for "office@example.com". */
// Addresses in a reply are read by the recipient rule itself: each word, with surrounding brackets, quotes, end
// punctuation and anything before a colon ("mailto:", "Address:", "Dirección:", in any language; seventh and eighth reviews) set aside, is an address when the recipient check would accept it, so joséowner@, o'connor@ and +office@
// stay whole (sixth review of #111). The database's email_opted_out reads replies the same way.
export const RECIPIENT=/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[A-Za-z]{2,}$/;
export const emailsIn=(text:string)=>text.split(/[\s,;<>"]+/)
  .map(w=>w.replace(/^[^@]*:/,'').replace(/^[(\[{'"`\u2018\u201C]*/,'').replace(/[)\]}'"`\u2019\u201D.,;:!?]+$/,''))
  .filter(w=>RECIPIENT.test(w)).map(w=>w.toLowerCase());
export function optedOutEmail(s:SourcingDecisions,email:string|undefined,licenseNo:string){
  const e=(email||'').toLowerCase();
  return !!e&&Object.entries(s.decisions).some(([no,d])=>no!==licenseNo&&(d.status==='Do not contact'||s.doNotContact.includes(no))
    &&[d.emailTo,d.lastEmailTo,...(d.emailedTo||[]),...emailsIn(d.reply?.text||'')].some(x=>(x||'').toLowerCase()===e));
}
export const OPTED_OUT_EMAIL='Someone at this email address asked not to be contacted. Kalling will not write to it.';
/** The approved letter or email for one owner as the given decisions stand, or why it cannot be released. Both
 *  handoffs (Copy and Open in email app) call it on decisions refreshed at the moment of the click. */
export function releasableLetter(s:SourcingDecisions,licenseNo:string):Decision{
  const d=s.decisions[licenseNo];
  if(s.doNotContact.includes(licenseNo)||(d?.status!=='Letter approved'&&d?.status!=='Follow-up approved')||!d.letter)throw Error('This letter is no longer available to send.');
  if(d.channel==='Email'&&optedOutEmail(s,d.emailTo,licenseNo))throw Error('Someone at this email address asked not to be contacted since this email was approved. Do not send it.');
  return d;
}
/** What the approver saw: how the letter goes, and to which address. Approval fails if either changed meanwhile. */
export type ApprovalView={channel:Channel;emailTo?:string};
export function transitionDecision(s:SourcingDecisions,licenseNo:string,next:Partial<Decision>&{status:ProspectStatus;expect?:ApprovalView},today=new Date().toISOString().slice(0,10)):SourcingDecisions{
  const prev=s.decisions[licenseNo],from:ProspectStatus=s.doNotContact.includes(licenseNo)?'Do not contact':prev?.status||'New';
  if(!next_[from].includes(next.status))throw Error(from==='Do not contact'?'This owner asked not to be contacted.':next.status==='Mailed'?'Approve the letter before marking it mailed.':`This owner is already at "${from}". Decisions only move forward.`);
  if(next.status==='Mailed'&&prev?.channel==='Email'&&optedOutEmail(s,prev.emailTo,licenseNo))throw Error('Someone at this email address asked not to be contacted since this email was approved. Do not send it.');
  if(next.letter!==undefined&&chars(String(next.letter))>4000)throw Error('Keep the letter under 4,000 characters.');
  if(!drafting.has(next.status)&&next.letter!==undefined&&next.letter!==prev?.letter)throw Error('The letter can only change when drafting or approving it.');
  // A follow-up starts from a blank page, never from the letter already mailed; a reply withdraws a pending follow-up.
  const withdrawn=(from==='Follow-up drafted'||from==='Follow-up approved')&&!drafting.has(next.status)&&next.status!=='Mailed';
  const letter=next.letter!==undefined?String(next.letter):next.status==='Follow-up drafted'&&!drafting.has(from)?undefined:withdrawn?prev?.lastMailed??prev?.letter:prev?.letter;
  if(next.status==='Follow-up drafted'&&!drafting.has(from)&&!clean(letter,4000))throw Error('Write the follow-up letter before saving it.');
  if(next.status==='Follow-up drafted'&&!(next.reply??prev?.reply)&&(prev?.letters||0)>=followUpRule.maxUnanswered)throw Error(`${followUpRule.maxUnanswered} letters without a reply is the limit. Close this owner instead.`);
  if(next.status==='Letter approved'||next.status==='Follow-up approved'){
    if(!clean(letter,4000))throw Error('Draft the letter before approving it.');
    if(!clean(next.approvedBy,120))throw Error('Approving a letter needs the name of the person approving it.');
    const text=String(letter??'');
    if(/--/.test(text))throw Error('Replace -- with - before approving.');
    if(/\[[^\]]{1,80}\]/.test(text))throw Error('Fill in the part in [brackets] before approving.');
    if(!text.includes(OPT_OUT))throw Error(`Keep Kalling's opt-out sentence word for word: "${OPT_OUT}"`);
    const how=prev?.channel||'Letter';
    if(next.expect&&(next.expect.channel!==how||(how==='Email'&&(next.expect.emailTo||'').toLowerCase()!==(prev?.emailTo||''))))
      throw Error(`How this letter is sent changed while you were reading it. It now goes ${how==='Email'?'by email to '+(prev?.emailTo||'no address yet'):'as a printed letter'}. Check it and approve again.`);
    if(how==='Email'&&optedOutEmail(s,prev?.emailTo,licenseNo))throw Error(OPTED_OUT_EMAIL);
    if(prev?.channel==='Email'){const problem=emailProblem(text,prev.emailTo);if(problem)throw Error(problem);}
    else if(/^Subject: /.test(text))throw Error('This draft is an email. Choose email as the way to send it, or turn it back into a letter.');
  }
  // Sent back for review (Codex review of #112): the approval no longer stands, and the reason is written down.
  const back=(from==='Letter approved'||from==='Follow-up approved')&&(next.status==='Letter drafted'||next.status==='Follow-up drafted');
  if(back&&!clean(next.note,400))throw Error('Say why the letter goes back for review.');
  const reply=next.reply;
  if(from==='Replied'&&next.status==='Replied'&&!reply)throw Error('Write down what they said before saving another reply.');
  if(reply){
    const t=clean(reply.text,4000);
    if(!t||chars(reply.text)>2000)throw Error('Write down what they said, in 2,000 characters or fewer.');
    if(!replyChannels.includes(reply.channel))throw Error('Choose how they replied.');
    if(!replyClasses.includes(reply.kind))throw Error('Choose what kind of reply it is.');
    if(!isDate(reply.receivedOn)||reply.receivedOn>today)throw Error('Use the date the reply arrived, today or earlier.');
    const ev=clean(reply.evidence,100000);
    if(chars(ev)>EVIDENCE_LIMIT)throw Error(`Quote ${EVIDENCE_LIMIT} characters or fewer from the reply.`);
    if(ev&&!t.includes(ev))throw Error('The quoted words must come from the reply itself.');
    if(!replyStatuses[reply.kind].includes(next.status))throw Error(reply.kind==='Remove me'?'A reply asking not to be contacted can only be saved as do not contact.':`A reply sorted as "${reply.kind.toLowerCase()}" cannot be saved as "${next.status}".`);
    if(!['rules','person','local model'].includes(reply.by))throw Error('Say who sorted the reply.');
  }
  const followUpOn=next.followUpOn??(next.status==='Follow up later'?undefined:prev?.followUpOn);
  if(next.status==='Follow up later'&&(!followUpOn||!isDate(followUpOn)||followUpOn<today))throw Error('Choose a follow-up date, today or later.');
  const {expect:_seen,...fields}=next;void _seen;
  const d:Decision={...prev,...fields,letter,
    ...(reply?{reply:{...reply,text:clean(reply.text,2000),evidence:clean(reply.evidence,EVIDENCE_LIMIT)}}:{}),
    ...(reply&&prev?.reply?{earlierReplies:[...(prev.earlierReplies||[]),prev.reply].slice(-20)}:{}),
    followUpOn:next.status==='Follow up later'||next.followUpOn?followUpOn:prev?.followUpOn,
    letters:next.status==='Mailed'?(prev?.letters||0)+1:prev?.letters,
    lastMailed:next.status==='Mailed'?letter:prev?.lastMailed,
    ...(next.status==='Mailed'?{lastChannel:prev?.channel||'Letter',lastEmailTo:prev?.channel==='Email'?prev.emailTo:undefined,
      ...(prev?.channel==='Email'&&prev.emailTo?{emailedTo:[...new Set([...(prev.emailedTo||[]),prev.emailTo])]}:{})}:{}),
    ...(withdrawn?{channel:prev?.lastChannel==='Email'?'Email' as const:undefined,emailTo:prev?.lastEmailTo}:{}),
    // An opt-out keeps the pending address too, before the record goes back (Codex review of #111).
    ...(withdrawn&&next.status==='Do not contact'&&prev?.channel==='Email'&&prev.emailTo?{emailedTo:[...new Set([...(prev.emailedTo||[]),prev.emailTo])]}:{}),
    approvedAt:next.status==='Letter approved'||next.status==='Follow-up approved'?now():back?undefined:prev?.approvedAt,
    ...(back?{approvedBy:undefined}:{}),
    mailedAt:next.status==='Mailed'?now():prev?.mailedAt,updatedAt:now()};
  for(const k of ['channel','emailTo','lastEmailTo'] as const)if(d[k]===undefined)delete d[k];
  if(d.letter===undefined)delete d.letter;if(d.lastMailed===undefined)delete d.lastMailed;if(d.followUpOn===undefined)delete d.followUpOn;if(d.letters===undefined)delete d.letters;
  const dnc=next.status==='Do not contact'&&!s.doNotContact.includes(licenseNo)?[...s.doNotContact,licenseNo]:s.doNotContact;
  return {decisions:{...s.decisions,[licenseNo]:d},doNotContact:dnc};
}
/** Steps where the way to send the next letter, and to whom, may change: before it is approved, never after. */
export const channelSteps:ProspectStatus[]=['New','Letter drafted','Mailed','Replied','Follow up later','Follow-up drafted'];
export function setChannel(s:SourcingDecisions,licenseNo:string,{channel,emailTo}:{channel:Channel;emailTo?:string}):SourcingDecisions{
  const prev=s.decisions[licenseNo],from:ProspectStatus=s.doNotContact.includes(licenseNo)?'Do not contact':prev?.status||'New';
  if(from==='Do not contact')throw Error('This owner asked not to be contacted.');
  if(!channelSteps.includes(from))throw Error(from==='Letter approved'||from==='Follow-up approved'?'This letter is already approved, so how it is sent cannot change now.':`This owner is at "${from}": nothing more is sent.`);
  if(channel!=='Letter'&&channel!=='Email')throw Error('Send it as a letter or an email.');
  const to=clean(emailTo,254).toLowerCase();
  if(channel==='Email'&&to&&!isEmailAddress(to))throw Error('Use an email address like owner@example.com.');
  if(channel==='Email'&&optedOutEmail(s,to||prev?.emailTo,licenseNo))throw Error(OPTED_OUT_EMAIL);
  const d:Decision={...(prev||{status:'New'}),channel,updatedAt:now()};
  if(channel==='Letter'){delete d.channel;delete d.emailTo;}else if(to)d.emailTo=to;
  return {...s,decisions:{...s.decisions,[licenseNo]:d}};
}

/** Replaces the list but keeps every decision and the do-not-contact list. */
export function importRecords(s:SourcingState,records:LicenseRecord[],source:string):SourcingState{
  return {...s,records,source:clean(source,120),importedAt:now()};
}
export function sourcingSummary(s:SourcingState,ranked:{tier:string}[]){
  const count=(st:ProspectStatus)=>Object.values(s.decisions).filter(d=>d.status===st).length;
  // An approved follow-up is waiting to go out just like an approved first letter, so it is counted too, on its own
  // (follow-up from Codex's review of #109).
  return {ranked:ranked.length,first:ranked.filter(p=>p.tier==='Contact first').length,approved:count('Letter approved'),followUpsApproved:count('Follow-up approved'),mailed:count('Mailed'),replied:count('Replied'),doNotContact:s.doNotContact.length};
}
