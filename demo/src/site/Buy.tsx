import {useRef,useState,type KeyboardEvent,type ReactNode} from 'react';
import {Bell,Check,FileText,Lock} from 'lucide-react';
import {buyMath,buyMathStart,BUYER_FEE_PCT} from '../../lib/buyMath';
import {SBA_MIN_COVERAGE} from '../../lib/sba';
import {money} from '../../lib/hvacValuation';
import {buyerTypes,fundBands,regionState} from '../../lib/brokerage';
import {buyerDoors} from '../../lib/buyerDoors';
import {preparationItems} from '../../lib/lenderPreparation';
import type {ViewListing} from '../../lib/brokerStore';
import {href,useAsync,useSession,Arrow} from './BrokerSite';
import {EndCall,Pic} from './Stages';
import {PageHeader,ScrollOpen} from './PageHeader';
import {Nameplate} from './Market';
import {Paperwork} from './Paperwork';
import {photos} from './photos';
import './home.css';
import './buy.css';
import './buy3.css';

/** The buying guide, rebuilt on the layout of Mollie's Payments page (Karan, Dec 1): a promise and two doors beside the
 *  product itself, the companies for sale, the five steps as tabs with the screen for each, what else a buyer gets, the
 *  cost of buying one, Kalling next to going alone as two cards, who buys, and the closing call. Every screen is drawn
 *  from Kalling's own sample data (lib/brokerageSamples.ts through the store); every figure on it comes from a listing
 *  or from lib/buyMath.ts. The screens are pictures of the product, so they are hidden from screen readers; the words
 *  beside each one say the same thing. */
export function BuyPage(){
  const {store}=useSession();const res=useAsync(()=>store.listings(),[store]);
  const live=(res.data||[]).filter(l=>l.status==='Live').sort((a,b)=>String(b.publishedAt||'').localeCompare(String(a.publishedAt||''))||b.number.localeCompare(a.number));
  return <div className="kh kp2 kb2 kb3">
    <Hero live={live}/>
    <Proof/>
    {live.length>0&&<section className="kh-wrap kh-sec kb2-sale" aria-labelledby="kb2-sale-h">
      <div className="kb2-head"><div><h2 id="kb2-sale-h">For sale now</h2><p>Every listing is written and published by an advisor, with the owner’s approval.</p></div><a className="ks-link" href={href('/listings')}>All companies for sale<Arrow/></a></div>
      <div className="kb2-plates">{live.slice(0,4).map(l=><Nameplate key={l.id} l={l}/>)}</div>
    </section>}
    <Journey l={live[0]}/>
    <Paperwork/>
    <Tools live={live}/>
    {live.length>0&&<BuyMathSection live={live.slice(0,4)}/>}
    <Compare/>
    <Kinds/>
    <section className="kh-wrap kh-sec kb2-request" aria-labelledby="kb2-request-h">
      <div className="kb2-request-text"><h2 id="kb2-request-h">Your request, then the name</h2><p>Sign a listing’s confidentiality agreement online and an advisor reviews your request, usually within one business day. Once approved, you see the company’s name. Documents open as the owner releases them and your advisor publishes the data room, and some only after a signed letter of intent.</p>
        <a className="ks-btn ks-btn-primary" href={href('/account?next=profile')}>Create a buyer profile<Arrow/></a></div>
      <div className="kb2-request-photo">
        <Pic p={photos.cafe} className="kb2-photo" sizes="(max-width:900px) 100vw, 640px"/>
        <div className="kb2-checks" aria-hidden="true">
          <span className="kb2-checks-top"><span>Before a buyer learns a company’s name</span><span className="ks-tag">Sample</span></span>
          <p><span>Buyer profile, Central Jersey</span><b>Complete</b></p>
          <p><span>Confidentiality agreement</span><b>Signed</b></p>
          <p><span>Advisor review</span><b>Approved</b></p>
        </div>
      </div>
    </section>
    <Stories/>
    <section className="kh-wrap kh-sec kh-endwrap"><EndCall photo={photos.office} title="Find your next company" text="A named advisor from first look to closing day." to="/account?next=profile" button="Create a buyer profile"/></section>
  </div>;
}

