import {href} from '../lib/publicRoutes';
// The owner's Home page (Dec 15, redesigned for older owners): one thing to do next, where the sale stands, what is
// waiting on each page, what is coming up, and a clear way to reach the advisor. Every button opens the right page.
import {ArrowRight,Check,ChevronRight,FileText,MessageSquare,Users,UserPlus,Building2,Mail,Phone} from 'lucide-react';
import type {ReactNode} from 'react';
import {saleStages,saleStage,nextAction} from '../lib/ownerHome';
import {unread,type PortalBundle} from '../lib/portal';
import {saleReadyReport} from '../lib/saleReady';
import {money} from '../lib/hvacValuation';
import type {Transaction} from '../lib/transactions';
import type {PortalPage} from './portalPages';

const greeting=(d=new Date())=>d.getHours()<12?'Good morning':d.getHours()<17?'Good afternoon':'Good evening';
const plural=(n:number,one:string,many:string)=>n+' '+(n===1?one:many);
const fmtDue=(d?:string)=>d?new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric'}):'';

function Row({icon,title,status,onClick,attention}:{icon:ReactNode;title:string;status:string;onClick:()=>void;attention?:boolean}){
  return <li><button type="button" className={'oh-row'+(attention?' attention':'')} onClick={onClick}><span className="oh-row-icon" aria-hidden="true">{icon}</span>
    <span className="oh-row-text"><strong>{title}</strong><span>{status}</span></span><ChevronRight className="oh-row-go" size={22} aria-hidden="true"/></button></li>;
}

export default function OwnerHome({b,txs,go,open,gated,trust}:{b:PortalBundle;txs:Pick<Transaction,'state'>[];go:(target:string)=>void;open:(page:PortalPage)=>void;gated:boolean;trust?:{none:boolean;line:string;waiting:number}}){
  const at=saleStage(b,txs),next=nextAction(b,txs),stage=saleStages[at],first=b.portal.help.name.split(' ')[0]||b.portal.firmName;
  const waiting=b.requests.filter(r=>['Open','In progress','Needs changes'].includes(r.status)).length,fixes=b.requests.filter(r=>r.status==='Needs changes').length;
  const n=unread(b),snap=b.saleReady?.[0],worth=snap?saleReadyReport(snap.input).valuation:null;
  const active=b.buyers.filter(x=>x.stage!=='Not proceeding').length,offers=b.buyers.filter(x=>x.stage==='Offer made').length;
  const reviews=b.reviews.filter(r=>r.status==='Waiting for owner').length;
  const ownerName=b.portal.ownerName.split(' ')[0]||b.portal.ownerName;
  const coming=b.steps.filter(s=>!s.done).sort((x,y)=>(x.due||'9').localeCompare(y.due||'9')).slice(0,4);
  return <section className="oh" aria-labelledby="oh-hello">
    <h1 id="oh-hello" className="oh-hello">{greeting()}, {ownerName}.</h1>

    <div className={'oh-next'+(next.yours?'':' quiet')}>
      <p className="oh-kicker">{next.yours?'Your next step':'You’re up to date'}</p>
      <h2>{next.title}</h2>
      <p>{next.why}</p>
      <button type="button" className={next.yours?'btn primary oh-cta':'btn oh-cta'} onClick={()=>go(next.target)}>{next.button}<ArrowRight size={20}/></button>
    </div>

    <div className="oh-stage">
      <h2 className="oh-h">Where your sale is</h2>
      <p className="oh-now"><strong>Step {at+1} of {saleStages.length}: {stage.label}.</strong> {stage.now}</p>
      <ol className="oh-track" aria-label={'Step '+(at+1)+' of '+saleStages.length+': '+stage.label}>
        {saleStages.map((s,i)=><li key={s.key} className={i<at?'done':i===at?'now':''} aria-current={i===at?'step':undefined}>
          <span className="oh-dot">{i<at?<Check size={13} strokeWidth={3}/>:null}</span><span className="oh-label">{s.label}</span></li>)}
      </ol>
    </div>

    <div className="oh-pages">
      <h2 className="oh-h">Your pages</h2>
      <ul className="oh-rows">
        <Row icon={<FileText size={24}/>} title="Documents" attention={fixes>0||(!gated&&waiting>0)} onClick={()=>open('documents')}
          status={gated?(b.letters.length?'Your engagement letter is here to read and sign':'Your engagement letter will appear here'):fixes?plural(fixes,'request needs a change','requests need a change'):waiting?plural(waiting,'request is waiting for you','requests are waiting for you'):'Everything requested has been sent'}/>
        {!gated&&<Row icon={<Building2 size={24}/>} title="Your business" attention={reviews>0} onClick={()=>open('business')}
          status={reviews?plural(reviews,'page is waiting for your approval','pages are waiting for your approval'):worth?'Worth about '+money(worth.low)+' to '+money(worth.high)+' today':'What it’s worth and how to raise the price'}/>}
        {!gated&&<Row icon={<Users size={24}/>} title="Buyers and offers" attention={offers>0} onClick={()=>open('buyers')}
          status={offers?plural(offers,'offer to look at','offers to look at'):active?plural(active,'buyer is interested','buyers are interested'):'No buyers yet. We’ll tell you when one is interested.'}/>}
        <Row icon={<MessageSquare size={24}/>} title="Messages" attention={n>0} onClick={()=>open('messages')} status={n?plural(n,'new message','new messages')+' from '+first:'No new messages'}/>
        {!gated&&trust&&(trust.none
          ?<Row icon={<UserPlus size={24}/>} title="Invite someone you trust" onClick={()=>open('documents')} status="A family member or office manager can gather documents and draft replies for you. You approve everything."/>
          :<Row icon={<UserPlus size={24}/>} title="Someone you trust helping" attention={trust.waiting>0} onClick={()=>open('documents')}
            status={trust.waiting?(trust.line?trust.line+' ':'')+plural(trust.waiting,'item waits for your OK','items wait for your OK'):trust.line||'Nothing new from them yet'}/>)}
      </ul>
    </div>

    {coming.length>0&&<div className="oh-coming" id="portal-steps">
      <h2 className="oh-h">Coming up</h2>
      <ul>{coming.map(s=><li key={s.id}><strong>{s.text}</strong><span>{s.owner==='You'?'You':b.portal.firmName}{s.due?', by '+fmtDue(s.due):''}</span></li>)}</ul>
    </div>}

    <aside className="oh-help" aria-label={'Reach '+first}>
      <h2 className="oh-h">Questions? {first} is here to help.</h2>
      <p>{b.portal.help.name} is your contact at {b.portal.firmName}. Write any time; there are no silly questions.</p>
      <div className="oh-help-actions"><button type="button" className="btn primary" onClick={()=>open('messages')}><MessageSquare size={20}/>Message {first}</button>
        {b.portal.help.phone&&<a className="btn" href={'tel:'+b.portal.help.phone.replace(/[^\d+]/g,'')}><Phone size={20}/>Call {b.portal.help.phone}</a>}
        <a className="btn" href={'mailto:'+b.portal.help.email}><Mail size={20}/>Email</a></div>
    </aside>

    {at<2&&<p className="oh-guide">New to selling? <a href={href('/guide')} target="_blank" rel="noreferrer">Read the guide to selling an HVAC company in New Jersey and New York</a>. It opens in a new tab.</p>}
  </section>;
}
