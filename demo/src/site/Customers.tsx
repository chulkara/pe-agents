// Customers (aurora PR 3, Karan Dec 29, from the approved Customers canvas): a quiet header, the worked
// sample as the featured story, then alternating quote cards and short stories. Everything on this page is
// fictional and says so: Kalling has no closed sales to tell yet, and no figure is invented as fact - the
// featured numbers are computed from the fictional sample by the same code the owner portal uses.
import {href,Arrow} from './BrokerSite';
import {Pic} from './Stages';
import {PageHeader,ScrollOpen} from './PageHeader';
import {photos} from './photos';
import {money} from '../../lib/hvacValuation';
import {saleReadyReport} from '../../lib/saleReady';
import {sampleSaleReady,sampleOffers as offersFor} from '../../lib/sample';
import './customers.css';

const sample=sampleSaleReady([]),report=saleReadyReport(sample),fit=sample.buyerFit!;
const offers=offersFor(report.valuation.mid);

// Short fictional stories: an outcome in plain words, never an invented figure stated as fact.
const stories=[
  {tag:'Handed down',name:'Delgado Mechanical',photo:photos.teamWhiteboard,
    text:'A second-generation heating and air company in Bergen County. Maria handed the portal to her daughter on day two, and every step read the same for both of them - plain words, one thing waiting at a time.',
    outcome:'A few minutes of reading a week, and a sale the whole family could follow.'},
  {tag:'Grew first',name:'Shore Air',photo:photos.acSign,
    text:'A maintenance-first shop at the Jersey Shore. The owner spent a year growing maintenance agreements - the thing buyers pay up for - before listing, with the valuation showing what each change was worth.',
    outcome:'Listed when the business was ready, and sold inside six months.'},
  {tag:'Chose quiet',name:'Pinelands Heating',photo:photos.towers,
    text:'Offers compared by what the owner would take home, not the headline number, made the choice plain: the quieter buyer who kept the crew and the name on the vans.',
    outcome:'Chose the buyer who kept the crew, and told the team on his own terms.'},
];
/** Exported so How Kalling works can close on the same fictional voice the Customers page uses. */
export const customerQuotes=[
  {words:'Nothing went to a buyer until I said so. That is the whole reason I picked them.',who:'Maria Delgado',firm:'Delgado Mechanical'},
  {words:'The offers sat side by side with what I would take home. That made the choice plain.',who:'Tom Weber',firm:'Pinelands Heating'},
];
const quotes=customerQuotes;

function Quote({q}:{q:typeof quotes[number]}){
  return <figure className="kcu-quote">
    <blockquote><p>“{q.words}”</p></blockquote>
    <figcaption><b>{q.who}</b><span>{q.firm} - a fictional story</span></figcaption>
  </figure>;
}

function Story({s}:{s:typeof stories[number]}){
  return <article className="kcu-story">
    <Pic p={s.photo} className="kcu-story-photo" sizes="(max-width:700px) 100vw, 640px"/>
    <div className="kcu-story-body">
      <p className="ks-overline">{s.tag} - fictional</p>
      <h2>{s.name}</h2>
      <p className="kcu-story-text">{s.text}</p>
      <p className="kcu-story-outcome">{s.outcome}</p>
    </div>
  </article>;
}

export function CustomersPage(){
  return <div className="kcu">
    <PageHeader overline="Customers" title="Owners who said yes"
      lede="Fictional sample stories showing how a sale runs on Kalling. Real stories will live here as sales close."
      action={<a className="ks-btn ks-btn-primary" href={href('/sample')}>Tap through the sample sale<Arrow/></a>}/>

    <ScrollOpen to={24} className="ks-wrap"><section className="kcu-feature" aria-label="The worked sample">
      <Pic p={photos.cafe} className="kcu-feature-photo" sizes="(max-width:900px) 100vw, 640px"/>
      <div className="kcu-feature-body">
        <p className="ks-overline">The worked sample - fictional</p>
        <h2>{sample.businessName}</h2>
        <p className="kcu-feature-text">A residential service company with {sample.inputs.agreements.toLocaleString()} maintenance agreements. {fit.total} buyers fit, {offers.length} offers side by side, a prepared close - every figure below is worked out from the sample’s own records.</p>
        <dl className="kcu-figures">
          <div><dt>Estimated value</dt><dd>{money(report.valuation.low)} to {money(report.valuation.high)}</dd></div>
          <div><dt>Buyers fit</dt><dd>{fit.total}</dd></div>
          <div><dt>Offers</dt><dd>{offers.length}</dd></div>
        </dl>
        <a className="ks-btn ks-btn-ghost" href={href('/sample')}>Tap through the sample sale<Arrow/></a>
      </div>
    </section></ScrollOpen>

    <div className="ks-wrap kcu-flow">
      <Quote q={quotes[0]}/>
      <Story s={stories[0]}/>
      <Story s={stories[1]}/>
      <Quote q={quotes[1]}/>
      <Story s={stories[2]}/>
    </div>

    <section className="ks-wrap kcu-cta-wrap">
      <div className="kcu-cta">
        <h2>Your story starts with a number.</h2>
        <p>Free, private, about two minutes. Nobody sees your numbers unless you ask for a review.</p>
        <a className="ks-btn ks-btn-primary" href={href('/value')}>See what yours is worth<Arrow/></a>
      </div>
    </section>
  </div>;
}
