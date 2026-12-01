// The home page's moving pictures of the product, after OffDeal's and Sana's: a sale flowing from the owner through
// Kalling to what each stage produces, and selling alone set beside selling with Kalling. Both run on the fictional
// sample (Russo Heating & Air): every figure is worked out by the same code the owner portal uses (lib/sample.ts,
// lib/saleReady.ts) and labelled Sample. Motion pauses off screen, on hover or focus, when the tab is hidden, and
// never starts by itself for people who ask for reduced motion (WCAG 2.2.2). Nothing here sends or saves anything.
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {Banknote,BadgeCheck,Lock,Calculator,Check,ClipboardCheck,FileCheck,FileText,Handshake,KeyRound,Landmark,LoaderCircle,MessageSquareText,Pause,Play,Scale,ShieldCheck,Sparkles,TrendingUp,TriangleAlert,UserRound,Users} from 'lucide-react';
import {heroScenes,heroScenesText,type SceneIcon,type SceneKey} from '../../lib/heroScenes';
import {saleStages} from '../../lib/ownerHome';
import {saleReadyReport} from '../../lib/saleReady';
import {money} from '../../lib/hvacValuation';
import {sampleSaleReady,sampleOffers as offersFor,OWNER} from '../../lib/sample';
import './showcase.css';
import {photos} from './photos';
import {Pic} from './Stages';

/** The supporting graphic, after the North Star emblem (kept from the Celestial pass, Karan Nov 30): thin orbital paths that cross, small connection points
 *  and one four-point star where they meet. Decoration only (never a second logo); it takes the colour of its text. */
export function Orbits({className=''}:{className?:string}){
  return <svg className={'k-orbits '+className} viewBox="0 0 640 420" aria-hidden="true" focusable="false">
    <g fill="none" stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke">
      <ellipse cx="320" cy="210" rx="300" ry="120" transform="rotate(-14 320 210)"/>
      <ellipse cx="320" cy="210" rx="250" ry="168" transform="rotate(22 320 210)"/>
      <ellipse cx="320" cy="210" rx="190" ry="80" transform="rotate(-38 320 210)" strokeDasharray="2 6"/>
      <circle cx="320" cy="210" r="56"/>
    </g>
    <g fill="currentColor">
      <circle cx="58" cy="262" r="3.5"/><circle cx="560" cy="120" r="3.5"/><circle cx="210" cy="60" r="2.5"/><circle cx="452" cy="352" r="2.5"/>
      <path d="M560 96 L563.5 116.5 L584 120 L563.5 123.5 L560 144 L556.5 123.5 L536 120 L556.5 116.5 Z"/>
    </g>
  </svg>;
}

const sample=sampleSaleReady([]),report=saleReadyReport(sample),fit=sample.buyerFit!;
const sampleOffers=offersFor(report.valuation.mid);

const reduced=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Runs only while the element is on screen and the tab is visible. */
function useOnScreen<T extends HTMLElement>(){
  const ref=useRef<T>(null),[on,setOn]=useState(false),[shown,setShown]=useState(()=>typeof document==='undefined'||!document.hidden);
  useEffect(()=>{const el=ref.current;if(!el||typeof IntersectionObserver!=='function'){setOn(true);return;}
    const io=new IntersectionObserver(([e])=>setOn(e.isIntersecting),{threshold:.3});io.observe(el);
    const vis=()=>setShown(!document.hidden);document.addEventListener('visibilitychange',vis);
    return()=>{io.disconnect();document.removeEventListener('visibilitychange',vis);};},[]);
  return [ref,on&&shown] as const;
}

type Outcome={icon:ReactNode;text:string};
const flow:{status:string;outcomes:Outcome[]}[]=[
  {status:'Preparing the sale',outcomes:[
    {icon:<FileCheck size={18}/>,text:'Records gathered and checked'},
    {icon:<Calculator size={18}/>,text:'Earnings recast, each add-back sourced'},
    {icon:<FileText size={18}/>,text:'Memorandum drafted, then reviewed'},
    {icon:<ShieldCheck size={18}/>,text:'Privacy check before anything goes out'}]},
  {status:'Matching and approving buyers',outcomes:[
    {icon:<Users size={18}/>,text:`${fit.total} buyers fit, ${fit.strong} of them strongly`},
    {icon:<KeyRound size={18}/>,text:'Confidentiality agreements signed online'},
    {icon:<BadgeCheck size={18}/>,text:'Each buyer approved before your name'},
    {icon:<MessageSquareText size={18}/>,text:'Questions answered with the page'}]},
  {status:'Comparing offers',outcomes:[
    {icon:<Scale size={18}/>,text:`${sampleOffers.length} offers side by side`},
    {icon:<Calculator size={18}/>,text:'Cash at closing worked out for each'},
    {icon:<Handshake size={18}/>,text:'Your advisor walks you through every term'}]},
  {status:'Working through the closing checklist',outcomes:[
    {icon:<Landmark size={18}/>,text:'Lender package prepared'},
    {icon:<ClipboardCheck size={18}/>,text:'Closing checklist shared with both sides'},
    {icon:<FileCheck size={18}/>,text:'Every document in one private room'}]},
  {status:'Sold, privately',outcomes:[
    {icon:<Check size={18}/>,text:'The sale has closed'},
    {icon:<Handshake size={18}/>,text:'Handover planned with the new owner'}]},
];

