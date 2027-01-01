import {matchListings} from '../../lib/matching';
import {AmountInput} from './AmountInput';
import {parseAmount} from '../../lib/amounts';
import {OfferBuilder} from '../buyer/OfferBuilder';
import {deadlineText,timeLeft,type RoundView} from '../../lib/offerRounds';
import {ExecutionWorkspace} from '../execution/ExecutionWorkspace';
import {useEffect,useState,type FormEvent} from 'react';
import {money} from '../../lib/hvacValuation';
import {fitsTypicalSba,comparePrice} from '../../lib/listingSignals';
import {profileComplete,ndaText,regions,focuses,buyerTypes,fundBands,buyerTimelines,filterListings,listingTags,regionState,type ListingFilter,type Region,type Focus,type BuyerType,type Funds,type Buyer,type BuyerTimeline} from '../../lib/brokerage';
import type {ViewListing} from '../../lib/brokerStore';
import {href,go,useAsync,useSession,Arrow,type Route} from './BrokerSite';
import {PageHeader} from './PageHeader';
import {buyerDoorBySlug} from '../../lib/buyerDoors';
import {seedBoxFromProfile} from '../../lib/listingAlerts';
import {BuyerDataRoom,OpenedHistory} from './DataRoom';
import {TermsEditor,BuyerOffers} from '../buyer/Offers';
import {verificationBadge} from '../../lib/buyerVerification';
import {BuyerLenderPreparation} from '../buyer/LenderPreparation';
import {BuyerAlerts} from '../buyer/Alerts';
import {SbaCheck} from './SbaCheck';
import {BuyingPowerCorner,ListingReach,reachText,useBuyingPower} from './BuyingPower';
import {BuyerPlan} from '../buyer/Plan';
import {BuyerProfessionals} from '../pro/Professionals';
import {BuyerVerification} from '../buyer/Verification';
import {photos,type Photo} from './photos';
import {Pic} from './Stages';
import {Fig} from '../design/Fig';
import {listingFigures} from '../../lib/listingFigures';
import './market.css';

/** The photograph on a listing card (aurora, Karan Dec 29): an illustration of the trade, never a picture of the
 *  listed business - listings stay anonymous. Each sample keeps its photo from the approved canvas; any other
 *  listing gets one from the same pool by its number, so the picture never changes between visits. */
const platePool:Photo[]=[photos.rooftopRed,photos.unitsRow,photos.wallDoor,photos.acSign,photos.acWarm,photos.towers];
const plateAssigned:Record<string,Photo>={'KL-1047':photos.rooftopRed,'KL-1044':photos.unitsRow,'KL-1041':photos.wallDoor,'KL-1038':photos.acSign,'KL-1035':photos.acWarm,'KL-1029':photos.towers};
const platePhoto=(number:string)=>plateAssigned[number]||platePool[(Number(number.replace(/\D/g,''))||0)%platePool.length];

/** Listing card: where and what, then the asking price as the headline number. */
/** Live listings ranked against the buyer's own profile, each with the reason in one line. */
function Matches({buyer,listings,exclude}:{buyer:Buyer;listings:ViewListing[];exclude:string[]}){
  const top=matchListings(buyer,listings,{exclude,limit:3});
  return <section className="ks-matches" aria-labelledby="ks-matches-h"><div className="ks-section-head"><h2 id="ks-matches-h">Matched for you</h2><a className="ks-link" href={href('/account?next=profile')}>Sharpen your matches</a></div>
    {top.length?<ol className="ks-match-list">{top.map(({listing,fit})=><li key={listing.id}><Nameplate l={listing}/><p className="ks-match-why"><b>{fit.tier}.</b> {fit.buyerReason}</p></li>)}</ol>
    :<p className="ks-empty">No live listings fit your profile right now. Turn on listing alerts below and we will tell you when one does.</p>}
  </section>;
}

/** How the asking price compares with Kalling's starting range for a company this size. Kalling works for the
 *  seller, so the line is shown only when the price is within or below the range (Karan, Dec 5): an above-range
 *  price is the advisor's to explain in person, not a public talking point against our own client. */
function PriceCompare({l}:{l:ViewListing}){
  const c=comparePrice(l);if(!c||c.position==='above')return null;
  const where=c.position==='below'?'below that range':'within that range';
  return <p className="ks-price-compare"><strong>How this price compares.</strong> The asking price is {c.multiple}× earnings. Kalling’s starting range for HVAC companies this size ({c.band.replace(' (',', ').replace(')','')}) is {c.low}× to {c.high}×, before adjusting for recurring revenue, the team and the owner’s role. This price is {where}.</p>;
}