/** A product screen: a white window with a title bar. Decorative; the text beside it carries the meaning. */
function Win({title,tag=true,className='',children}:{title:string;tag?:boolean;className?:string;children:ReactNode}){
  return <div className={'kb3-win '+className}><div className="kb3-win-bar"><span className="kb3-dots"><i/><i/><i/></span><span className="kb3-win-title">{title}</span>{tag&&<span className="ks-tag">Sample</span>}</div><div className="kb3-win-body">{children}</div></div>;
}
const Tick=()=><Check size={12} strokeWidth={3} aria-hidden="true"/>;

/** First screen (Mollie's hero): the promise and two doors; beside it the companies-for-sale screen over the condensers
 *  photo, with a listing's confidentiality agreement being signed in front of it. */
function Hero({live}:{live:ViewListing[]}){
  const l=live[0];
  // The shared subpage header, then the product's screens as the page's first media block: they open
  // from a slight inset to the container's full width as the page scrolls (the scroll-open).
  return <>
    <PageHeader overline="For buyers" title="Buying an HVAC company"
      lede="Heating, cooling and refrigeration companies for sale in New Jersey and New York, and a named advisor through closing. You see a company’s name once its owner approves you. A profile takes three fields, and every teaser is open before anyone sees yours."
      action={<a className="ks-btn ks-btn-primary" href={href('/account?next=profile')}>Create a buyer profile<Arrow/></a>}
      extra={<p className="kh-buyline"><a className="ks-link" href={href('/listings')}>See companies for sale</a></p>}/>
    <section className="kh-wrap kb3-hero">
      <ScrollOpen to={24}><div className="kb3-hero-visual" aria-hidden="true">
        <div className="kb3-hero-photo"><Pic p={photos.condensers} className="kb2-photo" sizes="(max-width:900px) 100vw, 1320px" eager/></div>
        {l&&<>
          <Win title="Companies for sale" className="kb3-hero-list">
            <div className="kb3-table">
              <div className="kb3-tr kb3-th"><span>Listing</span><span>Asking price</span><span>Earnings</span><span>Status</span></div>
              {live.slice(0,4).map(x=><div key={x.id} className="kb3-tr"><span><b>{x.region}, {regionState(x.region)}</b><small>{x.number} · {x.focus}</small></span><span>{money(x.askingPrice)}</span><span>{money(x.sde)}</span><span><em className="kb3-pill">Live</em></span></div>)}
            </div>
          </Win>
          <Win title={'Confidentiality agreement, '+l.number} tag={false} className="kb3-hero-nda"><Nda l={l}/></Win>
        </>}
      </div></ScrollOpen>
      <ul className="kb2-facts kb3-facts" aria-label="Buying through Kalling">
        <li><Check size={16} aria-hidden="true"/>A named advisor through closing</li><li><Check size={16} aria-hidden="true"/>Listings published by an advisor</li>
        <li><Check size={16} aria-hidden="true"/>Company name after approval</li><li><Check size={16} aria-hidden="true"/>Requests reviewed within one business day</li>
      </ul>
    </section>
  </>;
}
function Nda({l}:{l:ViewListing}){
  return <div className="kb3-nda">
    <p className="kb3-muted">{l.headline}</p>
    <span className="kb3-lines" aria-hidden="true"><i/><i/><i/><i/></span>
    <p className="kb3-check"><span className="kb3-box"><Tick/></span>I have read the agreement and accept it</p>
    <p className="kb3-field"><small>Full name</small><span>Jordan Ellis</span></p>
    <span className="kb3-btn">Sign and request access</span>
  </div>;
}

/** Proof (Mollie's logo strip and Trustpilot line). Karan, Dec 1: built, and shown only once there are real buyers and
 *  closings to point to. Add entries here; until then nothing renders. Never invented names. */
export const buyProof:{logos:{name:string;src:string}[];line:string}={logos:[],line:''};
function Proof(){
  if(!buyProof.logos.length)return null;
  return <section className="kh-wrap kb3-proof" aria-label={buyProof.line||'Buyers'}><p>{buyProof.line}</p><ul>{buyProof.logos.map(x=><li key={x.name}><img src={x.src} alt={x.name}/></li>)}</ul></section>;
}
/** Buyer stories (Mollie's customer stories). Same rule: real closings only, shown once there are some. */
export const buyStories:{title:string;text:string;to:string}[]=[];
function Stories(){
  if(!buyStories.length)return null;
  return <section className="kh-wrap kh-sec kb3-stories" aria-labelledby="kb3-stories-h"><div className="kb2-head"><h2 id="kb3-stories-h">Buyers who closed</h2></div>
    <ul className="kb3-cards">{buyStories.map(s=><li key={s.title} className="kb3-card"><h3>{s.title}</h3><p>{s.text}</p><a className="ks-link" href={href(s.to)}>Read the story<Arrow/></a></li>)}</ul></section>;
}

