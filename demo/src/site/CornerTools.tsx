// The corner tools (Karan's Dec 28 IA: "a free-valuation popup replaces the usual chatbot").
// One corner per page, bottom right, after the marketplace's Your buying power pill:
//   /listings keeps Your buying power (Market.tsx), /maximize gets the Exit Engine concierge,
//   and every other public page gets the free-valuation popup. Never two on one page, and none
//   on the portals.
// Both tools are fully scripted - the public site is static GitHub Pages, so nothing here calls
// a model or the network (hard rule 4). The estimate's figures are computed in code by the same
// QuickEstimate the home page uses (hard rule 6), and the concierge's only door out is a mailto
// draft the owner sends themselves (hard rule 2 - public intake stays off).
// Both close on Escape, on a click outside and on their Close button, hand focus back to their
// pill, and a small dismiss hides a pill for the rest of the session (sessionStorage) so neither
// nags. Reduced motion: the popup and panel appear in place, no slide or fade (corner.css).
import {useEffect,useRef,useState,type FormEvent,type RefObject} from 'react';
import {QuickEstimate} from './Valuation';
import {href} from '../../lib/publicRoutes';
import {answerQuestion,contactMailto,suggestedQuestions,type Answer} from '../../lib/exitEngine';
import markRaw from '../design/brand/kalling-mark.svg?raw';
import './corner.css';

const mark=markRaw.replace(/<title>[\s\S]*?<\/title>/,'').replace(/\s(role|aria-label)="[^"]*"/g,'').replace('<svg ','<svg aria-hidden="true" focusable="false" ');
const Mark=()=><span className="kc-mark" aria-hidden="true" dangerouslySetInnerHTML={{__html:mark}}/>;

/** Hidden for the rest of this visit once dismissed. Saved per tab in sessionStorage; a browser
 *  that refuses storage (private mode) just hides it for the page in hand. */
function useDismissed(key:string):[boolean,()=>void]{
  const [hidden,setHidden]=useState(()=>{try{return sessionStorage.getItem(key)==='1';}catch{return false;}});
  return [hidden,()=>{try{sessionStorage.setItem(key,'1');}catch{/* private mode: this page only */}setHidden(true);}];
}

/** Dialog manners shared by both tools: focus moves in when it opens; Escape and a click outside
 *  close it; Escape and Close hand focus back to the pill. */
function useCornerDialog(open:boolean,close:(refocus:boolean)=>void,sheet:RefObject<HTMLDivElement|null>,btn:RefObject<HTMLButtonElement|null>,focusSel:string){
  useEffect(()=>{
    if(!open)return;
    sheet.current?.querySelector<HTMLElement>(focusSel)?.focus();
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape')close(true);};
    const down=(e:PointerEvent)=>{const t=e.target as Node;if(!sheet.current?.contains(t)&&!btn.current?.contains(t))close(false);};
    addEventListener('keydown',key);addEventListener('pointerdown',down);
    return()=>{removeEventListener('keydown',key);removeEventListener('pointerdown',down);};
  // close is recreated each render but only reads refs and setters.
  },[open]);// eslint-disable-line react-hooks/exhaustive-deps
}

/** The free-valuation popup: a small pill that opens the home page's three sliders in a corner
 *  card (a bottom sheet on phones), with the full page a click away. */
export function ValuationCorner(){
  const [hidden,dismiss]=useDismissed('kalling-corner-value-hidden');
  const [open,setOpen]=useState(false);
  const btn=useRef<HTMLButtonElement>(null),sheet=useRef<HTMLDivElement>(null);
  const close=(refocus:boolean)=>{setOpen(false);if(refocus)btn.current?.focus();};
  useCornerDialog(open,close,sheet,btn,'.kc-close');
  if(hidden)return null;
  return <div className="kc-corner">
    {open&&<div ref={sheet} className="kc-card" role="dialog" aria-label="Free valuation">
      <div className="kc-head">
        <p className="kc-promise">An estimate in about two minutes. Nobody sees your numbers unless you ask for a review.</p>
        <button type="button" className="ks-link kc-close" onClick={()=>close(true)}>Close</button>
      </div>
      <QuickEstimate/>
    </div>}
    <div className="kc-pills">
      <button ref={btn} type="button" className="kc-pill kc-pill-value" aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(o=>!o)}>Free valuation</button>
      {!open&&<button type="button" className="kc-hide" onClick={dismiss} aria-label="Hide the free valuation button for this visit">×</button>}
    </div>
  </div>;
}

