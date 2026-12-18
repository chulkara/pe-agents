// Only fictional licenses are loaded here. The hosted store records decisions, not prospect records.
import {useEffect,useMemo,useRef,useState} from 'react';
import {importRecords,emptySourcing,draftLetter,sourcingSummary,type SourcingState,type ProspectStatus,type Decision} from '../../lib/sourcing';
import {sampleSourcing} from '../../lib/sourcingSample';
import {rankWithSignals,usd,type RichProspect,type Tier} from '../../lib/prospects';
import {ownerBrief,letterDetails} from '../../lib/ownerBrief';
import {OwnerBriefView} from './ownerBrief';
import {ReplyPanel,ReplySummary,type ReplySave} from './replies';
import {followUpLetter,followUpKind,followUpDue,answeredLatest} from '../../lib/followUps';
import {followUpRule} from '../../lib/replies';
import {useAdvisor} from './data';
import {localSourcingStore,type SourcingDecisionStore} from '../../lib/sourcingStore';
import {regions,type Region} from '../../lib/brokerage';
import {Button,StatusPill,Panel,EmptyState,Field} from '../design/ui';

const tone=(t:Tier)=>t==='Contact first'?'green':t==='Worth a letter'?'peri':t==='Check first'?'warn':'plain';
const njRegions=regions.filter(r=>/Jersey/.test(r)),nyRegions=regions.filter(r=>!/Jersey/.test(r));

