// Record an owner's reply, see how it was sorted and the words it went by, and save the next step.
import {useEffect,useRef,useState} from 'react';
import {sortReply,followUpDate,replyClasses,replyChannels,nextStep,type ReplyClass,type ReplyChannel,type Sorted} from '../../lib/replies';
import type {ProspectStatus,ReplyRecord} from '../../lib/sourcing';
import {Button,Field} from '../design/ui';
import {useAgentRuntime,useComputer,useJobs} from '../AgentRuntime';
import {replyPacket,readReplyResult,needsModel,supportsReplies,MAX_ASKS,type ReplyPacket,type ModelReading} from '../../lib/replyModel';
import {workerUpdateCommand} from '../../lib/drafting';

const joinAnd=(xs:string[])=>xs.length<2?xs.join(''):xs.slice(0,-1).join(', ')+' and '+xs.at(-1);
const nice=(iso:string)=>new Date(iso+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
export type ReplySave={status:ProspectStatus;reply:ReplyRecord;followUpOn?:string;note?:string};

/** What saving each kind of reply does. A request to stop is always the main button. */
function saveAs(kind:ReplyClass,follow:string):{status:ProspectStatus;label:string;note?:string}|null{
  switch(kind){
    case 'Interested':case 'Question':return {status:'Replied',label:'Save reply'};
    case 'Not now':return {status:'Follow up later',label:follow?`Save and write again on ${nice(follow)}`:'Choose a date first'};
    case 'Not interested':return {status:'Not interested',label:'Save and close'};
    case 'Wrong person':return {status:'Not interested',label:'Save and close',note:'Wrong person: no more letters to this address.'};
    case 'Remove me':return {status:'Do not contact',label:'Save and mark do not contact'};
    default:return null;
  }
}

export function ReplyPanel({name,busy,onCancel,onSave}:{name:string;busy:boolean;onCancel:()=>void;onSave:(x:ReplySave)=>void}){
  const today=new Date().toISOString().slice(0,10);
  const [text,setText]=useState(''),[channel,setChannel]=useState<ReplyChannel>('Letter'),[on,setOn]=useState(today);
  const [sorted,setSorted]=useState<Sorted|null>(null),[kind,setKind]=useState<ReplyClass>('Unclear'),[follow,setFollow]=useState('');
  // The local model, asked only when the words alone cannot decide (lib/replyModel.ts).
  const rt=useAgentRuntime(),computer=useComputer(rt.backend).view;
  const [asked,setAsked]=useState<ReplyPacket|null>(null),[reading,setReading]=useState<ModelReading|null>(null),[askErr,setAskErr]=useState('');
  // The person's check that the reply is not a request to stop, and which try this is: each try is a new assignment
  // with a fresh checkpoint on the research computer, never a resubmission of a failed one.
  // `used` counts assignments already submitted for this reply (each try has its own ID); `rev` counts edits, so a
  // request or answer that belongs to an earlier version of the reply is thrown away (re-review of #110).
  const [notStop,setNotStop]=useState(false),[used,setUsed]=useState(0);
  const rev=useRef(0),usedRef=useRef(0),inFlight=useRef(false),[preparing,setPreparing]=useState(false);
  // The advisor's current choice, read at the moment of asking and of applying an answer (fourth review of #110).
  const kindRef=useRef<ReplyClass>('Unclear');kindRef.current=kind;
  const {jobs}=useJobs(rt.backend,asked?[asked.id]:[]),job=asked?jobs[asked.id]:undefined;
  useEffect(()=>{
    if(!asked||!job||reading)return;
    // Never let a model answer replace a stop request, or answer a reply that no longer needs it.
    if(!sorted||!needsModel(sorted)||kindRef.current==='Remove me')return;
    if(job.status==='succeeded'){try{const r=readReplyResult(job.result,asked);setReading(r);setKind(r.kind);if(r.followUpOn)setFollow(r.followUpOn);}catch(e){setAskErr((e as Error).message);}}
    else if(job.status==='failed'||job.status==='cancelled')setAskErr(job.error||'The research computer could not sort this reply.');
  },[asked,job,reading,sorted]);
  async function ask(){
    // One request at a time, and its attempt is taken before anything waits, so two quick clicks never share an ID.
    if(inFlight.current||usedRef.current>=MAX_ASKS)return;
    const mine=rev.current;
    setAskErr('');
    try{
      if(kindRef.current==='Remove me')throw Error('This reply is marked “Remove me”. The model is not asked about a request to stop.');
      if(!notStop)throw Error('Read the reply first and confirm it does not ask us to stop writing.');
      if(!rt.backend)throw Error('Connect a research computer in Accounts and cloud first.');
      if(computer.state==='unreachable'||computer.state==='not-connected')throw Error(computer.detail);
      if(computer.version&&!supportsReplies(computer.version))throw Error(`Update the worker on your Mac first: ${workerUpdateCommand}`);
    }catch(e){setAskErr((e as Error).message);return;}
    const n=usedRef.current;usedRef.current=n+1;setUsed(n+1);inFlight.current=true;setPreparing(true);
    try{
      const p=await replyPacket(text,on,n);
      if(rev.current!==mine||(kindRef.current as ReplyClass)==='Remove me')return; // The reply changed, or the advisor chose the kind, while it was prepared: void.
      setReading(null);setAsked(p);
      await rt.backend.submit('reply',p);
    }catch(e){if(rev.current!==mine)return;setAsked(null);setAskErr((e as Error).message);}
    finally{if(rev.current===mine){inFlight.current=false;setPreparing(false);}}
  }
  /** The advisor's own choice wins: any request still on its way is retired, and its answer is never applied. */
  function choose(k:ReplyClass){
    if(inFlight.current||(asked&&!reading)){rev.current++;inFlight.current=false;setPreparing(false);setAsked(null);}
    // Choosing "Remove me" withdraws the check that it is not a request to stop: nothing can then be sent to the model.
    if(k==='Remove me'){rev.current++;setNotStop(false);}
    kindRef.current=k;setKind(k);
  }
  function sort(){rev.current++;inFlight.current=false;setPreparing(false);usedRef.current=0;const r=sortReply(text,on);setSorted(r);setKind(r.kind);setFollow(r.followUpOn||followUpDate(text,on).on);setAsked(null);setReading(null);setAskErr('');setUsed(0);}
  // Changing what they said means sorting again, and asking the model again.
  const edit=(f:()=>void)=>{rev.current++;inFlight.current=false;setPreparing(false);usedRef.current=0;f();setSorted(null);setAsked(null);setReading(null);setAskErr('');setNotStop(false);setUsed(0);};
  const byModel=!!reading&&kind===reading.kind,byRules=!byModel&&!!sorted&&kind===sorted.kind;
  const asking=(preparing||!!asked)&&!reading&&!askErr;
  const action=saveAs(kind,follow);
  const ready=!!action&&(kind!=='Not now'||(!!follow&&follow>=today));
  function save(){
    if(!action||!ready)return;
    onSave({status:action.status,reply:{text,channel,receivedOn:on,kind,evidence:byModel?reading!.quote:byRules?sorted!.evidence:'',by:byModel?'local model':byRules?'rules':'person'},
      ...(kind==='Not now'?{followUpOn:follow}:{}),...(action.note?{note:action.note}:{})});
  }
  return <div className="src-reply" role="group" aria-label={`Reply from ${name}`}>
    <Field label="What they said" hint="Paste their letter or email, or write down what they said on the phone. It is kept with this owner's record."><textarea rows={5} value={text} disabled={busy} onChange={e=>edit(()=>setText(e.target.value))}/></Field>
    <div className="src-reply-row">
      <Field label="How they replied"><select value={channel} disabled={busy} onChange={e=>setChannel(e.target.value as ReplyChannel)}>{replyChannels.map(c=><option key={c}>{c}</option>)}</select></Field>
      <Field label="Date received"><input type="date" value={on} max={today} disabled={busy} onChange={e=>edit(()=>setOn(e.target.value))}/></Field>
    </div>
    {!sorted&&<div className="adv-buttons"><Button tone="primary" disabled={busy||!text.trim()} onClick={sort}>Sort reply</Button><Button tone="quiet" disabled={busy} onClick={onCancel}>Cancel</Button></div>}
    {sorted&&<div className="src-sorted">
      <p role="status">{sorted.kind==='Unclear'?<strong>Could not tell what this reply means.</strong>:<><strong>Reads as: {sorted.kind}.</strong> It says “{sorted.evidence}”</>}</p>
      {sorted.also.includes('Remove me')&&sorted.kind!=='Remove me'&&<p className="src-mixed" role="alert">It may also be asking not to be contacted. Read it again: if it is, choose “Remove me”.</p>}
      {sorted.also.filter(k=>k!=='Remove me').length>0&&<p className="src-mixed">It also reads as {joinAnd(sorted.also.filter(k=>k!=='Remove me').map(k=>k.toLowerCase()))}. Read it again before saving.</p>}
      {needsModel(sorted)&&kind!=='Remove me'&&<div className="src-model" aria-live="polite">
        {!asked&&!reading&&used===0&&<><p>The local model on your research computer can read it. It sees only this reply and its date, and quotes the words it goes by. You still choose.</p>
          {/* A person reads the reply first: the model is never asked about a request to stop (review of #110). */}
          <label className="src-check"><input type="checkbox" checked={notStop} disabled={busy} onChange={e=>setNotStop(e.target.checked)}/> I read it, and it does not ask us to stop writing. If it does, choose “Remove me” instead.</label>
          <Button disabled={busy||!notStop||preparing} onClick={()=>void ask()}>Ask the local model</Button></>}
        {asking&&<p role="status">{job?.status==='running'?`Reading the reply on ${computer.name||'your research computer'}…`:computer.state==='offline'?'Waiting for your research computer to come online…':'Waiting for your research computer…'}</p>}
        {reading&&<p role="status"><strong>The local model reads it as: {reading.kind}.</strong>{reading.quote?<> It says “{reading.quote}”</>:''} {reading.reason}{reading.model?` (${reading.model}, on your computer)`:''}</p>}
        {askErr&&<p className="src-mixed" role="alert">{askErr} {used===0?'':used<MAX_ASKS?<Button tone="quiet" disabled={busy||preparing} onClick={()=>void ask()}>Try again</Button>:'Choose what it is yourself.'}</p>}
      </div>}
      <Field label="Kind of reply" hint={byModel?'Suggested by the local model. Change it if you read it differently.':byRules?'Sorted by its words. Change it if you read it differently.':'Chosen by you.'}><select value={kind} disabled={busy} onChange={e=>choose(e.target.value as ReplyClass)}>{replyClasses.map(k=><option key={k}>{k}</option>)}</select></Field>
      <p className="src-next">{nextStep[kind]}</p>
      {kind==='Not now'&&<Field label="Write again on" hint="From their own words when they gave a time; otherwise six months from the reply."><input type="date" value={follow} min={today} disabled={busy} onChange={e=>setFollow(e.target.value)}/></Field>}
      <div className="adv-buttons">
        <Button tone="primary" disabled={busy||!ready} onClick={save}>{action?action.label:'Choose what it is first'}</Button>
        <Button tone="quiet" disabled={busy} onClick={onCancel}>Cancel</Button>
      </div>
    </div>}
  </div>;
}

/** One line on the reply already recorded. */
export function ReplySummary({reply}:{reply:ReplyRecord}){
  return <p className="src-replied"><strong>{reply.kind}</strong>, by {reply.channel.toLowerCase()} on {nice(reply.receivedOn)}{reply.evidence?<>: “{reply.evidence}”</>:'.'}{reply.by==='person'?' Sorted by an advisor.':reply.by==='local model'?' Suggested by the local model, confirmed by an advisor.':''}</p>;
}
