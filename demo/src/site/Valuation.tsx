import {useEffect,useMemo,useRef,useState,type FormEvent} from 'react';
import {AddBackFinder} from './AddBackFinder';
import {AmountInput} from './AmountInput';
import {callTimes,contactProblem,thanksLine,type ContactMethod,type ContactPreference} from '../../lib/contactPreference';
import {answeredEstimate,carriedAnswerKeys,carriedValueInputs,estimateHvacValue,joinAnd,money,valuationSources,type HvacInputs,type Valuation} from '../../lib/hvacValuation';
import {quickEstimateLink} from '../../lib/valueAnswers';
import {sampleNumbers} from '../../lib/sampleNumbers';
import {FigText} from '../design/Fig';
import {TrackValue,useValueHistory} from './TrackValue';
import {lastAnswers} from '../../lib/valueHistory';
import {regions,type Region} from '../../lib/brokerage';
import {useSession,href,Arrow} from './BrokerSite';
import {PageHeader} from './PageHeader';
import {CountUp} from './motion';

/** The estimate as a figure: large numbers over a scale, the range drawn as a pill. */
/** The estimate as a figure. `steady` (the home page's sliders) always sets it on two lines, "$2.05M to" over "$2.63M",
 *  so the card keeps its height while a slider moves instead of jumping between one line and two. */
export function Gauge({v,caption,steady=false,empty}:{v:Valuation|null;caption?:string;steady?:boolean;empty?:string}){
  const max=v?Math.max(1e6,Math.ceil(v.high*1.3/500000)*500000):4e6,pct=(x:number)=>Math.min(100,Math.max(0,x/max*100));
  return <figure className={'ks-gauge'+(steady?' ks-gauge-steady':'')} aria-label={v?`Estimated value ${money(v.low)} to ${money(v.high)}`:'Enter your numbers to see an estimate'}>
    <figcaption><span className="ks-gauge-label">Estimated value</span><strong className={v?undefined:'ks-gauge-empty'}>{v?(steady?<><span>{money(v.low)} to</span> <span>{money(v.high)}</span></>:`${money(v.low)} to ${money(v.high)}`):'Enter your numbers'}</strong><span className="ks-gauge-sub">{v?(caption||`${v.multipleLow}× to ${v.multipleHigh}× earnings of ${money(v.sde)}`):(empty||'Your estimate appears here.')}</span></figcaption>
    <div className="ks-scale" aria-hidden="true">
      <div className="ks-scale-track">{v&&<span className="ks-scale-pill" style={{left:pct(v.low)+'%',width:Math.max(4,pct(v.high)-pct(v.low))+'%'}}/>}{v&&<span className="ks-scale-mid" style={{left:pct(v.mid)+'%'}}/>}</div>
      <div className="ks-scale-ticks"><span>$0</span><span>{money(max/2)}</span><span>{money(max)}</span></div>
    </div>
  </figure>;
}

const quickDefaults:HvacInputs={revenue:2000000,ownerPay:150000,netProfit:220000,addBacks:0,maintenancePct:45,agreements:600,commercialPct:15,newConstructionPct:5,technicians:6,ownerRole:'key-relationships',topCustomerPct:8,years:15,trend:'flat',licenseHolder:'owner-only'};
/** Hero instrument: three questions, a live dial. Only the sliders the owner moved go to the detailed estimate,
 *  so a typical company's figures never arrive there as the owner's answers. */
