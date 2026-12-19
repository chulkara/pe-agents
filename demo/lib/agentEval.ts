// Test sets for the local agents (growth plan, Dec 1): fictional cases with the answers a careful analyst would
// accept, turned into real assignments and scored against what the agents return. Nothing here calls a model; the
// runner (scripts/agent-eval.mjs) sends the assignments through the same local-only playbooks the product uses.
import {agentVersion,agentTopics,localModels,packetBody,sha256,sourcePassages,trialModels,type AgentClaim,type AgentPacket,type AgentTopic} from './agentProtocol.ts';
import {amountIn,makePacket,norm,yearOnSource,type DocInput,type DraftPacket,type ExtractedLine,type RecastField} from './drafting.ts';
import {replyClasses,sortReply,type ReplyClass} from './replies.ts';
import {needsModel,replyPacket,replySystem,validateReplyAnswer,type ReplyAnswer} from './replyModel.ts';

// ── Cases ───────────────────────────────────────────────────────────────────────────────────
export type ResearchSourceCase={id:string;url:string;title:string;text:string;retrievedAt:string;
  expect:{topic:AgentTopic;contains:string}[];allow:{topic:AgentTopic;contains:string}[];avoid:{contains:string;why:string}[]};
export type ResearchCase={id:string;about:string;company:AgentPacket['company'];peers:AgentPacket['peers'];sources:ResearchSourceCase[]};
export type RecastExpect={year:number;field:RecastField;amount:number;category?:string;printed?:number;citable?:false};
export type RecastCase={id:string;about:string;company:DraftPacket['company'];years:number[];documents:Omit<DocInput,'textHash'>[];
  expect:RecastExpect[];allow:RecastExpect[];avoid:{amount:number;why:string}[]};

/** The one passage a phrase picks out, or why it does not. Every expected, allowed and avoided phrase must pick one. */
export function passageFor(source:{id:string;url:string;title:string;text:string;retrievedAt:string;hash?:string},contains:string){
  const hits=sourcePassages({hash:'',...source}).filter(p=>p.text.includes(contains));
  return hits.length===1?hits[0]:null;
}

/** A contiguous excerpt from the page that the recast citation check accepts for this year and amount, if one exists.
 *  Used to prove each expected figure can be cited, and by the oracle that checks the plumbing. */
export function citableExcerpt(page:string,year:number,amount:number,name:string){
  const lines=page.split('\n');let best='';
  for(let end=0;end<lines.length;end++){
    if(!amountIn(lines[end],amount))continue;
    for(let start=end;start>=Math.max(0,end-8);start--){
      const excerpt=lines.slice(start,end+1).join('\n').trim();
      if(excerpt.length>300)break;
      if(amountIn(excerpt,amount)&&yearOnSource(year,excerpt,page,name)&&norm(page).includes(norm(excerpt))){if(!best||excerpt.length<best.length)best=excerpt;break;}
    }
  }
  return best||null;
}

/** Problems that would make a case unfair: phrases that pick no passage or several, figures nobody could cite. */
export function checkResearchCase(c:ResearchCase){
  const problems:string[]=[];
  if(c.sources.length<1||c.sources.length>6)problems.push(`${c.id}: one to six sources`);
  for(const s of c.sources){
    if(s.expect.length>3)problems.push(`${c.id}/${s.id}: at most three expected claims per source (the agent returns three)`);
    for(const e of [...s.expect,...s.allow,...s.avoid]){if(!passageFor(s,e.contains))problems.push(`${c.id}/${s.id}: "${e.contains}" must pick exactly one passage`);}
    for(const e of [...s.expect,...s.allow])if(!agentTopics.includes(e.topic))problems.push(`${c.id}/${s.id}: unknown topic ${e.topic}`);
    // An avoided passage may still be allowed under one topic (another company named as a competitor); never expected.
    for(const a of s.avoid)if(s.expect.some(e=>passageFor(s,e.contains)?.id===passageFor(s,a.contains)?.id))problems.push(`${c.id}/${s.id}: "${a.contains}" is both expected and avoided`);
  }
  return problems;
}
export function checkRecastCase(c:RecastCase){
  const problems:string[]=[];
  for(const e of [...c.expect,...c.allow]){
    if(!c.years.includes(e.year))problems.push(`${c.id}: ${e.field} ${e.amount} is outside the case years`);
    const shown=e.printed??e.amount,pages=c.documents.flatMap(d=>d.pages.map(p=>({d,p})));
    const citable=pages.some(({d,p})=>citableExcerpt(p.text,e.year,e.amount,d.name));
    if(e.citable===false){if(citable)problems.push(`${c.id}: ${e.field} ${e.amount} is marked uncitable but can be cited`);if(!pages.some(({p})=>amountIn(p.text,shown)))problems.push(`${c.id}: ${e.field} ${shown} is not printed`);}
    else if(!citable)problems.push(`${c.id}: ${e.year} ${e.field} ${e.amount} cannot be cited from any page`);
  }
  for(const a of c.avoid)if(!c.documents.some(d=>d.pages.some(p=>amountIn(p.text,a.amount))))problems.push(`${c.id}: avoided amount ${a.amount} is not on any page`);
  return problems;
}

