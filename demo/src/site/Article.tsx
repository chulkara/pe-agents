import {Fragment} from 'react';
import {articleFor,parseBody,type Inline,type BodyBlock,type Article} from '../../lib/articles';

// Drafts load only on the local site; the public build replaces DEV with false and leaves the file out.
const drafts:Article[]=import.meta.env?.DEV?Object.values(import.meta.glob<Article[]>('../../lib/articleDrafts.ts',{eager:true,import:'articleDrafts'})).flat():[];
import {href,Arrow} from './BrokerSite';
import './guide.css';

// Links into kalling.co stay inside the site; anything else opens in a new tab.
function Text({parts}:{parts:Inline[]}){
  return <>{parts.map((p,i)=>{const t=p.bold?<strong>{p.text}</strong>:p.text;
    if(!p.href)return <Fragment key={i}>{t}</Fragment>;
    const own=p.href.match(/^https:\/\/kalling\.co(?:\/#)?(\/.*)$/);
    return own?<a key={i} href={href(own[1])}>{t}</a>:<a key={i} href={p.href} target="_blank" rel="noreferrer">{t}</a>;})}</>;
}
function Block({b}:{b:BodyBlock}){
  if(b.kind==='p')return <p><Text parts={b.text}/></p>;
  if(b.kind==='ol')return <ol>{b.items.map((it,i)=><li key={i}><Text parts={it}/></li>)}</ol>;
  if(b.kind==='ul')return <ul>{b.items.map((it,i)=><li key={i}><Text parts={it}/></li>)}</ul>;
  if(b.kind!=='table')return null;
  return <div className="ks-article-table"><table><thead><tr>{b.head.map((h,i)=><th key={i} scope="col"><Text parts={h}/></th>)}</tr></thead>
    <tbody>{b.rows.map((r,i)=><tr key={i}>{r.map((c,j)=>j===0?<th key={j} scope="row"><Text parts={c}/></th>:<td key={j}><Text parts={c}/></td>)}</tr>)}</tbody></table></div>;
}
const date=(d:string)=>new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});

/** An article under Resources. Drafts show only while the site runs locally, marked as drafts. */
export function ArticlePage({slug}:{slug:string}){
  const a=articleFor(slug,drafts);
  if(!a)return <section className="ks-wrap ks-page-head"><h1 className="ks-display ks-display-s">Article not found</h1><p>It may have moved. Everything Kalling publishes is listed under Resources.</p><a className="ks-btn" href={href('/resources')}>See all resources<Arrow/></a></section>;
  return <article className="ks-article">
    <header className="ks-wrap ks-article-head">
      {a.status==='draft'&&<p className="ks-article-draft" role="note">Draft, shown only on this computer. It is not on the public site until Karan approves it.</p>}
      <p className="ks-article-meta"><a href={href('/resources?label=articles')}>Articles</a> · For {a.audience.toLowerCase()}{a.published?' · '+date(a.published):''}</p>
      <h1>{a.title}</h1><p className="ks-article-dek">{a.summary}</p></header>
    <div className="ks-wrap ks-article-body">
      {a.sections.map(s=><section key={s.heading}><h2>{s.heading}</h2>{parseBody(s.body).map((b,i)=><Block key={i} b={b}/>)}</section>)}
      <section className="ks-article-sources"><h2>Sources</h2><p className="ks-fine">Checked {date(a.checkedOn)}. Rules change; your attorney, accountant and lender confirm what applies to you.</p>
        <ol>{a.sources.map(s=><li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a></li>)}</ol></section>
      <aside className="ks-article-next"><p>See what your company is worth today, from your own numbers.</p><a className="ks-btn ks-btn-primary" href={href('/value')}>Get your free valuation<Arrow/></a></aside>
    </div>
  </article>;
}