/** The five steps (Mollie's "From first payment to full potential" tabs): pick a step, see the words and the screen. */
const steps:{tab:string;title:string;text:string}[]=[
  {tab:'Profile',title:'Create a profile',text:'Tell us who you are, the regions you want and how you plan to pay. Sellers want to know their company is going to someone capable.'},
  {tab:'Sign',title:'Sign the confidentiality agreement',text:'Each listing has its own confidentiality agreement. Read it and sign it online in a minute.'},
  {tab:'Approval',title:'Get approved',text:'An advisor reviews your request, usually within one business day. We may ask for proof of funds or a lender pre-qualification before sharing financials.'},
  {tab:'Review',title:'Review and ask',text:'See the company name and the documents the owner has released, once your advisor opens the data room. Some files stay locked until a letter of intent is signed. Ask questions on the listing page, then meet the owner.'},
  {tab:'Close',title:'Offer and close',text:'Submit an indication of interest or letter of intent. Your advisor coordinates diligence, the lender and the license transition through closing.'},
];
function Journey({l}:{l?:ViewListing}){
  const [k,setK]=useState(0);const tabs=useRef<(HTMLButtonElement|null)[]>([]);
  const key=(e:KeyboardEvent)=>{const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!d)return;e.preventDefault();const n=(k+d+steps.length)%steps.length;setK(n);tabs.current[n]?.focus();};
  const s=steps[k];
  return <section className="kh-wrap kh-sec kb3-journey" aria-labelledby="kb3-journey-h">
    <div className="kb2-head"><div><h2 id="kb3-journey-h">From first look to closing day</h2><p>Buyers and owners meet once the owner says yes.</p></div></div>
    <div className="kb3-tabs" role="tablist" aria-label="How buying works" onKeyDown={key}>
      {steps.map((x,i)=><button key={x.tab} ref={e=>{tabs.current[i]=e;}} role="tab" id={'kb3-tab-'+i} aria-selected={i===k} aria-controls="kb3-step" tabIndex={i===k?0:-1} className="kb3-tab" onClick={()=>setK(i)}><span className="kb3-tab-n" aria-hidden="true">{i+1}</span>{x.tab}</button>)}
    </div>
    <div className="kb3-step" id="kb3-step" role="tabpanel" aria-labelledby={'kb3-tab-'+k} tabIndex={0}>
      <div className="kb3-step-text"><p className="kb3-muted">Step {k+1} of {steps.length}</p><h3>{s.title}</h3><p>{s.text}</p>
        {k<steps.length-1?<button type="button" className="ks-link kb3-next" onClick={()=>setK(k+1)}>Next: {steps[k+1].title.toLowerCase()}<Arrow/></button>:<a className="ks-link kb3-next" href={href('/account?next=profile')}>Create a buyer profile<Arrow/></a>}</div>
      <div className="kb3-step-visual" aria-hidden="true">
        <Pic p={photos.crowd} className="kb2-photo" sizes="(max-width:900px) 100vw, 680px"/>
        {l&&<StepScreen key={k} k={k} l={l}/>}
      </div>
    </div>
  </section>;
}
function StepScreen({k,l}:{k:number;l:ViewListing}){
  if(k===0)return <Win title="Buyer profile" className="kb3-step-win">
    <div className="kb3-form">
      <div><small>Buying as</small><span className="kb3-chips">{buyerTypes.map((t,i)=><em key={t} className={i===0?'on':''}>{t}</em>)}</span></div>
      <div><small>Regions</small><span className="kb3-chips"><em className="on">{l.region}</em><em>North Jersey</em><em>Westchester &amp; Rockland</em></span></div>
      <div><small>Funds available</small><span className="kb3-select">{fundBands[2]}</span></div>
      <p className="kb3-status"><span className="kb3-box"><Tick/></span>Profile complete</p>
    </div></Win>;
  if(k===1)return <Win title={'Confidentiality agreement, '+l.number} tag={false} className="kb3-step-win"><Nda l={l}/></Win>;
  if(k===2)return <Win title={'Access request, '+l.number} className="kb3-step-win">
    <ul className="kb3-list">{[['Buyer profile','Complete'],['Confidentiality agreement','Signed'],['Advisor review','Approved'],['Company name','Shown to you']].map(([a,b])=><li key={a}><span>{a}</span><b className="kb3-ok"><Tick/>{b}</b></li>)}</ul></Win>;
  if(k===3)return <Win title={'Data room, '+l.number} className="kb3-step-win">
    <ul className="kb3-list">{['Financial statements','Tax returns','Customer agreements','Equipment and vehicles'].map(a=><li key={a}><span><FileText size={15} aria-hidden="true"/>{a}</span><b>Released</b></li>)}
      <li className="kb3-locked"><span><Lock size={15} aria-hidden="true"/>Payroll detail</span><b>After a letter of intent</b></li></ul></Win>;
  return <Win title={'Closing, '+l.number} className="kb3-step-win">
    <p className="kb3-price"><small>Asking price</small><span className="kb3-money">{money(l.askingPrice)}</span></p>
    <ul className="kb3-list">{[['Letter of intent','Signed'],['Diligence','Done'],['Lender approval','Done'],['License transition','Agreed'],['Closing','Scheduled']].map(([a,b],i)=><li key={a}><span>{a}</span><b className={i<4?'kb3-ok':''}>{i<4&&<Tick/>}{b}</b></li>)}</ul></Win>;
}