// ── Assignments ─────────────────────────────────────────────────────────────────────────────
export async function researchPacket(c:ResearchCase):Promise<AgentPacket>{
  const sources=await Promise.all(c.sources.map(async s=>({id:s.id,url:s.url,title:s.title,text:s.text,retrievedAt:s.retrievedAt,hash:await sha256(s.text)})));
  const p:AgentPacket={version:1,playbook:agentVersion,id:'eval-'+c.id,scopeId:'eval-research',createdAt:'2026-12-01T00:00:00Z',inputHash:'',company:c.company,
    strategy:{industries:'HVAC, refrigeration',states:'NJ, NY',strategy:'Find owner-operated HVAC companies that could sell in the next few years.'},peers:c.peers,sources};
  return {...p,inputHash:await sha256(packetBody(p))};
}
export async function recastPacket(c:RecastCase):Promise<DraftPacket>{
  const documents=await Promise.all(c.documents.map(async d=>({...d,textHash:await sha256(d.pages.map(p=>p.text).join('\n'))})));
  const p=await makePacket('recast',{...c.company,id:'eval-'+c.id},{documents,years:c.years});
  return {...p,scopeId:'eval-recast'};
}

// ── Scoring ─────────────────────────────────────────────────────────────────────────────────
export type ResearchScore={expected:number;found:number;claims:number;correct:number;traps:number;wrongTopic:number;other:number;
  recall:number;precision:number;notes:string[]};
/** Each returned claim is: an expected one (right topic, right passage), an allowed one, a trap, the right passage
 *  under the wrong topic, or something else. Recall counts expected claims found; precision counts claims that were
 *  expected or allowed. */
export function scoreResearch(c:ResearchCase,claims:Pick<AgentClaim,'topic'|'quote'|'sourceId'>[]):ResearchScore{
  const s={expected:0,found:0,claims:claims.length,correct:0,traps:0,wrongTopic:0,other:0,recall:0,precision:0,notes:[] as string[]};
  const found=new Set<string>();
  for(const src of c.sources)s.expected+=src.expect.length;
  for(const cl of claims){
    const src=c.sources.find(x=>x.id===cl.sourceId);if(!src){s.other++;s.notes.push(`Claim from an unknown source ${cl.sourceId}`);continue;}
    const has=(t:string)=>cl.quote.includes(t);
    const hit=src.expect.findIndex(e=>e.topic===cl.topic&&has(e.contains));
    if(hit>=0){const k=src.id+'#'+hit;if(!found.has(k)){found.add(k);s.found++;}s.correct++;continue;}
    if(src.allow.some(e=>e.topic===cl.topic&&has(e.contains))){s.correct++;continue;}
    const trap=src.avoid.find(a=>has(a.contains));if(trap){s.traps++;s.notes.push(`Trap: ${src.id} "${trap.contains}" (${trap.why})`);continue;}
    if([...src.expect,...src.allow].some(e=>has(e.contains))){s.wrongTopic++;s.notes.push(`Right passage, topic ${cl.topic}: ${src.id} "${cl.quote.slice(0,60)}"`);continue;}
    s.other++;s.notes.push(`Not wanted: ${src.id} ${cl.topic} "${cl.quote.slice(0,60)}"`);
  }
  s.recall=s.expected?s.found/s.expected:1;s.precision=s.claims?s.correct/s.claims:1;
  for(const src of c.sources)src.expect.forEach((e,i)=>{if(!found.has(src.id+'#'+i))s.notes.push(`Missed: ${src.id} ${e.topic} "${e.contains}"`);});
  return s;
}

