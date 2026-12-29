import {go,href,useAsync,useSession,Arrow} from './BrokerSite';
import {QuickEstimate} from './Valuation';
import {Nameplate} from './Market';
import {useEffect,useRef,useState} from 'react';
import {AirVent,BadgeCheck,Check,Handshake,Sparkles,FileCheck,FileSearch,Lock,MapPin,Send,ShieldCheck,UserCheck} from 'lucide-react';
import {FeatureCarousel} from './Carousel';
import {HeroScrub,Orbits,SaleFlow,SaleNotes,TwoWays,saleNotesText} from './Showcase';
import {photos} from './photos';
import {EndCall,Pic,BuyerChecks} from './Stages';
import {useParallax} from './motion';
import {DEFAULT_SUCCESS_FEE_PCT} from '../../lib/engagement';
import {regionPages} from '../../lib/regionPages';
import './home.css';
import './pages.css';

// Each step carries what it is designed to take (Dec 24). Kalling has no closings to average, so these are what
// the process is built for, never measured results; the FAQ's "no average yet" answer stays the rule.
const steps=[
  {t:'Find out what it’s worth',time:'Week 1',you:'Answer a few questions and talk it through with an advisor.',we:'Compare your numbers with HVAC sales in the region and tell you what buyers will push on.',lasts:'Designed to take about a week. The estimate itself takes about 15 minutes once your numbers are in.'},
  {t:'Get ready to sell',time:'Weeks 2 to 5',you:'Upload statements, agreements and licenses to your private owner portal, at your own pace.',we:'Recast earnings, write the anonymous listing and the confidential memorandum, and agree a price with you.',lasts:'Designed to take 2 to 4 weeks. How quickly your records come together sets the pace.'},
  {t:'Meet vetted buyers',time:'Months 2 to 4',you:'Review buyer summaries and take the calls you want.',we:'Market the listing without your name, collect signed confidentiality agreements, and check each buyer’s funds and experience before sharing anything.',lasts:'Designed to take 1 to 3 months. Finding the right buyers takes as long as it takes, and you agree the offer date with your advisor.'},
  {t:'Choose an offer',time:'Months 3 to 5',you:'Compare offers side by side and decide.',we:'Negotiate price, terms, seller financing and your transition role, then manage the letter of intent.',lasts:'Designed to take 2 to 4 weeks once offers are in. You decide when you are ready.'},
  {t:'Close and hand over',time:'Months 5 to 9',you:'Work with your attorney and accountant on the purchase agreement.',we:'Run diligence requests, coordinate the lender and license transition, and keep the closing on schedule.',lasts:'Designed to take 30 to 90 days. A buyer with a bank or SBA loan waits on the lender’s review, and the lender usually sets the pace.'},
];
// Owners' questions, answered plainly (Dec 8, after The Advisory IB's FAQ). The fee comes from the firm default the
// engagement letter starts from; timing is the steps, not an average, until Kalling has closings of its own to count.
const faqs:[string,string|string[]][]=[
  ['Who is Kalling?','A brokerage only for heating and cooling companies in New Jersey and New York. Software handles the paperwork and keeps your records organized; an advisor works with you on every decision. Nothing about your company is published until you approve it.'],
  ['Who do you work with?','Owners of residential and commercial HVAC companies in New Jersey and New York, usually with $1 million to $5 million in yearly revenue. If your company is outside that, we’ll say so on the first call.'],
  ['What does it cost?',`You pay only if your company sells. Our standard success fee is ${DEFAULT_SUCCESS_FEE_PCT}% of the sale, paid at closing. Your engagement letter says exactly what it is counted on, and your advisor goes through every term with you before you sign. The valuation and first review are free.`],
  ['How do you find buyers?','Your anonymous listing goes on kalling.co, where buyers looking for companies like yours can find it, and your advisor reaches out to buyers in our directory who fit. Every buyer creates a profile, signs a confidentiality agreement and is checked for funds and experience before seeing your name.'],
  ['Will my employees or customers find out?','We don’t tell them, and listings never show your name, town or website. A buyer sees those details only after signing a confidentiality agreement and being approved, and every approval is recorded.'],
  ['I hold the master HVACR license. Can I still sell?','Yes. In New Jersey the business needs a licensed bona fide representative, so the plan is agreed early: a licensed employee, a licensed buyer, or you staying on for a transition. New York licensing depends on the municipality, and we plan for that too.'],
  ['How long does a sale take?',['We’re new, so we won’t quote an average until we have closed enough sales to count. What we can tell you is what each step involves and what speeds it up or slows it down:',
    'Your valuation and first conversation take about a week. Getting ready to sell depends mostly on how quickly your records come together. Meeting buyers and collecting offers takes as long as it takes to find the right ones, and you agree the offer date with your advisor. Closing usually takes the longest: the buyer checks your records, and a buyer with a bank or SBA loan also waits on the lender’s own review.',
    'Clean books, a list of maintenance agreements and a plan for the license all make it faster.']],
  ['What if I’m not ready yet?','Many owners start two or three years early. The valuation shows what would raise the price, such as more maintenance agreements or less dependence on you, and you can come back when it makes sense.'],
  ['Who buys HVAC companies?','Licensed technicians ready to own a shop, people buying their first business with an SBA loan, regional HVAC operators adding territory, and investor-backed groups. Each is checked before seeing your details.'],
];

