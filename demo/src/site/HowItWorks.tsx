// How Kalling works (aurora subpage template, Karan Dec 29, after accrual.com/arc): the shared subpage
// header, the full-bleed photograph opening under it (the scroll-open), then a scroll-driven walkthrough
// of the fictional sample sale - a pinned panel where scrolling advances the stages the owner portal
// tracks (lib/ownerHome.ts saleStages). After the walkthrough: the five numbered steps, how it works
// inside your sale (your records, your approvals, everything traceable), one fictional voice from the
// Customers page, and the closing call. Every figure on this page is computed from the fictional sample
// by the same code the owner portal uses (lib/sample.ts, lib/saleReady.ts) and labelled as the sample.
// Reduced motion gets no pinned panel at all: the stages render as a plain static list, final state first.
import {useEffect,useRef,useState} from 'react';
import {href,Arrow} from './BrokerSite';
import {Pic} from './Stages';
import {photos} from './photos';
import {money} from '../../lib/hvacValuation';
import {saleReadyReport} from '../../lib/saleReady';
import {sampleSaleReady,sampleRequests,sampleOffers as offersFor} from '../../lib/sample';
import {saleStages} from '../../lib/ownerHome';
import {DEFAULT_SUCCESS_FEE_PCT} from '../../lib/engagement';
import {PageHeader,ScrollOpen} from './PageHeader';
import {customerQuotes} from './Customers';
import {gsap,ScrollTrigger,reducedMotion} from './motion';
import {Check,FileSearch,Lock,UserCheck} from 'lucide-react';
import './howitworks.css';

const sample=sampleSaleReady([]),report=saleReadyReport(sample),r=report.valuation,inputs=sample.inputs,fit=sample.buyerFit!;
const offers=offersFor(r.mid);
// The walkthrough's progress counters, computed from the fictional sample (hard rule 6: numbers are
// computed in code, never written). The record counts come from the same list that seeds the sample
// portal's document requests, so the walkthrough and the portal always tell the same story.
const recordsTotal=sampleRequests.length,recordsIn=sampleRequests.filter(x=>x.status==='Accepted').length;
const bestOffer=Math.max(...offers.map(o=>o.price));

/** One stage of the walkthrough: the portal's own stage label, what is happening in plain words, and
 *  two or three facts, each computed from the sample or a plain product rule in words. */
type WalkStage={label:string;line:string;facts:{k:string;v:string}[]};
const walk:WalkStage[]=[
  {label:saleStages[0].label,
    line:'Agents read the records and check every figure to the page it came from. Your advisor reviews what they found before anything moves.',
    facts:[{k:'Records in',v:`${recordsIn} of ${recordsTotal}`},{k:'Maintenance agreements read',v:inputs.agreements.toLocaleString()},{k:'Estimated value',v:`${money(r.low)} to ${money(r.high)}`}]},
  {label:saleStages[1].label,
    line:'The anonymous listing goes out. Every buyer signs a confidentiality agreement, and your advisor approves each one before your name is shared.',
    facts:[{k:'Buyers who fit',v:String(fit.total)},{k:'Of them strong fits',v:String(fit.strong)},{k:'See your name without approval',v:'Nobody'}]},
  {label:saleStages[2].label,
    line:'Offers arrive in one format, so the trade-offs are plain. Your advisor walks you through every term, and you choose.',
    facts:[{k:'Offers side by side',v:String(offers.length)},{k:'Highest offer',v:money(bestOffer)},{k:'Who decides',v:'You'}]},
  {label:saleStages[3].label,
    line:'Licenses, the lease and diligence are lined up before signing day, on one tracker both sides see.',
    facts:[{k:'Closing checklist',v:'Shared with both sides'},{k:'License plan',v:'Agreed early'},{k:'You pay before closing',v:'Nothing'}]},
  {label:saleStages[4].label,
    line:'You sign, the buyer signs, and the handover is planned with the new owner.',
    facts:[{k:'Success fee at closing',v:DEFAULT_SUCCESS_FEE_PCT+'%'},{k:'Paid before that',v:'Nothing'}]},
];
const walkText=()=>walk.map((w,i)=>`Stage ${i+1}, ${w.label}: ${w.line} ${w.facts.map(f=>f.k+': '+f.v).join('; ')}`).join('. ');

/** The scroll-driven walkthrough (after accrual.com/arc): a sticky panel holds still while scrolling
 *  advances the sample sale's stages, with the progress counters above. The panel is a moving picture,
 *  so it is hidden from screen readers and the whole story stands beside it in words (the SaleFlow
 *  pattern). Scrolling is the only control, so keyboards scroll it like any page. With reduced motion
 *  nothing pins: the stages render once, as a plain list, every figure already at its final value. */
