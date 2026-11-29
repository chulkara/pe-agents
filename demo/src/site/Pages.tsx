import {href,useAsync,useSession,Arrow} from './BrokerSite';
import {QuickEstimate} from './Valuation';
import {Nameplate} from './Market';
import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,Check,Lock} from 'lucide-react';
import {photos,type Photo} from './photos';
import './home.css';
import './pages.css';

const steps=[
  {t:'Find out what it’s worth',time:'Week 1',you:'Answer a few questions and talk it through with an advisor.',we:'Compare your numbers with HVAC sales in the region and tell you what buyers will push on.'},
  {t:'Get ready to sell',time:'Weeks 2 to 5',you:'Upload statements, agreements and licenses to your private owner portal, at your own pace.',we:'Recast earnings, write the anonymous listing and the confidential memorandum, and agree a price with you.'},
  {t:'Meet vetted buyers',time:'Months 2 to 4',you:'Review buyer summaries and take the calls you want.',we:'Market the listing without your name, collect signed confidentiality agreements, and check each buyer’s funds and experience before sharing anything.'},
  {t:'Choose an offer',time:'Months 3 to 5',you:'Compare offers side by side and decide.',we:'Negotiate price, terms, seller financing and your transition role, then manage the letter of intent.'},
  {t:'Close and hand over',time:'Months 5 to 9',you:'Work with your attorney and accountant on the purchase agreement.',we:'Run diligence requests, coordinate the lender and license transition, and keep the closing on schedule.'},
];
const faqs:[string,string][]=[
  ['What does it cost?','You pay only if your company sells. Your advisor explains the success fee in writing before you sign anything, and the valuation and first review are free.'],
  ['Will my employees or customers find out?','We don’t tell them, and listings never show your name, town or website. A buyer sees those details only after signing a confidentiality agreement and being approved, and every approval is recorded.'],
  ['I hold the master HVACR license. Can I still sell?','Yes. In New Jersey the business needs a licensed bona fide representative, so the plan is agreed early: a licensed employee, a licensed buyer, or you staying on for a transition. New York licensing depends on the municipality, and we plan for that too.'],
  ['How long does a sale take?','Most sales take six to nine months from the first conversation to closing. Lender-financed deals take longer than cash deals.'],
  ['What if I’m not ready yet?','Many owners start two or three years early. The valuation shows what would raise the price, such as more maintenance agreements or less dependence on you, and you can come back when it makes sense.'],
  ['Who buys HVAC companies?','Licensed technicians ready to own a shop, people buying their first business with an SBA loan, regional HVAC operators adding territory, and investor-backed groups. Each is checked before seeing your details.'],
];
const drivers:[string,string,'up'|'down',string][]=[
  ['Maintenance agreements','+0.8×','up','Repeat service revenue that stays after you leave.'],
  ['A manager runs the day','+0.25×','up','The business doesn’t depend on you.'],
  ['You run everything','−0.45×','down','A buyer has to replace sales, dispatch and the hard calls.'],
  ['Builder work','−0.8×','down','New construction rides on a few contractors and the housing cycle.'],
];

export function Steps({long=false}:{long?:boolean}){
  return <div className="ks-acc">{steps.map((s,i)=><details key={s.t} open={long||i===0}><summary><span className="ks-acc-n">{i+1}</span><span className="ks-acc-t">{s.t}</span><span className="ks-acc-time">{s.time}</span></summary>
    <div className="ks-acc-body"><p><b>You</b>{s.you}</p><p><b>Kalling</b>{s.we}</p></div></details>)}</div>;
}
export function Faq(){return <div className="ks-acc ks-acc-faq">{faqs.map(([q,a])=><details key={q}><summary><span className="ks-acc-t">{q}</span></summary><div className="ks-acc-body"><p>{a}</p></div></details>)}</div>;}