/** Selling to the first buyer who calls beside a competitive process (after The Advisory IB). Plain trade-offs, no figures:
 *  Kalling has no closings of its own to quote yet. */
const compare:{t:string;one:string;many:string}[]=[
  {t:'Price',one:'One buyer’s opinion of what the company is worth, with nothing to compare it to.',many:'You see what several buyers will pay for the same company, side by side.'},
  {t:'Terms',one:'Cash at closing, seller note and earnout are whatever that buyer proposes.',many:'Each offer shows cash at closing, seller note and earnout in the same format, so the trade-offs are clear.'},
  {t:'If the buyer walks away',one:'You start over, often months later, and the buyer knows a lot about your company.',many:'Other buyers who have already signed a confidentiality agreement are still there.'},
  {t:'Negotiating',one:'The buyer knows they are the only one at the table.',many:'Every buyer knows there is a date and that others are looking.'},
  {t:'Privacy',one:'Often a handshake, with nothing in writing about what the buyer does with what they learn.',many:'Every buyer signs a confidentiality agreement and is approved before seeing your name.'},
  {t:'Time',one:'Can feel quicker at the start.',many:'Collecting offers takes a few extra weeks. You agree the date with your advisor.'},
];
export function Steps({long=false}:{long?:boolean}){
  return <div className="ks-acc">{steps.map((s,i)=><details key={s.t} open={long||i===0}><summary><span className="ks-acc-n">{i+1}</span><span className="ks-acc-t">{s.t}</span><span className="ks-acc-time">{s.time}</span></summary>
    <div className="ks-acc-body"><p><b>You</b>{s.you}</p><p><b>Kalling</b>{s.we}</p>{long&&<p className="ks-acc-lasts"><b>Time</b>{s.lasts}</p>}</div></details>)}</div>;
}
export function Faq(){return <div className="ks-acc ks-acc-faq">{faqs.map(([q,a])=><details key={q}><summary><span className="ks-acc-t">{q}</span></summary><div className="ks-acc-body">{(Array.isArray(a)?a:[a]).map(t=><p key={t}>{t}</p>)}</div></details>)}</div>;}

// The home page's first screen comes in two versions while Karan chooses (?hero=b before the # shows the second).
const heroStyle:'a'|'b'=typeof location!=='undefined'&&new URLSearchParams(location.search).get('hero')==='b'?'b':'a';

