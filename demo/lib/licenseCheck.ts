// License check (Dec 14, from "Free owner tools" in the Master Document): an owner answers four questions and gets a
// plain plan for who holds the license after the sale. Every rule comes from the sale guide's cited sources
// (lib/saleGuide.ts) and carries the same source ids; lines without a source are Kalling's practical advice, not law.
// Nothing is saved or sent. Not legal advice: the plan ends with who confirms it.
import {guideSources,type GuideSource} from './saleGuide.ts';

export type State='nj'|'ny'|'both';
export type Holder='me'|'other'|'unsure';
export type YesNo='yes'|'no'|'unsure';
export type Stay='yes'|'maybe'|'no';
export type NyArea='nyc'|'long-island'|'lower-hudson'|'buffalo'|'elsewhere';
export type LicenseAnswers={state?:State;holder?:Holder;otherLicensed?:YesNo;stay?:Stay;nyAreas:NyArea[]};

export const nyAreaLabels:Record<NyArea,string>={'nyc':'New York City','long-island':'Nassau or Suffolk County','lower-hudson':'Westchester, Putnam or Rockland County','buffalo':'Buffalo','elsewhere':'Elsewhere in New York'};

export type PlanLine={text:string;sources:string[];kind?:'option'|'warning'};
export type PlanSection={id:'nj'|'ny';title:string;lines:PlanLine[]};
export type LicensePlan={sections:PlanSection[];missing:string[];confirm:string};

const nj=(a:LicenseAnswers)=>a.state==='nj'||a.state==='both';
const ny=(a:LicenseAnswers)=>a.state==='ny'||a.state==='both';

/** The questions still unanswered, in plain words, so the page can say what it needs before showing a plan. */
export function missingAnswers(a:LicenseAnswers):string[]{
  const m:string[]=[];
  if(!a.state)return ['Where your company works'];
  if(nj(a)){if(!a.holder)m.push('Who your bona fide representative is');if(!a.otherLicensed)m.push('Whether anyone else holds a master license');if(!a.stay)m.push('Whether you would stay on after the sale');}
  if(ny(a)&&!a.nyAreas.length)m.push('Where in New York you work');
  return m;
}

function njPlan(a:LicenseAnswers):PlanLine[]{
  const L:PlanLine[]=[
    {text:'Your company needs a bona fide representative: a licensed master HVACR contractor.',sources:['nj-bfr-law']},
    {text:'That person must own at least 1% of the business: 1% of the equity, of the net profits and of the net proceeds if it is sold.',sources:['nj-bfr-def']},
  ];
  if(a.holder==='me'){
    L.push({text:'Today that is you, so someone has to take over the role when you sell. The ways it usually works:',sources:[]});
    L.push({text:'The buyer becomes the representative, if they hold a New Jersey master HVACR license.',sources:['nj-bfr-law'],kind:'option'});
    if(a.otherLicensed==='yes')L.push({text:'Your employee who holds a master license becomes the representative, if they will own at least 1% after closing.',sources:['nj-bfr-def'],kind:'option'});
    else if(a.otherLicensed==='unsure')L.push({text:'Find out whether anyone at the company holds a master license. If someone does, they could take over, as long as they will own at least 1% after closing.',sources:['nj-bfr-def'],kind:'option'});
    else L.push({text:'The buyer brings in someone who holds a master license and will own at least 1% after closing.',sources:['nj-bfr-def'],kind:'option'});
    if(a.stay==='no')L.push({text:'You plan to step away at closing, so one of these has to be in place on the closing day.',sources:[]});
    else L.push({text:'You stay on as the representative for a transition, keeping at least 1% of the business while you hold the role.',sources:['nj-bfr-def'],kind:'option'});
  }else if(a.holder==='other'){
    L.push({text:'Someone else is the representative today. Ask them early whether they will stay after the sale. If they stay, they still need to own at least 1%.',sources:['nj-bfr-def']});
    L.push({text:'If they will leave, the buyer needs a new representative: the buyer, another employee with a master license, or someone they bring in.',sources:['nj-bfr-law']});
  }else if(a.holder==='unsure'){
    L.push({text:'Your company’s license paperwork names the bona fide representative. Find it before you talk to buyers: who it is decides the plan.',sources:[]});
  }
  if(a.holder&&a.holder!=='unsure'&&(a.stay==='no'||a.holder==='other')&&a.otherLicensed!=='yes')
    L.push({text:'If the representative leaves, the business may keep operating for 60 days while a master HVACR contractor supervises the work. Treat that as a safety net, not the plan: settle who takes over before you sign.',sources:['nj-bfr-60'],kind:'warning'});
  return L;
}

function nyPlan(a:LicenseAnswers):PlanLine[]{
  const L:PlanLine[]=[{text:'New York has no statewide HVAC contractor license. Licensing is local, so the plan depends on where you work.',sources:[]}];
  const local=(['nyc','long-island','lower-hudson'] as NyArea[]).filter(x=>a.nyAreas.includes(x));
  if(local.length)L.push({text:'Home-improvement contractors must be licensed in '+list(local.map(x=>nyAreaLabels[x]))+'.',sources:['ny-ag-hic']});
  if(a.nyAreas.includes('buffalo'))L.push({text:'The City of Buffalo licenses home-improvement contractors too.',sources:['ny-dos-hic']});
  if(a.nyAreas.includes('elsewhere'))L.push({text:'For the other towns and counties where you work, ask each one whether it licenses contractors.',sources:[]});
  L.push({text:'List every local license the company holds, who holds it and when it renews, so the buyer can plan how each one carries on after closing.',sources:[]});
  return L;
}

const list=(xs:string[])=>xs.length<2?xs.join(''):xs.slice(0,-1).join(', ')+' and '+xs.at(-1);

export function licensePlan(a:LicenseAnswers):LicensePlan{
  const sections:PlanSection[]=[];
  if(nj(a))sections.push({id:'nj',title:'Your New Jersey license',lines:njPlan(a)});
  if(ny(a))sections.push({id:'ny',title:'Your New York licenses',lines:nyPlan(a)});
  return {sections,missing:missingAnswers(a),confirm:'Your attorney and the buyer’s confirm the license plan before signing.'};
}

/** The sources a plan cites, numbered in the order they first appear. */
export function planSources(p:LicensePlan):(GuideSource&{n:number})[]{
  const ids=[...new Set(p.sections.flatMap(s=>s.lines.flatMap(l=>l.sources)))];
  return ids.map((id,i)=>({...guideSources.find(s=>s.id===id)!,n:i+1}));
}

/** The plan as plain text to paste into an email to an attorney or advisor, with the sources spelled out. */
export function planText(p:LicensePlan):string{
  const src=planSources(p),num=(id:string)=>src.find(s=>s.id===id)!.n;
  const out=['License plan from Kalling’s license check',''];
  for(const s of p.sections){out.push(s.title);for(const l of s.lines)out.push((l.kind==='option'?'  - ':'- ')+l.text+(l.sources.length?' ['+l.sources.map(num).join(', ')+']':''));out.push('');}
  out.push(p.confirm,'');
  if(src.length){out.push('Sources');for(const s of src)out.push(`${s.n}. ${s.title}: ${s.url}`);}
  return out.join('\n').trimEnd()+'\n';
}
