// Maximize your valuation (owners) and Plans (buyers), from the aurora canvas Karan approved Dec 29
// (the Valuation and Pricing boards). No prices anywhere: every tier's action is an email to a person,
// and the words say what happens next. Every visual is a fictional mock drawn in code.
import {QuickEstimate} from './Valuation';
import {href,Arrow} from './BrokerSite';
import {photos} from './photos';
import {Pic} from './Stages';
import {PageHeader,ScrollOpen} from './PageHeader';
import {ExitEngineCorner} from './CornerTools';
import {DEFAULT_SUCCESS_FEE_PCT} from '../../lib/engagement';
import './maximize.css';

const CONTACT='mailto:hello@kalling.co';
const Check=()=><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 5.2 4 7.7 8.5 2.6" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round"/></svg>;
const Chip=({children}:{children:string})=><span className="km-chip"><i aria-hidden="true"><Check/></i>{children}</span>;

/** Scrolls to the plans, honouring reduced motion (scroll choreography itself is a later PR). */
const goPlans=()=>document.getElementById('km-plans')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});

/** A Ramp-style recommendations card: purely visual and fictional. Choosing an action goes to the plans. */
function Recommendations(){
  const rows:[string,string][]=[
    ['Put your maintenance plan on your website','Recurring revenue is the first thing a buyer prices.'],
    ['Post your last three jobs','Steady, real work - drafted for your approval.'],
    ['Tighten your search listings','Show up where customers and buyers look, including AI answers.'],
  ];
  return <section className="ks-wrap km-reco-band" aria-labelledby="km-reco-h">
    <div className="km-reco">
      <h2 id="km-reco-h">See recommendations for your company.</h2>
      <div className="km-reco-card">
        <p className="km-reco-head"><b>Recommended first steps</b><span>a fictional example</span></p>
        {rows.map(([t,d])=><button key={t} type="button" className="km-reco-row" onClick={goPlans}>
          <span className="km-reco-ic" aria-hidden="true"><Check/></span>
          <span className="km-reco-tx"><b>{t}</b><small>{d}</small></span>
          <svg className="km-reco-go" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.6"/></svg>
        </button>)}
      </div>
      <p className="km-fine">Real recommendations come from a conversation with you, not from your data.</p>
    </div>
  </section>;
}

function Tier({kind,eyebrow,name,sub,rows,fine,primary=false,light=false}:{kind:string;eyebrow:string;name:string;sub:string;rows:string[];fine:string;primary?:boolean;light?:boolean}){
  return <article className={'km-tier '+kind}>
    <p className="km-overline">{eyebrow}</p><h3>{name}</h3><p className="km-tier-sub">{sub}</p>
    <ul>{rows.map(r=><li key={r}>{r}</li>)}</ul>
    <a className={'ks-btn'+(primary?' ks-btn-primary':'')+(light?' ks-btn-light':'')} href={CONTACT}>Get in touch</a>
    <p className="km-fine">{fine}</p>
  </article>;
}