/** A sale moving through Kalling: the owner's company, the advisor and the AI, and what each stage produces. */
export function SaleFlow({seconds=6}:{seconds?:number}){
  const [box,visible]=useOnScreen<HTMLDivElement>();
  const [stage,setStage]=useState(0),[playing,setPlaying]=useState(()=>!reduced()),[hold,setHold]=useState(false),[done,setDone]=useState(false);
  const running=playing&&visible&&!hold;
  const spent=useRef(0);
  useEffect(()=>{spent.current=0;setDone(false);},[stage]);
  useEffect(()=>{if(!running)return;const start=performance.now(),left=Math.max(0,seconds*1000-spent.current);
    const work=window.setTimeout(()=>setDone(true),Math.max(0,seconds*620-spent.current));
    const next=window.setTimeout(()=>setStage(s=>(s+1)%flow.length),left);
    return()=>{clearTimeout(work);clearTimeout(next);spent.current+=performance.now()-start;};},[running,stage,seconds]);
  const f=flow[stage],n=f.outcomes.length,ys=f.outcomes.map((_,i)=>((i+.5)/n)*100);
  const r=report.valuation;
  // A pointer over the drawing holds it, and so does keyboard focus on a stage; focus on Play does not, so Play always starts it.
  return <div className={'kf'+(running?' kf-running':'')} ref={box}
    onFocus={e=>setHold(!(e.target as Element).closest('.kf-play'))} onBlur={e=>{if(!box.current?.contains(e.relatedTarget as Node))setHold(false);}}>
    <p className="kf-sr">An animated example sale. Stage {stage+1} of {flow.length}, {saleStages[stage].label}: {f.outcomes.map(o=>o.text).join('; ')}.</p>
    <div className="kf-stage" aria-hidden="true" onPointerEnter={()=>setHold(true)} onPointerLeave={()=>setHold(false)}>
      <span className="kf-tag">Sample</span>
      <article className="kf-company">
        <header><span className="kf-avatar">PR</span><span><small>{OWNER.name}</small><b>{sample.businessName}</b></span></header>
        <dl>
          <div><dt>Trade</dt><dd>Heating and cooling</dd></div>
          <div><dt>Area</dt><dd>Central New Jersey</dd></div>
          <div><dt>Valued at</dt><dd>{money(r.low)} to {money(r.high)}</dd></div>
          <div><dt>Stage</dt><dd key={stage} className="kf-fade">{saleStages[stage].label}</dd></div>
        </dl>
      </article>
      <svg className="kf-link kf-link-in" viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d="M0 42 H100"/><path d="M100 58 H0"/>
      </svg>
      <div className="kf-hub">
        <div className="kf-hub-tile"><span className="kf-hub-icon"><UserRound size={20}/></span><span><small>Your advisor</small><b>One named person</b></span><i className="kf-live"/></div>
        <div className="kf-hub-tile"><span className="kf-hub-icon"><Sparkles size={20}/></span><span><small>Kalling AI</small><b>Drafts and checks</b></span></div>
        <p>Kalling</p>
      </div>
      <svg className="kf-link kf-link-out" viewBox="0 0 100 100" preserveAspectRatio="none" key={'l'+stage}>
        {ys.map((y,i)=><path key={i} d={`M0 50 H40 V${y} H100`} style={{animationDelay:i*120+'ms'}}/>)}
      </svg>
      <ul className="kf-outcomes" key={'o'+stage}>
        {f.outcomes.map((o,i)=><li key={o.text} style={{animationDelay:180+i*160+'ms'}}><span>{o.icon}</span>{o.text}</li>)}
      </ul>
    </div>
    <div className="kf-foot">
      <button type="button" className="kf-play" onClick={()=>setPlaying(!playing)} aria-label={playing?'Pause the example sale':'Play the example sale'}>{playing?<Pause size={14}/>:<Play size={14}/>}</button>
      <p className={'kf-status'+(done?' done':'')} aria-hidden="true" key={'s'+stage}>{done?<Check size={15}/>:<LoaderCircle size={15} className="kf-spin"/>}{done&&stage===flow.length-1?'Deal done':f.status}</p>
    </div>
    <div className="kf-steps" role="group" aria-label="Stages of a sale">
      {saleStages.map((s,i)=><button type="button" key={s.key} className={i===stage?'on':''} aria-pressed={i===stage} onClick={()=>{setPlaying(false);setStage(i);}}>
        <b>{s.label}</b><span className="kf-bar">{i===stage&&<i key={stage} style={{animationDuration:seconds+'s',animationPlayState:running?'running':'paused'}}/>}</span>
      </button>)}
    </div>
  </div>;
}

