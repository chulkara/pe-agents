// What's improved (Dec 5, after Bending Spoons' improvement cards): the changes owners and buyers would notice, by month.
import {byMonth} from '../../lib/improvements';
import {href} from './BrokerSite';

const day=(iso:string)=>new Date(iso+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});

export function ImprovementsPage(){
  return <>
    <section className="ks-wrap ks-page-head"><h1>What we’ve improved</h1><p>The changes owners and buyers would notice, newest first. Where we measured a result, it says so.</p></section>
    <section className="ks-wrap ki">
      {byMonth().map(m=><div className="ki-month" key={m.month}>
        <h2>{m.month}</h2>
        <ol className="ki-list">{m.items.map(i=><li className="ki-card" key={i.date+i.title}>
          <p className="ki-meta"><time dateTime={i.date}>{day(i.date)}</time><span className="ki-for">For {i.for.toLowerCase()}</span></p>
          <h3>{i.title}</h3>
          <p>{i.body}</p>
          {i.result&&<p className="ki-result"><strong>Measured:</strong> {i.result}</p>}
        </li>)}</ol>
      </div>)}
      <p className="ki-foot">Something you’d like improved? <a href={href('/sell')}>Owners</a> and <a href={href('/buy')}>buyers</a> can tell us on the first call.</p>
    </section>
  </>;
}