export function HomePage(){
  const {store}=useSession();const recent=useAsync(()=>store.listings(),[store]);
  const live=(recent.data||[]).filter(l=>l.status!=='Sold');
  // The floating "free valuation" pill appears once the hero's own button has scrolled away (the Sana pattern).
  // It hides again once the closing call or the footer comes into view, so it never covers the disclaimer.
  const heroCta=useRef<HTMLDivElement>(null),end=useRef<HTMLElement>(null);const [pastHero,setPastHero]=useState(false),[atEnd,setAtEnd]=useState(false);const pill=pastHero&&!atEnd;
  useEffect(()=>{let frame=0;const check=()=>{frame=0;const a=heroCta.current,z=end.current;if(!a||!z)return;setPastHero(a.getBoundingClientRect().bottom<0);setAtEnd(z.getBoundingClientRect().top<innerHeight);};
    const onScroll=()=>{if(!frame)frame=requestAnimationFrame(check);};check();addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',onScroll);
    return()=>{removeEventListener('scroll',onScroll);removeEventListener('resize',onScroll);if(frame)cancelAnimationFrame(frame);};},[]);
  // Three tiers (Dec 23, after OffDeal and Zamp): who we are in one small line, a short declarative headline,
  // and one quiet promise. The old lede's facts live on in the facts strip and the mission section.
  // Gentle parallax on the page's full-bleed photograph (PR 5 of 5): wide screens only, transform
  // only, and never for reduced motion (the hook handles all three).
  const promise=useParallax<HTMLElement>('.kh-promise-photo');
  const eyebrow=<p className="kh-label kh-eyebrow">The private marketplace for HVAC companies in NJ and NY</p>;
  const headline=<h1 className="ks-display kh-title">Sell or buy an HVAC company
    <span className="kf-sr"> securely, privately, swiftly.</span>
    <span className="kh-rotor" aria-hidden="true"><span className="kh-rotor-reel"><span>securely.</span><span>privately.</span><span>swiftly.</span><span>securely.</span></span></span></h1>;
  const lede=<p className="kh-lede">Agents do the grunt work. A person answers the phone. Nothing moves without your yes - and you pay only if it sells.</p>;
  // The hero's working tool: the valuation, started right here. The valuation page asks for the company name
  // later, with the review, and has no prefill for it - so the field is a soft start (optional, never required)
  // and the button simply opens the valuation. Carrying the name over is a follow-up, not built here.
  const doors=<div className="kh-actions kh-hero-tool" ref={heroCta}>
    <form className="kh-hero-form" onSubmit={e=>{e.preventDefault();go('/value');}}>
      <label className="kf-sr" htmlFor="kh-company">Company name - optional</label>
      <input id="kh-company" name="company" type="text" placeholder="Your company name - optional" autoComplete="organization"/>
      <button type="submit" className="ks-btn ks-btn-primary">Value my company<Arrow/></button>
    </form>
    <p className="kh-buyline">Looking to buy? <a className="ks-link" href={href('/listings')}>Browse the marketplace</a></p>
    <p className="kh-trustrow" aria-label="How Kalling works"><span>Built for NJ and NY</span><span>{DEFAULT_SUCCESS_FEE_PCT}% only at closing</span><span>Models stay local</span></p>
  </div>;
  const facts=<ul className="kh-facts" aria-label="What Kalling is">
    <li><AirVent size={16} aria-hidden="true"/><span>Heating, cooling and refrigeration only</span></li><li><MapPin size={16} aria-hidden="true"/><span>New Jersey and New York</span></li><li><ShieldCheck size={16} aria-hidden="true"/><span>Every buyer checked</span></li><li><Lock size={16} aria-hidden="true"/><span>Your name kept private</span></li>
  </ul>;
  return <div className={'kh kh-is-'+heroStyle}>
    {/* 1. The first screen. Two versions for Karan to compare (Nov 30), picked with ?hero=b before the #:
        a: Mollie's: the headline on the left with its last line turning over, the buttons on the right, the photo below.
        b: Revolut's: the photo behind the headline, with the sale's notes beside it. */}
    {heroStyle==='a'?<>
    <section className="kh-hero kh-hero-a">
      {/* A very subtle aurora wash drifting behind the sapphire panel (PR 5 of 5). Decoration only:
          it sits behind everything, takes no pointer events, and stands still for reduced motion. */}
      <div className="kh-hero-wash" aria-hidden="true"/>
      {eyebrow}{headline}{lede}{doors}
      {facts}
    </section>
    <HeroScrub/>
    </>:<section className="kh-hero kh-hero-b">
      <Pic p={photos.rooftop} className="kh-hero-photo" sizes="100vw" eager/>
      <div className="kh-hero-in">
        <div className="kh-hero-copy">
          {eyebrow}{headline}{lede}{doors}
        </div>
        <div className="kh-hero-glass"><span className="kf-tag kb-tag">Sample</span><SaleNotes className="kh-hero-notes"/><p className="kf-sr">A heating and cooling crew at work on a rooftop. Sample updates from a sale: {saleNotesText()}.</p></div>
      </div>
      {facts}
    </section>}

    {/* 2. Why Kalling: the mission said once, then what we do, what we do better and why us */}
    <section className="kh-wrap kh-sec" aria-labelledby="kh-mission">
      <div className="kh-mission">
        <div className="kh-mission-statement"><Orbits className="kh-mission-orbits"/><h2 id="kh-mission">We make buying and selling a business as frictionless as possible.</h2></div>
        <ul className="kh-mission-cols">
          <li><Handshake size={24} aria-hidden="true"/><h3>What we do</h3><p>We sell heating, cooling and refrigeration companies in New Jersey and New York, from the first estimate to the day the keys change hands.</p></li>
          <li><Sparkles size={24} aria-hidden="true"/><h3>What we do better</h3><p>AI does the hours of paperwork, so your advisor spends their time on you. Every figure shows its source, and every buyer is checked before they learn your name.</p></li>
          <li><BadgeCheck size={24} aria-hidden="true"/><h3>Why us</h3><p>One trade, two states and one named advisor. Every fee in writing before you sign, and nothing sent without your approval.</p></li>
        </ul>
      </div>
    </section>

    {/* 3. A sale, moving: the sample company, its advisor and Kalling's AI, and what each stage produces (after OffDeal) */}
    <section className="kh-wrap kh-sec kh-widewrap" aria-labelledby="kh-meet">
      <div className="kh-center-head"><h2 id="kh-meet">One place for the whole sale</h2><p>A sample sale, start to finish. Your advisor and Kalling’s AI do the work. You decide at every step.</p></div>
      <SaleFlow/>
      <div className="kh-center-foot">
        {/* One primary action per audience on this page (Dec 23): the hero's valuation button for owners. These stay quiet. */}
        <div className="kh-actions"><a className="ks-btn" href={href('/sample')}>Open the sample portal<Arrow/></a><a className="ks-btn" href={href('/sell')}>How selling works</a></div></div>
    </section>

    {/* 4. AI does the grunt work: rotating feature cards, each with a piece of the product */}
    <section className="kh-sec" aria-labelledby="kh-ai">
      <div className="kh-wrap kh-center-head"><h2 id="kh-ai">AI does the grunt work. People decide.</h2><p>Kalling’s AI reads your records and drafts the paperwork a sale needs, and fixed rules match buyers and search documents. A person approves what anyone sees.</p></div>
      <FeatureCarousel id="kh-ai-cards" label="What Kalling does for a sale" cards={[
        {tone:'wheat',title:'Earnings, recast',text:'AI reads your statements and suggests add-backs, each pointing to the file and page it came from. Your advisor accepts, edits or skips each one.',art:<>
          <span className="kh-card-tag">Sample</span><p className="kh-mini-label">Proposed add-backs</p>
          <p className="kh-mini-row"><span>Owner’s salary and benefits<small>Tax return 2025, page 2</small></span><b>+$85,000</b></p>
          <p className="kh-mini-row"><span>One-time roof repair<small>Profit and loss 2025, page 4</small></span><b>+$22,000</b></p>
          <p className="kh-mini-note"><Check size={14} aria-hidden="true"/>Reviewed by your advisor</p></>},
        {tone:'powder',title:'The memorandum, drafted',text:'Drafted from your answers and records. Each statement needs a source or your confirmation, and you and your advisor approve it before buyers read it.',art:<>
          <span className="kh-card-tag">Sample</span><div className="kh-mini-doc"><b>The business</b><i/><i/><i className="short"/><b>Customers</b><i/><i className="short"/></div>
          <p className="kh-mini-row"><span>Each statement sourced or confirmed</span><b>Approved</b></p></>},
        {tone:'violet',title:'A privacy check',text:'Your listing and memorandum are checked for details that could identify you before they go out. Your own files are shared only once you approve them.',art:<>
          <span className="kh-card-tag">Sample</span><p className="kh-mini-label">Before a listing goes live</p>
          <p className="kh-mini-row"><span>Town name in paragraph 3</span><b className="due">Fix first</b></p>
          <p className="kh-mini-row"><span>Customer name in table 2</span><b>Removed</b></p>
          <p className="kh-mini-note"><Lock size={14} aria-hidden="true"/>Your name stays private</p></>},
        {tone:'blue',title:'Buyers who fit',text:'Buyers in the directory are scored by fixed rules on area, price, cash to close, buyer type and trade experience, with the reason in plain words.',art:<>
          <span className="kh-card-tag">Sample</span><p className="kh-mini-label">Best fit for Russo Heating &amp; Air</p>
          <p className="kh-mini-row"><span>Buyer 1, owner-operator<small>Buys in Central Jersey</small></span><b>Strong fit</b></p>
          <p className="kh-mini-row"><span>Buyer 4, HVAC company<small>Can pay the asking price</small></span><b>Good fit</b></p></>},
        {tone:'wheat',title:'Answers with the page',text:'Approved buyers search the documents and get the exact passage and the page it came from.',art:<>
          <span className="kh-card-tag">Sample</span><p className="kh-mini-ask">How much revenue is maintenance?</p>
          <p className="kh-mini-quote">“Maintenance agreements were 38% of 2025 revenue.”<small>Annual summary 2025, page 4</small></p></>},
        {tone:'powder',title:'Private by design',text:'Drafting runs on Kalling’s own computer. Nothing you upload goes to an outside AI company.',art:<>
          <span className="kh-card-tag">Sample</span><p className="kh-mini-big"><Lock size={30} aria-hidden="true"/></p>
          <p className="kh-mini-row"><span>Runs on Kalling’s own computer</span><b>On</b></p>
          <p className="kh-mini-row"><span>Outside AI services</span><b className="due">None</b></p></>},
      ]}/>
    </section>

    {/* 5. The promise, said once and large: a rule of the firm, not a testimonial */}
    <section className="kh-wrap kh-sec kh-widewrap">
      <figure className="kh-promise kh-promise-right" ref={promise}>
        <Pic p={photos.van} className="kh-promise-photo" sizes="(max-width:1360px) 100vw, 1360px"/>
        <div className="kh-promise-body">
          <blockquote><p>Buyers learn your company’s name only after they sign a confidentiality agreement and an advisor approves them.</p></blockquote>
          <figcaption>How every Kalling sale works</figcaption>
          <a className="ks-btn kh-btn-light" href={href('/sell')}>How we keep it private<Arrow/></a>
        </div>
      </figure>
    </section>

    {/* 6. The estimate itself, live, on wheat */}
    <section className="kh-wrap kh-sec">
      <div className="kh-value">
        <div className="kh-value-text"><h2>What is your company worth?</h2><p>Move the sliders and the range updates as you go. Nobody sees your numbers unless you ask for a review.</p></div>
        <div className="kh-value-card"><QuickEstimate/></div>
      </div>
    </section>

    {/* 7. Two ways to sell, the page's one dark band: scattered buyers on your own, offers side by side with Kalling */}
    <section className="kh-band" aria-labelledby="kh-ways"><div className="kh-wrap kh-widewrap">
      <div className="kh-center-head"><h2 id="kh-ways">Two ways to sell</h2><p>Most owners sell once. Here is what a checked, private process changes.</p></div>
      <TwoWays/>
    </div></section>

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
          <p>Create a profile with your region and budget. Sign a listing’s confidentiality agreement online and an advisor reviews your request, usually within one business day.</p>
          <div className="kh-actions"><a className="ks-btn" href={href('/account?next=profile')}>Create a buyer profile<Arrow/></a><a className="ks-btn" href={href('/buy')}>How buying works</a></div>
        </div>
        <BuyerChecks/>
      </div>
    </section>

    <section className="kh-wrap kh-sec kh-two"><div className="kh-two-side"><h2>Questions owners ask</h2><p>Anything else, ask us on the first call. It is free and confidential.</p></div><div><Faq/></div></section>

    {/* 10. The closing call, on the equipment that makes these companies worth buying */}
    <section className="kh-wrap kh-sec kh-endwrap" ref={end}>
      <EndCall title="Here to help you find your Kalling." text="Selling the company you built, or buying your next one. Start with a free estimate in about two minutes. Nobody sees your numbers unless you ask."/>
    </section>

    <div className={'kh-pill'+(pill?' on':'')} aria-hidden={!pill}><span className="kh-pill-text">Free valuation in about two minutes</span><a href={href('/value')} tabIndex={pill?0:-1}><span className="kh-pill-long">Start</span><span className="kh-pill-short">Free valuation</span><span className="kh-pill-tiny">Valuation</span></a></div>
  </div>;
}

