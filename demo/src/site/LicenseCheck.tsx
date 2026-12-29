// License check (Dec 14): four plain questions, then who can hold the license after the sale, with every rule linked
// to its source. Nothing is saved or sent; the plan can be copied into an email to an attorney.
import {useState} from 'react';
import {href} from '../../lib/publicRoutes';
import {licensePlan,nyAreaLabels,planSources,planText,type LicenseAnswers,type NyArea} from '../../lib/licenseCheck';
import {Arrow} from './BrokerSite';
import {PageHeader} from './PageHeader';

type Opt<T extends string>={value:T;label:string;hint?:string};
function Choice<T extends string>({name,legend,hint,options,value,onChange}:{name:string;legend:string;hint?:string;options:Opt<T>[];value?:T;onChange:(v:T)=>void}){
  return <fieldset className="ks-lc-q"><legend>{legend}</legend>{hint&&<p className="ks-lc-hint">{hint}</p>}
    <div className="ks-lc-options">{options.map(o=><label key={o.value} className="ks-lc-option"><input type="radio" name={name} value={o.value} checked={value===o.value} onChange={()=>onChange(o.value)}/><span>{o.label}{o.hint&&<small>{o.hint}</small>}</span></label>)}</div>
  </fieldset>;
}

export function LicenseCheckPage(){
  const [a,setA]=useState<LicenseAnswers>({nyAreas:[]});
  const [copied,setCopied]=useState(false);
  const set=(p:Partial<LicenseAnswers>)=>{setA(x=>({...x,...p}));setCopied(false);};
  const plan=licensePlan(a),src=planSources(plan),num=(id:string)=>src.find(s=>s.id===id)!.n;
  const nj=a.state==='nj'||a.state==='both',ny=a.state==='ny'||a.state==='both',ready=!!a.state&&!plan.missing.length;
  const toggleArea=(x:NyArea)=>set({nyAreas:a.nyAreas.includes(x)?a.nyAreas.filter(y=>y!==x):[...a.nyAreas,x]});
  return <article className="ks-lc">
    <PageHeader overline="For owners" title="Who holds the license after you sell?"
      lede="Answer four questions and see the ways your license can carry on after the sale, with the rule behind each one. Nothing you choose here is saved or sent."
      action={<a className="ks-btn ks-btn-primary" href={href('/guide')}>Read the NJ and NY sale guide<Arrow/></a>}/>
    <div className="ks-wrap ks-lc-body">
      <form className="ks-lc-form" onSubmit={e=>e.preventDefault()} aria-label="License questions">
        <Choice name="state" legend="Where does your company work?" value={a.state} onChange={v=>set({state:v})}
          options={[{value:'nj',label:'New Jersey'},{value:'ny',label:'New York'},{value:'both',label:'Both'}]}/>
        {nj&&<>
          <Choice name="holder" legend="Who is your company’s bona fide representative today?" hint="That’s the licensed master HVACR contractor named on the company’s New Jersey license." value={a.holder} onChange={v=>set({holder:v})}
            options={[{value:'me',label:'Me'},{value:'other',label:'Someone else at the company'},{value:'unsure',label:'I’m not sure'}]}/>
          <Choice name="other" legend={a.holder==='other'?'Does anyone besides that person hold a New Jersey master HVACR license?':'Does anyone else at the company hold a New Jersey master HVACR license?'} value={a.otherLicensed} onChange={v=>set({otherLicensed:v})}
            options={[{value:'yes',label:'Yes'},{value:'no',label:'No'},{value:'unsure',label:'I’m not sure'}]}/>
          <Choice name="stay" legend="After the sale, would you stay on for a while?" value={a.stay} onChange={v=>set({stay:v})}
            options={[{value:'yes',label:'Yes, for a transition'},{value:'maybe',label:'Maybe'},{value:'no',label:'No, I’d step away at closing'}]}/>
        </>}
        {ny&&<fieldset className="ks-lc-q"><legend>Where in New York do you work?</legend><p className="ks-lc-hint">Choose all that apply.</p>
          <div className="ks-lc-options">{(Object.keys(nyAreaLabels) as NyArea[]).map(x=><label key={x} className="ks-lc-option"><input type="checkbox" name="ny-area" value={x} checked={a.nyAreas.includes(x)} onChange={()=>toggleArea(x)}/><span>{nyAreaLabels[x]}</span></label>)}</div>
        </fieldset>}
        {ready&&<a className="ks-btn ks-btn-dark ks-lc-jump" href="#lc-plan-h" onClick={e=>{e.preventDefault();document.getElementById('lc-plan-h')?.scrollIntoView({behavior:'smooth',block:'start'});}}>See your plan</a>}
      </form>

      <section className="ks-lc-plan" aria-labelledby="lc-plan-h" aria-live="polite">
        <h2 id="lc-plan-h">Your license plan</h2>
        {!ready?<p className="ks-lc-waiting">{a.state?'Still to answer: '+plan.missing.join(', ').toLowerCase()+'.':'Answer the questions and your plan appears here.'}</p>:<>
          {plan.sections.map(s=><div key={s.id} className="ks-lc-section"><h3>{s.title}</h3>
            <ul>{s.lines.map(l=><li key={l.text} className={l.kind?'ks-lc-line-'+l.kind:undefined}>{l.text}{l.sources.map((id,i)=><a key={id} className="ks-guide-ref" href={'#lc-src-'+id} onClick={e=>{e.preventDefault();document.getElementById('lc-src-'+id)?.scrollIntoView({behavior:'smooth',block:'center'});}} aria-label={'Source '+num(id)}><sup>{i?', ':''}{num(id)}</sup></a>)}</li>)}</ul></div>)}
          <p className="ks-lc-confirm">{plan.confirm}</p>
          <div className="ks-actions"><button type="button" className="ks-btn ks-btn-dark" onClick={()=>{void navigator.clipboard?.writeText(planText(plan)).then(()=>setCopied(true)).catch(()=>{});}}>{copied?'Copied':'Copy this plan'}</button>
            <a className="ks-btn" href={href('/value')}>Get your free valuation<Arrow/></a></div>
          <p className="ks-fine">Copy it into an email to your attorney or advisor. It includes the sources.</p>
          {src.length>0&&<div className="ks-lc-sources"><h3>Sources</h3><ol>{src.map(s=><li key={s.id} id={'lc-src-'+s.id}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a></li>)}</ol></div>}
        </>}
        <p className="ks-fine">General information, not legal advice. More on licenses in the <a href={href('/guide')}>guide to selling in New Jersey and New York</a>.</p>
      </section>
    </div>
  </article>;
}