export function SourcingPanel({actor,hostedStore,canApprove}:{actor:string;hostedStore?:SourcingDecisionStore;canApprove:boolean}){
  const store=useMemo(()=>hostedStore??localSourcingStore(actor),[hostedStore,actor]);
  const hosted=store.mode==='cloud';
  const [s,setS]=useState<SourcingState>(emptySourcing),[region,setRegion]=useState<Region|''>(''),[size,setSize]=useState<'target'|'all'>('target'),[shown,setShown]=useState(10);
  const [brief,setBrief]=useState('');const buyers=useAdvisor().d?.buyers||[];
  const [open,setOpen]=useState(''),[mode,setMode]=useState<'first'|'follow'>('first'),[replying,setReplying]=useState(''),[draft,setDraft]=useState(''),[contact,setContact]=useState(''),[err,setErr]=useState(''),[msg,setMsg]=useState('');
  const [loadState,setLoadState]=useState<'loading'|'ready'|'failed'>('loading'),[loadAttempt,setLoadAttempt]=useState(0),[busy,setBusy]=useState(false);
  const today=new Date().toISOString().slice(0,10);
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
    setMsg(`Loaded ${records.length} fictional owners from ${sources.labels.length} sample lists: licenses, state filings, websites and reviews.`);setErr('');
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
    const license=p.record.licenseNo;
    setBusy(true);setErr('');setMsg('');
    try{
      const current=hosted?(await refreshDecisions()).decisions[license]:p.decision;
      if(current?.status==='Do not contact')throw Error('This owner is marked do not contact.');
      if(current&&current.status!=='New'&&current.status!=='Letter drafted')throw Error('This letter has already moved to the next step.');
      setOpen(license);setMode('first');setReplying('');
      setDraft(current?.letter||draftLetter(p,{name:actor,firm:'Kalling',email:contact},letterDetails(p)));
    }catch(error){setErr((error as Error).message);}
    finally{setBusy(false);}
  }

  /** Opens the next letter: a second or last letter when there was no reply, or an answer to a reply. */
  async function startFollowUp(p:RichProspect){
    const license=p.record.licenseNo;
    setBusy(true);setErr('');setMsg('');
    try{
      const current=hosted?(await refreshDecisions()).decisions[license]:p.decision;
      openedOn.current[license]=owner(current);
      if(current?.status==='Follow-up drafted'&&current.letter){setOpen(license);setMode('follow');setReplying('');setDraft(current.letter);return;}
      const kind=followUpKind(current);
      if(!current||!kind)throw Error('No follow-up letter fits where this owner stands.');
      setOpen(license);setMode('follow');setReplying('');
      setDraft(followUpLetter(kind,p.record,{name:actor,firm:'Kalling',email:contact},letterDetails(p),{firstMailedAt:current.mailedAt,repliedOn:current.reply?.receivedOn}));
    }catch(error){setErr((error as Error).message);}
    finally{setBusy(false);}
  }

  async function saveReply(p:RichProspect,x:ReplySave){
    await decide(p,x.status,undefined,{reply:x.reply,followUpOn:x.followUpOn,note:x.note});
  }

  async function decide(p:RichProspect,status:ProspectStatus,letter?:string,extra:{reply?:ReplySave['reply'];followUpOn?:string;note?:string}={}){
    const {licenseNo,name}=p.record;
    setBusy(true);setErr('');setMsg('');
    try{
      if((status==='Follow-up approved'||status==='Follow-up drafted')&&licenseNo in openedOn.current){
        const now=hosted?(await refreshDecisions()).decisions[licenseNo]:p.decision;
        if(owner(now)!==openedOn.current[licenseNo])throw Error('A new reply or contact date was recorded since you opened this follow-up. Close it and open it again to read what the owner said.');
      }
      // A follow-up is saved as a draft before it is approved, so its history shows both steps.
      if(status==='Follow-up approved'&&p.decision?.status!=='Follow-up drafted'){
        const drafted=await store.decide(licenseNo,{status:'Follow-up drafted',letter});
        setS(latest=>({...latest,decisions:{...latest.decisions,[licenseNo]:drafted}}));
      }
      const saved=await store.decide(licenseNo,{status,letter,...extra});
      setReplying(current=>current===licenseNo?'':current);
      setS(latest=>({...latest,decisions:{...latest.decisions,[licenseNo]:saved},
        doNotContact:saved.status==='Do not contact'?[...new Set([...latest.doNotContact,licenseNo])]:latest.doNotContact}));
      setOpen(current=>current===licenseNo?'':current);
      if(status==='Letter approved'||status==='Follow-up approved')setMsg(`Saved. ${status==='Follow-up approved'?'Follow-up':'Letter'} to ${name} approved by ${saved.approvedBy}. Print and mail it, then mark it mailed.`);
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
        }catch{/* The save error is the actionable message. */}
      }
    }finally{setBusy(false);}
  }

  async function copy(p:RichProspect){
    setBusy(true);setErr('');setMsg('');
    try{
      const current=hosted?(await refreshDecisions()).decisions[p.record.licenseNo]:p.decision;
      if((current?.status!=='Letter approved'&&current?.status!=='Follow-up approved')||!current.letter)throw Error('This letter is no longer available to copy.');
      if(!navigator.clipboard)throw Error('Copy did not work in this browser.');
      await navigator.clipboard.writeText(current.letter).catch(()=>{throw Error('Copy did not work in this browser.');});
      setMsg('Letter copied.');
    }catch(error){setErr((error as Error).message);}
    finally{setBusy(false);}
  }

  return <Panel title="Find owners likely to sell">
    <div className="src">
      <p className="adv-muted">The fictional sample ranks heating and cooling owners in New Jersey and New York. It starts from license records and state filings, then adds what each business's website and reviews say. Every reason links to its source. A firm owner or admin approves each letter. Your team mails approved letters by hand.</p>
      <p className="adv-muted">{hosted?'Decisions are saved for your firm. Owners marked do not contact stay off future lists.':'In this demo, decisions are kept until you leave this page or reload.'}</p>
      {err&&<p className="error-banner" role="alert">{err}</p>}{msg&&<p className="src-ok" role="status">{msg}</p>}
      {loadState==='loading'&&<p role="status">Loading sourcing decisions…</p>}
      {loadState==='failed'&&<Button onClick={()=>setLoadAttempt(n=>n+1)}>Try again</Button>}
      {loadState==='ready'&&<div className="src-load">
        <Button disabled={busy} onClick={loadSample}>{s.records.length?'Reload fictional sample':'Load fictional sample'}</Button>
      </div>}
      {loadState==='ready'&&(!s.records.length?<EmptyState title="No list loaded">Load the fictional sample to see how ranking works.</EmptyState>:<>
        <div className="src-bar">
          <p><strong>{sum.ranked.toLocaleString()}</strong> owners to consider from {s.source}, <strong>{sum.first}</strong> to contact first. {sum.approved} letter{sum.approved===1?'':'s'} approved, {sum.mailed} mailed, {sum.replied} replied, {sum.doNotContact} not to contact.{due>0?` ${due} follow-up${due===1?'':'s'} due.`:''}{hiddenBySize>0&&size==='target'?` ${hiddenBySize} outside $1M to $5M in revenue ${hiddenBySize===1?'is':'are'} hidden.`:''}</p>
          <Field label="Region"><select value={region} onChange={e=>{setRegion(e.target.value as Region|'');setShown(10);}}><option value="">New Jersey and New York</option><optgroup label="New Jersey">{njRegions.map(r=><option key={r}>{r}</option>)}</optgroup><optgroup label="New York">{nyRegions.map(r=><option key={r}>{r}</option>)}</optgroup></select></Field>
          <Field label="Size"><select value={size} onChange={e=>{setSize(e.target.value as 'target'|'all');setShown(10);}}><option value="target">$1M to $5M, or not known</option><option value="all">All sizes</option></select></Field>
          <Field label="Your phone or email, for letters"><input value={contact} onChange={e=>setContact(e.target.value)} placeholder="you@example.com"/></Field>
        </div>
        <ol className="src-list">{ranked.slice(0,shown).map(p=>{const d=p.decision,no=p.record.licenseNo;return <li key={no}>
          <div className="src-head"><div><strong>{p.record.name}</strong>{p.business&&p.business!==p.record.name&&<span className="src-biz">{p.business}</span>}<small>{[p.record.city,p.record.county&&p.record.county+' County',p.region].filter(Boolean).join(', ')}. {p.record.kind==='NY business filing'?'DOS ID '+no.replace(/^NYDOS-/,''):p.record.kind==='NYC home improvement license'?'NYC license '+no:'License '+no}</small></div>
            <div className="src-pills"><StatusPill tone={tone(p.tier)}>{p.tier}</StatusPill>{d&&<StatusPill tone={['Mailed','Replied','Follow up later'].includes(d.status)?'green':'plain'}>{d.status}</StatusPill>}{d?.letters&&d.letters>1?<StatusPill tone="plain">{d.letters} letters</StatusPill>:null}</div></div>
          <p className="src-why">{p.reason}</p>
          {(()=>{const more=p.signals.filter(x=>!['tenure','sole','shared','renewal','nosite'].includes(x.key)&&x.tone!=='info');return more.length>0&&<ul className="src-signals">{more.map(x=><li key={x.key} className={'src-sig-'+x.tone}>{x.text}</li>)}</ul>;})()}
          <p className="src-size">{p.size?`About ${usd(p.size.low)} to ${usd(p.size.high)} in revenue, from ${p.size.count} ${p.size.unit} on the website.`:'Size not known from public sources.'}</p>
          {d?.reply&&<ReplySummary reply={d.reply}/>}
          {(()=>{const f=followUpDue(d,today);return f&&<p className={'src-due'+(f.due?' src-due-now':'')}>{f.text}</p>;})()}
          {open!==no&&replying!==no&&<div className="adv-buttons">
            <Button tone="quiet" aria-expanded={brief===no} onClick={()=>setBrief(b=>b===no?'':no)}>{brief===no?'Close brief':'Open brief'}</Button>
            {(!d||d.status==='New'||d.status==='Letter drafted')&&<Button tone="primary" disabled={busy} onClick={()=>void startLetter(p)}>{d?.letter?'Edit letter':'Draft letter'}</Button>}
            {(d?.status==='Letter approved'||d?.status==='Follow-up approved')&&<><Button disabled={busy} onClick={()=>void copy(p)}>Copy letter</Button>{canApprove&&<Button tone="primary" disabled={busy} onClick={()=>void decide(p,'Mailed')}>Mark mailed</Button>}</>}
            {d&&['Mailed','Follow up later','Follow-up drafted','Follow-up approved'].includes(d.status)&&<Button tone={followUpDue(d,today)?.due||d.status.startsWith('Follow-up')?'plain':'primary'} disabled={busy} onClick={()=>{setReplying(no);setOpen('');}}>Record a reply</Button>}
            {(()=>{const k=followUpKind(d),f=followUpDue(d,today);const ready=d?.status==='Follow-up drafted'||(k&&(d?.status==='Replied'||f?.due));
              return ready&&<Button tone="primary" disabled={busy} onClick={()=>void startFollowUp(p)}>{d?.status==='Follow-up drafted'?'Edit follow-up':k==='interested'||k==='question'?'Draft reply':'Draft follow-up'}</Button>;})()}
            {d?.status==='Mailed'&&!answeredLatest(d)&&(d.letters||0)>=followUpRule.maxUnanswered&&<Button disabled={busy} onClick={()=>void decide(p,'Not interested',undefined,{note:`No reply to ${d.letters} letters.`})}>Close: no reply</Button>}
            <Button tone="quiet" disabled={busy} onClick={()=>void decide(p,'Do not contact')}>Do not contact</Button></div>}
          {replying===no&&<ReplyPanel name={p.record.name} busy={busy} onCancel={()=>setReplying('')} onSave={x=>void saveReply(p,x)}/>}
          {open===no&&<div className="src-letter">
            <Field label={`${mode==='follow'?'Follow-up':'Letter'} to ${p.record.name}`} hint={mode==='follow'?`A new letter, with its own approval. ${followUpRule.label}`:'Drafted from public records only. A firm owner or admin approves it before it can be marked mailed.'}><textarea rows={14} value={draft} disabled={busy} onChange={e=>setDraft(e.target.value)}/></Field>
            <div className="src-mentions"><p>This draft mentions only:</p><ul>{letterDetails(p).mentions.map(m=><li key={m}>{m}</li>)}</ul></div>
            <div className="adv-buttons">
              {canApprove&&<Button tone="primary" disabled={busy||!draft.trim()} onClick={()=>void decide(p,mode==='follow'?'Follow-up approved':'Letter approved',draft)}>{hosted?'Approve letter':`Approve as ${actor}`}</Button>}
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