export function MaximizePage(){
  return <div className="km">
    {/* The shared subpage header; the contact door lives on every plan below, so the header keeps one button. */}
    <PageHeader className="km-head" overline="For owners" title="Raise what it’s worth before you sell"
      lede="Agents raise the number buyers pay for - recurring revenue, visibility and clean operations - and you approve every step."
      action={<button type="button" className="ks-btn ks-btn-primary" onClick={goPlans}>See the plans<Arrow/></button>}/>

    <div className="ks-wrap"><ScrollOpen to={24}><figure className="km-media">
      <Pic p={photos.van} className="km-media-photo" sizes="(max-width:1360px) 100vw, 1320px" eager/>
      <figcaption className="km-chips" aria-label="Sample updates from a fictional company on a plan">
        <Chip>Website live - wins the neighborhood</Chip>
        <Chip>New maintenance agreements this quarter</Chip>
      </figcaption>
      <span className="km-tag">Sample</span>
    </figure></ScrollOpen></div>

    <section className="ks-wrap km-features" aria-label="What the plans include">
      <div className="km-feature">
        <div className="km-feature-copy">
          <p className="km-overline">Autonomous social media</p>
          <h2>Your work, posted without you</h2>
          <p>The agent drafts a month of posts from your real jobs and photos. You approve the batch in five minutes, and it publishes on schedule.</p>
        </div>
        <div className="km-visual km-posts" aria-hidden="true">
          <div className="km-posts-head"><b>This month’s posts</b><span>drafted by the agent - you approve</span></div>
          <ul>
            <li><i className="km-dot km-dot-sapphire"/>Tue - Before and after: a furnace swap on Maple Street</li>
            <li><i className="km-dot km-dot-jade"/>Thu - Meet the crew: fourteen years of service calls</li>
            <li><i className="km-dot km-dot-coral"/>Sat - Why a maintenance plan saves you money</li>
            <li><i className="km-dot km-dot-meadow"/>Mon - Customer story: the church on Route 9</li>
          </ul>
        </div>
      </div>

      <div className="km-feature km-feature-rev">
        <div className="km-feature-copy">
          <p className="km-overline">Streamlined by agents</p>
          <h2>The office runs itself</h2>
          <p>Operations, finance and outreach agents clear the admin that eats your evenings. Every action lands as a draft a person approves.</p>
        </div>
        <div className="km-visual km-ops" aria-hidden="true">
          <Chip>Operations - dispatch notes filed, schedules tightened</Chip>
          <Chip>Finance - invoices chased, books kept clean</Chip>
          <Chip>Outreach - quote follow-ups drafted for your yes</Chip>
        </div>
      </div>

      <div className="km-feature">
        <div className="km-feature-copy">
          <p className="km-overline">AEO and SEO optimization</p>
          <h2>Found where buyers search</h2>
          <p>Show up where customers and buyers look, including AI answers. More calls now, and a stronger story when you sell.</p>
        </div>
        <div className="km-visual km-search" aria-hidden="true">
          <div className="km-search-q">heating repair near me</div>
          <div className="km-search-ai"><b>AI answer</b>A well-reviewed local option with same-week service and maintenance plans…</div>
          <div className="km-search-top"><b>Your company - first where it matters</b><small>Well reviewed - open now - serves the whole county</small></div>
          <div className="km-search-row">The franchise two towns over</div>
          <div className="km-search-row">A directory page from 2019</div>
        </div>
      </div>

      <div className="km-feature km-feature-rev">
        <div className="km-feature-copy">
          <p className="km-overline">Branding refresher</p>
          <h2>Look like the company you are</h2>
          <p>Name, logo, trucks, uniforms and proposal templates, tightened into one look a buyer recognizes as a real business.</p>
        </div>
        <div className="km-visual km-visual-photo">
          <Pic p={photos.whiteboard} className="km-photo" sizes="(max-width:960px) 100vw, 720px"/>
        </div>
      </div>

      <div className="km-feature">
        <div className="km-feature-copy">
          <p className="km-overline">Website design</p>
          <h2>A website that wins the neighborhood</h2>
          <p>Fast, plain-worded and built to book visits. The site pays for itself in calls before it ever impresses a buyer.</p>
        </div>
        <div className="km-visual km-site" aria-hidden="true">
          <div className="km-site-bar"><i/><i/><i/><span>Your new website</span></div>
          <div className="km-site-body">
            <p className="km-overline">Heating and cooling</p>
            <b>Done right, same week.</b>
            <small>Maintenance plans, honest quotes, a crew your neighbors already trust.</small>
            <span className="km-site-btn">Book a visit</span>
          </div>
        </div>
      </div>
    </section>

    <Recommendations/>

    <section className="ks-wrap" aria-labelledby="km-worth">
      <div className="km-meadow">
        <div className="km-meadow-copy">
          <h2 id="km-worth">What is your company worth?</h2>
          <p>Move the sliders and the range updates as you go. Nobody sees your numbers unless you ask for a review.</p>
        </div>
        <div className="km-quick"><QuickEstimate/></div>
      </div>
    </section>

    <section className="ks-wrap km-tiers" id="km-plans" aria-labelledby="km-tiers-h">
      <h2 id="km-tiers-h">Pick your pace.</h2>
      <div className="km-tier-grid">
        <Tier kind="km-tier-solo" eyebrow="A la carte" name="Individual" sub="One thing, done well."
          rows={['Website design','Branding refresher','Search tune-up']}
          fine="Pick one. We scope it with you and agree the price before any work starts."/>
        <Tier kind="km-tier-pro" eyebrow="Most popular" name="Pro" sub="The monthly plan - everything working at once." primary
          rows={['Autonomous social media','Operations, finance and outreach agents','AEO and SEO optimization','Website and branding kept fresh']}
          fine="Cancel any time. The price is agreed before you start."/>
        <Tier kind="km-tier-ultra" eyebrow="Everything, plus a person" name="Ultra" sub="All of Pro, carried further." light
          rows={['Everything in Pro','A dedicated advisor','Quarterly valuation reviews','First in the build queue']}
          fine="Priced to your company."/>
      </div>
      <p className="km-next">Get in touch, and a person replies with what fits your company, what it costs and when it can start. Nothing begins until you say yes.</p>
    </section>
    {/* This page's corner tool (Karan's Dec 28 IA): the scripted Exit Engine concierge. */}
    <ExitEngineCorner/>
  </div>;
}