export function QuickEstimate(){
  const [i,setI]=useState(quickDefaults),[moved,setMoved]=useState<{revenue?:boolean;earnings?:boolean;service?:boolean}>({});
  const v=useMemo(()=>{try{return estimateHvacValue(i);}catch{return null;}},[i]);
  return <div className="ks-quick">
    <Gauge v={v} steady/>
    <label><span>Revenue last year <output>{money(i.revenue)}</output></span><input type="range" min={300000} max={12000000} step={50000} value={i.revenue} onChange={e=>{setMoved(m=>({...m,revenue:true}));setI(x=>moved.earnings?{...x,revenue:+e.target.value}:{...x,revenue:+e.target.value,netProfit:Math.round(+e.target.value*0.11),ownerPay:Math.min(250000,Math.round(+e.target.value*0.075))});}}/></label>
    <label><span>Owner pay plus profit <output>{money(i.ownerPay+i.netProfit)}</output></span><input type="range" min={50000} max={3000000} step={10000} value={i.ownerPay+i.netProfit} onChange={e=>{setMoved(m=>({...m,earnings:true}));setI(x=>({...x,netProfit:Math.max(0,+e.target.value-x.ownerPay)}));}}/></label>
    <label><span>Revenue from service and maintenance <output>{i.maintenancePct}%</output></span><input type="range" min={0} max={100} step={5} value={i.maintenancePct} onChange={e=>{setMoved(m=>({...m,service:true}));setI(x=>({...x,maintenancePct:+e.target.value}));}}/></label>
    <a className="ks-btn ks-btn-dark" href={href('/value'+quickEstimateLink(i,moved))}>{moved.revenue||moved.earnings||moved.service?'Refine this estimate':'Value my company'}<Arrow/></a>
  </div>;
}

