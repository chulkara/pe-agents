// "Getting your numbers straight": the intake pipeline's four stages on the owner's Documents page.
// Everything shown is computed by lib/intakePipeline.ts; this file only lays it out. Still, like the
// rest of the portal: nearly motionless, one column on a phone, plain words.
import {AlertTriangle,Check,FileText,ListChecks,Lock} from 'lucide-react';
import {usd,type FigureSource,type IntakeRun,type ReconciledFigure} from '../lib/intakePipeline';

const srcLabel=(s:FigureSource)=>s.kind==='document'?`${s.name}, page ${s.page}`:`${s.name}, stated by ${s.statedBy}`;
const fmt=(f:ReconciledFigure)=>f.unit==='%'?f.value+'% of revenue':usd(f.value);
const join=(xs:string[])=>[...new Set(xs)].join(' and ');

export default function IntakeNumbers({run}:{run:IntakeRun}){
  const {extracted:e,reconciliation:r,cimDraft:d,checklist:c}=run;
  const files=[...new Map(e.fields.map(f=>[f.fileId,f.name])).entries()].map(([fileId,name])=>({fileId,name,found:e.fields.filter(x=>x.fileId===fileId)}));
  const figure=(key:string)=>r.figures.find(f=>f.key===key);
  return <section id="portal-intake" className="portal-section pp-intake">
    <h2>Getting your numbers straight</h2>
    <p className="portal-lede">Before any buyer sees a figure, Kalling reads your records, checks them against each other, and drafts only from figures the records agree on. Every check below is arithmetic done by the product itself, and every figure names the page it came from. Here is where yours stand.</p>

    <h3 className="pp-intake-stage"><span aria-hidden="true">1</span>What was read</h3>
    <ul className="pp-intake-files">
      {files.map(f=>{const pages=[...new Set(f.found.map(x=>x.page))];return <li key={f.fileId}><FileText size={16} aria-hidden="true"/><span><strong>{f.name}</strong><small>{f.found.length} figure{f.found.length===1?'':'s'} found, on page{pages.length===1?'':'s'} {pages.join(', ')}</small></span></li>;})}
    </ul>
    {e.rejected.length>0&&<p className="pp-intake-note">{e.rejected.length} proposed figure{e.rejected.length===1?' was':'s were'} set aside because the cited page or amount did not check out.</p>}

    <h3 className="pp-intake-stage"><span aria-hidden="true">2</span>What lines up</h3>
    <ul className="pp-intake-figures">
      {r.figures.map(f=><li key={f.key}><span className="pp-intake-figure"><strong>{f.label}</strong><em>{fmt(f)}</em></span><small>{join(f.sources.map(srcLabel))}{f.computedFrom?`. Computed from ${f.computedFrom.join(' and ')}`:''}.</small></li>)}
    </ul>
    <ul className="pp-intake-checks">
      {r.checks.map(k=><li key={k.key} className={k.ok?'ok':'off'}>{k.ok?<Check size={15} aria-hidden="true"/>:<AlertTriangle size={15} aria-hidden="true"/>}<span><strong>{k.title}</strong><small>{k.detail}</small></span></li>)}
    </ul>
    {r.conflicts.map(cf=><div key={cf.key} className="pp-intake-conflict" role="note">
      <p className="pp-intake-conflict-head"><AlertTriangle size={15} aria-hidden="true"/><strong>{cf.label} for {cf.year}: your records disagree</strong></p>
      <div className="pp-intake-sides">{cf.sides.map((s,i)=><p key={i}><strong>{usd(s.value)}</strong><small>{s.label}</small></p>)}</div>
      <p className="pp-intake-plain">{cf.plain}</p>
    </div>)}
    {r.addBacks.length>0&&<ul className="pp-intake-backs">
      {r.addBacks.map(a=><li key={a.item} className={a.traceable?'ok':'off'}>{a.traceable?<Check size={15} aria-hidden="true"/>:<AlertTriangle size={15} aria-hidden="true"/>}<span><strong>{a.item}, {usd(a.amount)}</strong><small>{a.note}</small></span></li>)}
    </ul>}

    <h3 className="pp-intake-stage"><span aria-hidden="true">3</span>The draft buyers would read</h3>
    <div className="pp-intake-draft">
      <p className="pp-intake-gate"><Lock size={14} aria-hidden="true"/><strong>Waiting for {d.approval.approver} to approve</strong><small>{d.approval.note}</small></p>
      {d.sections.map(s=><div key={s.key} className="pp-intake-section"><h4>{s.title}</h4>{s.paragraphs.map((p,i)=><p key={i}>{p.text}{p.figures.map(key=>{const f=figure(key);return f?<small key={key}> Source: {join(f.sources.map(srcLabel))}.</small>:null;})}</p>)}</div>)}
      {d.blocked.map(bk=><p key={bk.figureKey} className="pp-intake-blocked"><AlertTriangle size={14} aria-hidden="true"/>{bk.label} is left out of the draft: {bk.reason}</p>)}
    </div>

    <h3 className="pp-intake-stage"><span aria-hidden="true">4</span>What we still need from you</h3>
    {c.items.length?<ul className="pp-intake-gaps">
      {c.items.map(it=><li key={it.key}><ListChecks size={15} aria-hidden="true"/><span><strong>{it.ask}</strong><small>{it.why}</small></span></li>)}
    </ul>:<p className="portal-empty">Nothing right now. Your records answer everything the draft needs.</p>}
  </section>;
}