/** What else a buyer gets (Mollie's "More ways to get paid" blocks): four cards, each with its screen. */
function Tools({live}:{live:ViewListing[]}){
  const l=live[0],m=live[1]||live[0];
  return <section className="kh-wrap kh-sec kb3-tools" aria-labelledby="kb3-tools-h">
    <div className="kb2-head"><div><h2 id="kb3-tools-h">More to go on than a listing</h2><p>The numbers, the lenders, the license and new listings, in one place.</p></div></div>
    <ul className="kb3-cards kb3-cards-2">
      <li className="kb3-card"><p className="kb3-muted">The numbers</p><h3>Read a company in a minute</h3><p>Every listing shows the asking price, revenue, earnings, maintenance agreements and how much of the work recurs, written up by an advisor.</p>
        {l&&<div className="kb3-card-visual" aria-hidden="true"><Win title={l.number+', '+l.region}>
          <p className="kb3-price"><small>Asking price</small><span className="kb3-money">{money(l.askingPrice)}</span></p>
          <dl className="kb3-kv"><div><dt>Revenue</dt><dd>{money(l.revenue)}</dd></div><div><dt>Earnings</dt><dd>{money(l.sde)}</dd></div><div><dt>Agreements</dt><dd>{l.agreements.toLocaleString('en-US')}</dd></div><div><dt>Recurring work</dt><dd>{l.recurringPct}%</dd></div></dl>
        </Win></div>}</li>
      <li className="kb3-card"><p className="kb3-muted">Financing</p><h3>Come to the lender ready</h3><p>Many buyers use SBA 7(a) loans with a seller note. Listings show whether the seller will consider financing, and your advisor can introduce lenders who know the HVAC trade. Kalling doesn’t lend or give lending advice.</p>
        <div className="kb3-card-visual" aria-hidden="true"><Win title="Ready for your lender">
          <ul className="kb3-list">{preparationItems.slice(0,4).map(([key,title],i)=><li key={key}><span>{title}</span><b className={i<2?'kb3-ok':''}>{i<2&&<Tick/>}{i<2?'Reviewed by advisor':i===2?'In progress':'Not started'}</b></li>)}</ul>
        </Win></div></li>
      <li className="kb3-card"><p className="kb3-muted">The license</p><h3>Know who holds the license</h3><p>In New Jersey, an HVACR business must have a licensed master HVACR contractor as its bona fide representative. If you aren’t licensed, plan for a licensed employee or the seller to fill that role. Every listing shows how the seller expects to handle it.</p>
        <div className="kb3-card-visual" aria-hidden="true"><Win title="Who holds the NJ HVACR license?" tag={false}>
          <ul className="kb3-radios">{['You, as a licensed master HVACR contractor','A licensed employee or new hire','The seller, for an agreed period'].map((a,i)=><li key={a} className={i===1?'on':''}><i/>{a}</li>)}</ul>
        </Win></div></li>
      <li className="kb3-card"><p className="kb3-muted">Alerts</p><h3>Hear when a company fits</h3><p>Turn on alerts for your regions and price range, and we email you when a new listing fits your profile.</p>
        {m&&<div className="kb3-card-visual" aria-hidden="true"><div className="kb3-note"><span className="kb3-note-icon"><Bell size={16}/></span><span><b>New listing fits your profile</b><small>{m.region}, {regionState(m.region)} · {m.focus}</small></span><span className="kb3-note-price">{money(m.askingPrice)}</span></div>
          <div className="kb3-note kb3-note-back"><span className="kb3-note-icon"><Bell size={16}/></span><span><b>Alert on</b><small>{m.region}, up to {money(Math.ceil(m.askingPrice/500000)*500000)}</small></span></div></div>}</li>
    </ul>
  </section>;
}

