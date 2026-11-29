// A rotating row of tall feature cards, after Sana's product pages. One card is "current"; every few seconds the
// next one slides in. A capsule below shows which card is current and how long until the next, with a pause button.
// Rotation pauses while a pointer or keyboard focus is inside, while the row is off screen, when the tab is hidden,
// and never starts for people who ask for reduced motion (WCAG 2.2.2: anything that moves can be paused).
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {Pause,Play} from 'lucide-react';

export type FeatureCard={tone:'wheat'|'powder'|'violet'|'blue';title:string;text:string;art:ReactNode};

export function FeatureCarousel({id,label,cards,seconds=6}:{id:string;label:string;cards:FeatureCard[];seconds?:number}){
  const rail=useRef<HTMLOListElement>(null),box=useRef<HTMLDivElement>(null);
  const reduce=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [current,setCurrent]=useState(0),[playing,setPlaying]=useState(!reduce),[held,setHeld]=useState(false),[seen,setSeen]=useState(false);
  const running=playing&&!held&&seen;
  useEffect(()=>{const el=box.current;if(!el||typeof IntersectionObserver!=='function'){setSeen(true);return;}
    const io=new IntersectionObserver(([e])=>setSeen(e.isIntersecting&&!document.hidden),{threshold:.35});io.observe(el);
    const vis=()=>{if(document.hidden)setSeen(false);};document.addEventListener('visibilitychange',vis);
    return()=>{io.disconnect();document.removeEventListener('visibilitychange',vis);};},[]);
  const auto=useRef(0),settle=useRef(0);
  const onScroll=()=>{if(Date.now()<auto.current)return;clearTimeout(settle.current);settle.current=window.setTimeout(()=>{const r=rail.current;if(!r)return;
    const kids=[...r.children] as HTMLElement[],x=r.scrollLeft,max=r.scrollWidth-r.clientWidth-2;let n=0,best=Infinity;
    kids.forEach((k,i)=>{const d=Math.abs(k.offsetLeft-r.offsetLeft-parseFloat(getComputedStyle(r).paddingLeft||'0')-x);if(d<best){best=d;n=i;}});
    if(x>=max)n=Math.max(n,current);setCurrent(n);},140);};
  const show=(i:number,{scroll=true}={})=>{auto.current=Date.now()+900;const n=(i+cards.length)%cards.length;setCurrent(n);const r=rail.current,c=r?.children[n] as HTMLElement|undefined;
    if(scroll&&r&&c)r.scrollTo({left:c.offsetLeft-r.offsetLeft-parseFloat(getComputedStyle(r).paddingLeft||'0'),behavior:reduce?'auto':'smooth'});};
  return <div className="kc" ref={box} onPointerEnter={()=>setHeld(true)} onPointerLeave={()=>setHeld(false)}
    onFocus={()=>setHeld(true)} onBlur={e=>{if(!box.current?.contains(e.relatedTarget as Node))setHeld(false);}}>
    <ol id={id} className="kh-rail kc-rail" ref={rail} onScroll={onScroll} role="list" tabIndex={0} aria-label={label+'. Scroll sideways, or use the controls below.'}>
      {cards.map((c,i)=><li key={c.title} className={'kh-card kh-card-'+c.tone+(i===current?' kc-current':'')} aria-current={i===current?'true':undefined}>
        <div className="kh-card-art kc-art">{c.art}</div>
        <p className="kh-card-cap"><b>{c.title}.</b> {c.text}</p>
      </li>)}
    </ol>
    <div className="kc-controls">
      <div className="kc-dots" role="group" aria-label="Choose a feature">
        {cards.map((c,i)=><button key={c.title} type="button" className={'kc-dot'+(i===current?' on':'')} aria-label={'Show '+c.title} aria-pressed={i===current} onClick={()=>{setPlaying(false);show(i);}}>
          {i===current&&<span className="kc-fill" key={current} style={{animationDuration:seconds+'s',animationPlayState:running?'running':'paused'}} onAnimationEnd={()=>show(current+1)}/>}
        </button>)}
      </div>
      <button type="button" className="kc-play" aria-label={playing?'Pause the rotating features':'Play the rotating features'} onClick={()=>setPlaying(!playing)}>{playing?<Pause size={14}/>:<Play size={14}/>}</button>
    </div>
  </div>;
}