export function HomePage(){
  const {store}=useSession();const recent=useAsync(()=>store.listings(),[store]);
  const live=(recent.data||[]).filter(l=>l.status!=='Sold');
  // The floating "free valuation" pill appears once the hero's own button has scrolled away (the Sana pattern).
  // It hides again once the closing call or the footer comes into view, so it never covers the disclaimer.
  const heroCta=useRef<HTMLDivElement>(null),end=useRef<HTMLElement>(null);const [pastHero,setPastHero]=useState(false),[atEnd,setAtEnd]=useState(false);const pill=pastHero&&!atEnd;
  // The step cards scroll sideways; the arrows move one card at a time.
  const rail=useRef<HTMLOListElement>(null);const slide=(d:number)=>{const r=rail.current;if(!r)return;const c=r.querySelector('li');r.scrollBy({left:d*((c?.getBoundingClientRect().width||320)+16),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});};
  useEffect(()=>{let frame=0;const check=()=>{frame=0;const a=heroCta.current,z=end.current;if(!a||!z)return;setPastHero(a.getBoundingClientRect().bottom<0);setAtEnd(z.getBoundingClientRect().top<innerHeight);};
    const onScroll=()=>{if(!frame)frame=requestAnimationFrame(check);};check();addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',onScroll);
    return()=>{removeEventListener('scroll',onScroll);removeEventListener('resize',onScroll);if(frame)cancelAnimationFrame(frame);};},[]);
  return <div className="kh">
    {/* 1. One sentence, two doors, and four plain facts where other sites put customer logos */}
    <section className="kh-hero">
      <h1 className="ks-display kh-title"><span>Sell your HVAC company.</span> <span>Or buy one.</span></h1>
      <p className="kh-lede">Owners sell confidentially, and we check every buyer before they learn a company’s name. You pay only if it sells.</p>
      <div className="kh-actions" ref={heroCta}><a className="ks-btn ks-btn-primary" href={href('/value')}>Value my company<Arrow/></a><a className="ks-btn" href={href('/listings')}>Browse companies for sale</a></div>
      <ul className="kh-facts" aria-label="What Kalling is">
        <li>Heating, cooling and refrigeration only</li><li>New Jersey and New York</li><li>Every buyer checked</li><li><Lock size={15} aria-hidden="true"/>Your name kept private</li>
      </ul>
    </section>

    {/* 2. The product, large, on one solid colour: the owner's portal on a phone */}
    <section className="kh-wrap kh-sec kh-widewrap" aria-labelledby="kh-owners">
      <div className="kh-center-head"><h2 id="kh-owners">Your sale, on your phone</h2></div>
      <div className="kh-stage">
        <div className="kh-device" aria-hidden="true">
          <p className="kh-device-small">Russo Heating &amp; Air (sample)</p>
          <p className="kh-device-title">Meeting buyers</p>
          <div className="kh-device-next"><span>Your next step</span><b>Send your 2026 year-to-date financials</b></div>
          <p className="kh-device-small">9 buyers in our directory fit your business.</p>
        </div>
        <ul className="ks-portal-mock kh-chips" aria-label="Example of the owner portal">
          <li><span>Buyer 2, HVAC operator</span><b>Reviewing</b></li>
          <li><span>Buyer 1</span><b>Signed confidentiality agreement</b></li>
          <li><span>Profit and loss, last 3 years</span><b>Complete</b></li>
          <li><span>Maintenance agreement list</span><b className="due">Due Dec 4</b></li>
        </ul>
      </div>
      <div className="kh-center-foot"><p>A private portal shows which buyers are interested, which records are still needed and why, and what happens next.</p><a className="ks-btn ks-btn-primary" href={href('/sell')}>What sellers see<Arrow/></a></div>
    </section>

    {/* 3. The four steps as tall colour cards, each holding one piece of the product */}
    <section className="kh-sec" aria-labelledby="kh-steps">
      <div className="kh-wrap kh-rail-head"><h2 id="kh-steps">Four steps, one advisor</h2><div className="kh-rail-nav"><button type="button" className="kh-round" aria-label="Previous step" aria-controls="kh-rail" onClick={()=>slide(-1)}><ArrowLeft size={18}/></button><button type="button" className="kh-round" aria-label="Next step" aria-controls="kh-rail" onClick={()=>slide(1)}><ArrowRight size={18}/></button></div></div>
      <ol id="kh-rail" className="kh-rail" ref={rail} role="list" tabIndex={0} aria-label="How Kalling works, in four steps. Scroll sideways or use the arrow buttons.">
        <li className="kh-card kh-card-wheat"><div className="kh-card-art"><span className="kh-card-num" aria-hidden="true">1</span><span className="kh-card-tag">Sample</span><p className="kh-mini-label">Estimated value</p><p className="kh-mini-fig">$1.02M to $1.32M</p><p className="kh-mini-sub">2.8 to 3.6 times $370K of earnings</p></div><p className="kh-card-cap"><b>Value.</b> A free estimate in about two minutes, with every adjustment shown.</p></li>
        <li className="kh-card kh-card-powder"><div className="kh-card-art"><span className="kh-card-num" aria-hidden="true">2</span><span className="kh-card-tag">Sample</span><p className="kh-mini-row"><span>Profit and loss, 3 years</span><b>Complete</b></p><p className="kh-mini-row"><span>Tax returns, 3 years</span><b>Complete</b></p><p className="kh-mini-row"><span>Maintenance agreements</span><b className="due">Due Dec 4</b></p></div><p className="kh-card-cap"><b>Prepare.</b> Your records are requested with the reason for each, and checked before buyers ask.</p></li>
        <li className="kh-card kh-card-violet"><div className="kh-card-art"><span className="kh-card-num" aria-hidden="true">3</span><span className="kh-card-tag">Sample</span><p className="kh-mini-row"><span>Buyer 1, owner-operator</span><b>Approved</b></p><p className="kh-mini-row"><span>Buyer 2, HVAC company</span><b>Signed</b></p><p className="kh-mini-note"><Lock size={14} aria-hidden="true"/>Your name is shown only to approved buyers</p></div><p className="kh-card-cap"><b>Meet.</b> Buyers sign a confidentiality agreement and an advisor approves them before they learn your name.</p></li>
        <li className="kh-card kh-card-blue"><div className="kh-card-art"><span className="kh-card-num" aria-hidden="true">4</span><span className="kh-card-tag">Sample</span><p className="kh-mini-label">Offer from Buyer 1</p><p className="kh-mini-fig">$1.9M</p><p className="kh-mini-sub">All cash at close, 90 days to close</p></div><p className="kh-card-cap"><b>Close.</b> Offers compared side by side, then a handover you plan with the buyer.</p></li>
      </ol>
    </section>

    {/* 4. The promise, said once and large: a rule of the firm, not a testimonial */}
    <section className="kh-wrap kh-sec kh-widewrap">
      <figure className="kh-promise">
        <Pic p={photos.meeting} className="kh-promise-photo" sizes="(max-width:1360px) 100vw, 1360px"/>
        <div className="kh-promise-body">
          <blockquote><p>Buyers learn your company’s name only after they sign a confidentiality agreement and an advisor approves them.</p></blockquote>
          <figcaption>How every Kalling sale works</figcaption>
          <a className="ks-btn kh-btn-light" href={href('/sell')}>How we keep it private<Arrow/></a>
        </div>
      </figure>
    </section>

    {/* 5. The estimate itself, live, on wheat */}
    <section className="kh-wrap kh-sec">
      <div className="kh-value">
        <div className="kh-value-text"><h2>What is your company worth?</h2><p>Move the sliders and the range updates as you go. Nobody sees your numbers unless you ask for a review.</p></div>
        <div className="kh-value-card"><QuickEstimate/></div>
      </div>
    </section>

    {/* 6. What moves the price, read left to right like a ledger */}
    <section className="kh-wrap kh-sec">
      <div className="kh-split-head"><h2>What buyers pay for</h2><p>How each factor changes the earnings multiple in our HVAC valuation model. Buyers ask about these first.</p></div>
      <div className="ks-drivers kh-drivers">{drivers.map(([t,n,dir,w])=><article key={t}><p className={'ks-big '+dir}><span aria-hidden="true">{dir==='up'?'↑':'↓'}</span>{n}</p><h3>{t}</h3><p>{w}</p></article>)}</div>
    </section>

    {/* 7. The process: the heading stays while the steps scroll */}
    <section className="kh-wrap kh-sec kh-two">
      <div className="kh-two-side"><h2>How a sale works</h2><p>Six to nine months from the first call to the handover. You decide at every step.</p><a className="ks-btn" href={href('/sell')}>Read the selling guide<Arrow/></a></div>
      <div><Steps/></div>
    </section>

    {/* 8. One market: a photograph of the trade beside what we do differently, each against the usual way */}
    <section className="kh-wrap kh-sec kh-widewrap">
      <div className="kh-center-head"><h2>Two states. One trade.</h2><p>Kalling sells heating, cooling and refrigeration companies in New Jersey and New York, and nothing else.</p></div>
      <div className="kh-bento">
        <Pic p={photos.rooftop} className="kh-bento-photo" sizes="(max-width:1060px) 100vw, 560px"/>
        <ul className="kh-bento-tiles" aria-label="What Kalling does differently">
          {([['An estimate in minutes, every adjustment shown','Usually: a meeting, then a report weeks later'],['A live portal for buyers, records and next steps','Usually: phone calls and email threads'],['Buyers sign and are approved before your name is shown','Usually: it varies by broker'],['Records and drafts prepared with AI, checked by your advisor','Usually: done by hand'],['Only HVAC and refrigeration, only NJ and NY','Usually: any business, anywhere'],['Every fee in writing before you sign','All set out in your engagement letter']] as const).map(([t,u])=>
            <li key={t}><Check size={16} strokeWidth={2.5} aria-hidden="true"/><b>{t}</b><span>{u}</span></li>)}
        </ul>
      </div>
    </section>

    <section className="kh-wrap kh-sec">
      <div className="kh-split-head kh-split-row"><div><h2>For sale now</h2><p>Every listing is anonymous: the region and the kind of work, never the name.</p></div><a className="ks-btn" href={href('/listings')}>All listings<Arrow/></a></div>
      {recent.error&&<p className="ks-error">{recent.error}</p>}
      <div className="ks-plates">{live.slice(0,3).map(l=><Nameplate key={l.id} l={l}/>)}</div>
    </section>

    {/* 9. Buyers: people seen from above, the way we see the market */}
    <section className="kh-wrap kh-sec">
      <div className="kh-buyers">
        <div className="kh-buyers-text">
          <h2>Buying an HVAC company?</h2>
          <p>Create a free profile with your region and budget. Sign a listing’s confidentiality agreement online and an advisor reviews your request, usually within one business day.</p>
          <div className="kh-actions"><a className="ks-btn ks-btn-primary" href={href('/account?next=profile')}>Create a buyer profile<Arrow/></a><a className="ks-btn" href={href('/buy')}>How buying works</a></div>
        </div>
        <div className="kh-buyers-art kh-card-violet" aria-hidden="true">
          <div className="kh-card-art">
            <span className="kh-card-tag">Sample</span>
            <p className="kh-mini-label">Before a buyer learns a company’s name</p>
            <p className="kh-mini-row"><span>Buyer profile, Central Jersey</span><b>Complete</b></p>
            <p className="kh-mini-row"><span>Confidentiality agreement</span><b>Signed</b></p>
            <p className="kh-mini-row"><span>Advisor review</span><b>Approved</b></p>
          </div>
        </div>
      </div>
    </section>

    <section className="kh-wrap kh-sec kh-two"><div className="kh-two-side"><h2>Questions owners ask</h2><p>Anything else, ask us on the first call. It is free and confidential.</p></div><div><Faq/></div></section>

    {/* 10. The closing call, on the equipment that makes these companies worth buying */}
    <section className="kh-wrap kh-sec kh-endwrap" ref={end}>
      <div className="kh-end">
        <Pic p={photos.condensers} className="kh-end-photo" sizes="(max-width:1360px) 100vw, 1360px"/>
        <div className="kh-end-body"><h2>See what your company is worth</h2><p>A free estimate in about two minutes. Nobody sees your numbers unless you ask.</p><a className="ks-btn kh-btn-light" href={href('/value')}>Value my company<Arrow/></a></div>
      </div>
    </section>

    <div className={'kh-pill'+(pill?' on':'')} aria-hidden={!pill}><span>Free valuation in about two minutes</span><a href={href('/value')} tabIndex={pill?0:-1}>Start</a></div>
  </div>;
}

