// The intake pipeline: chained verification instead of one giant prompt (Karan, Dec 30, after the
// Harvey playbook discussion). Four explicit stages, each a pure function over typed state:
//
//   extract(files, year, locate)  -> ExtractedFields   the model's ONLY job: locate fields on pages
//   audit(extracted, stated)      -> Reconciliation    ALL arithmetic in code; no model call at all
//   draft(reconciliation, opts)   -> CimDraft          drafts only from the reconciled state
//   flagGaps(reconciliation)      -> SellerChecklist   what is missing becomes plain-words follow-ups
//
// The draft's input type is Reconciliation, so it cannot see raw extractions (compile-time), and it
// refuses anything audit() did not stamp (runtime). Numbers are computed in code, never written by
// a model, and every figure carries its provenance: a document page, a named input, or the figures
// it was computed from. The reconciled-figure shape is kept compatible with the figure-schema
// branch (value + source document/page or named input + computed-from); the two unify when both land.
import {amountIn,norm,yearOnSource} from './drafting.ts';

export const INTAKE_VERSION='kalling-intake-v1';
/** audit() stamps its output; draft() and flagGaps() refuse state without the stamp. */
export const AUDIT_STAMP='kalling-audit-v1';

// ── Stage 1: extract. The model locates fields; code verifies every citation. ────────────────────
export const intakeFields=['revenue','payroll','officerComp','ownerAddBack','maintenanceRevenue','deposits'] as const;
export type IntakeField=typeof intakeFields[number];
export type IntakeDocKind='pl'|'tax'|'bank';
export type IntakeFile={fileId:string;name:string;kind:IntakeDocKind;pages:{page:number;text:string}[]};
/** One located field: where it sits, never what it adds up to. */
export type FieldProposal={field:IntakeField;label:string;amount:number;year:number;page:number;excerpt:string};
/** The locator: the local model on the research computer in real use, a deterministic stub in tests. */
export type Locate=(file:IntakeFile)=>FieldProposal[];
export type ExtractedField=FieldProposal&{fileId:string;name:string;docKind:IntakeDocKind};
/** docKinds holds only the kinds that yielded at least one verified figure: an uploaded record whose
 *  every proposal was rejected is unusable, so the checklist still asks for it (Codex review of #167). */
export type ExtractedFields={version:typeof INTAKE_VERSION;stage:'extracted';year:number;docKinds:IntakeDocKind[];fields:ExtractedField[];rejected:{fileId:string;label:string;reason:string}[]};

/** Expense identity: two names are the same expense only when the shorter name's significant words
 *  all appear in the longer, so "legal settlement" is the "one-time legal settlement" but
 *  "personal travel" is not the "personal vehicle". */
/** Citation matching that keeps minus signs and accounting parentheses, so an excerpt that drops a
 *  sign can never match a negative source line as positive (Codex review of #167, round 7). */
