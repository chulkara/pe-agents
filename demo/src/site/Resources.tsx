import {useEffect,useState} from 'react';
import {audiences,resourcesFor,labelsInUse,type ResourceKind} from '../../lib/resources';
import {href,Arrow,type Route} from './BrokerSite';
import {PageHeader} from './PageHeader';

const date=(d:string)=>new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});
/** Guides, tools and articles for owners and buyers, in one place. */
export function ResourcesPage({route}:{route:Route}){
  const labels=labelsInUse(),[kind,setKind]=useState<ResourceKind|''>(()=>{const k=route.query.get('label');return labels.find(l=>l.label.toLowerCase()===k)?.kind||'';});
  useEffect(()=>{const l=labels.find(x=>x.kind===kind);history.replaceState(null,'',href('/resources'+(l?'?label='+l.label.toLowerCase():'')));},[kind]);
  const groups=audiences.map(a=>({a,items:resourcesFor(a,kind)})).filter(g=>g.items.length);
  return <article className="ks-resources">
    <PageHeader overline="For owners and buyers" title="Resources"
      lede="Guides and tools for selling or buying an HVAC company in New Jersey and New York. Free, and no sign-up."
      action={<a className="ks-btn ks-btn-primary" href={href('/guide')}>Read the NJ and NY sale guide<Arrow/></a>}/>
    <div className="ks-wrap ks-resources-body">
      {labels.length>1&&<div className="ks-resource-labels" role="group" aria-label="Show"><button type="button" aria-pressed={!kind} onClick={()=>setKind('')}>All</button>{labels.map(l=><button key={l.kind} type="button" aria-pressed={kind===l.kind} onClick={()=>setKind(l.kind)}>{l.label}</button>)}</div>}
      {groups.map(({a,items})=><section key={a} aria-labelledby={'res-'+a}>
      <h2 id={'res-'+a}>For {a.toLowerCase()}</h2>
      <ul>{items.map(r=><li key={r.id}><a href={href(r.href)}>
        <span className="ks-resource-kind">{r.kind}{r.published?' · '+date(r.published):''}{r.download?' · PDF':''}</span>
        <strong>{r.title}</strong><span className="ks-resource-sum">{r.summary}</span><span className="ks-resource-go">Open<Arrow/></span></a></li>)}</ul>
    </section>)}</div>
  </article>;
}
