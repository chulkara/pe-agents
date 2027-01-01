import {ExecutionWorkspace} from './execution/ExecutionWorkspace';
import {PartyProfessionals} from './pro/Professionals';
import type {ProfessionalStore} from '../lib/professionalStore';
import type {HelperStore} from '../lib/helperStore';
import {OwnerHelpers} from './pro/Helpers';
import {trustSummary} from '../lib/helpers';
import {useCallback,useEffect,useRef,useState,type ReactNode} from 'react';
import {Check,ChevronDown,Download,FileText,Lock,Send,Upload,X,Loader2,AlertTriangle,Paperclip} from 'lucide-react';
import {buyerStanding} from '../lib/buyerStanding';
import {SaleReadyView} from './saleReady/SaleReady';
import OwnerHome from './OwnerHome';
import {PortalMenu,TextSizeControl,pageFor,portalPages,textSizes,usePortalPage,useTextSize,type PortalPage} from './portalPages';
import type {Transaction} from '../lib/transactions';
import {saleStage} from '../lib/ownerHome';
import {welcomeToShow,possessive,portalProgress,privacyReminder,requestOrder,unread,type DocRequest,type PortalBundle,type PortalFile,type Buyer} from '../lib/portal';
import type {PortalStore} from '../lib/portalStore';
import './portal.css';
import {ProgressBar} from './design/ui';
import OwnerLetter,{SignedLetterLink} from './LetterView';
import IntakeNumbers from './IntakeNumbers';
import type {IntakeRun} from '../lib/intakePipeline';
import {AboutBusiness,MemorandumReview,TeaserReview} from './OwnerReview';
import OwnerDataRoom from './OwnerDataRoom';
import {OwnerOfferComparison} from './buyer/Offers';
import {OwnerOfferRound} from './buyer/OwnerOfferRound';
import {VerificationPill} from './buyer/Verification';
import type {DataRoomStore} from '../lib/dataRoomStore';

export const fmtDate=(d?:string)=>d?new Date(d.length===10?d+'T12:00:00':d).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'';
export const fmtSize=(n:number)=>n<1024*1024?Math.max(1,Math.round(n/1024))+' KB':(n/1024/1024).toFixed(1)+' MB';
const stageHelp:Record<Buyer['stage'],string>={'Introduced':'You have been introduced. No commitment on either side.','Interested':'They have said they would like to learn more.','Under NDA':'They signed a confidentiality agreement before seeing details.','Reviewing information':'They are reviewing the information you shared.','Offer made':'They have made an offer. Your contact will walk you through it.','Not proceeding':'They decided not to continue. Nothing further is shared with them.'};
const statusTone:Record<DocRequest['status'],string>={'Open':'neutral','In progress':'progress','Submitted':'sent','Accepted':'done','Needs changes':'attention','Not applicable':'muted'};
const ownerLabel:Record<DocRequest['status'],string>={'Open':'To do','In progress':'Saved, not sent yet','Submitted':'Sent for review','Accepted':'Complete','Needs changes':'Needs a change','Not applicable':'Not needed'};

export function usePortal(store:PortalStore,portalId:string){
  const [b,setB]=useState<PortalBundle|null>(null),[error,setError]=useState('');
  const refresh=useCallback(async()=>{try{setB(await store.load(portalId));setError('');}catch(e){setError(e instanceof Error?e.message:'Could not open the portal.');}},[store,portalId]);
  useEffect(()=>{void refresh();const t=setInterval(()=>{if(document.visibilityState!=='hidden')void refresh();},20000);return()=>clearInterval(t);},[refresh]);
  return {b,error,refresh};
}