export function PlansPage(){
  return <div className="kpl">
    <PageHeader overline="For buyers" title="Free to look. Plus to go deep."
      lede="Teaser listings are open to everyone. Plus unlocks the whole marketplace and the right to request information on a listing."
      action={<a className="ks-btn ks-btn-primary" href={CONTACT}>Get in touch</a>}/>

    <div className="ks-wrap kpl-grid">
      <article className="kpl-card">
        <p className="km-overline">Free</p>
        <p className="kpl-price"><strong>$0</strong><span>forever</span></p>
        <p className="kpl-sub">Watch the market. Know your box.</p>
        <ul>
          <li>Browse teaser listings</li>
          <li>Email alerts for new fits</li>
          <li>Save your box - what you’re looking for</li>
        </ul>
        <div className="kpl-foot">
          <a className="ks-btn" href={CONTACT}>Get in touch</a>
          <p className="km-fine">Or just start now: <a className="ks-link" href={href('/listings')}>browse the teaser listings</a>.</p>
        </div>
      </article>
      <article className="kpl-card kpl-card-plus">
        <span className="kpl-pop">Most popular</span>
        <p className="km-overline">Plus</p>
        <p className="kpl-price"><strong>Plus</strong></p>
        <p className="kpl-sub">The whole marketplace, and the right to ask.</p>
        <ul>
          <li>Everything in Free</li>
          <li>The whole marketplace</li>
          <li>Request information on any listing</li>
          <li>Offers side by side</li>
        </ul>
        <div className="kpl-foot">
          <a className="ks-btn ks-btn-primary" href={CONTACT}>Get in touch</a>
          <p className="km-fine">Plus pricing is being set. Email us and a person replies with the price and sets you up - there’s nothing to install.</p>
        </div>
      </article>
    </div>

    <section className="ks-wrap kpl-how" aria-labelledby="kpl-how-h">
      <p className="km-overline" id="kpl-how-h">How requesting works</p>
      <ol>
        <li><b>Request information on a listing.</b><span>The owner says yes or no.</span></li>
        <li><b>Records arrive in your data room.</b><span>Every figure traces to a document and a page.</span></li>
        <li><b>Offers are compared by take-home.</b><span>Not by the headline number.</span></li>
      </ol>
    </section>

    <section className="ks-wrap"><div className="kpl-sell">
      <h2>Selling? One fee. <span className="kpl-fee">{DEFAULT_SUCCESS_FEE_PCT}%</span> at closing.</h2>
      <p>No retainers, no lock-in, no surprises.</p>
      <a className="ks-btn ks-btn-light" href={href('/value')}>See what yours is worth<Arrow/></a>
    </div></section>
  </div>;
}
