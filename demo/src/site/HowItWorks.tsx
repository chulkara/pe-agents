// How Kalling works (aurora PR 3, Karan Dec 29, from the approved HowItWorks canvas, after Sana Learn):
// a quiet header, one full-bleed photograph that fades into the first step, then five numbered steps in the
// header-then-media rhythm. Each step says what happens next and who says yes: agents do the grunt work,
// a person confirms. Every figure in the step cards is computed from the fictional sample by the same code
// the owner portal uses (lib/sample.ts, lib/saleReady.ts) and labelled as the sample. The moving picture of
// a whole sale is the home page's SaleFlow, reused as it is.
import {href,Arrow} from './BrokerSite';
import {Pic} from './Stages';
import {photos} from './photos';
import {money} from '../../lib/hvacValuation';
import {saleReadyReport} from '../../lib/saleReady';
import {sampleSaleReady,sampleOffers as offersFor} from '../../lib/sample';
import {SaleFlow} from './Showcase';
import {Check} from 'lucide-react';
import './howitworks.css';

const sample=sampleSaleReady([]),report=saleReadyReport(sample),r=report.valuation,inputs=sample.inputs;
const offers=offersFor(r.mid);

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
    <section className="ks-wrap khw-hero">
      <p className="ks-overline">How Kalling works</p>
      <h1>Agents do the work.<br/>You say yes.</h1>
      <p className="khw-lede">Five steps from an estimate to a prepared close, with one thing waiting on you at a time. A person confirms every step.</p>
      <a className="ks-btn ks-btn-primary" href={href('/value')}>See what yours is worth<Arrow/></a>
    </section>

    <div className="khw-band">
      <Pic p={photos.teamTop} className="khw-band-photo" sizes="100vw"/>
      <p className="khw-band-line">Five steps, one thing waiting on you at a time.</p>
      <span className="khw-band-fade" aria-hidden="true"/>
    </div>

    {steps.map((s,i)=><section key={s.n} className={'ks-wrap khw-step'+(i%2?' khw-step-flip':'')} aria-label={s.n+': '+s.title}>
      <div className="khw-step-text">
        <p className="ks-overline">{s.n}</p>
        <h2>{s.title}</h2>
        <p className="khw-step-body">{s.body}</p>
        <p className="khw-step-next">{s.next}</p>
      </div>
      {s.media}
    </section>)}

    <section className="ks-wrap khw-flow" aria-labelledby="khw-flow-h">
      <div className="khw-flow-head"><h2 id="khw-flow-h">The whole sale, moving</h2><p>A sample sale, start to finish: your advisor and Kalling’s agents do the work, and you decide at every step.</p></div>
      <SaleFlow/>
    </section>

    <section className="ks-wrap khw-quote-wrap">
      <figure className="khw-quote">
        <blockquote><p>“I read one page a week and said yes or no. Kalling did the rest.”</p></blockquote>
        <figcaption><b>Sal Russo</b><span>Russo Heating and Air - the worked sample, fictional</span></figcaption>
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