function Walkthrough(){
  const [reduced,setReduced]=useState(reducedMotion);
  useEffect(()=>{if(typeof matchMedia!=='function')return;const q=matchMedia('(prefers-reduced-motion: reduce)');
    const on=()=>setReduced(q.matches);q.addEventListener('change',on);return()=>q.removeEventListener('change',on);},[]);
  const [stage,setStage]=useState(0);
  const box=useRef<HTMLElement>(null);
  useEffect(()=>{const el=box.current;if(reduced||!el)return;
    const mm=gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)',()=>{
      const st=ScrollTrigger.create({trigger:el,start:'top top',end:'bottom bottom',
        onUpdate:self=>setStage(Math.min(walk.length-1,Math.floor(self.progress*walk.length)))});
      return()=>st.kill();
    });
    return()=>mm.revert();},[reduced]);
  const head=<div className="khw-walk-head"><h2 id="khw-walk-h">One sale, stage by stage</h2>
    <p>The fictional sample sale, as the owner portal tracks it. Agents do the work; a person says yes. Every figure is computed from the sample’s own records.</p></div>;
  if(reduced)return <section className="ks-wrap khw-walk khw-walk-static" aria-labelledby="khw-walk-h">
    {head}
    <ol className="khw-walk-list">{walk.map(w=><li key={w.label}>
      <h3>{w.label}</h3><p>{w.line}</p>
      <dl>{w.facts.map(f=><div key={f.k}><dt>{f.k}</dt><dd>{f.v}</dd></div>)}</dl>
    </li>)}</ol>
  </section>;
  const w=walk[stage];
  return <section className="ks-wrap khw-walk" aria-labelledby="khw-walk-h" ref={box}>
    <p className="kf-sr">A sample sale in {walk.length} stages. {walkText()}.</p>
    <div className="khw-walk-pin">
      {head}
      <div className="khw-walk-panel" aria-hidden="true">
        <ol className="khw-walk-stages">
          {walk.map((x,i)=><li key={x.label} className={i===stage?'on':i<stage?'done':''}>
            <span className="khw-walk-tick">{i<stage?<Check size={12} strokeWidth={2.6}/>:i+1}</span><b>{x.label}</b></li>)}
        </ol>
        <div className="khw-walk-card" key={stage}>
          <p className="khw-walk-stagename">Stage {stage+1} of {walk.length} - the sample</p>
          <p className="khw-walk-line">{w.line}</p>
          <dl className="khw-walk-facts">{w.facts.map(f=><div key={f.k}><dt>{f.k}</dt><dd>{f.v}</dd></div>)}</dl>
        </div>
      </div>
    </div>
  </section>;
}

/** A decorative slider row for the step 1 card: the label, the figure and a still track. */
function Slider({label,value,at}:{label:string;value:string;at:number}){
  return <div className="khw-slider" aria-hidden="true">
    <div className="khw-slider-row"><span>{label}</span><b>{value}</b></div>
    <div className="khw-slider-track"><span className="khw-slider-fill" style={{width:at+'%'}}/><span className="khw-slider-dot" style={{left:at+'%'}}/></div>
  </div>;
}
const Tick=()=><span className="khw-tick" aria-hidden="true"><Check size={11} strokeWidth={2.6}/></span>;