/** `sample` is the public sample: nothing it does is saved in the browser, and Start over resets it all. */
export default function SellerPortal({store,portalId,preview=false,sample=false,top,room,pros,helpers,intake}:{store:PortalStore;portalId:string;preview?:boolean;sample?:boolean;top?:ReactNode;room?:DataRoomStore;pros?:ProfessionalStore;helpers?:HelperStore;intake?:IntakeRun}){
  const {b,error,refresh}=usePortal(store,portalId);
  // The transaction, not the stored stage, says what happened after an offer was chosen.
  const [txs,setTxs]=useState<Transaction[]>([]);
  useEffect(()=>{let live=true;const load=()=>store.execution.list().then(r=>{if(live)setTxs(r.map(x=>x.transaction).filter(t=>t.portalId===portalId));}).catch(()=>{/* execution may not be active */});void load();const t=setInterval(()=>{if(document.visibilityState!=='hidden')void load();},20000);return()=>{live=false;clearInterval(t);};},[store,portalId]);
  const seeing=useRef(''),[openState,setOpenState]=useState<string|null>(null),setOpenId=(id:string)=>setOpenState(id);
  // The Home line about the person the owner trusts: what they did, what waits for the owner's OK.
  const [trust,setTrust]=useState<{none:boolean;line:string;waiting:number}|undefined>();
  useEffect(()=>{if(!helpers||preview||b?.side!=='seller'||b?.portal.requestsHidden){setTrust(undefined);return;}let live=true;
    const load=()=>helpers.list(portalId).then(l=>{if(live)setTrust(trustSummary(l));}).catch(()=>{});void load();
    const t=setInterval(()=>{if(document.visibilityState!=='hidden')void load();},20000);return()=>{live=false;clearInterval(t);};},[helpers,preview,portalId,b?.side,b?.portal.requestsHidden,b]);
  // Pages (Dec 15): Home, Your business, Documents, Buyers and offers, Messages. Before the engagement letter is signed
  // only Home, Documents and Messages have anything in them. Hooks stay above the loading return.
  const isGated=!!b?.portal.requestsHidden&&b?.side==='seller';
  const pages:PortalPage[]=isGated?['home','documents','messages']:['home','business','documents','buyers','messages'];
  const [page,setPage]=usePortalPage(portalId,pages,!sample&&!preview),[size,setSize]=useTextSize(!sample),[pending,setPending]=useState('');
  // Messages count as read only once the Messages page is open, never on Home or another page, so a new message keeps
  // its badge until it is actually seen (follow-up from Codex's review of #107). New ones that arrive while the page is
  // open are read too.
  // One try per newest message, so a clock difference can never turn this into a loop of saves.
  useEffect(()=>{if(!b||preview||page!=='messages'||!unread(b))return;const newest=b.messages.length+':'+b.messages.reduce((t,m)=>m.createdAt>t?m.createdAt:t,'');if(seeing.current===newest)return;seeing.current=newest;
    void store.seen(portalId).then(refresh).catch(()=>{});},[b,preview,page,store,portalId,refresh]);
  // An unsent message survives moving between pages; it clears when sent.
  // The draft and its send live here, so switching pages mid-send neither loses the words nor allows a second send.
  const [draft,setDraft]=useState(''),[sending,setSending]=useState(false),[sendError,setSendError]=useState('');
  useEffect(()=>{if(!pending)return;const t=requestAnimationFrame(()=>requestAnimationFrame(()=>{document.getElementById(pending)?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});setPending('');}));return()=>cancelAnimationFrame(t);},[pending,page]);
  if(!b)return <div className="portal-shell"><div className="portal-loading">{error?<p role="alert" className="error-banner">{error}</p>:<><Loader2 className="spin"/>Opening your portal…</>}</div></div>;
  const p=b.portal,prog=portalProgress(b),waiting=b.requests.filter(r=>['Open','In progress','Needs changes'].includes(r.status)),newMessages=unread(b);
  const welcome=welcomeToShow(p.welcome||'',b.letters.some(l=>['Signed by owner','Countersigned'].includes(l.status)));
  const readOnly=preview||!b.canEdit,gated=!!p.requestsHidden&&b.side==='seller';
  const firstOpen=[...b.requests].filter(r=>!['Accepted','Not applicable','Submitted'].includes(r.status)).sort((x,y)=>requestOrder(x)-requestOrder(y))[0]?.id||'';
  const openId=openState??firstOpen;
  const go=(target:string)=>{if(target.startsWith('req-'))setOpenState(target.slice(4));setPage(pageFor(target));setPending(target);};
  const open=(pg:PortalPage)=>{setPage(pg);window.scrollTo({top:0});};
  const ownerSide=b.side==='seller'||preview,reviewsWaiting=b.reviews.filter(r=>r.status==='Waiting for owner').length;
  const badges:Partial<Record<PortalPage,number>>={documents:gated?0:waiting.length,messages:newMessages,business:reviewsWaiting,buyers:saleStage(b,txs)===4?0:b.buyers.filter(x=>x.stage==='Offer made').length};
  const title=portalPages.find(x=>x.id===page)!.title;
  return <div className="portal-shell pp">
    {top}
    {preview&&<p className="portal-preview" role="status"><Lock size={14}/>Preview of what {p.ownerName} sees. Actions are disabled here.</p>}
    {/* The aurora shell (Dec 29): on wide screens the pages sit in a left sidebar with the signed-in owner at its
        foot; on phones the sidebar gives way to the bottom menu. The advisor's preview keeps its compact row. */}
    {!preview&&<aside className="pp-side">
      <PortalMenu page={page} pages={pages} setPage={setPage} badges={badges} where="top"/>
      <div className="pp-side-who"><span className="pp-side-avatar" aria-hidden="true">{(p.ownerName.trim()[0]||'K').toUpperCase()}</span><span className="pp-side-name"><strong>{p.ownerName}</strong><small>{p.businessName}</small></span></div>
    </aside>}
    <div className="pp-main">
    <div className="pp-head"><p className="pp-business"><strong>{p.businessName}</strong><span>Private to you and {possessive(p.firmName)} team</span></p><TextSizeControl size={size} setSize={setSize}/></div>
    {preview&&<PortalMenu page={page} pages={pages} setPage={setPage} badges={badges} where="preview"/>}
    {error&&<p role="alert" className="error-banner">{error}</p>}
    <div className="pp-body" style={{zoom:textSizes[size].zoom}} data-page={page}>
      {page==='home'&&<>
        {ownerSide?<OwnerHome b={b} txs={txs} go={go} open={open} gated={gated} trust={trust}/>:<h1 className="oh-hello">{p.businessName}</h1>}
        {welcome&&<blockquote className="portal-welcome"><span>A note from {p.help.name.split(' ')[0]||p.firmName}</span>{welcome}</blockquote>}
      </>}

      {page==='business'&&<>
        <h1 className="pp-title">{title}</h1>
        <p className="pp-intro">What the business is worth today, what would raise the price, and the pages buyers will read. Nothing here is shown to a buyer without your approval.</p>
        {b.saleReady?.[0]&&<SaleReadyView snap={b.saleReady[0]} previous={b.saleReady[1]?.input} by={b.saleReady[0].by} marks={ownerSide?b.fixMarks||[]:undefined} onMark={b.side==='seller'&&!readOnly?async(key,status)=>{await store.markFix(portalId,key,status);await refresh();}:undefined}/>}
        <TeaserReview b={b} store={store} readOnly={readOnly} refresh={refresh}/>
        <MemorandumReview b={b} store={store} readOnly={readOnly} refresh={refresh}/>
        {/* The business story is for the memorandum buyers read; once the sale has closed it is no longer asked for. */}
        {saleStage(b,txs)<4&&<AboutBusiness b={b} store={store} readOnly={readOnly} refresh={refresh}/>}
      </>}

      {page==='documents'&&<>
        <h1 className="pp-title">{title}</h1>
        <OwnerLetter b={b} store={store} readOnly={readOnly} refresh={refresh}/>
        {gated?<section id="portal-requests" className="portal-section"><h2>Document requests</h2><p className="portal-empty">Your list of records to send opens here as soon as you sign the engagement letter.</p></section>:<>
          <section className="portal-summary" aria-label="Your progress">
            <p className="pp-progress-line"><strong>{prog.done} of {prog.total}</strong> requests complete{waiting.length?<>, <strong>{waiting.length}</strong> waiting for you</>:null}.</p>
            <div className="portal-progress"><ProgressBar done={prog.done} sent={prog.sent} total={prog.total} label="Document requests"/><p><i className="done"/>Complete <i className="sent"/>Sent for review <i/>Still to do</p></div>
          </section>
          <section id="portal-requests" className="portal-section"><h2>What we need from you</h2>
            <p className="portal-lede">Open a request to see what is needed, why, and who can see it. Your work saves as you go, so you can stop and come back. Send each one when it is ready.</p>
            <div className="portal-requests">{[...b.requests].sort((x,y)=>requestOrder(x)-requestOrder(y)).map(r=><RequestCard key={r.id} r={r} b={b} store={store} readOnly={readOnly} refresh={refresh} open={openId===r.id} setOpen={o=>setOpenId(o?r.id:'')}/>)}</div>
            {!b.requests.length&&<p className="portal-empty">Nothing requested yet.</p>}
          </section>
        </>}
        {!gated&&intake&&<IntakeNumbers run={intake}/>}
        <section id="portal-documents" className="portal-section portal-docs"><h2>Your documents</h2>
          {b.files.length||b.letters.some(l=>l.status==='Countersigned')?<ul className="k-keylines"><SignedLetterLink b={b}/>{b.files.map(f=><li key={f.id}><FileRow f={f} store={store}/>{(()=>{const used=b.requests.filter(r=>r.fileIds.includes(f.id)).map(r=>r.title);return <small>{used.length?'Used for '+used.join(', '):f.side==='firm'?'Added by '+p.firmName:'Not attached to a request yet'}</small>;})()}</li>)}</ul>:<p className="portal-empty">Documents you send appear here, so you never need to send the same one twice.</p>}
          <p className="portal-access"><Lock size={15}/>Stored privately. Opened only by you{b.access.team.length?' and '+b.access.team.length+' '+(b.access.team.length===1?'person':'people')+' at '+p.firmName:''}.</p>
        </section>
        {!gated&&<OwnerDataRoom room={room} portalId={portalId} readOnly={readOnly} firm={p.firmName}/>}
        {!gated&&!preview&&helpers&&b.side==='seller'&&<div className="portal-pros"><OwnerHelpers store={helpers} portalId={portalId} requests={b.requests} refresh={refresh}/></div>}
        {!gated&&!preview&&pros&&b.side==='seller'&&<div className="portal-pros"><PartyProfessionals store={pros} side="seller"/></div>}
      </>}

      {page==='buyers'&&<>
        <h1 className="pp-title">{title}</h1>
        <p className="pp-intro">Buyers see your name only after they sign a confidentiality agreement and {p.help.name.split(' ')[0]||p.firmName} approves them. Offers appear here side by side.</p>
        <ExecutionWorkspace store={store.execution} portalId={portalId} canWrite={!readOnly} hideWhenEmpty={b.side==='seller'} watermark={p.ownerName+' | '+p.ownerEmail}/>
        <OwnerOfferRound store={store} portalId={portalId}/>
        <OwnerOfferComparison store={store} portalId={portalId} readOnly={readOnly} txs={txs}/>
        <section id="portal-buyers" className="portal-section"><h2>Interested buyers</h2>
          {b.buyers.length?<div className="portal-buyers">{b.buyers.map(x=>{const st=buyerStanding(x,txs,stageHelp[x.stage]);return <article key={x.id}><div className="portal-buyer-head"><h3>{x.name}</h3><VerificationPill badge={x.verification} owner/><span className={'k-pill'+(st.tone?' k-pill-'+st.tone:'')}>{st.label}</span></div>{x.summary&&<p>{x.summary}</p>}<small>{st.help} Updated {fmtDate(x.updatedAt)}.</small></article>;})}</div>
            :<p className="portal-empty">No buyers yet. When one is interested, they appear here and {p.help.name.split(' ')[0]||p.firmName} tells you.</p>}
        </section>
      </>}

      {page==='messages'&&<>
        <h1 className="pp-title">{title}</h1>
        <Messages b={b} store={store} readOnly={readOnly} refresh={refresh} draft={draft} setDraft={setDraft} send={{busy:sending,setBusy:setSending,error:sendError,setError:setSendError}}/>
      </>}
    </div>
    </div>
    {!preview&&<PortalMenu page={page} pages={pages} setPage={setPage} badges={badges} where="bottom"/>}
  </div>;
}