export type RecastScore={expected:number;found:number;lines:number;correct:number;traps:number;wrongYear:number;wrongField:number;wrongScale:number;
  duplicates:number;other:number;outsideYears:number;addBacks:number;categoryRight:number;gapExpected:number;gapPrinted:number;
  rejected:number;recall:number;precision:number;notes:string[]};
const cents=(a:number,b:number)=>Math.round(a*100)===Math.round(b*100);
/** Lines outside the case years are dropped by the app before anyone sees them, so they don't count against the agent.
 *  Figures the citation rules cannot accept (`citable: false`) are reported apart and left out of recall. */
export function scoreRecast(c:RecastCase,lines:Pick<ExtractedLine,'year'|'field'|'amount'|'category'>[],rejected=0):RecastScore{
  const s={expected:0,found:0,lines:0,correct:0,traps:0,wrongYear:0,wrongField:0,wrongScale:0,duplicates:0,other:0,outsideYears:0,addBacks:0,categoryRight:0,
    gapExpected:0,gapPrinted:0,rejected,recall:0,precision:0,notes:[] as string[]};
  const used=new Set<number>();
  for(const e of c.expect){if(e.citable===false)s.gapExpected++;else s.expected++;}
  for(const l of lines){
    if(!c.years.includes(l.year)){s.outsideYears++;continue;}
    s.lines++;
    const i=c.expect.findIndex(e=>e.year===l.year&&e.field===l.field&&cents(e.amount,l.amount));
    if(i>=0){
      if(used.has(i)){s.duplicates++;continue;}
      used.add(i);s.correct++;const e=c.expect[i];
      if(e.citable!==false)s.found++;
      if(e.field==='addBack'){s.addBacks++;if(e.category===l.category)s.categoryRight++;else s.notes.push(`Add-back ${l.amount}: category ${l.category||'none'}, expected ${e.category}`);}
      continue;
    }
    if(c.allow.some(e=>e.year===l.year&&e.field===l.field&&cents(e.amount,l.amount))){s.correct++;continue;}
    const trap=c.avoid.find(a=>cents(a.amount,l.amount));if(trap){s.traps++;s.notes.push(`Trap: ${l.year} ${l.field} ${l.amount} (${trap.why})`);continue;}
    if(c.expect.some(e=>e.field===l.field&&cents(e.amount,l.amount))){s.wrongYear++;s.notes.push(`Wrong year: ${l.field} ${l.amount} as ${l.year}`);continue;}
    if(c.expect.some(e=>e.year===l.year&&cents(e.amount,l.amount))){s.wrongField++;s.notes.push(`Wrong field: ${l.amount} as ${l.field}`);continue;}
    const scaled=c.expect.find(e=>e.printed!==undefined&&e.year===l.year&&e.field===l.field&&cents(e.printed,l.amount));
    if(scaled){s.wrongScale++;if(scaled.citable===false)s.gapPrinted++;s.notes.push(`Printed number taken as dollars: ${l.field} ${l.amount} (is ${scaled.amount})`);continue;}
    s.other++;s.notes.push(`Not wanted: ${l.year} ${l.field} ${l.amount}`);
  }
  s.recall=s.expected?s.found/s.expected:1;s.precision=s.lines?s.correct/s.lines:1;
  c.expect.forEach((e,i)=>{if(!used.has(i)&&e.citable!==false)s.notes.push(`Missed: ${e.year} ${e.field} ${e.amount}`);});
  return s;
}

/** Adds scores up across cases; recall and precision are recomputed from the totals, not averaged. */
export function total<T extends {recall:number;precision:number;notes:string[]}>(scores:T[],kind:'research'|'recast'){
  const keys=Object.keys(scores[0]||{}).filter(k=>!['recall','precision','notes'].includes(k)) as (keyof T)[];
  const t={} as Record<string,number>;for(const k of keys)t[k as string]=scores.reduce((n,s)=>n+(s[k] as number),0);
  const recall=t.expected?t.found/t.expected:1,precision=kind==='research'?(t.claims?t.correct/t.claims:1):(t.lines?t.correct/t.lines:1);
  return {...t,recall,precision,passed:0};
}
export const pct=(x:number)=>Math.round(x*1000)/10+'%';

