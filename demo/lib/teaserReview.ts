// The owner approves the public teaser before it goes live (Dec 5, after Iconic's anonymous profile review).
// The advisor sends the exact public text to the owner's portal as a review; the owner sees what buyers will see
// and what stays hidden, and approves or asks for changes. Publishing needs an approval of the current text
// (the database checks the same in migration 20261205110000).
import type {Listing} from './brokerage.ts';

export type TeaserSection={key:string;title:string;text:string;values?:{askingPrice:number;revenue:number;sde:number}};
type Teaser=Pick<Listing,'headline'|'summary'|'reason'|'highlights'|'growth'|'askingPrice'|'revenue'|'sde'|'region'|'focus'>&{confidential:Pick<Listing['confidential'],'businessName'|'city'|'website'>&{ownerName?:string}};

const usd=(n:number)=>'$'+Math.round(n).toLocaleString('en-US');

/** The sections the owner reviews. Public sections come first; the last says what stays hidden. */
export function teaserSections(l:Teaser):TeaserSection[]{
  const c=l.confidential,hidden=[c.businessName&&`Business name: ${c.businessName}`,c.ownerName&&`Your name: ${c.ownerName}`,c.city&&`Town: ${c.city}`,c.website&&`Website: ${c.website}`,'Your customers, staff and suppliers','Your documents, until you approve each buyer'].filter(Boolean).join('\n');
  return [
    {key:'headline',title:'Headline',text:l.headline},
    {key:'summary',title:'Summary',text:l.summary},
    {key:'reason',title:'Reason for sale',text:l.reason},
    {key:'highlights',title:'Highlights',text:l.highlights.join('\n')},
    {key:'growth',title:'Room to grow',text:l.growth.join('\n')},
    {key:'figures',title:'Figures buyers see',text:`Asking price ${usd(l.askingPrice)}. Revenue ${usd(l.revenue)}. Earnings ${usd(l.sde)}. Region: ${l.region}. Kind of work: ${l.focus}.`,values:{askingPrice:l.askingPrice,revenue:l.revenue,sde:l.sde}},
    {key:'hidden',title:'What stays hidden until you approve a buyer',text:hidden},
  ];
}

/** True when an approved review covers exactly this public text and these figures. */
export function teaserMatches(sections:TeaserSection[],l:Teaser):boolean{
  const now=teaserSections(l),get=(xs:TeaserSection[],k:string)=>xs.find(s=>s.key===k);
  for(const k of ['headline','summary','reason','highlights','growth'])if((get(sections,k)?.text??null)!==get(now,k)!.text)return false;
  const a=get(sections,'figures')?.values,b=get(now,'figures')!.values!;
  return !!a&&a.askingPrice===b.askingPrice&&a.revenue===b.revenue&&a.sde===b.sde;
}

export type TeaserState={kind:'none'}|{kind:'waiting';version:number}|{kind:'changes';version:number;comments:{section:string;text:string}[]}|{kind:'approved';version:number;current:boolean};

/** Where the owner's approval stands for this listing text. */
export function teaserState(reviews:{kind:string;version:number;status:string;sections:TeaserSection[];comments:{section:string;text:string}[]}[],l:Teaser):TeaserState{
  const r=[...reviews].filter(x=>x.kind==='teaser'&&x.status!=='Withdrawn').sort((a,b)=>b.version-a.version)[0];
  if(!r)return {kind:'none'};
  if(r.status==='Waiting for owner')return {kind:'waiting',version:r.version};
  if(r.status==='Changes requested')return {kind:'changes',version:r.version,comments:r.comments};
  return {kind:'approved',version:r.version,current:teaserMatches(r.sections,l)};
}

export const teaserGateMessage='The owner has not approved this public text yet. Send it to their portal, then publish once they approve.';

/** The publish rule, same as the database: a listing for a company whose owner has joined a portal needs the owner's
 *  approval of the current text. Sample listings and companies with no joined owner publish as before. */
export function teaserGate(l:Teaser&{sample?:boolean;companyId?:string},portals:{id:string;companyId:string;status:string;acceptedAt?:string}[],reviews:{portalId:string;kind:string;version:number;status:string;sections:TeaserSection[];comments:{section:string;text:string}[]}[]):string{
  if(l.sample||!l.companyId)return '';
  const p=portals.find(x=>x.companyId===l.companyId&&x.status==='Active'&&x.acceptedAt);
  if(!p)return '';
  const s=teaserState(reviews.filter(r=>r.portalId===p.id),l);
  return s.kind==='approved'&&s.current?'':teaserGateMessage;
}