export function Nameplate({l}:{l:ViewListing}){
  const [cash]=useBuyingPower(),power=l.status!=='Sold'?reachText(cash,l):null,F=listingFigures(l);
  // The aurora card (Karan, Dec 29): the photograph on top with the headline over a dark scrim,
  // the mono overline naming the listing, and every figure in the serif. Every number is a
  // sourced Figure from the advisor's listing record (rule 6); see lib/listingFigures.ts.
  return <a className={'ks-plate'+(l.status==='Sold'?' sold':'')} href={href('/listings/'+l.number)}>
    <div className="ks-plate-photo">
      <Pic p={platePhoto(l.number)} className="ks-plate-img" sizes="(max-width:700px) 100vw, 640px"/>
      <span className="ks-plate-scrim" aria-hidden="true"/>
      <h3>{l.headline}</h3>
    </div>
    <div className="ks-plate-body">
      <p className="ks-plate-top"><span>{l.number} - {l.region}, {regionState(l.region)}</span>{l.sample&&<span className="ks-tag">Sample</span>}{l.visibility==='Private'&&<span className="ks-tag" title="Not on the public site. Kalling shared it with you.">Private</span>}{l.status!=='Live'&&<span className="ks-tag ks-tag-dark">{l.status}</span>}</p>
      <dl className="ks-plate-data">
        <div><dt>Asking price</dt><dd><Fig f={F.askingPrice}/></dd></div>
        <div><dt>Revenue</dt><dd><Fig f={F.revenue}/></dd></div>
        <div><dt>Earnings</dt><dd><Fig f={F.sde}/></dd></div>
        <div><dt>Agreements</dt><dd><Fig f={F.agreements}/></dd></div>
      </dl>
      {listingTags(l).length>0&&<ul className="ks-plate-tags" aria-label="Deal terms">{listingTags(l).map(t=><li key={t}>{t}</li>)}</ul>}
      {power?<p className={'ks-plate-badge power '+power.tone}>{power.text}</p>:l.status!=='Sold'&&fitsTypicalSba(l)&&<p className="ks-plate-badge" title="With 10% of the price in cash, the earnings cover typical SBA loan payments. The lender decides.">Fits a typical SBA loan</p>}
      <p className="ks-plate-foot"><span className="ks-plate-focus">{l.focus}</span><span className="ks-plate-cta">{l.status==='Sold'?'See the listing':'Read the teaser'}<Arrow/></span></p>
    </div>
  </a>;
}

export function ListingsPage({route}:{route:Route}){
  const {store}=useSession();const res=useAsync(()=>store.listings(),[store]);
  const q=route.query;const [f,setF]=useState<ListingFilter>({q:q.get('q')||'',state:(q.get('state') as 'NJ'|'NY')||'',region:(q.get('region') as Region)||'',focus:(q.get('focus') as Focus)||'',maxPrice:Number(q.get('max'))||0,recurringOnly:q.get('recurring')==='1',sellerFinancing:q.get('financing')==='1',realEstate:q.get('realestate')==='1',sort:(q.get('sort') as ListingFilter['sort'])||'newest'});
  useEffect(()=>{const p=new URLSearchParams();if(f.q)p.set('q',f.q);if(f.state)p.set('state',f.state);if(f.region)p.set('region',f.region);if(f.focus)p.set('focus',f.focus);if(f.maxPrice)p.set('max',String(f.maxPrice));if(f.recurringOnly)p.set('recurring','1');if(f.sellerFinancing)p.set('financing','1');if(f.realEstate)p.set('realestate','1');if(f.sort&&f.sort!=='newest')p.set('sort',f.sort);history.replaceState(null,'',href('/listings'+(p.size?'?'+p:'')));},[f]);
  const list=filterListings(res.data||[],f),open=list.filter(l=>l.status!=='Sold'),sold=list.filter(l=>l.status==='Sold'&&!l.sample);
  return <>
    <PageHeader overline="The marketplace" title="HVAC companies for sale"
      lede="Every listing is anonymous. Create a buyer profile and sign a listing’s confidentiality agreement to request the company name, financials and documents."
      action={<a className="ks-btn ks-btn-primary" href={href('/account?next=profile')}>Create a buyer profile<Arrow/></a>}/>
    <div className="ks-wrap ks-market">
      <form className="ks-filters" onSubmit={e=>e.preventDefault()} aria-label="Filter listings">
        <label className="ks-field"><span>Search</span><input type="search" value={f.q} onChange={e=>setF({...f,q:e.target.value})} placeholder="Refrigeration, Long Island…"/></label>
        <fieldset className="ks-seg"><legend>State</legend>{(['','NJ','NY'] as const).map(s=><label key={s||'all'}><input type="radio" name="state" checked={f.state===s} onChange={()=>setF({...f,state:s,region:''})}/>{s||'Both'}</label>)}</fieldset>
        <label className="ks-field"><span>Region</span><select value={f.region} onChange={e=>setF({...f,region:e.target.value as Region})}><option value="">Any region</option>{regions.filter(r=>!f.state||regionState(r)===f.state).map(r=><option key={r}>{r}</option>)}</select></label>
        <label className="ks-field"><span>Kind of work</span><select value={f.focus} onChange={e=>setF({...f,focus:e.target.value as Focus})}><option value="">Any</option>{focuses.map(x=><option key={x}>{x}</option>)}</select></label>
        <label className="ks-field"><span>Asking price up to</span><select value={f.maxPrice} onChange={e=>setF({...f,maxPrice:+e.target.value})}><option value={0}>Any price</option>{[750000,1500000,3000000,5000000].map(n=><option key={n} value={n}>{money(n)}</option>)}</select></label>
        <label className="ks-check"><input type="checkbox" checked={!!f.recurringOnly} onChange={e=>setF({...f,recurringOnly:e.target.checked})}/>Half or more from service and maintenance</label>
        <fieldset className="ks-filter-terms"><legend>Deal terms</legend>
          <label className="ks-check"><input type="checkbox" checked={!!f.sellerFinancing} onChange={e=>setF({...f,sellerFinancing:e.target.checked})}/>Seller financing</label>
          <label className="ks-check"><input type="checkbox" checked={!!f.realEstate} onChange={e=>setF({...f,realEstate:e.target.checked})}/>Real estate available</label>
        </fieldset>
      </form>
      <div>
        <header className="ks-mkt-toolbar">
          <p className="ks-count" aria-live="polite">{res.loading?'Loading listings…':`${open.length} ${open.length===1?'company':'companies'} for sale`}</p>
          <label className="ks-sort"><span>Sort</span><select value={f.sort} onChange={e=>setF({...f,sort:e.target.value as ListingFilter['sort']})}><option value="newest">Newest</option><option value="price-asc">Price, low to high</option><option value="price-desc">Price, high to low</option><option value="sde-desc">Earnings, high to low</option></select></label>
        </header>
        {res.error&&<p className="ks-error">{res.error}</p>}
        <div className="ks-plates">{open.map(l=><Nameplate key={l.id} l={l}/>)}</div>
        {!res.loading&&!open.length&&<div className="ks-empty"><p>No listings match. Widen the price or region, or create a buyer profile and we’ll tell you when one does.</p><a className="ks-btn" href={href('/account?next=profile')}>Get listing alerts</a></div>}
        {sold.length>0&&<><h2 className="ks-sold-head">Recently sold</h2><div className="ks-plates">{sold.map(l=><Nameplate key={l.id} l={l}/>)}</div></>}
      </div>
    </div>
    <BuyingPowerCorner/>
  </>;
}