/** A graded photograph. Decorative: the words beside it carry the meaning, so it has empty alt text. */
function Pic({p,className,sizes,eager=false}:{p:Photo;className:string;sizes:string;eager?:boolean}){
  return <img className={className} src={p.src} srcSet={p.srcSet} sizes={sizes} alt="" loading={eager?'eager':'lazy'} decoding="async"/>;
}

export function SellPage(){
  return <div className="kp">
    <section className="ks-wrap ks-page-head"><p className="kh-label">For owners</p><h1 className="ks-display ks-display-s">Selling your HVAC company</h1><p>What happens at each step, what to prepare, and how we keep your name private until you choose a buyer.</p><a className="ks-btn ks-btn-dark" href={href('/value')}>Start with a valuation<Arrow/></a></section>
    <section className="ks-wrap ks-sec ks-split"><div><h2>Five steps</h2><p className="ks-muted">Usually six to nine months. You decide at every step.</p></div><Steps long/></section>
    <section className="ks-wrap ks-sec ks-split">
      <div><h2>What to gather</h2><p className="ks-muted">You don’t need all of it on day one. Your owner portal asks for each item, explains why, and saves as you go.</p></div>
      <ul className="ks-list"><li>Three years of profit and loss statements and business tax returns</li><li>This year’s statements to date</li><li>Maintenance agreements, with renewal dates</li><li>Your ten largest customers by revenue (names can be hidden)</li><li>Licenses, EPA certifications and insurance certificates</li><li>Vehicles and major equipment, owned or leased</li><li>Your lease, or deed if you own the building</li><li>A team list with roles and tenure, no Social Security numbers</li></ul>
    </section>
    <section className="ks-field-green"><div className="ks-wrap ks-split">
      <div><h2>Confidential from the first call</h2></div>
      <ul className="ks-list ks-list-light"><li>Listings describe the region and the kind of work, never your name, town or website. Every listing is checked for identifying details before it goes live.</li><li>Buyers create a profile, sign a confidentiality agreement for your listing, and wait for an advisor’s approval.</li><li>Only approved buyers see your name and documents. You see each buyer’s type and progress in your portal.</li><li>Buyers agree not to contact your staff, customers or suppliers except through Kalling.</li></ul>
    </div></section>
    <section className="ks-wrap ks-sec ks-split"><div><h2>Common questions</h2></div><Faq/></section>
    <section className="ks-wrap kh-final"><p className="kh-label">Ready when you are</p><h2>See what your company is worth</h2><a className="ks-btn ks-btn-primary" href={href('/value')}>Value my company<Arrow/></a></section>
  </div>;
}