/** What it takes to buy (after Mollie Capital's "See what's possible" and Robinhood's order box): pick a listing, move
 *  your cash and a standby seller note, and see the loan, the monthly payment and coverage. All from lib/buyMath.ts. */
function BuyMathSection({live}:{live:ViewListing[]}){
  const [id,setId]=useState(live[0].id),[cash,setCash]=useState(buyMathStart.cashPct),[note,setNote]=useState(buyMathStart.notePct),[rate,setRate]=useState(buyMathStart.ratePct);
  const l=live.find(x=>x.id===id)||live[0];
  const m=buyMath({price:l.askingPrice,sde:l.sde,cashPct:cash,notePct:note,ratePct:rate});
  const dollars=(n:number)=>'$'+Math.round(n).toLocaleString('en-US');
  const meter=Math.min(100,((m.dscr??0)/2.5)*100);
  return <section className="kh-wrap kh-sec kb2-math kb3-math" aria-labelledby="kb2-math-h">
    <div className="kb2-head"><div><h2 id="kb2-math-h">What it takes to buy one</h2><p>Pick a listing and move the sliders. Your lender sets the real rate and terms.</p></div></div>
    <div className="kb3-math-stage"><div className="kb2-math-grid">
      <div className="kb2-panel">
        <fieldset className="kb2-pick"><legend>Listing</legend>{live.map(x=><label key={x.id}><input type="radio" name="kb2-listing" checked={x.id===l.id} onChange={()=>setId(x.id)}/><span><b>{x.region}, {x.focus}</b><small>{x.number}{x.sample?', sample':''}</small></span><span className="kb2-pick-price">{money(x.askingPrice)}</span></label>)}</fieldset>
        <label className="kb2-range"><span>Your cash at closing <output>{cash}%</output></span><input type="range" min={5} max={40} step={1} value={cash} onChange={e=>setCash(+e.target.value)}/></label>
        <label className="kb2-range"><span>Seller note, on standby <output>{note}%</output></span><input type="range" min={0} max={20} step={1} value={note} onChange={e=>setNote(+e.target.value)}/></label>
        <label className="kb2-range"><span>Example SBA rate <output>{rate}%</output></span><input type="range" min={7} max={14} step={0.25} value={rate} onChange={e=>setRate(+e.target.value)}/></label>
      </div>
      <div className="kb2-panel kb2-result" aria-live="polite">
        <p className="kb2-result-label">Monthly loan payment</p>
        <p className="kb2-result-figure">{dollars(m.monthlyPayment)}</p>
        <div className="kb2-split" aria-hidden="true"><i style={{width:cash+'%'}} className="kb2-cash"/><i style={{width:note+'%'}} className="kb2-note"/><i className="kb2-loan"/></div>
        <ul className="kb2-key" aria-hidden="true"><li><i className="kb2-cash"/>Your cash</li><li><i className="kb2-note"/>Seller note</li><li><i className="kb2-loan"/>SBA loan</li></ul>
        <dl className="kb2-rows">
          <div><dt>Asking price</dt><dd>{dollars(l.askingPrice)}</dd></div>
          <div><dt>Your cash</dt><dd>{dollars(m.buyerCash)}</dd></div>
          <div><dt>Seller note</dt><dd>{dollars(m.sellerNote)}</dd></div>
          <div><dt>SBA loan, {m.years} years</dt><dd>{dollars(m.loan)}</dd></div>
          <div><dt>Kalling’s fee, {BUYER_FEE_PCT}% at closing</dt><dd>{dollars(m.fee)}</dd></div>
          <div><dt>Your cash at closing, with the fee</dt><dd>{dollars(m.cashAtClosing)}</dd></div>
          <div><dt>Earnings before your pay</dt><dd>{dollars(l.sde)}</dd></div>
          <div><dt>Left after {dollars(m.salary)} pay and the loan</dt><dd>{dollars(m.afterDebt)}</dd></div>
          <div><dt>Coverage</dt><dd>{m.dscr===null?'No loan':m.dscr.toFixed(2)+'×'}</dd></div>
        </dl>
        <div className={'kb2-meter'+(m.ok?'':' low')} aria-hidden="true"><i style={{width:meter+'%'}}/><em style={{left:(SBA_MIN_COVERAGE/2.5*100)+'%'}}/></div>
        <p className={'kb2-verdict'+(m.ok?'':' low')}>{m.summary}</p>
        <a className="ks-link" href={href('/listings/'+l.number)}>Open this listing<Arrow/></a>
      </div>
    </div></div>
    <p className="kb2-fine">Arithmetic from SBA 7(a) rules: at least 10% equity for a change of ownership, a seller note on full standby can count for half of it, and lenders typically look for 1.25× coverage. Not a lending decision.</p>
  </section>;
}