/** Selling alone beside selling with Kalling: scattered, uncertain buyers against offers laid out side by side. */
export function TwoWays(){
  const [box,visible]=useOnScreen<HTMLDivElement>();
  const moving=visible&&!reduced();
  const offers=[...sampleOffers,...sampleOffers];
  return <div className={'kw'+(moving?' kw-moving':'')} ref={box}>
    <p className="kf-sr">Selling on your own often means buyers who back out, word getting out and fees found late. With Kalling, offers from checked buyers arrive side by side with every term in writing; the example shows {sampleOffers.length} sample offers.</p>
    <div className="kw-panel kw-old" aria-hidden="true">
      <h3>Selling on your own</h3>
      <svg className="kw-scribble" viewBox="0 0 400 300"><path d="M30 250 C 120 40, 260 300, 340 80 S 120 120, 220 230 S 380 260, 360 40"/></svg>
      <div className="kw-cards">
        <p style={{['--d' as string]:'0s'}}><span className="kf-avatar kw-grey">B</span><span><b>A buyer without the money</b><small><TriangleAlert size={12}/>Backed out after months</small></span></p>
        <p style={{['--d' as string]:'-2.4s'}}><span className="kf-avatar kw-grey">?</span><span><b>Word reaches your team</b><small><TriangleAlert size={12}/>Your name got around</small></span></p>
        <p style={{['--d' as string]:'-4.8s'}}><span className="kf-avatar kw-grey">$</span><span><b>Fees in the fine print</b><small><TriangleAlert size={12}/>Found at signing</small></span></p>
      </div>
      <p className="kw-pill">Months of calls. Maybe a sale.</p>
    </div>
    <div className="kw-panel kw-new" aria-hidden="true">
      <h3>Selling with Kalling</h3>
      <p className="kw-chips"><span className="on">Offers <i>{sampleOffers.length}</i></span><span>Meetings <i>2</i></span><span>Requests <i>{fit.strong}</i></span><span className="kf-tag">Sample</span></p>
      <div className="kw-track"><div className="kw-belt">
        {offers.map((o,i)=><article key={i} className="kw-offer">
          <header><span className="kf-avatar">{o.buyer.split(' ')[1]}</span><span><small>{o.kind}</small><b>{o.buyer}</b></span><BadgeCheck size={16} className="kw-check"/></header>
          <dl><div><dt>Purchase price</dt><dd>{money(o.price)}</dd></div><div><dt>Cash at closing</dt><dd>{o.cashAtClosingPct}%</dd></div><div><dt>Seller note</dt><dd>{o.sellerNotePct}%</dd></div></dl>
          <span className="kw-review">Review offer</span>
        </article>)}
      </div></div>
      <p className="kw-pill kw-pill-blue">Every offer side by side, every term in writing</p>
    </div>
  </div>;
}

/** Three sample notes from a sale on frosted glass, arriving one at a time while on screen (after Mollie's hero).
 *  With reduced motion they are all shown at once. Decorative: the caption beside them says them in words. */
const saleNotes=()=>{const offer=sampleOffers[1];return [
  {icon:<ShieldCheck size={18}/>,title:`${offer.buyer} checked and approved`,sub:'Signed the confidentiality agreement'},
  {icon:<Banknote size={18}/>,title:`Offer received: ${money(offer.price)}`,sub:`${offer.buyer}, ${offer.cashAtClosingPct}% cash at closing`},
  {icon:<Lock size={18}/>,title:'Your name still private',sub:'Shared only when you choose'},
];};
export const saleNotesText=()=>saleNotes().map(x=>x.title).join('; ');
export function SaleNotes({className=''}:{className?:string}){
  const [box,visible]=useOnScreen<HTMLUListElement>();
  const still=reduced();const [n,setN]=useState(still?3:0);
  useEffect(()=>{if(still||!visible)return;const t=window.setTimeout(()=>setN(k=>(k+1)%5),n===0?500:n>=3?3200:1500);return()=>clearTimeout(t);},[n,visible,still]);
  return <ul className={'kb-notes '+className} ref={box} aria-hidden="true">
    {saleNotes().map((x,i)=><li key={x.title} className={i<n?'on':''}><span>{x.icon}</span><span><b>{x.title}</b><small>{x.sub}</small></span></li>)}
  </ul>;
}