const normSigned=(s:string)=>String(s||'').toLowerCase().replace(/[‘’]/g,"'").replace(/[−–]/g,'-').replace(/[^a-z0-9.,$%'()\- ]+/g,' ').replace(/\s+/g,' ').trim();
/** The excerpt must sit on the page at monetary-token boundaries: a prefix of an amount ("100" out
 *  of "100,000") or a slice that sheds a leading sign can never pass (Codex review of #167, round 8). */
function citedOnPage(pageText:string,excerpt:string){
  const hay=normSigned(pageText),needle=normSigned(excerpt);
  if(!needle)return false;
  const digit=(c?:string)=>!!c&&c>='0'&&c<='9';
  const startsNumeric=/^[0-9$(.]|^-/.test(needle);
  for(let i=hay.indexOf(needle);i>=0;i=hay.indexOf(needle,i+1)){
    const prev=i>0?hay[i-1]:undefined,next=hay[i+needle.length],after=hay[i+needle.length+1];
    const okStart=!digit(prev)&&!(startsNumeric&&prev!==undefined&&/[0-9.,\-($]/.test(prev));
    const okEnd=!digit(next)&&!((next===','||next==='.')&&digit(after));
    if(okStart&&okEnd)return true;
  }
  return false;
}
const words=(s:string)=>[...new Set(norm(s).split(' ').filter(w=>w.length>=4))];
export const sameExpense=(a:string,b:string)=>{const wa=words(a),wb=words(b);if(!wa.length||!wb.length)return false;const [small,big]=wa.length<=wb.length?[wa,new Set(wb)]:[wb,new Set(wa)];return small.every(w=>big.has(w));};
/** The cited line must state what the field means, so an amount cannot change meaning in transit:
 *  a net profit line can never arrive as revenue, nor owner pay as payroll (Codex review of #167,
 *  round 5). Word tests only; the audit still does all arithmetic. */
const fieldMeans:Record<Exclude<IntakeField,'ownerAddBack'>,{must:RegExp;never?:RegExp}>={
  revenue:{must:/revenue|receipts|sales/i,never:/net (profit|income)|cost of|expense|deduction/i},
  payroll:{must:/payroll|wages|salar/i,never:/officer/i},
  officerComp:{must:/officer|owner/i},
  maintenanceRevenue:{must:/maintenance|agreement|service plan/i},
  deposits:{must:/deposit/i},
};

export function extract(files:IntakeFile[],year:number,locate:Locate):ExtractedFields{
  const fields:ExtractedField[]=[],rejected:ExtractedFields['rejected']=[],seen=new Set<string>();
  for(const f of files){
    let proposals:FieldProposal[]=[];
    try{proposals=locate(f)||[];}
    catch(e){rejected.push({fileId:f.fileId,label:'every field',reason:'The locator failed: '+(e instanceof Error?e.message:String(e)).slice(0,200)});continue;}
    for(const p of proposals.slice(0,40)){
      const label=String(p?.label||p?.field||'a field').slice(0,120);
      const reject=(reason:string)=>rejected.push({fileId:f.fileId,label,reason});
      if(!p||typeof p!=='object'||!intakeFields.includes(p.field)||!Number.isFinite(p.amount)){reject('Not a valid field proposal.');continue;}
      if(p.year!==year){reject('A figure from another year.');continue;}
      const page=f.pages.find(x=>x.page===p.page);
      if(!page){reject('The cited page is not in the document.');continue;}
      const excerpt=String(p.excerpt||'').slice(0,300);
      if(excerpt.trim().length<4||!citedOnPage(page.text,excerpt)){reject('The excerpt is not on the cited page.');continue;}
      if(!amountIn(excerpt,p.amount)){reject('The excerpt does not contain the amount.');continue;}
      // The source itself must support the year (Codex review of #167): the excerpt, the page or the
      // file name has to state it, so a figure from an older document cannot be relabelled.
      if(!yearOnSource(year,excerpt,page.text,f.name)){reject('The source does not state this year.');continue;}
      // An add-back's name is its identity in the audit's claim matching, so the cited line itself
      // must carry the label's words: a proposal labelled "Personal vehicle" cannot cite a legal
      // settlement line (Codex review of #167, round 4).
      if(p.field==='ownerAddBack'){const lw=words(label),ew=new Set(norm(excerpt).split(' '));if(!lw.length||!lw.every(w=>ew.has(w))){reject('The label does not name the cited line.');continue;}}
      else{const m=fieldMeans[p.field];if(!m.must.test(excerpt)||(m.never&&m.never.test(excerpt))){reject('The cited line does not state this field.');continue;}}
      // The same line cited twice is one proposal, so a repeated citation can never double a sum
      // (Codex review of #167).
      const key=[f.fileId,p.field,p.page,Math.round(p.amount*100),norm(excerpt)].join('|');
      if(seen.has(key)){reject('A repeated proposal for the same line.');continue;}
      seen.add(key);
      fields.push({field:p.field,label,amount:Math.round(p.amount*100)/100,year,page:p.page,excerpt,fileId:f.fileId,name:f.name,docKind:f.kind});
    }
  }
  return {version:INTAKE_VERSION,stage:'extracted',year,docKinds:[...new Set(fields.map(f=>f.docKind))],fields,rejected};
}

// ── Stage 2: audit. Cross-checks in code; the model is not called here at all. ───────────────────
export type FigureSource={kind:'document';fileId:string;name:string;page:number;excerpt:string}|{kind:'named-input';name:string;statedBy:string};
/** Compatible with the figure-schema branch: value + sources (document page or named input) + computed-from. */
export type ReconciledFigure={key:string;label:string;value:number;unit:'USD'|'%';year:number;sources:FigureSource[];computedFrom?:string[];confidence:'high'|'medium'};
export type ConflictSide={label:string;value:number;source:FigureSource};
/** `blocks` names the draft figures this conflict keeps out until a person settles it. */
export type Conflict={key:string;label:string;year:number;sides:ConflictSide[];differencePct:number;tolerancePct:number;plain:string;blocks:string[]};
export type CrossCheck={key:string;title:string;ok:boolean;left:{label:string;value:number};right:{label:string;value:number};differencePct:number;tolerancePct:number;detail:string};
export type AuditedAddBack={item:string;amount:number;traceable:boolean;source?:FigureSource;alsoIn?:FigureSource[];note:string};
export type Reconciliation={version:typeof INTAKE_VERSION;stage:'audited';audited:typeof AUDIT_STAMP;year:number;docKinds:IntakeDocKind[];figures:ReconciledFigure[];conflicts:Conflict[];checks:CrossCheck[];addBacks:AuditedAddBack[]};

/** How far two records may differ before a person must settle it, in percent. */
export const tolerances={revenue:2,payroll:2,deposits:10} as const;
export const usd=(n:number)=>'$'+Math.round(n).toLocaleString('en-US');
const cents=(n:number)=>Math.round(n*100);
const diffPct=(a:number,b:number)=>{const m=Math.max(Math.abs(a),Math.abs(b));return m?Math.round(Math.abs(a-b)/m*10000)/100:0;};
const source=(f:ExtractedField):FigureSource=>({kind:'document',fileId:f.fileId,name:f.name,page:f.page,excerpt:f.excerpt});
const cite=(f:ExtractedField)=>`${f.name}, page ${f.page}`;

/** Which draft figures a conflict on each field keeps out. */
const fieldBlocks:Record<IntakeField,string[]>={revenue:['revenue','maintenanceShare'],payroll:['payroll'],officerComp:['payroll','ownerPay'],ownerAddBack:['addBacks'],maintenanceRevenue:['maintenanceShare'],deposits:[]};
/** All verified lines for one field in one kind of document. Distinct amounts inside one kind are a
 *  conflict, and a conflicted field is never replaced by another record's figure (Codex review of #167). */
function lines(e:ExtractedFields,kind:IntakeDocKind,field:IntakeField){return e.fields.filter(f=>f.docKind===kind&&f.field===field);}
function single(e:ExtractedFields,kind:IntakeDocKind,field:IntakeField,label:string,conflicts:Conflict[]):{field:ExtractedField|null;conflicted:boolean}{
  const found=lines(e,kind,field);if(!found.length)return {field:null,conflicted:false};
  const amounts=[...new Set(found.map(f=>cents(f.amount)))];
  if(amounts.length>1){conflicts.push({key:field+'-'+kind,label,year:e.year,sides:found.map(f=>({label:cite(f),value:f.amount,source:source(f)})),differencePct:diffPct(found[0].amount,found[1].amount),tolerancePct:0,plain:`Two lines in the same record state different amounts for ${label.toLowerCase()}. A person has to pick the right line.`,blocks:fieldBlocks[field]});return {field:null,conflicted:true};}
  return {field:found[0],conflicted:false};
}

export function audit(e:ExtractedFields,statedAddBacks:{item:string;amount:number;statedBy?:string}[]=[]):Reconciliation{
  if(!e||e.version!==INTAKE_VERSION||e.stage!=='extracted')throw Error('The audit only takes verified extractions from the extract stage.');
  const figures:ReconciledFigure[]=[],conflicts:Conflict[]=[],checks:CrossCheck[]=[];
  const plR=single(e,'pl','revenue','Revenue',conflicts),taxR=single(e,'tax','revenue','Revenue',conflicts);
  const plP=single(e,'pl','payroll','Payroll',conflicts),taxW=single(e,'tax','payroll','Wages',conflicts),off=single(e,'tax','officerComp','Owner pay',conflicts);
  // A field conflicted inside one record blocks the figure; the other record never stands in for it.
  const plRevenue=plR.field,taxRevenue=taxR.field,revenueConflicted=plR.conflicted||taxR.conflicted;
  const plPayroll=plP.field,taxWages=taxW.field,officer=off.field,payrollConflicted=plP.conflicted||taxW.conflicted||off.conflicted;

  // Revenue: the profit and loss against the tax return.
  if(revenueConflicted){/* the intra-record conflict above already blocks revenue */}
  else if(plRevenue&&taxRevenue){
    const d=diffPct(plRevenue.amount,taxRevenue.amount),ok=d<=tolerances.revenue;
    checks.push({key:'revenue',title:'Revenue: profit and loss against the tax return',ok,left:{label:cite(plRevenue),value:plRevenue.amount},right:{label:cite(taxRevenue),value:taxRevenue.amount},differencePct:d,tolerancePct:tolerances.revenue,detail:ok?`The profit and loss states ${usd(plRevenue.amount)} and the tax return ${usd(taxRevenue.amount)}, within ${tolerances.revenue}% of each other.`:`The profit and loss states ${usd(plRevenue.amount)} but the tax return states ${usd(taxRevenue.amount)}, ${d}% apart. A person has to settle which is right.`});
    if(ok)figures.push({key:'revenue',label:'Revenue',value:plRevenue.amount,unit:'USD',year:e.year,sources:[source(plRevenue),source(taxRevenue)],confidence:'high'});
    else conflicts.push({key:'revenue',label:'Revenue',year:e.year,sides:[{label:'Profit and loss, '+cite(plRevenue),value:plRevenue.amount,source:source(plRevenue)},{label:'Tax return, '+cite(taxRevenue),value:taxRevenue.amount,source:source(taxRevenue)}],differencePct:d,tolerancePct:tolerances.revenue,plain:`The profit and loss and the tax return state different revenue for ${e.year}. Until a person settles it, revenue stays out of anything a buyer sees.`,blocks:['revenue','maintenanceShare']});
  }else if(plRevenue||taxRevenue){const f=(plRevenue||taxRevenue)!;figures.push({key:'revenue',label:'Revenue',value:f.amount,unit:'USD',year:e.year,sources:[source(f)],confidence:'medium'});}

  // Payroll: the profit and loss against wages plus owner pay on the tax return. The sum is computed here, in code.
  if(payrollConflicted){/* the intra-record conflict above already blocks payroll */}
  else if(plPayroll&&taxWages&&officer){
    const taxTotal=Math.round((taxWages.amount+officer.amount)*100)/100,d=diffPct(plPayroll.amount,taxTotal),ok=d<=tolerances.payroll;
    checks.push({key:'payroll',title:'Payroll: profit and loss against the tax return',ok,left:{label:cite(plPayroll),value:plPayroll.amount},right:{label:'Computed: wages plus owner pay on the tax return',value:taxTotal},differencePct:d,tolerancePct:tolerances.payroll,detail:ok?`Wages ${usd(taxWages.amount)} plus owner pay ${usd(officer.amount)} on the tax return total ${usd(taxTotal)}, matching the ${usd(plPayroll.amount)} on the profit and loss.`:`The profit and loss states ${usd(plPayroll.amount)} of payroll, but wages plus owner pay on the tax return total ${usd(taxTotal)}, ${d}% apart.`});
    if(ok)figures.push({key:'payroll',label:'Payroll, owner included',value:plPayroll.amount,unit:'USD',year:e.year,sources:[source(plPayroll),source(taxWages),source(officer)],computedFrom:['wages on the tax return','owner pay on the tax return'],confidence:'high'});
    else conflicts.push({key:'payroll',label:'Payroll',year:e.year,sides:[{label:'Profit and loss, '+cite(plPayroll),value:plPayroll.amount,source:source(plPayroll)},{label:'Tax return, wages plus owner pay',value:taxTotal,source:source(taxWages)}],differencePct:d,tolerancePct:tolerances.payroll,plain:`The payroll on the profit and loss and the wages plus owner pay on the tax return do not match for ${e.year}.`,blocks:['payroll']});
  }else if(plPayroll)figures.push({key:'payroll',label:'Payroll, owner included',value:plPayroll.amount,unit:'USD',year:e.year,sources:[source(plPayroll)],confidence:'medium'});
  if(officer&&!off.conflicted)figures.push({key:'ownerPay',label:'Owner pay',value:officer.amount,unit:'USD',year:e.year,sources:[source(officer)],confidence:'high'});

  // Deposits: every statement's total is summed here, in code, then held against reconciled revenue only.
  const deposits=lines(e,'bank','deposits');
  if(deposits.length){
    const total=Math.round(deposits.reduce((n,f)=>n+f.amount,0)*100)/100;
    figures.push({key:'deposits',label:'Bank deposits',value:total,unit:'USD',year:e.year,sources:deposits.map(source),computedFrom:deposits.map(cite),confidence:'high'});
    const against=figures.find(f=>f.key==='revenue'),side=against?.sources[0];
    if(against&&side&&side.kind==='document'){const d=diffPct(total,against.value),ok=d<=tolerances.deposits,label=`${side.name}, page ${side.page}`;
      checks.push({key:'deposits',title:'Bank deposits against revenue',ok,left:{label:'Computed: deposits across '+deposits.length+' statement '+(deposits.length===1?'page':'pages'),value:total},right:{label,value:against.value},differencePct:d,tolerancePct:tolerances.deposits,detail:ok?`Deposits of ${usd(total)} sit within ${tolerances.deposits}% of the ${usd(against.value)} of revenue, which is the normal range once timing and card fees are counted.`:`Deposits of ${usd(total)} are ${d}% away from the ${usd(against.value)} of revenue. A person has to ask the owner what else ran through the account.`});
      if(!ok)conflicts.push({key:'deposits',label:'Bank deposits',year:e.year,sides:[{label:'Bank statements, computed total',value:total,source:source(deposits[0])},{label,value:against.value,source:side}],differencePct:d,tolerancePct:tolerances.deposits,plain:`The money that reached the bank and the revenue on the statements are further apart than expected for ${e.year}.`,blocks:[]});}
  }

  // Maintenance-contract share of revenue: both lines from the same statement, divided here, in code.
  const maint=single(e,'pl','maintenanceRevenue','Maintenance agreement revenue',conflicts).field;
  if(maint){
    figures.push({key:'maintenanceRevenue',label:'Maintenance agreement revenue',value:maint.amount,unit:'USD',year:e.year,sources:[source(maint)],confidence:'high'});
    const revenueFigure=figures.find(f=>f.key==='revenue');
    if(revenueFigure&&revenueFigure.value>0)figures.push({key:'maintenanceShare',label:'Maintenance share of revenue',value:Math.round(maint.amount/revenueFigure.value*1000)/10,unit:'%',year:e.year,sources:[source(maint)],computedFrom:['maintenanceRevenue','revenue'],confidence:revenueFigure.confidence});
  }

  // Add-backs: claims and document lines are first grouped by expense identity (sameExpense), so
  // every mention of one expense is weighed together before anything is counted (Codex review of
  // #167, rounds 2 to 6). One group, one outcome: no lines means the owner's claim has no
  // paperwork; one amount everywhere means one add-back with every record as a source; two amounts
  // anywhere, even between two of the owner's own claims and two different records, is one conflict
  // held out of the total until a person settles it. One line can never support two claims, and two
  // claims can never consume two disagreeing lines.
  type ExpenseGroup={name:string;claims:{item:string;amount:number}[];lines:ExtractedField[]};
  const groups:ExpenseGroup[]=[];
  const findGroup=(name:string)=>groups.find(g=>sameExpense(g.name,name));
  for(const s of statedAddBacks){
    const g=findGroup(s.item);
    if(g){if(!g.claims.some(c=>cents(c.amount)===cents(s.amount)))g.claims.push({item:s.item,amount:s.amount});}
    else groups.push({name:s.item,claims:[{item:s.item,amount:s.amount}],lines:[]});
  }
  for(const f of [...lines(e,'pl','ownerAddBack'),...lines(e,'tax','ownerAddBack')]){
    const g=findGroup(f.label);
    if(g)g.lines.push(f);else groups.push({name:f.label,claims:[],lines:[f]});
  }
  const addBacks:AuditedAddBack[]=[];
  for(const g of groups){
    const itemName=g.claims[0]?.item||g.name;
    if(!g.lines.length){for(const c of g.claims)addBacks.push({item:c.item,amount:c.amount,traceable:false,note:'No line in the records states this amount under this name, so it does not count until the owner sends paperwork for it.'});continue;}
    const amounts=[...new Set([...g.claims.map(c=>cents(c.amount)),...g.lines.map(l=>cents(l.amount))])];
    if(amounts.length===1){
      const [first,...rest]=g.lines;
      addBacks.push({item:itemName,amount:first.amount,traceable:true,source:source(first),...(rest.length?{alsoIn:rest.map(source)}:{}),
        note:(g.claims.length?`Traced to ${cite(first)}`:`Found at ${cite(first)}`)+rest.map(l=>`; also at ${cite(l)}`).join('')+(g.claims.length?'.':'; the owner has not claimed it yet.')});
      continue;
    }
    const sides:ConflictSide[]=[...g.lines.map(f=>({label:cite(f),value:f.amount,source:source(f)})),
      ...g.claims.filter(c=>!g.lines.some(l=>cents(l.amount)===cents(c.amount))).map(c=>({label:'Stated by the owner',value:c.amount,source:{kind:'named-input' as const,name:c.item,statedBy:'the owner'}}))];
    const values=sides.map(s=>s.value);
    conflicts.push({key:'addback-'+norm(g.name).replace(/[^a-z0-9]+/g,'-'),label:`${itemName} add-back`,year:e.year,sides,differencePct:diffPct(Math.max(...values),Math.min(...values)),tolerancePct:0,plain:`The records state different amounts for the ${itemName.toLowerCase()} add-back. It stays out of the total until a person settles it.`,blocks:[]});
    addBacks.push({item:itemName,amount:g.claims[0]?.amount??g.lines[0].amount,traceable:false,note:'The records disagree on this amount, so it does not count until a person settles it.'});
  }
  const traceable=addBacks.filter(a=>a.traceable);
  if(traceable.length)figures.push({key:'addBacks',label:'Add-backs with paperwork',value:Math.round(traceable.reduce((n,a)=>n+a.amount,0)*100)/100,unit:'USD',year:e.year,sources:traceable.flatMap(a=>[a.source!,...(a.alsoIn||[])]),computedFrom:traceable.map(a=>a.item),confidence:'high'});

  return {version:INTAKE_VERSION,stage:'audited',audited:AUDIT_STAMP,year:e.year,docKinds:[...e.docKinds],figures,conflicts,checks,addBacks};
}

// ── Stage 3: draft. Takes only the reconciled state; it cannot see raw extractions. ─────────────
export type CimDraftSection={key:string;title:string;paragraphs:{text:string;figures:string[]}[]};
export type CimDraft={version:typeof INTAKE_VERSION;stage:'drafted';year:number;sections:CimDraftSection[];figuresUsed:string[];blocked:{figureKey:string;label:string;reason:string}[];approval:{status:'Waiting for approval';approver:string;note:string}};

function assertAudited(r:Reconciliation,what:string):void{
  if(!r||typeof r!=='object'||r.audited!==AUDIT_STAMP||r.stage!=='audited'||r.version!==INTAKE_VERSION)
    throw Error(`The ${what} only builds from an audited reconciliation. Run the audit stage first.`);
}

export function draft(r:Reconciliation,o:{businessName:string;region:string;approver:string}):CimDraft{
  assertAudited(r,'draft');
  if(!o.approver.trim())throw Error('Name the person who approves this draft.');
  const get=(key:string)=>r.figures.find(f=>f.key===key);
  const fmt=(f:ReconciledFigure)=>f.unit==='%'?f.value+'%':usd(f.value);
  const used:string[]=[],paragraphs:{text:string;figures:string[]}[]=[];
  const line=(key:string,text:(f:ReconciledFigure)=>string)=>{const f=get(key);if(!f)return;used.push(key);paragraphs.push({text:text(f),figures:[key]});};
  line('revenue',f=>`Revenue for ${r.year}: ${fmt(f)}${f.sources.length>1?', stated on the profit and loss and matching the tax return':''}.`);
  line('payroll',f=>`Payroll, owner included: ${fmt(f)}.`);
  line('addBacks',f=>`Owner add-backs with paperwork: ${fmt(f)} (${f.computedFrom?.join('; ')||'itemised'}).`);
  line('maintenanceShare',f=>`About ${fmt(f)} of revenue comes from maintenance agreements.`);
  const cimKeys=['revenue','payroll','addBacks','maintenanceShare'];
  const blocked=r.conflicts.filter(c=>c.blocks.some(k=>cimKeys.includes(k))).map(c=>({figureKey:c.blocks.find(k=>cimKeys.includes(k))!,label:c.label,reason:c.plain+' It stays out of this draft until then.'}));
  const sections:CimDraftSection[]=[
    {key:'cover',title:'Cover and confidentiality notice',paragraphs:[{text:`Confidential information memorandum. ${o.businessName}, ${o.region}. Prepared by Kalling. Shared only with approved buyers under a signed confidentiality agreement.`,figures:[]}]},
    {key:'financials',title:'Financial summary',paragraphs:paragraphs.length?paragraphs:[{text:'The financial summary appears once the records reconcile.',figures:[]}]},
  ];
  return {version:INTAKE_VERSION,stage:'drafted',year:r.year,sections,figuresUsed:used,blocked,
    approval:{status:'Waiting for approval',approver:o.approver.trim(),note:`Nothing here reaches a buyer until ${o.approver.trim()} reads it and approves it.`}};
}

// ── Stage 4: gaps. What is missing or unsettled becomes a plain-words follow-up list. ───────────
export type ChecklistItem={key:string;ask:string;why:string;kind:'conflict'|'add-back'|'missing-record'|'question'};
export type SellerChecklist={version:typeof INTAKE_VERSION;stage:'gaps';year:number;items:ChecklistItem[]};
/** What a memorandum needs that no record states; asked of the owner unless already answered. */
export const ownerQuestions=[
  {key:'commercial-split',ask:'How is revenue split between commercial and residential work?',why:'Buyers price the two differently, and the memorandum states the split.'},
  {key:'technician-tenure',ask:'How long has each technician been with you?',why:'Buyers want to know the team will stay after the sale.'},
] as const;

export function flagGaps(r:Reconciliation,answered:string[]=[]):SellerChecklist{
  assertAudited(r,'checklist');
  const items:ChecklistItem[]=[];
  // The follow-up names each distinct amount once, so agreeing sources never hide the disagreement
  // (Codex review of #167, round 8).
  for(const c of r.conflicts){
    const distinct=[...new Map(c.sides.map(s=>[Math.round(s.value*100),s])).values()];
    items.push({key:'conflict-'+c.key,kind:'conflict',
      ask:`${distinct.map(s=>`${s.label} shows ${usd(s.value)}`).join(' and ')} for ${c.year} ${c.label.toLowerCase()}. Ask your accountant which is right, or send a note explaining the difference.`,
      why:'Buyers only trust a figure both records support.'});
  }
  // A disputed add-back already has its conflict item above; the paperwork ask is for the rest.
  for(const a of r.addBacks.filter(a=>!a.traceable&&!r.conflicts.some(c=>c.key==='addback-'+norm(a.item).replace(/[^a-z0-9]+/g,'-'))))items.push({key:'addback-'+a.item.toLowerCase().replace(/[^a-z0-9]+/g,'-'),kind:'add-back',
    ask:`Send a receipt, invoice or statement for the ${a.item.toLowerCase()} add-back of ${usd(a.amount)}.`,
    why:'Buyers and lenders only count add-backs they can see in the records.'});
  const missing:{kind:IntakeDocKind;name:string;why:string}[]=[
    {kind:'pl',name:`your ${r.year} profit and loss statement`,why:'It is the record buyers and lenders start from.'},
    {kind:'tax',name:`your ${r.year} business tax return, all pages`,why:'Lenders check the return against the statements.'},
    {kind:'bank',name:`your ${r.year} bank statements`,why:'Deposits confirm the revenue on the statements.'},
  ];
  for(const m of missing.filter(m=>!r.docKinds.includes(m.kind)))items.push({key:'missing-'+m.kind,kind:'missing-record',ask:`Send ${m.name}.`,why:m.why});
  // A record can be usable and still not state a required figure: ask for the missing pages, not
  // just missing records (Codex review of #167, round 4). A conflict already has its own item.
  const have=(key:string)=>r.figures.some(f=>f.key===key)||r.conflicts.some(c=>c.key===key||c.blocks.includes(key));
  const financialRecords=r.docKinds.includes('pl')||r.docKinds.includes('tax');
  if(financialRecords&&!have('revenue'))items.push({key:'missing-field-revenue',kind:'missing-record',ask:`Send the pages that state your total ${r.year} revenue, on the profit and loss and the tax return.`,why:'The memorandum cannot say what the business earns without it.'});
  if(financialRecords&&!have('payroll'))items.push({key:'missing-field-payroll',kind:'missing-record',ask:`Send the pages that state your ${r.year} payroll, on the profit and loss and the tax return.`,why:'Buyers read the payroll to see what the team costs.'});
  for(const q of ownerQuestions.filter(q=>!answered.includes(q.key)))items.push({key:q.key,kind:'question',ask:q.ask,why:q.why});
  return {version:INTAKE_VERSION,stage:'gaps',year:r.year,items};
}

/** One run of the whole pipeline, for a surface that shows all four stages. */
export type IntakeRun={extracted:ExtractedFields;reconciliation:Reconciliation;cimDraft:CimDraft;checklist:SellerChecklist};
export function runIntake(files:IntakeFile[],year:number,locate:Locate,o:{businessName:string;region:string;approver:string;statedAddBacks?:{item:string;amount:number}[];answered?:string[]}):IntakeRun{
  const extracted=extract(files,year,locate);
  const reconciliation=audit(extracted,o.statedAddBacks||[]);
  return {extracted,reconciliation,cimDraft:draft(reconciliation,o),checklist:flagGaps(reconciliation,o.answered||[])};
}