const num=(s:FormDataEntryValue|null)=>Math.max(0,Number(String(s||'').replace(/[$,\s]/g,''))||0);
type Key=keyof HvacInputs;
const optionalCount=11;
const choose=<option value="">Choose one</option>;
export function ValuePage(){
  const {store}=useSession();
  const q=new URLSearchParams(location.search);
  // A link from the home page carries the sliders the owner moved. Without one, a returning owner gets the answers
  // they saved in this browser last time (Track your value).
  const history=useValueHistory(),[restored]=useState(()=>{const r=carriedAnswerKeys(q).length?null:lastAnswers(history.list);return r&&{...r,at:history.list[0].at};});
  const [inputs,setInputs]=useState<HvacInputs>(()=>restored?{...quickDefaults,...restored.inputs} as HvacInputs:carriedValueInputs(q,quickDefaults));
  // Only the owner's own answers count: typed here, carried over from the home page, or saved by them earlier.
  const [answered,setAnswered]=useState<ReadonlySet<Key>>(()=>new Set(restored?restored.keys:carriedAnswerKeys(q)));
  const carried=!restored&&answered.size>0;
  const [error,setError]=useState(''),[sent,setSent]=useState(''),[busy,setBusy]=useState(false);
  const [how,setHow]=useState<ContactMethod>('Email'),[sentPref,setSentPref]=useState<ContactPreference>({});
  const calc=useMemo(()=>answeredEstimate(inputs,answered),[inputs,answered]);const v=calc.v;
  const mark=(k:Key,on:boolean)=>setAnswered(a=>{if(a.has(k)===on)return a;const n=new Set(a);if(on)n.add(k);else n.delete(k);return n;});
  const put=(k:Key,val:number|string,on=true)=>{setInputs(x=>({...x,[k]:val}));mark(k,on);};
  const amount=(k:Key,label:string,hint?:string,placeholder?:string)=><label className="ks-field"><span>{label}</span><AmountInput value={answered.has(k)?Number(inputs[k]):0} showZero={answered.has(k)} placeholder={placeholder} onValue={n=>put(k,n)} onClear={()=>mark(k,false)}/>{hint&&<small>{hint}</small>}</label>;
  const count=(k:Key,label:string,suffix:string,hint?:string)=><label className="ks-field"><span>{label}</span><span className="ks-affix"><input inputMode="numeric" value={answered.has(k)?String(inputs[k]):''} onChange={e=>{const t=e.target.value.replace(/[$,\s%]/g,'');if(!t){mark(k,false);return;}const n=Number(t);if(Number.isFinite(n)&&n>=0)put(k,n);}}/><em>{suffix}</em></span>{hint&&<small>{hint}</small>}</label>;
  const pick=(k:Key,label:string,options:[string,string][])=><label className="ks-field"><span>{label}</span><select value={answered.has(k)?String(inputs[k]):''} onChange={e=>e.target.value?put(k,e.target.value):mark(k,false)}>{choose}{options.map(([val,t])=><option key={val} value={val}>{t}</option>)}</select></label>;
  const skipped=calc.unanswered.filter(k=>k!=='addBacks').length;
  // On a phone the estimate sits below the questions; a bar at the bottom keeps it in sight while the owner types.
  const formRef=useRef<HTMLFormElement>(null),resultRef=useRef<HTMLElement>(null),reviewRef=useRef<HTMLElement>(null),[bar,setBar]=useState(false);
  useEffect(()=>{if(typeof IntersectionObserver==='undefined')return;const seen=new Map<Element,boolean>();
    const o=new IntersectionObserver(es=>{for(const e of es)seen.set(e.target,e.isIntersecting);setBar(!!seen.get(formRef.current!)&&!seen.get(resultRef.current!)&&!seen.get(reviewRef.current!));});
    for(const el of [formRef.current,resultRef.current,reviewRef.current])if(el)o.observe(el);return ()=>o.disconnect();},[]);
  const goTo=(el:HTMLElement|null,focus?:string)=>{el?.scrollIntoView({behavior:'smooth',block:'start'});if(focus)setTimeout(()=>el?.querySelector<HTMLElement>(focus)?.focus({preventScroll:true}),400);};
  async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const d=new FormData(e.currentTarget);setBusy(true);setError('');
    const pref:ContactPreference={contactBy:how,bestTime:how==='Call'?String(d.get('bestTime')||'') as ContactPreference['bestTime']:''};
    const why=contactProblem(pref,String(d.get('phone')||''));if(why){setError(why);setBusy(false);return;}
    // The advisor sees an estimate only when it rests on the owner's own numbers.
    try{await store.submitLead({...pref,name:String(d.get('name')),email:String(d.get('email')),phone:String(d.get('phone')),businessName:String(d.get('businessName')),region:String(d.get('region')) as Region,timing:String(d.get('timing')),message:String(d.get('message')),source:'valuation',consent:d.get('consent')==='on',valuation:v?{sde:v.sde,low:v.low,mid:v.mid,high:v.high,revenue:inputs.revenue}:undefined});setSentPref(pref);setSent(String(d.get('name')).split(' ')[0]);}
    catch(err){setError((err as Error).message);}finally{setBusy(false);}}
  const empty=calc.missing.length?'Add '+joinAnd(calc.missing)+' to see it.':undefined;
  return <div className="ks-value">
    <PageHeader overline="For owners" title="What is your HVAC company worth?"
      lede={<>{restored?`Welcome back. Your numbers from ${new Date(restored.at).toLocaleDateString('en-US',{month:'long',year:'numeric'})} are filled in. Change anything that’s different, then save again to see how your value moved.`:`${carried?'Your answers from the home page are filled in. ':''}Start with three numbers from last year. Your estimate appears as soon as they’re in, and a few more answers refine it.`} Nobody sees your numbers unless you ask for a review.</>}
      action={<a className="ks-btn" href={href('/guide')}>How a sale values your company<Arrow/></a>}/>
    <div className="ks-wrap ks-value-grid">
      <form className="ks-value-form" ref={formRef} onSubmit={e=>e.preventDefault()}>
        <fieldset><legend>Last year’s numbers</legend>
          {amount('revenue','Revenue last year',undefined,'For example, $2.5 million')}
          {amount('ownerPay','What you pay yourself','Salary, benefits, vehicle and personal costs the business pays for.')}
          {amount('netProfit','Pre-tax profit','From your tax return or profit and loss statement. Enter 0 if there was none.')}
        </fieldset>
        <details className="ks-refine" open={calc.unanswered.length<optionalCount||undefined}>
          <summary><span>Refine your estimate</span><small>Optional. Questions you skip don’t count for or against you.</small></summary>
          <fieldset><legend>One-time costs</legend>
            {amount('addBacks','One-time or non-business costs','A lawsuit, a one-off repair, a family member who won’t stay.')}
          </fieldset>
          <fieldset><legend>Revenue mix</legend>
            {count('maintenancePct','Revenue from service, repairs and maintenance','%','Everything except new installs for builders and big one-off projects.')}
            {count('agreements','Active maintenance agreements','plans')}
            {count('commercialPct','Revenue from commercial customers','%')}
            {count('newConstructionPct','Revenue from new construction or builders','%')}
            {count('topCustomerPct','Largest single customer’s share','%')}
          </fieldset>
          <fieldset><legend>Team and history</legend>
            {count('technicians','Field technicians, not counting you','techs')}
            {count('years','Years in business','years')}
            {pick('ownerRole','Your role day to day',[['runs-everything','I run sales, dispatch and the hardest jobs'],['key-relationships','A team runs jobs; I keep key relationships'],['manager-runs-day-to-day','A manager runs daily operations']])}
            {pick('licenseHolder','Who holds the master HVACR license',[['owner-only','Only me'],['owner-and-employee','Me and an employee'],['employee','An employee']])}
            {pick('trend','Revenue over the last three years',[['growing','Growing'],['flat','About the same'],['declining','Declining']])}
          </fieldset>
        </details>
      </form>
      <aside className="ks-value-result" ref={resultRef} aria-live="polite">
        <Gauge v={v} empty={empty}/>
        {calc.err&&<p className="ks-error">{calc.err}</p>}
        {v&&<>
          <p className="ks-value-band">{v.band}. {v.adjustments.length?'Starting range before adjustments, then:':'Starting range for your size.'}</p>
          {v.adjustments.length>0&&<ul className="ks-adjust">{v.adjustments.map(a=><li key={a.label} className={a.effect>0?'up':'down'}><span>{a.label}</span><b>{a.effect>0?'+':'−'}{Math.abs(a.effect).toFixed(2)}×</b><small>{a.why}</small></li>)}</ul>}
          {skipped>0&&<p className="ks-fine">{skipped===optionalCount-1?'Answer the questions under Refine your estimate to move the range up or down.':`${skipped} question${skipped===1?'':'s'} left unanswered under Refine your estimate.`}</p>}
          {v.warnings.map(w=><p key={w} className="ks-warn">{w}</p>)}
          <TrackValue history={history} v={v} inputs={inputs} answered={answered}/>
          <AddBackFinder inputs={inputs} unanswered={calc.unanswered} onApply={t=>put('addBacks',(answered.has('addBacks')?inputs.addBacks||0:0)+t)}/>
          <h2>What would raise it</h2>
          <ul className="ks-ready">{v.readiness.map(r=><li key={r.label}><span>{r.label}</span><span className="ks-meter" aria-label={`${r.score} of 5`}>{[1,2,3,4,5].map(n=><i key={n} className={n<=r.score?'on':''}/>)}</span>{r.score<4&&<small>{r.tip}</small>}</li>)}</ul>
          <p className="ks-fine">This estimate uses Kalling’s starting ranges for HVAC companies, adjusted for your answers. It is not an appraisal or an offer. License rules: {valuationSources.map((s,i)=><a key={s.url} href={s.url} target="_blank" rel="noreferrer">{s.title}{i<valuationSources.length-1?'; ':''}</a>)}.</p>
        </>}
      </aside>
    </div>
    <section className="ks-wrap ks-value-next" aria-labelledby="kv-next">
      <h2 id="kv-next">What you get, step by step</h2>
      <ol className="kv-steps">
        <li><strong>Your estimate, right here.</strong> Free, from your own numbers, in about 15 minutes. Every adjustment is shown with its reason, and nothing is saved or sent unless you ask.</li>
        <li><strong>A confidential review.</strong> An advisor checks your numbers against recent HVAC sales in New Jersey and New York and tells you what buyers will ask about. No fee, no obligation, and nobody around you hears about it.</li>
        <li><strong>Your sale-ready page.</strong> When you work with Kalling: what your company is worth today, what holds the price back, and each fix with the dollar gain it’s worth, kept current as things change.</li>
      </ol>
      <div className="kv-numbers">
        <h3 id="kv-num">The worked sample, in numbers</h3>
        <p>Kalling’s demo runs a complete fictional sale end to end. These figures are computed from that sample’s own records - real medians replace them after the first closings.</p>
        <ul aria-labelledby="kv-num">
          {/* The figures count up to their value as the band scrolls into view (PR 5 of 5). Each one
              is computed in lib/sampleNumbers.ts and pinned by its test; CountUp only animates the
              display and always ends at the exact computed string. */}
          {sampleNumbers().map(f=><li key={f.label}><a href={href('/sample')}><FigText source={f.source} className={f.money?'kv-num-money':'kv-num-count'}><CountUp value={f.value}/></FigText><span>{f.label}</span><small>{f.source}</small></a></li>)}
        </ul>
      </div>
      <div className="kv-sample">
        <div><h3>See it as an owner first</h3><p>Russo Heating &amp; Air is a made-up company. Tap through its whole sale, from the first estimate to closing day, exactly as the owner sees it - the sale-ready page included. No sign-up, nothing to enter.</p></div>
        <a className="ks-btn" href={href('/sample')}>Open the sample portal<Arrow/></a>
      </div>
    </section>
    <div className="ks-value-sticky" data-show={bar&&!sent?'true':'false'} aria-hidden={!bar||!!sent}>
      <button type="button" className="ks-value-sticky-est" tabIndex={bar?0:-1} onClick={()=>goTo(resultRef.current)}><span>Estimated value</span><strong>{v?`${money(v.low)} to ${money(v.high)}`:'Enter your numbers'}</strong></button>
      <button type="button" className="ks-btn ks-btn-primary" tabIndex={bar?0:-1} onClick={()=>goTo(reviewRef.current,'input[name=name]')}>Get a review</button>
    </div>
    <section className="ks-wrap ks-review" id="review" ref={reviewRef}>
      {sent?<div className="ks-thanks" role="status"><h2>Thank you, {sent}.</h2><div><p>{thanksLine(sentPref)} The conversation is confidential, and there’s no obligation.</p><p>While you wait, our free guide covers what to gather, how licenses and state tax filings work in a sale, and how buyers pay.</p><div className="ks-actions"><a className="ks-btn" href={href('/guide')}>Read the guide to selling in NJ and NY<Arrow/></a></div></div></div>
      :<form onSubmit={submit} className="ks-review-form"><div><h2>Get a confidential review</h2><p>An advisor checks your numbers against recent HVAC sales and tells you what buyers will ask about and whether now is a good time to sell. There’s no fee or obligation, and your employees, customers and competitors won’t hear about it.</p></div>
        <div className="ks-review-fields">
          <label className="ks-field"><span>Your name</span><input name="name" required autoComplete="name"/></label>
          <label className="ks-field"><span>Email</span><input name="email" type="email" required autoComplete="email"/></label>
          <fieldset className="ks-seg ks-wide"><legend>How should we reach you?</legend>{([['Email','Email me'],['Call','Call me']] as const).map(([v,t])=><label key={v}><input type="radio" name="contactBy" value={v} checked={how===v} onChange={()=>{setHow(v);setError('');}}/>{t}</label>)}</fieldset>
          <label className="ks-field"><span>{how==='Call'?'Phone':'Phone · optional'}</span><input name="phone" type="tel" autoComplete="tel" required={how==='Call'}/></label>
          {how==='Call'&&<label className="ks-field"><span>Best time to call</span><select name="bestTime" defaultValue="Weekday mornings">{callTimes.map(t=><option key={t}>{t}</option>)}</select></label>}
          <label className="ks-field"><span>Company name · optional</span><input name="businessName"/></label>
          <label className="ks-field"><span>Where you operate</span><select name="region" required defaultValue="">{<option value="" disabled>Choose a region</option>}{regions.map(r=><option key={r}>{r}</option>)}</select></label>
          <label className="ks-field"><span>When might you sell?</span><select name="timing"><option>Just exploring</option><option>Within a year</option><option>In 1 to 3 years</option><option>As soon as possible</option></select></label>
          <label className="ks-field ks-wide"><span>Anything we should know · optional</span><textarea name="message" rows={3} maxLength={2000}/></label>
          <label className="ks-check ks-wide"><input type="checkbox" name="consent" required/>Contact me about selling my company. My estimate is shared with the advisor.</label>
          {error&&<p className="ks-error ks-wide">{error}</p>}
          <button className="ks-btn ks-btn-primary" disabled={busy}>Request a confidential review</button>
        </div></form>}
    </section>
  </div>;
}