export function FileRow({f,store}:{f:PortalFile;store:PortalStore}){
  const [err,setErr]=useState('');
  return <span className="portal-file"><Paperclip size={14}/><button className="text-link" onClick={()=>void store.download(f).then(blob=>{const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}).catch(e=>setErr(e.message))}>{f.name}</button><small>{fmtSize(f.size)}, {fmtDate(f.createdAt)}</small>{err&&<small className="portal-error">{err}</small>}<Download size={13} aria-hidden="true"/></span>;
}

type Upload={name:string;fraction:number;stage:string;error?:string;duplicate?:boolean};
function RequestCard({r,b,store,readOnly,refresh,open,setOpen}:{r:DocRequest;b:PortalBundle;store:PortalStore;readOnly:boolean;refresh:()=>Promise<void>;open:boolean;setOpen:(o:boolean)=>void}){
  const done=['Accepted','Not applicable'].includes(r.status);
  const [note,setNote]=useState(r.sellerNote),[saved,setSaved]=useState(''),[uploads,setUploads]=useState<Upload[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false),[drag,setDrag]=useState(false);
  const timer=useRef<ReturnType<typeof setTimeout>>(undefined),input=useRef<HTMLInputElement>(null);
  useEffect(()=>{if(!timer.current)setNote(r.sellerNote);},[r.sellerNote]);
  const locked=readOnly||done||r.status==='Submitted';
  const files=r.fileIds.map(id=>b.files.find(f=>f.id===id)).filter(Boolean) as PortalFile[];
  const reusable=b.files.filter(f=>!r.fileIds.includes(f.id));
  function noteChanged(v:string){setNote(v);setSaved('Saving…');clearTimeout(timer.current);timer.current=setTimeout(()=>{timer.current=undefined;void store.sellerNote(r.id,v).then(()=>{setSaved('Saved');void refresh();}).catch(e=>{setSaved('');setError(e.message);});},900);}
  async function add(list:FileList|File[]){
    setError('');const arr=[...list];setUploads(arr.map(f=>({name:f.name,fraction:0,stage:'Waiting'})));
    for(const [i,f] of arr.entries()){
      try{const out=await store.upload(r.id,f,(fraction,stage)=>setUploads(u=>u.map((x,j)=>j===i?{...x,fraction,stage}:x)));
        setUploads(u=>u.map((x,j)=>j===i?{...x,fraction:1,stage:out.duplicate?'You already provided this file on '+fmtDate(out.file.createdAt)+'. It is now linked here too.':'Saved',duplicate:out.duplicate}:x));}
      catch(e){setUploads(u=>u.map((x,j)=>j===i?{...x,error:e instanceof Error?e.message:'Upload failed.'}:x));}
      await refresh();
    }
  }
  async function act(fn:()=>Promise<void>){setBusy(true);setError('');try{await fn();await refresh();}catch(e){setError(e instanceof Error?e.message:'Something went wrong. Your saved work is kept.');}finally{setBusy(false);}}
  return <article id={'req-'+r.id} className={'portal-request '+statusTone[r.status]+(open?' open':'')}>
    <button className="portal-request-head" aria-expanded={open} aria-controls={'req-body-'+r.id} onClick={()=>setOpen(!open)}>
      <span className="portal-request-icon">{r.status==='Accepted'?<Check size={16}/>:r.status==='Needs changes'?<AlertTriangle size={16}/>:<FileText size={16}/>}</span>
      <span className="portal-request-title"><strong>{r.title}</strong><small><span className={'portal-dot '+statusTone[r.status]}/>{ownerLabel[r.status]}{r.due&&!done?', requested by '+fmtDate(r.due):''}{files.length?', '+files.length+' '+(files.length===1?'document':'documents'):''}</small></span>
      <ChevronDown size={18} className="portal-chevron"/>
    </button>
    {open&&<div className="portal-request-body" id={'req-body-'+r.id}>
      {r.status==='Needs changes'&&r.reviewNote&&<p className="portal-review-note"><AlertTriangle size={15}/><span><strong>What needs to change</strong>{r.reviewNote}</span></p>}
      {r.status==='Accepted'&&r.reviewNote&&<p className="portal-review-note ok"><Check size={15}/><span>{r.reviewNote}</span></p>}
      <dl className="portal-explain">
        <div><dt>What we need</dt><dd>{r.needed}</dd></div>
        <div><dt>Why it matters</dt><dd>{r.why}</dd></div>
        <div><dt>Who can see it</dt><dd>{r.sharing}<small><Lock size={12}/>Can be opened by you{b.access.team.length?' and '+b.access.team.join(', '):''}.</small></dd></div>
        <div><dt>Questions about this request</dt><dd>{r.contact.name}, <a href={'mailto:'+r.contact.email}>{r.contact.email}</a>{r.contact.phone?<>, <a href={'tel:'+r.contact.phone.replace(/[^\d+]/g,'')}>{r.contact.phone}</a></>:null}</dd></div>
      </dl>
      {files.length>0&&<ul className="portal-attached">{files.map(f=><li key={f.id}><FileRow f={f} store={store}/>{!locked&&<button className="icon-btn" aria-label={'Remove '+f.name+' from this request'} disabled={busy} onClick={()=>void act(()=>store.unlink(r.id,f.id))}><X size={14}/></button>}</li>)}</ul>}
      {!locked&&<>
        <div className={'portal-drop'+(drag?' drag':'')} onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);if(e.dataTransfer.files.length)void add(e.dataTransfer.files);}}>
          <Upload size={20}/><p><strong>Add documents.</strong> <span className="portal-drag-hint">Drag files here, or choose them. </span>Each file saves as soon as it uploads.</p><button type="button" className="btn portal-choose" onClick={()=>input.current?.click()}>Choose files</button><small>PDF, images, Word, Excel, CSV or text, up to 10 MB each. {privacyReminder}</small>
          <input ref={input} type="file" multiple hidden aria-label={'Add documents for '+r.title} accept=".pdf,.png,.jpg,.jpeg,.txt,.csv,.xls,.xlsx,.doc,.docx" onChange={e=>{const l=e.target.files;if(l?.length)void add([...l]);e.target.value='';}}/>
        </div>
        {uploads.length>0&&<ul className="portal-uploads" aria-live="polite">{uploads.map((u,i)=><li key={i} className={u.error?'failed':u.fraction>=1?'ok':''}><span>{u.name}</span><small>{u.error||u.stage}</small>{!u.error&&u.fraction<1&&<span className="portal-upload-bar"><span style={{width:Math.round(u.fraction*100)+'%'}}/></span>}</li>)}</ul>}
        {reusable.length>0&&<label className="field portal-reuse"><span>Or use a document you already provided</span><select value="" disabled={busy} onChange={e=>{const id=e.target.value;if(id)void act(()=>store.link(r.id,id));}}><option value="">Choose a document…</option>{reusable.map(f=><option key={f.id} value={f.id}>{f.name}, {fmtDate(f.createdAt)}</option>)}</select></label>}
        <label className="field portal-note"><span>Note for {b.portal.firmName.split(' ')[0]}, optional <em aria-live="polite">{saved}</em></span><textarea rows={3} maxLength={2000} value={note} onChange={e=>noteChanged(e.target.value)} placeholder="For example: the 2023 return is with my accountant and will follow next week."/></label>
        <div className="portal-request-actions"><button className="btn primary" disabled={busy||(!files.length&&note.trim().length<5)} onClick={()=>void act(async()=>{clearTimeout(timer.current);timer.current=undefined;if(note!==r.sellerNote)await store.sellerNote(r.id,note);await store.submit(r.id);})}><Send size={15}/>Send for review</button><small>{files.length||note.trim().length>=5?'You can still message your contact after sending.':'Add a document, or a note explaining why you can’t provide one.'}</small></div>
      </>}
      {r.status==='Submitted'&&<p className="portal-sent"><Check size={15}/>Sent {fmtDate(r.submittedAt)}. {b.portal.firmName} will review it and let you know if anything else is needed.{r.sellerNote&&<span>Your note: “{r.sellerNote}”</span>}</p>}
      {error&&<p className="error-banner" role="alert">{error}</p>}
    </div>}
  </article>;
}

