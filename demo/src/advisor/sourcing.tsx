// Only fictional licenses are loaded here. The hosted store records decisions, not prospect records.
import {useEffect,useMemo,useRef,useState} from 'react';
import {importRecords,emptySourcing,draftLetter,sourcingSummary,optedOutEmail,releasableLetter,staleApproval,disagreement,type SourcingState,type ProspectStatus,type Decision} from '../../lib/sourcing';
import {sampleSourcing} from '../../lib/sourcingSample';
import {rankWithSignals,usd,type RichProspect,type SizeFilter,type Tier} from '../../lib/prospects';
import {ownerBrief,letterDetails} from '../../lib/ownerBrief';
import {OwnerBriefView} from './ownerBrief';
import {ReplyPanel,ReplySummary,type ReplySave} from './replies';
import {followUpLetter,followUpKind,followUpDue,answeredLatest} from '../../lib/followUps';
import {followUpRule} from '../../lib/replies';
import {useAdvisor} from './data';
import {localSourcingStore,type SourcingDecisionStore} from '../../lib/sourcingStore';
import {regions,type Region} from '../../lib/brokerage';
import {Button,StatusPill,Panel,EmptyState,Field} from '../design/ui';
import {emailParts,mailto,subjectFor,toEmail,toLetter,type Channel,type EmailKind} from '../../lib/emails';
import {buildFromLists,detectList,filterRows,lineFilter,listNames,reportLine,type ListKind,type ListReport} from '../../lib/publicLists';
import {outreachBlock,type ListOrigin,type OutreachClearance} from '../../lib/outreach';
import {publishedEmails,readOwnerWebsite} from '../../lib/ownerWebsite';

const tone=(t:Tier)=>t==='Contact first'?'green':t==='Worth a letter'?'peri':t==='Check first'?'warn':'plain';
// Kalling's postal address goes on every email. It is the firm's own address, kept in this browser for convenience.
const POSTAL_KEY='kalling.sourcing.postal';
const readPostal=()=>{try{return localStorage.getItem(POSTAL_KEY)||'';}catch{return '';}};
const keepPostal=(v:string)=>{try{localStorage.setItem(POSTAL_KEY,v);}catch{/* Not kept between visits. */}};
const njRegions=regions.filter(r=>/Jersey/.test(r)),nyRegions=regions.filter(r=>!/Jersey/.test(r));

