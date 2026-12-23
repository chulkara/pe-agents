import {Check} from 'lucide-react';
import {buyerDoorBySlug, buyerDoors} from '../../lib/buyerDoors';
import {href, Arrow} from './BrokerSite';
import {EndCall, Pic} from './Stages';
import {photos} from './photos';
import './home.css';
import './buy.css';
import './buy3.css';

/** One page per kind of buyer (Karan, Dec 22: all six doors at once). The same listings, confidentiality agreement,
 *  review and fee behind every door; what differs is the language, what leads, and what Kalling verifies. The copy
 *  lives in lib/buyerDoors.ts so the built page files carry the same words. */
export function BuyerDoorPage({slug}: {slug: string}) {
  const d = buyerDoorBySlug(slug);
  if (!d)
    return (
      <section className="ks-wrap ks-notfound">
        <h1>That page isn’t here.</h1>
        <p>
          <a href={href('/buy')}>See how buying works</a> or <a href={href('/listings')}>browse listings</a>.
        </p>
      </section>
    );
  return (
    <div className="kh kp2 kb2 kb3">
      <section className="kh-wrap kb3-hero kdoor-hero">
        <div className="kb3-hero-text">
          <p className="kdoor-kicker">
            <a href={href('/buy')}>Buying through Kalling</a> · {d.name}
          </p>
          <h1 className="ks-display kh-title kh-title-sub">{d.title}</h1>
          <p className="kb3-lede">{d.lede}</p>
          <div className="kh-actions">
            <a className="ks-btn ks-btn-primary" href={href('/account?next=profile&door='+d.slug)}>
              Create a buyer profile
              <Arrow />
            </a>
            <a className="ks-btn" href={href('/listings')}>
              See companies for sale
            </a>
          </div>
          {d.type && (
            <p className="kb2-fine">On the profile, choose “{d.type}” as your kind of buyer.</p>
          )}
        </div>
        <div className="kb3-hero-visual kdoor-photo" aria-hidden="true">
          <Pic p={photos.condensers} className="kb2-photo" sizes="(max-width:900px) 100vw, 700px" eager />
        </div>
      </section>
      <section className="kh-wrap kh-sec" aria-labelledby="kdoor-leads-h">
        <div className="kb2-head">
          <div>
            <h2 id="kdoor-leads-h">What you see first</h2>
            <p>The same listing facts every buyer gets, in your order.</p>
          </div>
        </div>
        <ul className="kb3-cards kb3-cards-4">
          {d.leads.map(l => (
            <li key={l.head} className="kb3-card kb3-kind">
              <h3>{l.head}</h3>
              <p>{l.text}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="kh-wrap kh-sec kdoor-verify" aria-labelledby="kdoor-verify-h">
        <div className="kb2-head">
          <div>
            <h2 id="kdoor-verify-h">What we check before an owner sees your name</h2>
            <p>Owners hand over their life’s work. Verification is how your yes means something.</p>
          </div>
        </div>
        <ul className="kb2-facts kb3-facts">
          {d.verify.map(v => (
            <li key={v}>
              <Check size={16} aria-hidden="true" />
              {v}
            </li>
          ))}
        </ul>
        <p className="kdoor-why">{d.why}</p>
      </section>
      <section className="kh-wrap kh-sec" aria-labelledby="kdoor-others-h">
        <div className="kb2-head">
          <div>
            <h2 id="kdoor-others-h">Buying another way?</h2>
            <p>Same listings, same review, same fee, whichever door you use.</p>
          </div>
        </div>
        <ul className="kb3-cards kb3-cards-4">
          {buyerDoors
            .filter(x => x.slug !== d.slug)
            .map(x => (
              <li key={x.slug} className="kb3-card kb3-kind">
                <h3>{x.name}</h3>
                <p>{x.card}</p>
                <a className="ks-link" href={href('/buy/' + x.slug)}>
                  How it works for you
                  <Arrow />
                </a>
              </li>
            ))}
        </ul>
      </section>
      <section className="kh-wrap kh-sec kh-endwrap">
        <EndCall
          photo={photos.office}
          title="Find your next company"
          text="A named advisor from first look to closing day."
          to={'/account?next=profile&door='+d.slug}
          button="Create a buyer profile"
        />
      </section>
    </div>
  );
}