/** The opening photograph walks through four stages of a sample sale (after Mollie's scene rail): a row of small
 *  pictures under it swaps the photo and its three notes, and every figure in a note says where it came from
 *  (lib/heroScenes.ts). It moves on by itself only while on screen, stops when someone picks a stage or presses
 *  pause, and never moves for people who ask for reduced motion (WCAG 2.2.2). The notes are decorative; the caption
 *  says all four stages in words. */
const sceneIcon:Record<SceneIcon,ReactNode>={value:<Calculator size={18}/>,pay:<Banknote size={18}/>,lock:<Lock size={18}/>,lift:<TrendingUp size={18}/>,draft:<FileText size={18}/>,approve:<ShieldCheck size={18}/>,buyers:<Users size={18}/>,checked:<BadgeCheck size={18}/>,advisor:<UserRound size={18}/>,offer:<Banknote size={18}/>,compare:<Scale size={18}/>,decide:<Handshake size={18}/>};
const scenePhoto:Record<SceneKey,typeof photos.rooftop>={value:photos.rooftop,prepare:photos.condensers,buyers:photos.meeting,close:photos.office};
const SCENE_MS={first:500,next:1100,hold:3400};
const sceneMs=SCENE_MS.first+SCENE_MS.next*2+SCENE_MS.hold;
export function HeroBand(){
  const scenes=heroScenes();
  const [box,visible]=useOnScreen<HTMLElement>();
  const still=reduced();
  const [i,setI]=useState(0),[n,setN]=useState(still?3:0),[playing,setPlaying]=useState(!still);
  useEffect(()=>{if(still||!visible)return;
    if(n>=3&&!playing)return;
    const t=window.setTimeout(()=>{if(n<3)setN(n+1);else{setI(k=>(k+1)%scenes.length);setN(0);}},n===0?SCENE_MS.first:n<3?SCENE_MS.next:SCENE_MS.hold);
    return()=>clearTimeout(t);},[n,i,visible,still,playing,scenes.length]);
  const choose=(k:number)=>{setPlaying(false);setI(k);setN(still?3:0);};
  const scene=scenes[i];
  return <figure className="kb" ref={box}>
    {scenes.map((s,k)=><Pic key={s.key} p={scenePhoto[s.key]} className={'kb-photo kb-photo-'+s.key+(k===i?' on':'')} sizes="(max-width:1360px) 100vw, 1360px" eager={k===0}/>)}
    <span className="kf-tag kb-tag">Sample</span>
    <ul className="kb-notes" aria-hidden="true">
      {scene.notes.map((x,k)=><li key={scene.key+x.title} className={k<n?'on':''}><span>{sceneIcon[x.icon]}</span><span><b>{x.title}</b><small>{x.source}</small></span></li>)}
    </ul>
    <div className="kb-rail" role="group" aria-label="Stages of a sample sale">
      {scenes.map((s,k)=><button type="button" key={s.key} aria-pressed={k===i} onClick={()=>choose(k)}>
        <Pic p={scenePhoto[s.key]} className="kb-thumb" sizes="160px"/>
        <span className="kb-label">{s.label}</span>
        <i className={'kb-prog'+(k===i&&playing&&visible&&!still?' run':'')} key={k===i?'run'+i:'idle'} style={{animationDuration:sceneMs+'ms'}}/>
      </button>)}
      <button type="button" className="kf-play kb-play" onClick={()=>{if(playing)setPlaying(false);else{setPlaying(true);if(n>=3){setI(k=>(k+1)%scenes.length);setN(0);}}}} aria-label={playing?'Pause the sale stages':'Play the sale stages'}>{playing?<Pause size={14}/>:<Play size={14}/>}</button>
    </div>
    <figcaption className="kf-sr">A sample sale in four stages, over photographs of heating and cooling work. {heroScenesText(scenes)}.</figcaption>
  </figure>;
}

/** The last line of the home headline, turning over every few seconds (after Mollie). Screen readers get the whole
 *  sentence from the heading's label; with reduced motion the first line stays put. */
export function TurningLine({lines,seconds=2.8}:{lines:string[];seconds?:number}){
  const [box,visible]=useOnScreen<HTMLSpanElement>();
  const still=reduced();const [i,setI]=useState(0);
  useEffect(()=>{if(still||!visible)return;const t=window.setTimeout(()=>setI(k=>(k+1)%lines.length),seconds*1000);return()=>clearTimeout(t);},[i,visible,still,lines.length,seconds]);
  return <span className="kt-turn" ref={box} aria-hidden="true"><span className="kt-track" style={{transform:`translateY(${-i*100/lines.length}%)`}}>{lines.map(l=><span key={l} className="kt-line">{l}</span>)}</span></span>;
}