/** The owner portal on a phone, rising from a powder-blue stage, with status chips either side (home and selling guide). */
function OwnerStage(){
  return <>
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
  </>;
}


export function SellPage(){
  // The selling guide shares the home page's language: the portal stage, sticky headings beside their content,
  // the confidentiality rule on midnight violet, and the closing call over the condensers.
  return <div className="kh kp2">
    {/* Three tiers (Dec 24, the home page's pattern): who this is for in one small line, the headline the
        built pages and tests already know, and one quiet promise. The old lede's "what to prepare" lives on
        in the "What to gather" section below. One primary action on the page: the valuation. */}
    <section className="kh-hero kh-hero-sub">
      <p className="kh-label kh-eyebrow">Selling an HVAC business, New Jersey and New York</p>
      <h1 className="ks-display kh-title kh-title-sub">Selling your HVAC company</h1>
      <p className="kh-lede">What happens at each step, and how your name stays private until you choose a buyer. The valuation is free, and you pay only if it sells.</p>
      <div className="kh-actions"><a className="ks-btn ks-btn-primary" href={href('/value')}>Start with a valuation<Arrow/></a></div>
      <p className="kh-buyline"><a className="ks-link" href={href('/listings')}>See how listings look</a></p>
    </section>
    <section className="kh-wrap kh-sec kh-widewrap" aria-label="The owner portal"><OwnerStage/>
      <div className="kh-center-foot"><p>Once you sign, everything about your sale lives in one private portal: interested buyers, the records still needed and why, and your next step.</p></div></section>
    <section className="kh-wrap kh-sec kh-two"><div className="kh-two-side"><h2>Five steps</h2><p>A typical plan. Your timing depends on how quickly your records come together and how the buyer pays. You decide at every step.</p><p>The times are what the process is designed for, not averages from past sales.</p></div><div><Steps long/></div></section>
    {/* The trust block (Dec 24): the product's trust mechanisms as plain sentences, each true of the product
        today. Sits by the steps so an owner reads how the sale runs and then how their files are treated. */}
    <section className="kh-wrap kh-sec" aria-labelledby="kp-trust-h"><div className="kp-trust">
      <div className="kp-trust-head"><h2 id="kp-trust-h">How we treat your files</h2><p>Four rules, built into the product.</p></div>
      <ul className="kp-trust-list">
        <li><ShieldCheck size={20} aria-hidden="true"/><p>The models that read your files run on Kalling’s own machines. Your numbers never train anyone’s AI.</p></li>
        <li><Lock size={20} aria-hidden="true"/><p>Your files stay in the portal. Never email, never shared drives.</p></li>
        <li><FileSearch size={20} aria-hidden="true"/><p>Every figure a buyer sees traces to a page you approved.</p></li>
        <li><UserCheck size={20} aria-hidden="true"/><p>Nothing goes to anyone without your yes.</p></li>
      </ul></div></section>
    <section className="kh-wrap kh-sec kh-two" aria-labelledby="kp-compete"><div className="kh-two-side"><h2 id="kp-compete">The first buyer who calls, or several at once</h2><p>Many owners sell to whoever asks first. Here is what changes when checked buyers make offers by the same date.</p></div>
      <div className="kp-compare">{compare.map(c=><div key={c.t} className="kp-compare-row"><h3>{c.t}</h3><dl>
        <div><dt>One buyer who calls</dt><dd>{c.one}</dd></div><div className="kp-several"><dt>Several buyers, one date</dt><dd>{c.many}</dd></div></dl></div>)}
        <p className="kp-compare-note">Sometimes one buyer is the right answer, for example a key employee you want to hand the business to. Running a competitive process is your choice, and you can change your mind at any step.</p></div></section>
    <section className="kh-wrap kh-sec kh-two"><div className="kh-two-side"><h2>What to gather</h2><p>You don’t need all of it on day one. Your owner portal asks for each item, explains why, and saves as you go.</p><p><a className="ks-link" href={href('/guide')}>Read the guide to selling in New Jersey and New York</a>, with licenses, state tax filings and financing.</p></div>
      <ul className="kh-bento-tiles kh-gather" aria-label="Records buyers ask for">
        {['Three years of profit and loss statements and business tax returns','This year’s statements to date','Maintenance agreements, with renewal dates','Your ten largest customers by revenue (names can be hidden)','Licenses, EPA certifications and insurance certificates','Vehicles and major equipment, owned or leased','Your lease, or deed if you own the building','A team list with roles and tenure, no Social Security numbers'].map(t=><li key={t}><FileCheck size={16} strokeWidth={2} aria-hidden="true"/><b>{t}</b></li>)}
      </ul></section>
    <section className="kh-wrap kh-sec kh-widewrap"><div className="kh-violet">
      {/* One person on a busy street, reading his phone: everyone around him, and nobody knows */}
      <div className="kh-violet-head"><Lock size={22} aria-hidden="true"/><h2>Confidential from the first call</h2>
        <Pic p={photos.street} className="kh-violet-photo" sizes="(max-width:1060px) 92vw, 460px"/></div>
      <ul className="kh-violet-list">
        <li>Listings describe the region and the kind of work, never your name, town or website. Every listing is checked for identifying details before it goes live.</li>
        <li>Buyers create a profile, sign a confidentiality agreement for your listing, and wait for an advisor’s approval.</li>
        <li>Only approved buyers see your name and documents. You see each buyer’s type and progress in your portal.</li>
        <li>Buyers agree not to contact your staff, customers or suppliers except through Kalling.</li>
      </ul></div></section>
    <section className="kh-wrap kh-sec kh-two"><div className="kh-two-side"><h2>Common questions</h2><p>Anything else, ask us on the first call. It is free and confidential.</p></div><div><Faq/></div></section>
    {/* Where we work: one page per area, naming its counties, so owners can start from their own place. */}
    <section className="kh-wrap kh-sec" aria-labelledby="kh-areas-h"><div className="kb2-head"><h2 id="kh-areas-h">Where we work</h2></div>
      <ul className="kh-areas">{regionPages.map(r=><li key={r.slug}><a className="ks-link" href={href('/sell/'+r.slug)}>Selling in {r.region}</a></li>)}</ul></section>
    {/* The closing call looks past the sale: a quiet horizon */}
    <section className="kh-wrap kh-sec kh-endwrap"><EndCall photo={photos.horizon}/></section>
  </div>;
}