/** Kalling next to buying on your own (Mollie's two pricing cards): only what the guide already says Kalling does. */
const compare:[string,string,string][]=[
  ['Finding companies','HVAC companies for sale in New Jersey and New York, in one place','Searching and calling owners yourself'],
  ['Confidentiality','One agreement per listing, signed online in a minute','Drafting and sending your own'],
  ['The seller’s documents','A data room the owner approves, with your name on every page','Files sent by email'],
  ['Lenders','An advisor can introduce lenders who know the HVAC trade','Finding a lender yourself'],
  ['The license question','Each listing says how the seller expects to handle it','Working it out with the seller'],
  ['What you pay',`A success fee of ${BUYER_FEE_PCT}% of the price, paid at closing`,'No fee to Kalling'],
];
function Compare(){
  return <section className="kh-wrap kh-sec kb3-compare" aria-labelledby="kb3-compare-h">
    <div className="kb2-head"><div><h2 id="kb3-compare-h">With Kalling, or on your own</h2><p>The same company, two ways to get there.</p></div></div>
    <div className="kb3-compare-grid">
      <div className="kb3-plan kb3-plan-us"><h3>With Kalling</h3><p>A named advisor, listings in one place and a data room the owner approves.</p>
        <ul>{compare.map(([what,us])=><li key={what}><span className="kb3-plan-mark"><Tick/></span><span><b>{what}</b>{us}</span></li>)}</ul>
        <a className="ks-btn kh-btn-light" href={href('/account?next=profile')}>Create a buyer profile<Arrow/></a></div>
      <div className="kb3-plan"><h3>On your own</h3><p>Possible, and slower: you find the owner, the paperwork and the lender yourself.</p>
        <ul>{compare.map(([what,,alone])=><li key={what}><span className="kb3-plan-mark kb3-plan-dash" aria-hidden="true"/><span><b>{what}</b>{alone}</span></li>)}</ul></div>
    </div>
    <p className="kb2-fine">Either way, we recommend your own lawyer and accountant.</p>
  </section>;
}

/** Who buys (Mollie's "A solution for every stage of growth"): the six buyer doors, each with its own page
 *  (lib/buyerDoors.ts; Karan, Dec 22). */
function Kinds(){
  return <section className="kh-wrap kh-sec kb3-kinds" aria-labelledby="kb3-kinds-h">
    <div className="kb2-head"><div><h2 id="kb3-kinds-h">Whoever is buying</h2><p>Every kind of buyer uses the same listings, the same agreement and the same review. Pick your door.</p></div><a className="ks-link" href={href('/account?next=profile')}>Create a buyer profile<Arrow/></a></div>
    <ul className="kb3-cards kb3-cards-4">{buyerDoors.map(d=><li key={d.slug} className="kb3-card kb3-kind"><h3>{d.name}</h3><p>{d.card}</p><a className="ks-link" href={href('/buy/'+d.slug)}>How it works for you<Arrow/></a></li>)}</ul>
  </section>;
}