export function ListingPage({id}:{id:string}){
  const s=useSession();const res=useAsync(()=>Promise.all([s.store.listing(id),s.store.me().catch(()=>null),s.store.questions(undefined).catch(()=>[])]),[s.store,id]);const round=useAsync(()=>res.data&&res.data[0].access==='Approved'?s.store.offerRound(res.data[0].id).catch(()=>null):Promise.resolve(null),[s.store,res.data]);const stories=useAsync(()=>s.store.execution.publicCases(),[s.store]);
  // ?pursue=1 (the feed's Pursue verb) opens the request card without a second click.
  const pursue=new URLSearchParams(location.search).get('pursue')==='1';
  const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[showNda,setShowNda]=useState(pursue);
  if(res.error)return <section className="ks-wrap ks-page-head"><h1>Listing not available</h1><p>{/not available|withdrawn|sold/i.test(res.error)?res.error:'This listing can\u2019t be shown right now. It may have been withdrawn, or something went wrong on our side. Try again in a moment.'}</p>{!s.buyerEmail&&/not available/i.test(res.error)&&<p>If Kalling shared a private listing with you, sign in with the email we wrote to.</p>}<div className="ks-actions">{!s.buyerEmail&&/not available/i.test(res.error)&&<a className="ks-btn ks-btn-primary" href={href('/account?next='+encodeURIComponent('/listings/'+id))}>Sign in</a>}<a className="ks-btn" href={href('/listings')}>Browse listings</a></div></section>;
  if(!res.data)return <section className="ks-wrap ks-page-head"><p>Loading…</p></section>;
  const [l,me,qs]=res.data,saved=me?.buyer.saved.includes(l.id),approved=l.access==='Approved'&&!!l.confidential.businessName,F=listingFigures(l);
  const offers=me?.offers.filter(o=>o.listingId===l.id)||[],questions=qs.filter(q=>q.listingId===l.id);
  async function act(fn:()=>Promise<void>,msg=''){setBusy(true);setError('');setNotice('');try{await fn();res.reload();if(msg)setNotice(msg);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
  return <article className="ks-listing">
    <section className="ks-wrap ks-listing-head">
      <a className="ks-back" href={href('/listings')}>All listings</a>
      <div className="ks-listing-title"><p>Listing {l.number} · {l.region}, {regionState(l.region)}{l.sample?' · Sample listing (fictional)':''}</p><h1>{l.headline}</h1>{l.visibility==='Private'&&<p className="ks-private-note">Shared with you privately. This listing is not on the public site, so please keep it to yourself.</p>}<p className="ks-listing-sub">{l.focus} · established {l.established} · {l.reason}</p></div>
      <dl className="ks-listing-numbers"><div><dt>Asking price</dt><dd><Fig f={F.askingPrice}/></dd></div><div><dt>Revenue</dt><dd><Fig f={F.revenue}/></dd></div><div><dt>Seller’s discretionary earnings</dt><dd><Fig f={F.sde}/></dd></div><div><dt>Price to earnings</dt><dd><Fig f={F.multiple}/></dd></div></dl>
      {l.status!=='Sold'&&<PriceCompare l={l}/>}
    </section>
    <div className="ks-wrap ks-listing-grid">
      <div className="ks-listing-main">
        {l.status!=='Live'&&<p className="ks-note">{l.status==='Sold'?'This company has been sold.':'This company has accepted a letter of intent. Backup offers may still be considered.'}</p>}
        <h2>About the company</h2><p className="ks-prose">{l.summary}</p>
        <h2>Highlights</h2><ul className="ks-checklist">{l.highlights.map(h=><li key={h}>{h}</li>)}</ul>
        {l.growth.length>0&&<><h2>Room to grow</h2><ul className="ks-checklist">{l.growth.map(h=><li key={h}>{h}</li>)}</ul></>}
        <h2>Operations</h2>
        <dl className="ks-specs"><div><dt>Employees</dt><dd><Fig f={F.employees}/></dd></div><div><dt>Field technicians</dt><dd><Fig f={F.technicians}/></dd></div><div><dt>Maintenance agreements</dt><dd><Fig f={F.agreements}/></dd></div><div><dt>Service and maintenance revenue</dt><dd><Fig f={F.recurringPct}/></dd></div><div><dt>Residential share</dt><dd><Fig f={F.residentialPct}/></dd></div><div><dt>Service vehicles</dt><dd><Fig f={F.vehicles}/></dd></div><div><dt>Facility</dt><dd>{l.realEstate}</dd></div><div><dt>Seller financing</dt><dd>{l.sellerFinancing?'Considered for qualified buyers':'Not offered'}</dd></div></dl>
        {['Live','Under LOI'].includes(l.status)&&<ListingReach l={l}/>}
        {['Live','Under LOI'].includes(l.status)&&<SbaCheck key={l.id} price={l.askingPrice} sde={l.sde} sellerFinancing={l.sellerFinancing}/>}
        {approved&&<section className="ks-confidential"><h2>Confidential details</h2><p className="ks-fine">Shared under your signed NDA. Don’t contact the business, its staff or customers directly.</p><dl className="ks-specs"><div><dt>Business</dt><dd>{l.confidential.businessName}</dd></div><div><dt>Location</dt><dd>{l.confidential.city}</dd></div>{l.confidential.website&&<div><dt>Website</dt><dd>{l.confidential.website}</dd></div>}</dl><p className="ks-prose">{l.confidential.details}</p></section>}
        {approved&&<BuyerDataRoom key={`${l.id}:${s.buyerEmail}:${s.room.mode}`} room={s.room} listingId={l.id} questions={questions} onAsked={res.reload} askAdvisor={question=>s.store.ask(l.id,question)}/>}
        {approved&&<section className="ks-qa"><h2>Questions for the advisor</h2>{questions.filter(q=>!q.itemId||q.side==='advisor').map(q=><div key={q.id} className={'ks-q '+q.side}><p>{q.body}</p><small>{q.side==='buyer'?'You':q.author} · {new Date(q.createdAt).toLocaleDateString()}</small></div>)}
          <form onSubmit={e=>{e.preventDefault();const t=e.currentTarget,v=String(new FormData(t).get('q'));void act(async()=>{await s.store.ask(l.id,v);t.reset();},'Question sent. Answers appear here.');}}><label className="ks-field"><span>Ask a question</span><textarea name="q" rows={2} required maxLength={3000}/></label><button className="ks-btn" disabled={busy}>Send question</button></form></section>}
        {approved&&round.data&&['Live','Under LOI'].includes(l.status)&&<OfferDeadline r={round.data}/>}
        {approved&&['Live','Under LOI'].includes(l.status)&&round.data?.open!==false&&<OfferForm l={l} busy={busy} submit={o=>act(()=>s.store.offer(l.id,o),'Offer submitted. Your advisor will be in touch.')}/>}
        {offers.length>0&&<section><h2>Your offers</h2><ul className="ks-offers">{offers.map(o=><li key={o.id}><span>{o.kind} · {money(o.price)} · close in {o.closeDays} days</span><b>{o.status}</b>{o.advisorNote&&<small>{o.advisorNote}</small>}{['Submitted','Shared with seller','Countered'].includes(o.status)&&<button className="ks-link" disabled={busy} onClick={()=>void act(()=>s.store.setOffer(o.id,'Withdrawn',''))}>Withdraw</button>}</li>)}</ul></section>}
      </div>
      <aside className="ks-listing-side">
        <div className="ks-access">
          {l.status==='Sold'?<><h2>Acquisition completed</h2><p>This listing is closed to new NDA and access requests.</p>{stories.data?.filter(c=>c.listingNumber===l.number).map(c=><a className="ks-btn" key={c.id} href={href('/stories/'+c.id)}>Read the seller-approved account</a>)}<a className="ks-link" href={href('/listings')}>Browse available listings</a></>:!s.buyerEmail?<><h2>Get the full details</h2><p>Sign in with a free buyer profile, sign this listing’s NDA, and an advisor reviews your request.</p><a className="ks-btn ks-btn-primary" href={href('/account?next='+encodeURIComponent('/listings/'+l.number))}>Sign in to request details</a></>
          :!me?<><h2>One more step</h2><p>Create your buyer profile so the advisor knows who you are.</p><a className="ks-btn ks-btn-primary" href={href('/account?next='+encodeURIComponent('/listings/'+l.number))}>Create buyer profile</a></>
          :!profileComplete(me.buyer)?<FinishProfile me={me} store={s.store} onDone={()=>{res.reload();setShowNda(true);}}/>
          :l.access==='Approved'?<><h2>You have access</h2><p>Your NDA was approved. Confidential details, questions and offers are open on this page.</p></>
          :l.access==='Pending'?<><h2>Request received</h2><p>An advisor is reviewing your profile and signed NDA, usually within one business day.</p></>
          :l.access==='Declined'?<><h2>Request declined</h2><p>This seller is looking for a different kind of buyer. Contact Kalling if you think that’s a mistake.</p></>
          :showNda?<NdaForm l={l} name={me.buyer.name} busy={busy} onCancel={()=>setShowNda(false)} submit={(n,a,m)=>act(async()=>{await s.store.requestAccess(l,n,a,m);setShowNda(false);},'NDA signed. Your request is with an advisor.')}/>
          :<><h2>Request the full details</h2><p>Sign this listing’s confidentiality agreement online. An advisor checks your profile, then shares the name, financials and documents.</p><button className="ks-btn ks-btn-primary" onClick={()=>setShowNda(true)}>Review and sign the NDA</button></>}
          {notice&&<p className="ks-ok" role="status">{notice}</p>}{error&&<p className="ks-error" role="alert">{error}</p>}
        </div>
        {me&&<button className="ks-btn ks-save" aria-pressed={!!saved} disabled={busy} onClick={()=>void act(()=>s.store.toggleSaved(l.id))}>{saved?'Saved to your list':'Save listing'}</button>}
      </aside>
    </div>
  </article>;
}

/** The progressive profile's second half: the two answers an advisor needs, asked the first
 * time they matter - right before a confidentiality request - and never earlier. */
function FinishProfile({me,store,onDone}:{me:{buyer:Buyer},store:{saveProfile(i:import('../../lib/brokerStore').BuyerProfileInput):Promise<void>},onDone:()=>void}){
  const [error,setError]=useState(''),[busy,setBusy]=useState(false);
  return <><h2>Two more answers first</h2><p>Your profile is enough to browse. To request a company's details, advisors also need your available funds and a few lines about you - sellers see a summary, never your contact details.</p>
    <form className="ks-finish" onSubmit={e=>{e.preventDefault();const d=new FormData(e.currentTarget);setBusy(true);setError('');
      void store.saveProfile({name:me.buyer.name,phone:me.buyer.phone,type:me.buyer.type,company:me.buyer.company,funds:String(d.get('funds')) as Buyer['funds'],financing:me.buyer.financing,experience:String(d.get('experience')),regions:me.buyer.regions,maxPrice:me.buyer.maxPrice,alerts:me.buyer.alerts,...me.buyer.timeline?{timeline:me.buyer.timeline}:{}})
        .then(onDone).catch((err:Error)=>setError(err.message)).finally(()=>setBusy(false));}}>
      <label className="ks-field"><span>Cash available for a down payment</span><select name="funds" required defaultValue="">{'' as string===''&&<option value="" disabled>Choose a range</option>}{fundBands.map(t=><option key={t}>{t}</option>)}</select></label>
      <label className="ks-field"><span>Your background</span><textarea name="experience" rows={4} required minLength={30} maxLength={1500} placeholder="Trade experience, businesses you've run, licenses you hold, and who would run the company day to day."/></label>
      {error&&<p className="ks-error" role="alert">{error}</p>}
      <button className="ks-btn ks-btn-primary" disabled={busy}>Save and continue to the agreement</button>
    </form></>;
}
function NdaForm({l,name,busy,submit,onCancel}:{l:ViewListing;name:string;busy:boolean;submit:(name:string,agreed:boolean,message:string)=>void;onCancel:()=>void}){
  const [agreed,setAgreed]=useState(false),[typed,setTyped]=useState('');
  return <form className="ks-nda" onSubmit={(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();submit(typed,agreed,String(new FormData(e.currentTarget).get('message')||''));}}>
    <h2>Confidentiality agreement</h2>
    <pre tabIndex={0} aria-label="Agreement text">{ndaText(l)}</pre>
    <label className="ks-check"><input type="checkbox" checked={agreed} onChange={e=>setAgreed(e.target.checked)}/>I have read and agree to these terms.</label>
    <label className="ks-field"><span>Type your full name to sign: {name}</span><input value={typed} onChange={e=>setTyped(e.target.value)} autoComplete="name" required/></label>
    <label className="ks-field"><span>Note to the advisor · optional</span><textarea name="message" rows={2} maxLength={1500} placeholder="Why this company fits you"/></label>
    <div className="ks-actions"><button className="ks-btn ks-btn-primary" disabled={busy||!agreed||typed.trim().toLowerCase()!==name.toLowerCase()}>Sign and request access</button><button type="button" className="ks-link" onClick={onCancel}>Cancel</button></div>
    <p className="ks-fine">We record your typed name, the date and a fingerprint of this exact text with your request.</p>
  </form>;
}
function OfferDeadline({r}:{r:RoundView}){
  return <section className={'ks-deadline'+(r.open?'':' closed')} id="offer-deadline" aria-live="polite">
    <h2>{r.open?'Offers are due '+deadlineText(r.closesAt):'The offer deadline has passed'}</h2>
    {r.open?<p><b>{timeLeft(r.closesAt)}.</b> Every approved buyer has the same date. Send your best terms by then; the owner reviews all offers together after it.</p>
      :<p>The deadline was {deadlineText(r.closesAt)}. New offers and changes are paused while the owner reviews what came in. Your advisor will tell you if the round reopens.</p>}
    {r.note&&<p className="ks-fine">From your advisor: {r.note}</p>}
  </section>;
}

function OfferForm({l,busy,submit}:{l:ViewListing;busy:boolean;submit:(o:Parameters<ReturnType<typeof useSession>['store']['offer']>[1])=>void}){
  return <div className="ks-offer"><h2>Make an offer</h2><OfferBuilder listing={l} busy={busy} submit={submit}/></div>;
}

export function AccountPage({route}:{route:Route}){
  const s=useSession();const res=useAsync(()=>s.store.me(),[s.store]);const next=route.query.get('next')||'';
  const door=buyerDoorBySlug(route.query.get('door')||'');
  const [error,setError]=useState(''),[saved,setSaved]=useState(false);
  const listings=useAsync(()=>s.store.listings(),[s.store]);
  const proofs=useAsync(()=>s.buyerEmail?s.store.verification.list():Promise.resolve([]),[s.store,s.buyerEmail]);
  if(!s.buyerEmail)return s.client?<CloudSignIn door={door}/>:<section className="ks-wrap ks-auth"><h1>Buyer sign in</h1>{door&&<p className="ks-door-note">The {door.name.toLowerCase()} door: sign in and your profile starts set up for it.</p>}<p>Use your email to save listings, sign NDAs and follow your requests.</p>
    <form onSubmit={e=>{e.preventDefault();s.signIn(String(new FormData(e.currentTarget).get('email')).trim().toLowerCase());}}><label className="ks-field"><span>Email</span><input name="email" type="email" required autoComplete="email" autoFocus/></label><button className="ks-btn ks-btn-primary">Continue</button></form>
    <p className="ks-fine">Demo marketplace: there’s no password and records stay in this browser.</p></section>;
  if(!res.data&&res.loading)return <section className="ks-wrap ks-page-head"><p>Loading…</p></section>;
  const me=res.data,editing=!me||next==='profile';
  const all=listings.data||[];
  return <section className="ks-wrap ks-account">
    <div className="ks-section-head"><h1>{me?`Welcome back, ${me.buyer.name.split(' ')[0]}`:'Create your buyer profile'}</h1><button className="ks-link" onClick={s.signOut}>Sign out of {s.buyerEmail}</button></div>
    {editing?<form className="ks-profile" onSubmit={e=>{e.preventDefault();const d=new FormData(e.currentTarget);setError('');if(parseAmount(String(d.get('maxPrice')||''))===null){setError('Enter the most you’d pay as an amount, like 3,000,000 or $3 million.');return;}void s.store.saveProfile({name:String(d.get('name')),phone:String(d.get('phone')),type:String(d.get('type')) as BuyerType,company:String(d.get('company')),funds:String(d.get('funds')) as Funds,financing:d.getAll('financing').map(String),experience:String(d.get('experience')),regions:d.getAll('regions').map(String) as Region[],maxPrice:parseAmount(String(d.get('maxPrice')||''))??0,timeline:String(d.get('timeline')) as BuyerTimeline,alerts:d.get('alerts')==='on'}).then(async()=>{
      // The box at the door (benchmark doc, matrix 2): the profile already names regions and a
      // budget, so the first save seeds the saved-search box from them and the 'Fits your box'
      // feed is live at once. Email stays off until the buyer gives explicit consent in Listing
      // alerts - this only sets the box, never a subscription. An existing box is never touched.
      await seedBoxFromProfile(s.store.alerts,d.getAll('regions').map(String) as Region[],parseAmount(String(d.get('maxPrice')||'')));
      setSaved(true);if(next&&next!=='profile')go(next);else{history.replaceState(null,'',href('/account'));res.reload();}}).catch(err=>setError(err.message));}}>
      {door&&!me&&(door.type?<p className="ks-door-note">You came through the {door.name.toLowerCase()} door, so the buyer type below is already chosen. Change anything that does not fit.</p>:<p className="ks-door-note">Co-buyers each create their own profile. Pick the type that fits you; when two verified buyers ask about the same listing together, Kalling pairs the profiles into one room.</p>)}
      <p className="ks-lede">Sellers see your buyer type and progress, not your contact details. Advisors use the rest to approve requests quickly.</p>
      <div className="ks-form-grid">
        <label className="ks-field"><span>Full legal name</span><input name="name" required defaultValue={me?.buyer.name} autoComplete="name"/></label>
        <label className="ks-field"><span>Phone · optional</span><input name="phone" defaultValue={me?.buyer.phone} autoComplete="tel"/></label>
        <label className="ks-field"><span>What kind of buyer are you?</span><select name="type" defaultValue={me?.buyer.type??door?.type??undefined}>{buyerTypes.map(t=><option key={t}>{t}</option>)}</select></label>
        <label className="ks-field"><span>Company or fund · optional</span><input name="company" defaultValue={me?.buyer.company}/></label>
        <label className="ks-field"><span>Cash available for a down payment</span><select name="funds" defaultValue={me?.buyer.funds??''}><option value="">I will add this later</option>{fundBands.map(t=><option key={t}>{t}</option>)}</select></label>
        <label className="ks-field"><span>Most you’d pay</span><input name="maxPrice" inputMode="numeric" defaultValue={me?.buyer.maxPrice?me.buyer.maxPrice.toLocaleString():''} placeholder="3,000,000"/></label>
        <label className="ks-field"><span>When do you want to buy?</span><select name="timeline" required defaultValue={me?.buyer.timeline||''}><option value="" disabled>Choose one</option>{buyerTimelines.map(t=><option key={t}>{t}</option>)}</select></label>
      </div>
      <fieldset className="ks-chips"><legend>How you’d pay</legend>{['SBA 7(a) loan','Cash','Seller note','Investor capital','Conventional bank loan'].map(f=><label key={f}><input type="checkbox" name="financing" value={f} defaultChecked={me?.buyer.financing.includes(f)}/>{f}</label>)}</fieldset>
      <fieldset className="ks-chips"><legend>Regions you’d consider</legend>{regions.map(r=><label key={r}><input type="checkbox" name="regions" value={r} defaultChecked={me?.buyer.regions.includes(r)}/>{r}</label>)}</fieldset>
      <label className="ks-field"><span>Your background - add it now, or the first time you request a company's details</span><textarea name="experience" rows={4} maxLength={1500} defaultValue={me?.buyer.experience} placeholder="Trade experience, businesses you’ve run, licenses you hold, and who would run the company day to day."/></label>
      <p className="ks-fine">After saving your profile, set explicit email preferences in Listing alerts. Email subscriptions start off.</p>
      {error&&<p className="ks-error" role="alert">{error}</p>}{saved&&<p className="ks-ok" role="status">Profile saved.</p>}
      <div className="ks-actions"><button className="ks-btn ks-btn-primary">Save profile</button>{me&&<a className="ks-link" href={href('/account')}>Cancel</a>}</div>
    </form>:<>
      <BuyerPlan input={{profile:true,financing:(proofs.data||[]).map(v=>v.status),access:me.access,offers:me.offers,alerts:s.store.alerts.preference}} offerHref={(()=>{const a=me.access.find(x=>x.status==='Approved'),l=a&&all.find(x=>x.id===a.listingId);return l?'/listings/'+l.number:undefined;})()}/>
      <Matches buyer={me.buyer} listings={all} exclude={me.access.map(a=>a.listingId)}/>
      <div className="ks-account-grid">
        <section id="buyer-requests"><h2>Your requests</h2>{me.access.length?<ul className="ks-offers">{me.access.map(a=>{const l=all.find(x=>x.id===a.listingId);return <li key={a.id}><a href={href('/listings/'+(l?.number||a.listingId))}>{l?.headline||'Listing'}</a><b>{a.status}</b><small>NDA signed {new Date(a.nda.signedAt).toLocaleDateString()}</small></li>;})}</ul>:<p className="ks-empty">No requests yet. Open a listing and sign its NDA to see the details.</p>}</section>
        <section><h2>Saved listings</h2>{me.buyer.saved.length?<div className="ks-plates ks-plates-tight">{all.filter(l=>me.buyer.saved.includes(l.id)).map(l=><Nameplate key={l.id} l={l}/>)}</div>:<p className="ks-empty">Save listings to compare them here.</p>}</section>

        <section><h2>Your profile</h2>{!profileComplete(me.buyer)&&<p className="ks-door-note">Your profile is enough to browse and the feed below is live. Two answers are still open - your available funds and a few lines about you - and they are asked the first time you request a company's details. <a href={href('/account?next=profile')}>Add them now</a> if you'd rather.</p>}<p>{me.buyer.type}{me.buyer.funds?' · '+me.buyer.funds+' available':''} · {me.buyer.regions.join(', ')||'any region'}</p><p className="ks-fine">Status: {me.buyer.status==='Verified'?'Legacy status. Review financing evidence below.':me.buyer.status==='Restricted'?'Restricted. Contact Kalling.':'Profile complete'}</p><a className="ks-btn" href={href('/account?next=profile')}>Edit profile</a></section>
      </div><ExecutionWorkspace store={s.store.execution} watermark={me.buyer.name+' | '+me.buyer.email}/><BuyerOffers store={s.store} offers={me.offers} refresh={res.reload}/><BuyerAlerts store={s.store.alerts} listings={all} buyer={me.buyer}/><BuyerVerification store={s.store.verification} name={me.buyer.company||me.buyer.name}/><BuyerLenderPreparation store={s.store.lenders} listings={all} verificationRef={verificationBadge(proofs.data?.[0]).status==='Verified'?proofs.data?.[0]?.id:undefined}/><OpenedHistory room={s.room}/><BuyerProfessionals/></>}
  </section>;
}

function CloudSignIn({door}:{door?:ReturnType<typeof buyerDoorBySlug>}){
  // Passwordless by default (benchmark doc, matrix 1): type an email, get a six-digit code,
  // sign in. The code confirms the email, so there is no separate confirmation step. The
  // password path stays for accounts that already have one, behind one quiet link.
  const {client}=useSession();
  const [view,setView]=useState<'code'|'verify'|'in'|'up'>('code');
  const [sentTo,setSentTo]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
  const run=(work:Promise<{error:{message:string}|null}>,after?:()=>void)=>{setBusy(true);setError('');setNotice('');void work.then(({error:e})=>{if(e)throw e;after?.();}).catch(err=>setError((err as Error).message)).finally(()=>setBusy(false));};
  const doorNote=door&&<p className="ks-door-note">The {door.name.toLowerCase()} door: sign in and your profile starts set up for it.</p>;
  if(view==='verify')return <section className="ks-wrap ks-auth"><h1>Enter your code</h1>
    <p>We emailed a six-digit code to {sentTo}. It is valid for a few minutes.</p>
    <form onSubmit={e=>{e.preventDefault();const code=String(new FormData(e.currentTarget).get('code')||'').trim();run(client!.auth.verifyOtp({email:sentTo,token:code,type:'email'}));}}>
      <label className="ks-field"><span>Six-digit code</span><input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required/></label>
      {error&&<p className="ks-error" role="alert">{error}</p>}{notice&&<p className="ks-ok" role="status">{notice}</p>}
      <button className="ks-btn ks-btn-primary" disabled={busy}>Sign in</button></form>
    <button className="ks-link" onClick={()=>run(client!.auth.signInWithOtp({email:sentTo,options:{shouldCreateUser:true}}),()=>setNotice('We sent a new code.'))}>Send a new code</button>
    <button className="ks-link" onClick={()=>{setView('code');setError('');setNotice('');}}>Use a different email</button></section>;
  if(view==='code')return <section className="ks-wrap ks-auth"><h1>Buyer sign in</h1>{doorNote}
    <p>Type your email and we send a six-digit code - no password to make or remember. New here? The same code creates your account.</p>
    <form onSubmit={e=>{e.preventDefault();const email=String(new FormData(e.currentTarget).get('email')||'').trim();run(client!.auth.signInWithOtp({email,options:{shouldCreateUser:true}}),()=>{setSentTo(email);setView('verify');});}}>
      <label className="ks-field"><span>Email</span><input name="email" type="email" required autoComplete="email"/></label>
      {error&&<p className="ks-error" role="alert">{error}</p>}
      <button className="ks-btn ks-btn-primary" disabled={busy}>Email me a code</button></form>
    <button className="ks-link" onClick={()=>{setView('in');setError('');}}>Use a password instead</button></section>;
  const mode=view;
  return <section className="ks-wrap ks-auth"><h1>{mode==='in'?'Sign in with a password':'Create a buyer account'}</h1>{doorNote}<p>Save listings, sign NDAs and follow your requests.</p>
    <form onSubmit={e=>{e.preventDefault();const d=new FormData(e.currentTarget),email=String(d.get('email')).trim(),password=String(d.get('password'));
      run(mode==='in'?client!.auth.signInWithPassword({email,password}):client!.auth.signUp({email,password,options:{emailRedirectTo:location.origin+href(door?'/account?next=profile&door='+door.slug:'/account')}}),()=>{if(mode==='up')setNotice('Check your email and click the confirmation link, then sign in.');});}}>
      <label className="ks-field"><span>Email</span><input name="email" type="email" required autoComplete="email"/></label>
      <label className="ks-field"><span>Password{mode==='up'?' · at least 12 characters':''}</span><input name="password" type="password" required minLength={12} autoComplete={mode==='up'?'new-password':'current-password'}/></label>
      {error&&<p className="ks-error" role="alert">{error}</p>}{notice&&<p className="ks-ok" role="status">{notice}</p>}
      <button className="ks-btn ks-btn-primary" disabled={busy}>{mode==='in'?'Sign in':'Create account'}</button></form>
    <button className="ks-link" onClick={()=>setView(mode==='in'?'up':'in')}>{mode==='in'?'New here? Create an account':'Already have an account? Sign in'}</button>
    <button className="ks-link" onClick={()=>{setView('code');setError('');setNotice('');}}>Email me a code instead</button></section>;
}