export function SourcingPanel({actor,hostedStore,canApprove}:{actor:string;hostedStore?:SourcingDecisionStore;canApprove:boolean}){
  const store=useMemo(()=>hostedStore??localSourcingStore(actor),[hostedStore,actor]);
  const hosted=store.mode==='cloud';
  const [s,setS]=useState<SourcingState>(emptySourcing),[region,setRegion]=useState<Region|''>(''),[size,setSize]=useState<SizeFilter>('target'),[shown,setShown]=useState(10);
  const [brief,setBrief]=useState('');const buyers=useAdvisor().d?.buyers||[];
  const [open,setOpen]=useState(''),[mode,setMode]=useState<'first'|'follow'>('first'),[replying,setReplying]=useState(''),[draft,setDraft]=useState(''),[contact,setContact]=useState(''),[postal,setPostal]=useState(readPostal),[channel,setChannelState]=useState<Channel>('Letter'),[emailTo,setEmailTo]=useState(''),[kind,setKind]=useState<EmailKind>('first'),[err,setErr]=useState(''),[msg,setMsg]=useState('');
  const [siteFor,setSiteFor]=useState(''),[siteUrl,setSiteUrl]=useState(''),[siteNote,setSiteNote]=useState('');
  // The hosted database's clearance ('missing' before that update). Until it loads, nothing is approved.
  const [dbClearance,setDbClearance]=useState<OutreachClearance|null|'missing'|'loading'>('loading');
  const [origin,setOrigin]=useState<ListOrigin>('sample'),[reports,setReports]=useState<ListReport[]>([]),[reading,setReading]=useState('');
  const [loadState,setLoadState]=useState<'loading'|'ready'|'failed'>('loading'),[loadAttempt,setLoadAttempt]=useState(0),[busy,setBusy]=useState(false);
  const today=new Date().toISOString().slice(0,10);
  useEffect(()=>{let live=true;if(!store.clearance){setDbClearance('missing');return;}
    void store.clearance().then(c=>{if(live)setDbClearance(c);}).catch(()=>{if(live)setDbClearance(null);});return ()=>{live=false;};},[store]);
  /** Why approving or sending is held. Hosted: the database's clearance for every record; local: only real lists. */
  const heldBy=(c:typeof dbClearance,ch:'Letter'|'Email')=>c==='loading'?'Checking whether outreach is cleared…'
    :hosted&&c!=='missing'?outreachBlock('hosted',ch,c):outreachBlock(origin,ch);
  const held=(ch:'Letter'|'Email'='Letter')=>heldBy(dbClearance,ch);
  const {prospects:ranked,hiddenBySize}=useMemo(()=>rankWithSignals(s,today,{region,size}),[s,today,region,size]),sum=sourcingSummary(s,ranked);
  const due=ranked.filter(p=>followUpDue(p.decision,today)?.due).length;

  useEffect(()=>{
    let active=true;
    setLoadState('loading');setErr('');
    void store.list().then(decisions=>{
      if(!active)return;
      setS(latest=>({...latest,...decisions}));setLoadState('ready');
    }).catch((error:Error)=>{
      if(!active)return;
      setErr(error.message);setLoadState('failed');
    });
    return ()=>{active=false;};
  },[store,loadAttempt]);

  function loadSample(){
    const {records,sources}=sampleSourcing();
    setS(latest=>({...importRecords(latest,records,'the fictional sample lists'),sources}));
    setOrigin('sample');setReports([]);
    setMsg(`Loaded ${records.length} fictional owners from ${sources.labels.length} sample lists: licenses, state filings, websites and reviews.`);setErr('');
  }

  /** Real public lists, read in this browser. Only heating and cooling rows are kept, and nothing from the files is saved. */
  async function loadLists(files:FileList|null){
    if(!files?.length)return;
    setBusy(true);setErr('');setMsg('');setReports([]);
    try{
      const read:{kind:ListKind;file:string;result:Awaited<ReturnType<typeof filterRows>>}[]=[];
      for(const f of Array.from(files)){
        const kind=detectList((await f.slice(0,65536).text()).split(/\r?\n/)[0]||'');
        if(!kind)throw Error(`${f.name} is not one of the three lists. Use the New Jersey HVACR licensee list, New York's Active Corporations file, or New York City's DCWP licenses, as downloaded.`);
        setReading(`Reading ${f.name}…`);
        const result=await filterRows(f.stream(),lineFilter[kind],n=>setReading(`Reading ${f.name}: ${n.toLocaleString('en-US')} rows so far…`));
        read.push({kind,file:f.name,result});
      }
      const built=buildFromLists(read);
      setS(latest=>({...importRecords(latest,built.records,built.source),sources:built.sources}));
      setOrigin('public lists');setReports(built.reports);setShown(10);
      setMsg(`Loaded ${built.records.length.toLocaleString('en-US')} owners from ${read.length} public list${read.length===1?'':'s'}. Nothing from the files is saved; reload them next time.`);
    }catch(error){setErr((error as Error).message);}
    finally{setBusy(false);setReading('');}
  }

  // What the owner had said when a follow-up was opened: approving it waits on the same reply and contact date, so a
  // reply recorded meanwhile (by anyone) sends the draft back for review (Codex review of #109).
  const openedOn=useRef<Record<string,string>>({});
  const owner=(d:Decision|undefined)=>JSON.stringify([d?.reply?.receivedOn,d?.reply?.kind,d?.reply?.text,d?.followUpOn]);
  async function refreshDecisions(){
    const snapshot=await store.list();
    setS(latest=>({...latest,...snapshot}));
    return snapshot;
  }

  async function startLetter(p:RichProspect){
    if(p.conflict){setErr(HELD_CONFLICT);return;}
    const license=p.key;
    setBusy(true);setErr('');setMsg('');
    try{
      const current=hosted?(await refreshDecisions()).decisions[license]:p.decision;
      if(current?.status==='Do not contact')throw Error('This owner is marked do not contact.');
      if(current&&current.status!=='New'&&current.status!=='Letter drafted')throw Error('This letter has already moved to the next step.');
      setOpen(license);setMode('first');setReplying('');setKind('first');
      const how=current?.channel||'Letter';setChannelState(how);setEmailTo(current?.emailTo||'');
      const fresh=draftLetter(p,{name:actor,firm:'Kalling',email:contact},letterDetails(p));
      setDraft(current?.letter||(how==='Email'?asEmail(fresh,'first',p):fresh));
    }catch(error){setErr((error as Error).message);}
    finally{setBusy(false);}
  }

  /** Opens the next letter: a second or last letter when there was no reply, or an answer to a reply. */
  async function startFollowUp(p:RichProspect){
    if(p.conflict){setErr(HELD_CONFLICT);return;}
    const license=p.key;
    setBusy(true);setErr('');setMsg('');
    try{
      const current=hosted?(await refreshDecisions()).decisions[license]:p.decision;
      openedOn.current[license]=owner(current);
      const how=current?.channel||'Letter';
      const next=followUpKind(current);
      if(current?.status==='Follow-up drafted'&&current.letter){setOpen(license);setMode('follow');setReplying('');setKind(next||'second');setChannelState(how);setEmailTo(current.emailTo||'');setDraft(current.letter);return;}
      if(!current||!next)throw Error('No follow-up letter fits where this owner stands.');
      setOpen(license);setMode('follow');setReplying('');setKind(next);setChannelState(how);setEmailTo(current.emailTo||'');
      const fresh=followUpLetter(next,p.record,{name:actor,firm:'Kalling',email:contact},letterDetails(p),{firstMailedAt:current.mailedAt,repliedOn:current.reply?.receivedOn});
      setDraft(how==='Email'?asEmail(fresh,next,p):fresh);
    }catch(error){setErr((error as Error).message);}
    finally{setBusy(false);}
  }

  function asEmail(text:string,k:EmailKind,p:RichProspect){
    return toEmail(text,{subject:subjectFor(k,letterDetails(p).business||p.business),postal});
  }

  /** Letter or email for the next letter. The draft is rewritten to match, and the choice is saved for the firm. */
  async function chooseChannel(p:RichProspect,how:Channel){
    const license=p.key;
    setBusy(true);setErr('');setMsg('');
    try{
      const saved=await store.channel(license,{channel:how,emailTo:how==='Email'?emailTo:undefined});
      setS(latest=>({...latest,decisions:{...latest.decisions,[license]:saved}}));
      setChannelState(how);setEmailTo(saved.emailTo||emailTo);
      setDraft(current=>how==='Email'?asEmail(current,kind,p):toLetter(current));
    }catch(error){setErr((error as Error).message);}
    finally{setBusy(false);}
  }

  /** Saves a changed email address before the draft or approval that depends on it. */
  async function keepEmailTo(p:RichProspect){
    const license=p.key,typed=emailTo.trim().toLowerCase();
    if(channel!=='Email'||typed===(s.decisions[license]?.emailTo||''))return;
    if(!typed)throw Error("Add the owner's email address, or choose letter instead.");
    const saved=await store.channel(license,{channel:'Email',emailTo:typed});
    setS(latest=>({...latest,decisions:{...latest.decisions,[license]:saved}}));
  }

  /** Reads an owner's own website through the page reader. The pages stay in this browser while the list is open. */
  async function readSite(p:RichProspect){
    // The website belongs to the record (the brief cites it), not to the id a decision is saved under.
    const no=p.record.licenseNo;
    setBusy(true);setErr('');setMsg('');setSiteNote('');
    try{
      const {snapshot,failed}=await readOwnerWebsite(siteUrl,{businessName:p.business||'',licenseNo:no,by:actor,
        onPage:(n,url)=>setSiteNote(`Reading page ${n} of up to 4: ${new URL(url).pathname==='/'?'home page':new URL(url).pathname}…`)});
      setS(latest=>{const src=latest.sources||{filings:[],websites:[],reviews:[],labels:[]};
        return {...latest,sources:{...src,websites:[...src.websites.filter(w=>w.chosenFor!==no),snapshot]}};});
      setSiteFor('');setSiteUrl('');
      setMsg(`Read ${snapshot.pages.length} page${snapshot.pages.length===1?'':'s'} from ${snapshot.site}. The ranking and the brief now use what ${snapshot.pages.length===1?'it says':'they say'}, each fact linked to its page.${failed.length?` ${failed.length} page${failed.length===1?'':'s'} could not be read.`:''} Pages are kept only while this list is open.`);
    }catch(error){setErr((error as Error).message);}
    finally{setBusy(false);setSiteNote('');}
  }

  async function saveReply(p:RichProspect,x:ReplySave){
    await decide(p,x.status,undefined,{reply:x.reply,followUpOn:x.followUpOn,note:x.note});
  }

  const HELD_CONFLICT='This owner\'s records disagree, so letters wait until a person settles which one is right.';
  async function decide(p:RichProspect,status:ProspectStatus,letter?:string,extra:{reply?:ReplySave['reply'];followUpOn?:string;note?:string}={}){
    const {name}=p.record,licenseNo=p.key;
    // While an owner's records disagree, no letter is drafted, approved or sent until a person settles it; a reply, a no
    // or an opt-out can still be recorded (Codex reviews of #129).
    const back=(p.decision?.status==='Letter approved'||p.decision?.status==='Follow-up approved')&&(status==='Letter drafted'||status==='Follow-up drafted');
    const outreach=!back&&['Letter drafted','Letter approved','Mailed','Follow-up drafted','Follow-up approved'].includes(status);
    if(p.conflict&&outreach)throw Error(HELD_CONFLICT);
    setBusy(true);setErr('');setMsg('');
    try{
      if(outreach&&hosted&&disagreement((await refreshDecisions()).decisions,p.ids))throw Error(HELD_CONFLICT);
      const hold=['Letter approved','Follow-up approved','Mailed'].includes(status)?held(status==='Mailed'?p.decision?.channel||'Letter':channel):null;
      if(hold)throw Error(hold);
      if(letter!==undefined)await keepEmailTo(p);
      if((status==='Follow-up approved'||status==='Follow-up drafted')&&licenseNo in openedOn.current){
        const now=hosted?(await refreshDecisions()).decisions[licenseNo]:p.decision;
        if(owner(now)!==openedOn.current[licenseNo])throw Error('A new reply or contact date was recorded since you opened this follow-up. Close it and open it again to read what the owner said.');
      }
      // A follow-up is saved as a draft before it is approved, so its history shows both steps.
      if(status==='Follow-up approved'&&p.decision?.status!=='Follow-up drafted'){
        const drafted=await store.decide(licenseNo,{status:'Follow-up drafted',letter});
        setS(latest=>({...latest,decisions:{...latest.decisions,[licenseNo]:drafted}}));
      }
      // An approval carries what the approver sees on screen, so a change someone made meanwhile stops it.
      const seen=status==='Letter approved'||status==='Follow-up approved'?{expect:{channel,...(channel==='Email'?{emailTo:emailTo.trim().toLowerCase()}:{})}}:{};
      const saved=await store.decide(licenseNo,{status,letter,...extra,...seen});
      // An opt-out is saved under every id the owner has (a city license and its state filing), so it holds whichever
      // lists are loaded next time (Codex review of #112).
      const also:Record<string,Decision>={};
      if(saved.status==='Do not contact')for(const alias of p.ids.filter(i=>i!==licenseNo)){
        const prev=(await store.list()).decisions[alias];
        if(prev?.status!=='Do not contact')also[alias]=await store.decide(alias,{status:'Do not contact',note:`Same owner as ${licenseNo}, who asked not to be contacted.`});
      }
      setReplying(current=>current===licenseNo?'':current);
      setS(latest=>({...latest,decisions:{...latest.decisions,...also,[licenseNo]:saved},
        doNotContact:saved.status==='Do not contact'?[...new Set([...latest.doNotContact,licenseNo,...Object.keys(also)])]:latest.doNotContact}));
      setOpen(current=>current===licenseNo?'':current);
      if((status==='Letter approved'||status==='Follow-up approved')&&saved.channel==='Email')setMsg(`Saved. Email to ${name} approved by ${saved.approvedBy}. Send it from your own email app, then mark it sent. Kalling does not send email.`);
      else if(status==='Letter approved'||status==='Follow-up approved')setMsg(`Saved. ${status==='Follow-up approved'?'Follow-up':'Letter'} to ${name} approved by ${saved.approvedBy}. Print and mail it, then mark it mailed.`);
      else if(status==='Mailed'&&saved.channel==='Email')setMsg(`Saved. Email to ${name} marked sent.`);
      else if(status==='Follow up later')setMsg(`Saved. Write to ${name} again on ${saved.followUpOn}.`);
      else if(extra.reply&&status==='Replied')setMsg(`Saved. ${name}'s reply is recorded as ${extra.reply.kind.toLowerCase()}.`);
      else if(status==='Do not contact')setMsg(hosted?`Saved. ${name} is marked do not contact and will stay off future lists.`:
        `Saved. ${name} is marked do not contact and hidden from this list until you leave this page.`);
      else setMsg(`Saved. ${name}: ${status.toLowerCase()}.`);
    }catch(error){
      setErr((error as Error).message);
      // Refresh the status after another advisor's decision, keeping a draft that is still editable.
      if(hosted){
        try{
          const latest=(await refreshDecisions()).decisions[licenseNo];
          if(latest&&!['New','Letter drafted','Follow-up drafted'].includes(latest.status))setOpen(current=>current===licenseNo?'':current);
          // Show how the letter goes now, so the approver checks what changed before approving again.
          else if(latest&&open===licenseNo){setChannelState(latest.channel||'Letter');setEmailTo(latest.emailTo||'');}
        }catch{/* The save error is the actionable message. */}
      }
    }finally{setBusy(false);}
  }

  /** The approved letter or email as it stands now: refreshed from the firm's decisions first, and refused if this owner
   *  moved on or anyone at the address has since asked not to be contacted (fourth review of #111). */
  async function releasable(p:RichProspect){
    if(p.conflict)throw Error(HELD_CONFLICT);
    const fresh=hosted?await refreshDecisions():s;
    // Read again: another advisor may have saved a different step under one of this owner's other ids meanwhile (Codex
    // review of #129).
    if(disagreement(fresh.decisions,p.ids))throw Error(HELD_CONFLICT);
    const d=releasableLetter(fresh,p.key);
    if(staleApproval({record:p.record,decision:d}))throw Error('The loaded list now names this owner differently from the approved letter. Send it back for review first.');
    // The clearance in force now, read again: a letter approved under wider clearance is not handed off after it
    // narrows (fourth review of #112).
    let c=dbClearance;
    if(hosted&&store.clearance){c=await store.clearance().catch(()=>null);setDbClearance(c);}
    const hold=heldBy(c,d.channel==='Email'?'Email':'Letter');if(hold)throw Error(hold);
    return d;
  }
  async function copy(p:RichProspect){
    setBusy(true);setErr('');setMsg('');
    try{
      const current=await releasable(p);
      if(!navigator.clipboard)throw Error('Copy did not work in this browser.');
      await navigator.clipboard.writeText(current.letter!).catch(()=>{throw Error('Copy did not work in this browser.');});
      setMsg(current.channel==='Email'?'Email copied: subject first, then the message.':'Letter copied.');
    }catch(error){setErr((error as Error).message);}
    finally{setBusy(false);}
  }
  /** Opens the advisor's own email app with the approved email, after the same check as Copy. Kalling never sends it. */
  async function openEmail(p:RichProspect){
    setBusy(true);setErr('');setMsg('');
    try{
      const current=await releasable(p);
      if(current.channel!=='Email'||!current.emailTo)throw Error('This letter is no longer an email.');
      const a=document.createElement('a');a.href=mailto(current.emailTo,current.letter!);a.click();
    }catch(error){setErr((error as Error).message);}
    finally{setBusy(false);}
  }

  return <Panel title="Find owners likely to sell">
    <div className="src">
      <p className="adv-muted">{origin==='sample'?'The fictional sample ranks heating and cooling owners in New Jersey and New York. It starts from license records and state filings, then adds what each business\'s website and reviews say.':'These owners come from the public lists you loaded. Websites and reviews are not read for them yet.'} Every reason links to its source. A firm owner or admin approves each letter. Your team mails approved letters by hand.</p>
      {held()&&(origin==='public lists'||hosted)&&dbClearance!=='loading'&&<p className="src-hold" role="note">{held()}</p>}
      <p className="adv-muted">{hosted?'Decisions are saved for your firm. Owners marked do not contact stay off future lists.':'In this demo, decisions are kept until you leave this page or reload.'}</p>
      {err&&<p className="error-banner" role="alert">{err}</p>}{msg&&<p className="src-ok" role="status">{msg}</p>}
      {loadState==='loading'&&<p role="status">Loading sourcing decisions…</p>}
      {loadState==='failed'&&<Button onClick={()=>setLoadAttempt(n=>n+1)}>Try again</Button>}
      {loadState==='ready'&&<div className="src-load">
        <Button disabled={busy} onClick={loadSample}>{s.records.length&&origin==='sample'?'Reload fictional sample':'Load fictional sample'}</Button>
        <label className="k-btn k-btn-plain src-file">Load public lists<input type="file" multiple accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values" disabled={busy} onChange={e=>{const f=e.target.files;void loadLists(f).then(()=>{e.target.value='';});}}/></label>
        <details className="src-lists"><summary>Which lists?</summary><ul>{(Object.keys(listNames) as ListKind[]).map(k=><li key={k}>{listNames[k]}</li>)}</ul><p>Download each as a CSV file and choose one, two or all three. They are read on this computer; only heating and cooling businesses are kept, and nothing from the files is saved.</p></details>
      </div>}
      {reading&&<p role="status">{reading}</p>}
      {reports.length>0&&<ul className="src-reports">{reports.map(r=><li key={r.kind}>{reportLine(r)}</li>)}</ul>}
      {loadState==='ready'&&(!s.records.length?<EmptyState title="No list loaded">Load the fictional sample to see how ranking works.</EmptyState>:<>
        <div className="src-bar">
          <p><strong>{sum.ranked.toLocaleString()}</strong> owners to consider from {s.source}, <strong>{sum.first}</strong> to contact first. {sum.approved} letter{sum.approved===1?'':'s'} approved, {sum.followUpsApproved?`${sum.followUpsApproved} follow-up${sum.followUpsApproved===1?'':'s'} approved, `:''}{sum.mailed} mailed, {sum.replied} replied, {sum.doNotContact} not to contact.{due>0?` ${due} follow-up${due===1?'':'s'} due.`:''}{hiddenBySize>0&&size!=='all'?` ${hiddenBySize} outside $1M to ${size==='stretch'?'$8M':'$5M'} in revenue ${hiddenBySize===1?'is':'are'} hidden.`:''}</p>
          <Field label="Region"><select value={region} onChange={e=>{setRegion(e.target.value as Region|'');setShown(10);}}><option value="">New Jersey and New York</option><optgroup label="New Jersey">{njRegions.map(r=><option key={r}>{r}</option>)}</optgroup><optgroup label="New York">{nyRegions.map(r=><option key={r}>{r}</option>)}</optgroup></select></Field>
          <Field label="Size"><select value={size} onChange={e=>{setSize(e.target.value as SizeFilter);setShown(10);}}><option value="target">$1M to $5M, or not known</option><option value="stretch">Up to $8M, or not known</option><option value="all">All sizes</option></select></Field>
          <Field label="Your phone or email, for letters"><input value={contact} onChange={e=>setContact(e.target.value)} placeholder="you@example.com"/></Field>
          <Field label="Kalling's postal address, for emails" hint="Business email must include one."><input value={postal} onChange={e=>{setPostal(e.target.value);keepPostal(e.target.value);}} placeholder="12 Main Street, Edison, NJ 08817"/></Field>
        </div>
        <ol className="src-list">{ranked.slice(0,shown).map(p=>{const d=p.decision,no=p.key,stale=staleApproval(p);return <li key={no}>
          <div className="src-head"><div><strong>{p.record.name}</strong>{p.business&&p.business!==p.record.name&&<span className="src-biz">{p.business}</span>}<small>{[p.record.city,p.record.county&&p.record.county+' County',p.region].filter(Boolean).join(', ')}. {p.record.kind==='NY business filing'?'DOS ID '+no.replace(/^NYDOS-/,''):p.record.kind==='NYC home improvement license'?'NYC license '+no:'License '+no}</small></div>
            <div className="src-pills"><StatusPill tone={tone(p.tier)}>{p.tier}</StatusPill>{d&&<StatusPill tone={['Mailed','Replied','Follow up later'].includes(d.status)?'green':'plain'}>{d.status}</StatusPill>}{d?.letters&&d.letters>1?<StatusPill tone="plain">{d.letters} letters</StatusPill>:null}{d?.channel==='Email'&&d.status!=='Do not contact'&&<StatusPill tone="peri">Email</StatusPill>}</div></div>
          <p className="src-why">{p.reason}</p>
          {(()=>{const more=p.signals.filter(x=>!['tenure','sole','shared','renewal','nosite'].includes(x.key)&&x.tone!=='info');return more.length>0&&<ul className="src-signals">{more.map(x=><li key={x.key} className={'src-sig-'+x.tone}>{x.text}</li>)}</ul>;})()}
          <p className="src-size">{p.size?`About ${usd(p.size.low)} to ${usd(p.size.high)} in revenue, from ${p.size.count} ${p.size.unit} on the website.`:'Size not known from public sources.'}</p>
          {p.conflict&&<p className="src-mixed src-conflict" role="note">This owner's records disagree: {p.conflict.map(c=>`${c.id} is at ${c.status}${c.letters?` with ${c.letters} letter${c.letters===1?'':'s'} mailed`:''}${c.followUpOn?`, write again ${c.followUpOn}`:''}`).join(', ')}. Kalling shows {p.key}, the one furthest along. Letters wait until a person settles which record is right; a reply, a no or an opt-out can still be recorded.</p>}
          {d?.reply&&<ReplySummary reply={d.reply}/>}
          {!!d?.earlierReplies?.length&&<details className="adv-earlier"><summary>{d.earlierReplies.length} earlier repl{d.earlierReplies.length===1?'y':'ies'}</summary>{[...d.earlierReplies].reverse().map((r,i)=><ReplySummary key={i} reply={r}/>)}</details>}
          {(()=>{const f=followUpDue(d,today);return f&&<p className={'src-due'+(f.due?' src-due-now':'')}>{f.text}</p>;})()}
          {open!==no&&replying!==no&&<div className="adv-buttons">
            <Button tone="quiet" aria-expanded={brief===no} onClick={()=>setBrief(b=>b===no?'':no)}>{brief===no?'Close brief':'Open brief'}</Button>
            {d?.status!=='Do not contact'&&<Button tone="quiet" aria-expanded={siteFor===no} disabled={busy} onClick={()=>{setSiteFor(f=>f===no?'':no);setSiteUrl(p.links.website?.basis==='Added by an advisor'?'https://'+p.links.website.snapshot.site:'');}}>{p.links.website?.basis==='Added by an advisor'?'Read website again':'Add website'}</Button>}
            {!p.conflict&&(!d||d.status==='New'||d.status==='Letter drafted')&&<Button tone="primary" disabled={busy} onClick={()=>void startLetter(p)}>{d?.letter?'Edit letter':'Draft letter'}</Button>}
            {(d?.status==='Letter approved'||d?.status==='Follow-up approved')&&d.channel==='Email'&&optedOutEmail(s,d.emailTo,no)&&<p className="error-banner src-email-to" role="alert">Someone at {d.emailTo} asked not to be contacted since this email was approved. Do not send it: mark this owner do not contact, or record a reply.</p>}
            {stale&&d&&<><p className="error-banner src-email-to" role="alert">The loaded list now names this owner differently: the approved letter opens “{stale.found}”, the record says “{stale.expected}”. Send it back for review before it goes out.</p>
              <Button tone="primary" disabled={busy} onClick={()=>void decide(p,d.status==='Letter approved'?'Letter drafted':'Follow-up drafted',undefined,{note:`Sent back for review: the list now names this owner “${stale.expected}”, the approved letter opened “${stale.found}”.`.slice(0,400)})}>Send back for review</Button></>}
            {!stale&&!p.conflict&&(d?.status==='Letter approved'||d?.status==='Follow-up approved')&&!(d.channel==='Email'&&optedOutEmail(s,d.emailTo,no))&&(d.channel==='Email'&&d.emailTo&&d.letter?<>
              <Button disabled={busy||!!held('Email')} onClick={()=>void openEmail(p)}>Open in email app</Button>
              <Button disabled={busy||!!held('Email')} onClick={()=>void copy(p)}>Copy email</Button>
              {canApprove&&<Button tone="primary" disabled={busy||!!held('Email')} onClick={()=>void decide(p,'Mailed')}>Mark sent</Button>}</>
              :<><Button disabled={busy||!!held('Letter')} onClick={()=>void copy(p)}>Copy letter</Button>{canApprove&&<Button tone="primary" disabled={busy||!!held('Letter')} onClick={()=>void decide(p,'Mailed')}>Mark mailed</Button>}</>)}
            {(d?.status==='Letter approved'||d?.status==='Follow-up approved')&&d.channel==='Email'&&d.emailTo&&<p className="adv-muted src-email-to">To {d.emailTo}. Kalling never sends it: you send it from your own email, as approved.</p>}
            {d&&['Mailed','Replied','Follow up later','Follow-up drafted','Follow-up approved'].includes(d.status)&&<Button tone={followUpDue(d,today)?.due||d.status.startsWith('Follow-up')?'plain':'primary'} disabled={busy} onClick={()=>{setReplying(no);setOpen('');}}>Record a reply</Button>}
            {(()=>{const k=followUpKind(d),f=followUpDue(d,today);const ready=d?.status==='Follow-up drafted'||(k&&(d?.status==='Replied'||f?.due));
              return ready&&!p.conflict&&<Button tone="primary" disabled={busy} onClick={()=>void startFollowUp(p)}>{d?.status==='Follow-up drafted'?'Edit follow-up':k==='interested'||k==='question'?'Draft reply':'Draft follow-up'}</Button>;})()}
            {d?.status==='Mailed'&&!answeredLatest(d)&&(d.letters||0)>=followUpRule.maxUnanswered&&<Button disabled={busy} onClick={()=>void decide(p,'Not interested',undefined,{note:`No reply to ${d.letters} letters.`})}>Close: no reply</Button>}
            <Button tone="quiet" disabled={busy} onClick={()=>void decide(p,'Do not contact')}>Do not contact</Button></div>}
          {siteFor===no&&open!==no&&<form className="src-site" onSubmit={e=>{e.preventDefault();void readSite(p);}}>
            <Field label={`${p.business||p.record.name}'s website`} hint="Their own site, starting with https://. Kalling's page reader reads the home page and up to three about, services and contact pages. Nothing is sent to the owner."><input type="url" inputMode="url" value={siteUrl} disabled={busy} onChange={e=>setSiteUrl(e.target.value)} placeholder="https://"/></Field>
            {siteNote&&<p role="status">{siteNote}</p>}
            <div className="adv-buttons"><Button tone="primary" type="submit" disabled={busy||!siteUrl.trim()}>Read website</Button><Button tone="quiet" type="button" disabled={busy} onClick={()=>setSiteFor('')}>Cancel</Button></div>
          </form>}
          {replying===no&&<ReplyPanel name={p.record.name} busy={busy} onCancel={()=>setReplying('')} onSave={x=>void saveReply(p,x)}/>}
          {open===no&&<div className="src-letter">
            <fieldset className="src-channel" disabled={busy}><legend>Send it as</legend>
              {(['Letter','Email'] as const).map(c=><label key={c}><input type="radio" name={'channel-'+no} checked={channel===c} onChange={()=>void chooseChannel(p,c)}/>{c==='Letter'?'A printed letter':'An email'}</label>)}
            </fieldset>
            {channel==='Email'&&<Field label={`${p.record.name}'s email address`} hint="Only an address the owner published for the business, such as on its website. Kalling never sends email: you send it from your own email app once it is approved."><input type="email" value={emailTo} onChange={e=>setEmailTo(e.target.value)} placeholder="owner@example.com" autoComplete="off"/></Field>}
            {channel==='Email'&&p.links.website&&(()=>{const found=publishedEmails(p.links.website.snapshot);return found.length>0&&<div className="src-found"><p>Published on the website:</p><ul>{found.map(f=><li key={f.email}><Button tone="quiet" type="button" disabled={busy} onClick={()=>setEmailTo(f.email)}>Use {f.email}</Button> <a href={f.url} target="_blank" rel="noreferrer noopener">from {new URL(f.url).pathname==='/'?'the home page':new URL(f.url).pathname}</a></li>)}</ul></div>;})()}
            <Field label={`${mode==='follow'?'Follow-up':channel==='Email'?'Email':'Letter'} to ${p.record.name}`} hint={channel==='Email'?'The first line is the subject. The email keeps the opt-out sentence, says it is a business solicitation, and ends with Kalling\'s postal address.':mode==='follow'?`A new letter, with its own approval. ${followUpRule.label}`:'Drafted from public records only. A firm owner or admin approves it before it can be marked mailed.'}><textarea rows={14} value={draft} disabled={busy} onChange={e=>setDraft(e.target.value)}/></Field>
            {channel==='Email'&&emailParts(draft)&&<p className="adv-muted">Subject: {emailParts(draft)!.subject}</p>}
            <div className="src-mentions"><p>This draft mentions only:</p><ul>{letterDetails(p).mentions.map(m=><li key={m}>{m}</li>)}</ul></div>
            <div className="adv-buttons">
              {canApprove&&<Button tone="primary" disabled={busy||!draft.trim()||!!held(channel)} onClick={()=>void decide(p,mode==='follow'?'Follow-up approved':'Letter approved',draft)}>{hosted?`Approve ${channel==='Email'?'email':'letter'}`:`Approve as ${actor}`}</Button>}
              <Button disabled={busy} onClick={()=>void decide(p,mode==='follow'?'Follow-up drafted':'Letter drafted',draft)}>Save draft</Button>
              <Button tone="quiet" disabled={busy} onClick={()=>setOpen('')}>Cancel</Button></div>
          </div>}
          {brief===no&&<OwnerBriefView brief={ownerBrief(p,buyers,today)}/>}
          {d?.reply?.kind==='Interested'&&<p className="adv-muted">Call them within one business day, then add them as an inquiry so the engagement starts from Sellers.</p>}
        </li>;})}</ol>
        {ranked.length>shown&&<Button tone="quiet" onClick={()=>setShown(n=>n+20)}>Show {Math.min(20,ranked.length-shown)} more</Button>}
      </>)}
    </div>
  </Panel>;
}