type SendState={busy:boolean;setBusy:(b:boolean)=>void;error:string;setError:(e:string)=>void};
export function Messages({b,store,readOnly,refresh,draft,setDraft,send}:{b:PortalBundle;store:PortalStore;readOnly:boolean;refresh:()=>Promise<void>;draft?:string;setDraft?:(s:string)=>void;send?:SendState}){
  const [own,setOwn]=useState(''),text=draft??own,setText=setDraft??setOwn;const [ownBusy,setOwnBusy]=useState(false),[ownError,setOwnError]=useState('');
  const busy=send?send.busy:ownBusy,setBusy=send?send.setBusy:setOwnBusy,error=send?send.error:ownError,setError=send?send.setError:setOwnError;const thread=useRef<HTMLDivElement>(null);
  // Keep the newest message in view by scrolling the thread itself, never the page.
  const me=b.side;useEffect(()=>{const t=thread.current;if(t)t.scrollTop=t.scrollHeight;},[b.messages.length]);
  return <section id="portal-messages" className="portal-section portal-messages"><h2>Messages</h2>
    <div ref={thread} className="portal-thread" aria-live="polite">{b.messages.map(m=><div key={m.id} className={'portal-msg '+(m.side===me?'mine ':'theirs ')+m.side}><p>{m.body}</p><small>{m.side===me?'You':m.author}, {new Date(m.createdAt).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}</small></div>)}{!b.messages.length&&<p className="portal-empty">No messages yet. Ask anything and {b.portal.help.name.split(' ')[0]} will reply here.</p>}</div>
    {me==='seller'&&<p className="portal-contact"><span>Or reach {b.portal.help.name} directly:</span> <a href={'mailto:'+b.portal.help.email}>{b.portal.help.email}</a>{b.portal.help.phone&&<>, <a href={'tel:'+b.portal.help.phone.replace(/[^\d+]/g,'')}>{b.portal.help.phone}</a></>}</p>}
    {!readOnly&&<form onSubmit={e=>{e.preventDefault();if(busy||!text.trim())return;setBusy(true);setError('');void store.message(b.portal.id,text).then(async()=>{setText('');await store.seen(b.portal.id).catch(()=>{});await refresh();}).catch(err=>setError(err.message)).finally(()=>setBusy(false));}}>
      <label className="sr-only" htmlFor={'msg-'+b.portal.id}>Message</label><textarea id={'msg-'+b.portal.id} rows={2} maxLength={4000} value={text} readOnly={busy} onChange={e=>setText(e.target.value)} placeholder={me==='seller'?'Write to '+b.portal.firmName+'…':'Write to '+b.portal.ownerName+'…'}/><button className="btn primary" disabled={busy||!text.trim()}><Send size={14}/>Send</button></form>}
    {error&&<p className="error-banner" role="alert">{error}</p>}
  </section>;
}
