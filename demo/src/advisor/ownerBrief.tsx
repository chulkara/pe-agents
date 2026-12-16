// The one-page owner brief, shown under an owner in Sellers and printable on its own.
import {useEffect,useRef} from 'react';
import type {OwnerBrief} from '../../lib/ownerBrief';
import {Button,StatusPill} from '../design/ui';

const Cite=({src}:{src:number[]})=>src.length?<sup className="src-cite">{src.map(n=>`[${n}]`).join('')}</sup>:null;
const tone=(t:string)=>t==='Contact first'?'green':t==='Worth a letter'?'peri':t==='Check first'?'warn':'plain';

export function OwnerBriefView({brief}:{brief:OwnerBrief}){
  const ref=useRef<HTMLElement>(null);
  useEffect(()=>()=>{document.body.classList.remove('print-brief');},[]);
  function print(){
    // Only this brief prints: everything else on the page is hidden by the print styles while it prints.
    const el=ref.current;if(!el)return;
    document.querySelectorAll('.src-brief.print-target').forEach(x=>x.classList.remove('print-target'));
    el.classList.add('print-target');document.body.classList.add('print-brief');
    const done=()=>{document.body.classList.remove('print-brief');el.classList.remove('print-target');window.removeEventListener('afterprint',done);};
    window.addEventListener('afterprint',done);window.print();
  }
  const b=brief;
  return <section ref={ref} className="src-brief" aria-label={'Brief on '+b.title}>
    <header className="src-brief-head">
      <div><h3>{b.title}</h3><p>{[b.title!==b.owner?b.owner:'',b.place,'Record '+b.recordId].filter(Boolean).join('. ')}.</p></div>
      <div className="src-brief-actions"><StatusPill tone={tone(b.tier)}>{b.tier}</StatusPill><Button tone="quiet" onClick={print}>Print brief</Button></div>
    </header>
    <div className="src-brief-grid">
      <div className="src-brief-col">
        <section><h4>Why now</h4>{b.whyNow.length?<ul>{b.whyNow.map(x=><li key={x.text}>{x.text}<Cite src={x.src}/></li>)}</ul>:<p>Nothing in the public record points to a sale yet.</p>}</section>
        <section className="src-brief-facts"><h4>The business</h4><dl>{b.facts.map(f=><div key={f.label}><dt>{f.label}</dt><dd>{f.value}<Cite src={f.src}/></dd></div>)}</dl></section>
      </div>
      <div className="src-brief-col">
        {b.watch.length>0&&<section className="src-brief-watch"><h4>Watch for</h4><ul>{b.watch.map(x=><li key={x.text}>{x.text}<Cite src={x.src}/></li>)}</ul></section>}
        <section><h4>Estimated size</h4><p>{b.size.text}<Cite src={b.size.src}/></p></section>
        <section><h4>Services</h4>{b.services.length?<p>{b.services.map((x,i)=><span key={x.text}>{i?', ':''}{x.text}<Cite src={x.src}/></span>)}.</p>:<p>Not listed in the loaded sources.</p>}</section>
        <section><h4>Likely buyer interest</h4><p>{b.buyers.text}<Cite src={b.buyers.src}/></p></section>
        <section><h4>Questions for the first call</h4><ol>{b.questions.map(q=><li key={q}>{q}</li>)}</ol></section>
      </div>
      <section className="src-brief-sources"><h4>Sources</h4>
        <ol>{b.sources.map(s=><li key={s.n} value={s.n}><span>{s.kind}: {s.url?<a href={s.url} target="_blank" rel="noreferrer">{s.label}</a>:s.label}{s.ref&&s.ref!==s.url?`, ${s.ref}`:''}{s.date?`, dated ${s.date}`:''}.</span>{s.quote&&<span className="src-quote">“{s.quote}”</span>}</li>)}</ol>
        {b.matching.length>0&&<p className="src-brief-match">{b.matching.join(' ')}</p>}
      </section>
    </div>
  </section>;
}
