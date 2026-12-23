// Area pages (the leapfrog plan's county pages): one true, citable page per region Kalling works
// in, naming its counties, with question-shaped headings so answer engines can quote them. Every
// claim matches the product and the sale guide; no market figures, no invented counts.
import {regionPages, regionPageBySlug, listNames} from '../../lib/regionPages';
import {DEFAULT_SUCCESS_FEE_PCT} from '../../lib/engagement';
import {href, Arrow} from './BrokerSite';
import {EndCall, Pic} from './Stages';
import {photos} from './photos';
import './home.css';
import './buy.css';
import './buy3.css';

export function RegionAreaPage({slug}: {slug: string}) {
  const p = regionPageBySlug(slug);
  if (!p)
    return (
      <section className="ks-wrap ks-notfound">
        <h1>That page isn’t here.</h1>
        <p>
          <a href={href('/sell')}>See how selling works</a> or <a href={href('/value')}>see what your company is worth</a>.
        </p>
      </section>
    );
  const areas = p.region === 'New York City' ? 'the five boroughs - ' + p.counties.slice(0, -1).join(', ') + ' and ' + p.counties.at(-1) : listNames(p.counties, p.countyWord);
  return (
    <div className="kh kp2 kb2 kb3">
      <section className="kh-wrap kb3-hero kdoor-hero">
        <div className="kb3-hero-text">
          <p className="kdoor-kicker">
            <a href={href('/sell')}>Selling through Kalling</a> · {p.region}
          </p>
          <h1 className="ks-display kh-title kh-title-sub">Sell your HVAC business in {p.region}</h1>
          <p className="kb3-lede">
            Kalling is a brokerage for heating, cooling and refrigeration companies in New Jersey and New York. In {p.region}, that means owners across {areas}. Private from the first question: nobody around you hears about it, and nothing is shared without your yes.
          </p>
          <div className="kh-actions">
            <a className="ks-btn ks-btn-primary" href={href('/value')}>
              See what yours is worth
              <Arrow />
            </a>
            <a className="ks-btn" href={href('/sell')}>How selling works</a>
          </div>
        </div>
        <div className="kb3-hero-visual kdoor-photo" aria-hidden="true">
          <Pic p={photos.condensers} className="kb2-photo" sizes="(max-width:900px) 100vw, 700px" eager />
        </div>
      </section>
      <section className="kh-wrap kh-sec kdoor-verify" aria-labelledby={'kregion-q-h'}>
        <div className="kb2-head">
          <h2 id="kregion-q-h">What is your company worth?</h2>
        </div>
        <p className="kdoor-why">
          Start with the free private valuation: your own numbers, about 15 minutes, and every adjustment shown with its reason. It is never published anywhere, and nothing is saved or sent unless you ask. When you want a person to check it, an advisor reviews it against recent HVAC sales in New Jersey and New York - no fee, no obligation.
        </p>
        <div className="kb2-head">
          <h2>What is different about selling in {p.stateName}?</h2>
        </div>
        {p.state === 'NJ' ? (
          <p className="kdoor-why">
            Two state steps catch New Jersey owners by surprise. Your HVACR license has to keep covering the work after the sale, under the state board’s rules on who represents the business. And the state’s bulk sale notice (Form C-9600) has to reach the Division of Taxation in time, or the buyer can be held up by tax holds. <a className="ks-link" href={href('/guide')}>The sale guide walks both, with sources.</a>
          </p>
        ) : (
          <p className="kdoor-why">
            New York has no statewide HVAC contractor license - licensing is local, so the handover plan depends on where you work, from New York City’s rules to each county’s. And the state’s bulk sales notice (Form AU-196.10) has to reach the Department of Taxation and Finance in time, or the buyer can be held up. <a className="ks-link" href={href('/guide')}>The sale guide walks both, with sources.</a>
          </p>
        )}
        <div className="kb2-head">
          <h2>Who buys HVAC companies in {p.region}?</h2>
        </div>
        <p className="kdoor-why">
          Search funds, first-time owner-operators, expanding HVAC companies, private equity firms, family offices, and pairs buying together - each checked before any owner’s name is shared: who they are, their money, and a signed confidentiality agreement. Buyers choose the regions they watch, so when a {p.region} listing goes live, the buyers watching {p.region} get word. <a className="ks-link" href={href('/buy')}>See the six kinds of buyer.</a>
        </p>
        <div className="kb2-head">
          <h2>What does it cost?</h2>
        </div>
        <p className="kdoor-why">
          You pay only if your company sells: a success fee of {DEFAULT_SUCCESS_FEE_PCT}% of the sale, paid at closing. Your engagement letter says exactly that before anything starts. <a className="ks-link" href={href('/sell')}>How the whole sale runs.</a>
        </p>
      </section>
      <section className="kh-wrap kh-sec" aria-labelledby="kregion-others-h">
        <div className="kb2-head">
          <h2 id="kregion-others-h">Other areas we work in</h2>
        </div>
        <ul className="kb3-cards kb3-cards-4">
          {regionPages.filter(x => x.slug !== p.slug).map(x => (
            <li key={x.slug} className="kb3-card kb3-kind">
              <h3>{x.region}</h3>
              <p>{x.region === 'New York City' ? 'The five boroughs' : listNames(x.counties, x.countyWord)}.</p>
              <a className="ks-link" href={href('/sell/' + x.slug)}>Selling in {x.region}</a>
            </li>
          ))}
        </ul>
      </section>
      <section className="kh-wrap kh-sec kh-endwrap">
        <EndCall />
      </section>
    </div>
  );
}