type Step={n:string;title:string;body:string;next:string;media:React.ReactNode};
const steps:Step[]=[
  {n:'Step 01',title:'Valuation, from your own numbers',
    body:'Move the sliders and the range updates as you go. Nobody sees your numbers unless you ask for a review.',
    next:'What happens next: you decide whether to ask for a confidential review. Until you do, nothing leaves your screen.',
    media:<div className="khw-card">
      <p className="khw-card-small">Estimated value - the fictional sample</p>
      <p className="khw-card-fig">{money(r.low)} to {money(r.high)}</p>
      <Slider label="Revenue last year" value={money(inputs.revenue)} at={62}/>
      <Slider label="Owner pay plus profit" value={money(inputs.ownerPay+inputs.netProfit)} at={44}/>
      <Slider label="Revenue from service and maintenance" value={inputs.maintenancePct+'%'} at={inputs.maintenancePct}/>
      <a className="khw-card-btn" href={href('/value')}>Refine this estimate</a>
    </div>},
  {n:'Step 02',title:'Records, gathered and checked',
    body:'Agents do this part. Every figure is checked against its source document, so a buyer never catches a surprise before you do.',
    next:'What happens next: your advisor reviews what the agents checked, and anything that does not tie goes to a person, never past one.',
    media:<div className="khw-card">
      <div className="khw-row"><span className="khw-row-name"><Tick/>Profit and loss statements</span><span>checked to the page</span></div>
      <div className="khw-row"><span className="khw-row-name"><Tick/>Tax returns</span><span>checked to the page</span></div>
      <div className="khw-row khw-row-last"><span className="khw-row-name"><Tick/>Maintenance agreements</span><span>{inputs.agreements.toLocaleString()} on file - the sample</span></div>
      <p className="khw-card-small">Every figure traces to a document and a page.</p>
    </div>},
  {n:'Step 03',title:'One page for buyers - no name on it',
    body:'The teaser describes the business without naming it. You read it before anyone else sees it.',
    next:'Who says yes: you do. Nothing goes to a buyer until you approve the exact words.',
    media:<div className="khw-card">
      <div className="khw-card-head"><b>One-page teaser - draft</b><span className="khw-wait">Waiting on you - 5 min</span></div>
      <div className="khw-bar" style={{width:'88%'}} aria-hidden="true"/>
      <div className="khw-bar" style={{width:'96%'}} aria-hidden="true"/>
      <div className="khw-bar" style={{width:'72%'}} aria-hidden="true"/>
      <div className="khw-bar" style={{width:'84%'}} aria-hidden="true"/>
      <p className="khw-card-small">No name on it. Nothing goes to buyers without your yes.</p>
    </div>},
  {n:'Step 04',title:'Checked buyers, offers side by side',
    body:'Every buyer signs a confidentiality agreement and is approved by your advisor before learning your name. Offers arrive in one format, so the trade-offs are plain.',
    next:'Who says yes: your advisor approves each buyer, and you choose the offer. The sample below shows how they line up.',
    media:<div className="khw-card">
      <div className="khw-card-head"><b>Offers, side by side</b><span className="khw-wait">Your choice</span></div>
      {offers.map(o=><div key={o.buyer} className="khw-row"><span className="khw-row-name">{o.buyer} - {o.kind}</span><span className="khw-row-fig">{money(o.price)}</span></div>)}
      <p className="khw-card-small">A fictional example, computed from the sample valuation.</p>
    </div>},
  {n:'Step 05',title:'A prepared close',
    body:'Licenses, the lease and diligence are lined up before signing day, on the same tracker both sides see. You pay 8% then, nothing before.',
    next:'What happens next: you sign, the buyer signs, and the handover is planned with the new owner.',
    media:<div className="khw-card khw-grid">
      <div><b>Letter of intent reviewed</b><span>Done</span></div>
      <div><b>Diligence packet</b><span>Done</span></div>
      <div><b>Lease assignment</b><span>With the landlord</span></div>
      <div><b>License transition plan</b><span>Done</span></div>
    </div>},
];

export function HowItWorksPage(){
  return <div className="khw">
    <PageHeader overline="How it works" title={<>Agents do the work.<br/>You say yes.</>}
      lede="Five steps from an estimate to a prepared close, with one thing waiting on you at a time. A person confirms every step."
      action={<a className="ks-btn ks-btn-primary" href={href('/value')}>See what yours is worth<Arrow/></a>}/>

    <ScrollOpen><div className="khw-band">
      <Pic p={photos.teamTop} className="khw-band-photo" sizes="100vw"/>
      <p className="khw-band-line">Five steps, one thing waiting on you at a time.</p>
      <span className="khw-band-fade" aria-hidden="true"/>
    </div></ScrollOpen>

    <Walkthrough/>

    {steps.map((s,i)=><section key={s.n} className={'ks-wrap khw-step'+(i%2?' khw-step-flip':'')} aria-label={s.n+': '+s.title}>
      <div className="khw-step-text">
        <p className="ks-overline">{s.n}</p>
        <h2>{s.title}</h2>
        <p className="khw-step-body">{s.body}</p>
        <p className="khw-step-next">{s.next}</p>
      </div>
      {s.media}
    </section>)}

    {/* How it works inside your sale: the trust mechanisms as plain sentences, each true of the product today. */}
    <section className="ks-wrap khw-firm" aria-labelledby="khw-firm-h">
      <div className="khw-firm-head"><h2 id="khw-firm-h">Built to work inside your sale</h2><p>The agents work for you, under rules a person can check.</p></div>
      <ul className="khw-firm-list">
        <li><Lock size={20} aria-hidden="true"/><h3>Your records</h3><p>Your files stay in the portal, and the models that read them run on Kalling’s own machines. Your numbers never train anyone’s AI.</p></li>
        <li><UserCheck size={20} aria-hidden="true"/><h3>Your approvals</h3><p>Anything that reaches a buyer is a draft until a named person - usually you - says yes.</p></li>
        <li><FileSearch size={20} aria-hidden="true"/><h3>Everything traceable</h3><p>Every figure a buyer sees traces to a document and a page, or to a number you gave.</p></li>
      </ul>
    </section>

    {/* One fictional voice, shared with the Customers page. */}
    <section className="ks-wrap khw-quote-wrap">
      <figure className="khw-quote">
        <blockquote><p>“{customerQuotes[0].words}”</p></blockquote>
        <figcaption><b>{customerQuotes[0].who}</b><span>{customerQuotes[0].firm} - a fictional story</span></figcaption>
      </figure>
    </section>

    <section className="ks-wrap khw-cta-wrap">
      <div className="khw-cta">
        <h2>Start with step one.</h2>
        <p>Free, private, about two minutes. Nobody sees your numbers unless you ask for a review.</p>
        <a className="ks-btn ks-btn-primary" href={href('/value')}>See what yours is worth<Arrow/></a>
      </div>
    </section>
  </div>;
}