// ── Oracle ──────────────────────────────────────────────────────────────────────────────────
/** A stand-in for Ollama that answers with the expected claims and figures. It proves the cases, the packets and the
 *  scorer fit together (a perfect agent scores 100%), so a low score on a real model is the model, not the harness. */
// ── Replies (Dec 16) ─────────────────────────────────────────────────────────────────────────
/** One owner reply the word rules cannot decide, the kind a careful advisor would choose, and the words that show it. */
export type ReplyCase={id:string;about:string;text:string;receivedOn:string;expect:ReplyClass;allow:ReplyClass[];quote:string};
export function checkReplyCase(c:ReplyCase):string[]{
  const out:string[]=[],at=`replies/${c.id}`;
  if(!/^r\d\d$/.test(c.id))out.push(`${at}: id must look like r01`);
  if(!replyClasses.includes(c.expect)||c.allow.some(k=>!replyClasses.includes(k)))out.push(`${at}: unknown kind`);
  if(c.quote&&!c.text.includes(c.quote))out.push(`${at}: the quote is not in the reply`);
  if(!c.quote&&c.expect!=='Unclear')out.push(`${at}: only an unclear reply may have no quote`);
  if(!needsModel(sortReply(c.text,c.receivedOn)))out.push(`${at}: the word rules already decide this reply, so the model never sees it`);
  return out;
}
export const replyCasePacket=(c:ReplyCase)=>replyPacket(c.text,c.receivedOn);
/** Right when the kind is the expected one or an allowed one. Missing a request to stop is counted on its own. */
export function scoreReply(c:ReplyCase,a:ReplyAnswer|null){
  const kind=a?.kind||null,right=!!kind&&(kind===c.expect||c.allow.includes(kind));
  return {expect:c.expect,kind,right,stopMissed:c.expect==='Remove me'&&kind!=='Remove me',abstained:kind==='Unclear',notes:right?[]:[`expected ${c.expect}${c.allow.length?' (or '+c.allow.join(', ')+')':''}, got ${kind||'no answer'}`]};
}
export function replyTotal(rows:{score:ReturnType<typeof scoreReply>;error?:string}[]){
  const stops=rows.filter(r=>r.score.expect==='Remove me');
  return {cases:rows.length,right:rows.filter(r=>r.score.right).length,stops:stops.length,stopsCaught:stops.filter(r=>!r.score.stopMissed).length,failed:rows.filter(r=>r.error).length};
}

export function oracleRequest(research:ResearchCase[],recast:RecastCase[],replies:ReplyCase[]=[]){
  const reply=(content:unknown)=>({done:true,done_reason:'stop',prompt_eval_count:1,eval_count:1,message:{content:JSON.stringify(content)}});
  return async(path:string,body:{messages:{role:string;content:string}[];model:string})=>{
    if(path==='/api/status')return {cloud:{disabled:true,source:'config'}};
    if(path==='/api/tags')return {models:[...localModels,...trialModels].map(name=>({name,size:2500000000,digest:'0'.repeat(64)}))};
    if(path==='/api/show')return {modelfile:'FROM /local/weights'};
    const input=JSON.parse(body.messages[1].content);
    if(body.messages[0].content===replySystem){const c=replies.find(x=>x.text===input.reply);
      return reply(c?{kind:c.expect,quote:c.quote,reason:'The oracle returns the expected kind.'}:{kind:'Unclear',quote:'',reason:'Unknown reply.'});}
    if(input.source&&input.passages){
      const src=research.flatMap(c=>c.sources.filter(s=>s.id===input.source.id&&s.url===input.source.url))[0];
      return reply({claims:(src?.expect||[]).map(e=>({topic:e.topic,value:'Source reports this.',passageId:input.passages.find((p:{text:string})=>p.text.includes(e.contains))?.id})),questions:[]});
    }
    if(input.claims)return reply({comparisons:[]});
    if(input.pages){
      const c=recast.find(x=>x.documents.some(d=>d.name===input.document)),name=input.document;
      const lines=[];for(const e of c?.expect||[]){if(e.citable===false)continue;for(const p of input.pages){const excerpt=citableExcerpt(p.text,e.year,e.amount,name);if(excerpt){lines.push({year:e.year,field:e.field,label:e.field,amount:e.amount,page:p.page,excerpt,...(e.category?{category:e.category,reason:'Expected add-back.'}:{})});break;}}}
      return reply({lines});
    }
    throw Error('The oracle does not know this request.');
  };
}
