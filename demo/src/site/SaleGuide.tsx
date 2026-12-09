import {guideSections,guideSources,valueRows,recordsToGather,guideContents,guideEdition,guideSubtitle,guidePages} from '../../lib/saleGuide';
import {Logo} from '../design/Logo';
import coverPhoto from './photos/guide-cover.webp';
import {href,Arrow} from './BrokerSite';
import './guide.css';

const checkedOn=new Date(guideSources[0].checkedOn+'T12:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});
/** The NJ and NY sale guide. "Download as PDF" uses the browser's own print window, so the file always matches this page. */
export function SaleGuide(){
  const sections=guideSections(),cited=guideSources.filter(s=>sections.some(x=>x.points.some(p=>p.sources.includes(s.id)))),n=(id:string)=>cited.findIndex(s=>s.id===id)+1;
  return <article className="ks-guide">
    {/* Printed copy only: a title page and a contents page, as in a professional report. */}
    <section className="ks-guide-cover" aria-hidden="true">
      <img className="ks-guide-cover-photo" src={coverPhoto} alt=""/>
      <div className="ks-guide-cover-top"><Logo label=""/><span>Guide for owners</span></div>
      <h1 className="ks-guide-cover-title"><span>Selling an</span> <span>HVAC company</span> <span>in New Jersey</span> <span>and New York</span></h1>
      <p className="ks-guide-cover-sub">{guideSubtitle}</p>
      <p className="ks-guide-cover-date">{guideEdition()}</p>
      <div className="ks-guide-cover-band"><span>Kalling</span><span>HVAC business brokerage for New Jersey and New York</span><span>kalling.co</span></div>
    </section>
    <section className="ks-guide-contents" aria-hidden="true"><h2>Contents</h2>
      <ol>{guideContents().map(c=><li key={c.id}><span className="ks-guide-contents-page">{c.page}</span><span><b>{c.title}</b> {c.summary}</span></li>)}</ol>
      <p className="ks-guide-contents-note">Every rule and figure in this guide carries a numbered reference to the sources on page {guideContents().at(-1)!.page}. This guide is general information, not legal, tax or financial advice.</p>
    </section>
    <header className="ks-wrap ks-page-head ks-guide-head"><p className="kh-label">Free guide for owners</p><h1 className="ks-display ks-display-s">Selling an HVAC company in New Jersey and New York</h1>
      <p>What your company is worth, what to gather, how licenses and state tax filings work in a sale, and how buyers pay. Every rule and figure links to its source.</p>
      <div className="ks-actions ks-guide-actions"><button type="button" className="ks-btn ks-btn-primary" onClick={()=>window.print()}>Download as PDF</button><a className="ks-btn" href={href('/value')}>Get your free valuation<Arrow/></a></div>
      <p className="ks-fine ks-guide-actions">The print window opens. Choose “Save as PDF” as the destination.</p></header>
    <div className="ks-wrap ks-guide-body">
      <nav className="ks-guide-toc" aria-label="In this guide"><ol>{sections.map(s=><li key={s.id}><a href={href('/guide#guide-'+s.id)} onClick={e=>{e.preventDefault();document.getElementById('guide-'+s.id)?.scrollIntoView({behavior:'smooth'});}}>{s.title}</a></li>)}</ol></nav>
      <div className="ks-guide-main">{guidePages.map(g=><div key={g[0]} className="ks-guide-page">{sections.filter(s=>g.includes(s.id)).map(s=><section key={s.id} id={'guide-'+s.id} aria-labelledby={'guide-h-'+s.id}>
        <h2 id={'guide-h-'+s.id}>{s.title}</h2><p className="ks-guide-lede">{s.lede}</p>
        {s.id==='value'&&<table className="ks-guide-table"><caption>Kalling’s starting ranges, before adjustments</caption><thead><tr><th scope="col">Size</th><th scope="col">Multiple of earnings</th><th scope="col">For example</th></tr></thead>
          <tbody>{valueRows().map(r=><tr key={r.band}><th scope="row">{r.band}</th><td>{r.multiples}</td><td>{r.example}</td></tr>)}</tbody></table>}
        {s.id==='records'&&<ol className="ks-guide-records">{recordsToGather().map(t=><li key={t}>{t}</li>)}</ol>}
        <ul className="ks-guide-points">{s.points.map(p=><li key={p.text}>{p.text}{p.sources.map((id,i)=><a key={id} className="ks-guide-ref" href={href('/guide#guide-src-'+id)} aria-label={'Source '+n(id)}><sup>{i?', ':''}{n(id)}</sup></a>)}</li>)}</ul>
        <p className="ks-guide-confirm">{s.confirm}</p>
      </section>)}</div>)}
      <section className="ks-guide-sources" aria-labelledby="guide-h-sources"><h2 id="guide-h-sources">Sources</h2><p className="ks-fine">Checked {checkedOn}. Rules change; your attorney, accountant and the buyer’s lender confirm what applies to your sale.</p>
        <ol>{cited.map(s=><li key={s.id} id={'guide-src-'+s.id}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a><span className="ks-guide-url">{s.url}</span></li>)}</ol>
        <p className="ks-fine">This guide is general information, not legal, tax or financial advice. Kalling is a business brokerage for HVAC companies in New Jersey and New York.</p></section>
      </div>
    </div>
  </article>;
}