/** Scrolls to the plans on the Maximize page, honouring reduced motion. */
const goPlans=()=>document.getElementById('km-plans')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});

function NextStep({next,onPlans}:{next:Answer['next'];onPlans:()=>void}){
  if(next.kind==='plans')return <button type="button" className="ks-btn kc-step" onClick={onPlans}>{next.label}</button>;
  if(next.kind==='estimate')return <a className="ks-btn kc-step" href={href('/value')}>{next.label}</a>;
  return <a className="ks-btn kc-step" href={contactMailto()}>{next.label}</a>;
}

/** The Exit Engine concierge (/maximize only, after Harvey's AI Concierge): a branded launcher
 *  that slides open a right-side panel of scripted answers about raising a company's value.
 *  The router is plain keyword matching in lib/exitEngine.ts - no model, no network. */
export function ExitEngineCorner(){
  const [hidden,dismiss]=useDismissed('kalling-corner-engine-hidden');
  const [open,setOpen]=useState(false);
  const [turns,setTurns]=useState<{q:string;a:Answer}[]>([]);
  const [typed,setTyped]=useState('');
  const btn=useRef<HTMLButtonElement>(null),sheet=useRef<HTMLDivElement>(null),body=useRef<HTMLDivElement>(null);
  const close=(refocus:boolean)=>{setOpen(false);if(refocus)btn.current?.focus();};
  useCornerDialog(open,close,sheet,btn,'.kc-close');
  // Each new answer scrolls into view inside the panel.
  useEffect(()=>{if(turns.length)body.current?.scrollTo({top:body.current.scrollHeight});},[turns.length]);
  const ask=(q:string)=>{const t=q.trim();if(!t)return;setTurns(ts=>[...ts,{q:t,a:answerQuestion(t)}]);};
  const submit=(e:FormEvent)=>{e.preventDefault();ask(typed);setTyped('');};
  const toPlans=()=>{close(true);goPlans();};
  if(hidden)return null;
  return <div className="kc-corner">
    {open&&<div ref={sheet} className="kc-panel" role="dialog" aria-label="Exit Engine, the Kalling guide">
      <div className="kc-panel-head">
        <Mark/>
        <div className="kc-panel-name"><b>Exit Engine</b><span className="kc-overline">Kalling guide</span></div>
        <button type="button" className="ks-link kc-close" onClick={()=>close(true)}>Close</button>
      </div>
      <div ref={body} className="kc-panel-body">
        <p className="kc-opening">You are looking at what raises a company’s value before a sale. I can show what we would do for yours - the plans, the free estimate, or how to reach a person.</p>
        <div className="kc-suggest">
          <p className="kc-overline" id="kc-suggest-h">Ask me things like:</p>
          {suggestedQuestions.map(q=><button key={q} type="button" className="kc-suggestion" onClick={()=>ask(q)}>{q}</button>)}
        </div>
        <div className="kc-turns" aria-live="polite">
          {turns.map((t,i)=><div key={i} className="kc-turn">
            <p className="kc-q">{t.q}</p>
            <div className="kc-a"><p>{t.a.text}</p><NextStep next={t.a.next} onPlans={toPlans}/></div>
          </div>)}
        </div>
      </div>
      <form className="kc-ask" onSubmit={submit}>
        <input value={typed} onChange={e=>setTyped(e.target.value)} aria-label="Ask about raising your company’s value" placeholder="Type a question" maxLength={300}/>
        <button type="submit" className="ks-btn ks-btn-primary kc-send" disabled={!typed.trim()}>Ask</button>
      </form>
      <p className="kc-foot">Scripted guide - no AI, nothing you type leaves this page.</p>
    </div>}
    <div className="kc-pills">
      <button ref={btn} type="button" className="kc-pill kc-pill-engine" aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(o=>!o)}><Mark/>Exit Engine</button>
      {!open&&<button type="button" className="kc-hide" onClick={dismiss} aria-label="Hide the Exit Engine button for this visit">×</button>}
    </div>
  </div>;
}
