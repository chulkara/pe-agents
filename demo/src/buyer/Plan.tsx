// "Your plan" (Dec 8, after Zillow's Plan tab): where a buyer is, from profile to closing, with the one next step.
import {useEffect,useState} from 'react';
import {buyerPlan,planProgress,type PlanInput,type PlanStepKey} from '../../lib/buyerPlan';
import {href} from '../site/BrokerSite';

const actions:Partial<Record<PlanStepKey,[string,string]>>={profile:['Edit your profile','/account?next=profile'],financing:['Add financing evidence','#buyer-verification'],alerts:['Set your search','#buyer-alerts'],request:['Browse listings','/listings'],approved:['See your requests','#buyer-requests']};

export function BuyerPlan({input,offerHref}:{input:Omit<PlanInput,'alertsSaved'>&{alerts:()=>Promise<{version:number}>};offerHref?:string}){
  const [alertsSaved,setAlertsSaved]=useState(false);
  useEffect(()=>{let live=true;void input.alerts().then(p=>{if(live)setAlertsSaved(p.version>0);}).catch(()=>{});return()=>{live=false;};},[input.alerts]);
  const plan=buyerPlan({...input,alertsSaved});
  const act=(k:PlanStepKey):[string,string]|undefined=>k==='offer'&&offerHref?['Open the listing',offerHref]:actions[k];
  const go=(to:string)=>to.startsWith('#')?{href:to,onClick:(e:React.MouseEvent)=>{e.preventDefault();document.getElementById(to.slice(1))?.scrollIntoView({behavior:'smooth',block:'start'});}}:{href:href(to)};
  return <section className="ks-plan" aria-labelledby="ks-plan-h">
    <div className="ks-plan-head"><h2 id="ks-plan-h">Your plan</h2><span>{planProgress(plan)}</span></div>
    <ol className="ks-plan-steps">{plan.map(s=>{const a=s.status==='next'?act(s.key):undefined;return <li key={s.key} className={s.status} aria-current={s.status==='next'?'step':undefined}>
      <span className="ks-plan-dot" aria-hidden="true"/>
      <div><strong>{s.title}</strong><span className="ks-plan-state">{s.status==='done'?'Done':s.status==='next'?'Next':''}</span>
        {s.status==='next'&&<><p>{s.why}</p>{a&&<a className="ks-btn ks-btn-primary" {...go(a[1])}>{a[0]}</a>}</>}</div>
    </li>;})}</ol>
  </section>;
}
