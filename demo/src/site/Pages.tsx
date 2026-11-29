import {href,useAsync,useSession,Arrow} from './BrokerSite';
import {QuickEstimate} from './Valuation';
import {Nameplate} from './Market';
import {useEffect,useRef,useState} from 'react';
import {FileCheck,Handshake,TrendingUp,Users} from 'lucide-react';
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
  useEffect(()=>{let frame=0;const check=()=>{frame=0;const a=heroCta.current,z=end.current;if(!a||!z)return;setPastHero(a.getBoundingClientRect().bottom<0);setAtEnd(z.getBoundingClientRect().top<innerHeight);};
    const onScroll=()=>{if(!frame)frame=requestAnimationFrame(check);};check();addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',onScroll);
    return()=>{removeEventListener('scroll',onScroll);removeEventListener('resize',onScroll);if(frame)cancelAnimationFrame(frame);};},[]);
  return <div className="kh">
    <section className="kh-hero">
      <p className="kh-label">Heating, cooling and refrigeration companies in New Jersey and New York</p>
      <h1 className="ks-display kh-title">Sell your HVAC company.<br/>Or buy one.</h1>
      <p className="kh-lede">Owners sell confidentially, and we check every buyer before they learn a company’s name. You pay only if it sells.</p>
      <div className="kh-actions" ref={heroCta}><a className="ks-btn ks-btn-primary" href={href('/value')}>Value my company<Arrow/></a><a className="ks-btn" href={href('/listings')}>Browse companies for sale</a></div>
    </section>

    <section className="kh-wrap kh-features" aria-label="How Kalling works">
      {([[TrendingUp,'Value','A free estimate in about two minutes'],[FileCheck,'Prepare','Your records, checked before buyers ask'],[Users,'Meet','Vetted buyers, your name kept private'],[Handshake,'Close','Offers compared, then handed over well']] as const).map(([Icon,t,d])=>
        <div key={t} className="kh-feature"><Icon size={22} strokeWidth={1.5} aria-hidden="true"/><b>{t}</b><span>{d}</span></div>)}
    </section>

    <section className="kh-wrap kh-sec">
      <div className="kh-head"><p className="kh-label">The owner portal</p><h2>See where your sale stands.<br/><span>Any time, on your phone.</span></h2></div>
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
      <p className="kh-under">Every seller gets a private owner portal: which buyers are interested and how far along they are, which documents are still needed and why, and what happens next. <a href={href('/sell')}>What sellers see</a></p>
    </section>

    <section className="kh-wrap kh-sec">
      <div className="kh-panel kh-value">
        <div><p className="kh-label">Free and confidential</p><h2>What is your company worth?</h2><p className="kh-muted">Move the sliders and the range updates as you go. Nobody sees your numbers unless you ask for a review.</p></div>
        <div className="kh-value-card"><QuickEstimate/></div>
      </div>
    </section>

    <section className="kh-wrap kh-sec">
      <div className="kh-head"><p className="kh-label">Our HVAC valuation model</p><h2>What buyers pay for</h2></div>
      <div className="ks-drivers kh-drivers">{drivers.map(([t,n,dir,w])=><article key={t}><p className={'ks-big '+dir}><span aria-hidden="true">{dir==='up'?'↑':'↓'}</span>{n}</p><h3>{t}</h3><p>{w}</p></article>)}</div>
      <p className="kh-under">How each factor changes the earnings multiple. HVAC buyers ask about these first.</p>
    </section>

    <section className="kh-wrap kh-sec kh-narrow">
      <div className="kh-head"><p className="kh-label">Six to nine months, first call to handover</p><h2>How a sale works</h2></div>
      <Steps/>
      <p className="kh-center"><a className="ks-btn" href={href('/sell')}>Read the selling guide<Arrow/></a></p>
    </section>

    <section className="kh-wrap kh-sec">
      <div className="kh-head"><p className="kh-label">Every listing is anonymous</p><h2>For sale now</h2></div>
      {recent.error&&<p className="ks-error">{recent.error}</p>}
      <div className="ks-plates">{live.slice(0,3).map(l=><Nameplate key={l.id} l={l}/>)}</div>
      <p className="kh-center"><a className="ks-btn" href={href('/listings')}>All listings<Arrow/></a></p>
    </section>

    <section className="kh-wrap kh-sec">
      <div className="kh-panel kh-deep">
        <p className="kh-label">For buyers</p><h2>Buying an HVAC company?</h2>
        <p>Create a free profile with your region and budget. Sign a listing’s confidentiality agreement online and an advisor reviews your request, usually within one business day.</p>
        <div className="kh-actions"><a className="ks-btn kh-btn-light" href={href('/account?next=profile')}>Create a buyer profile<Arrow/></a><a className="ks-btn kh-btn-ghost" href={href('/buy')}>How buying works</a></div>
      </div>
    </section>

    <section className="kh-wrap kh-sec">
      <div className="kh-head"><p className="kh-label">Different from a typical broker</p><h2>The same sale, done better</h2></div>
      <table className="kh-table">
        <thead><tr><th scope="col"><span className="kh-sr">Topic</span></th><th scope="col">A typical broker</th><th scope="col">Kalling</th></tr></thead>
        <tbody>{([['Who we sell','Any business','HVAC and refrigeration companies in NJ and NY'],['First valuation','A meeting, then a report weeks later','An instant estimate with every adjustment shown, then an advisor review'],['Knowing what’s happening','Phone calls and email threads','A live owner portal: buyers, documents and next steps'],['Buyer screening','Varies','A signed confidentiality agreement, a buyer profile and an advisor’s approval before your name is revealed'],['Preparation','Done by hand','Research, document requests and drafts prepared with AI, checked by your advisor']] as const).map(([k,a,b])=><tr key={k}><th scope="row">{k}</th><td>{a}</td><td>{b}</td></tr>)}</tbody>
      </table>
    </section>

    <section className="kh-wrap kh-sec kh-narrow"><div className="kh-head"><h2>Questions owners ask</h2></div><Faq/></section>

    <section className="kh-wrap kh-final" ref={end}><p className="kh-label">Ready when you are</p><h2>See what your company is worth</h2><a className="ks-btn ks-btn-primary" href={href('/value')}>Value my company<Arrow/></a></section>

    <div className={'kh-pill'+(pill?' on':'')} aria-hidden={!pill}><span>Free valuation in about two minutes</span><a href={href('/value')} tabIndex={pill?0:-1}>Start</a></div>
  </div>;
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
