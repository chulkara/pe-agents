// A rotating row of tall feature cards, after Sana's product pages. One card is "current"; every few seconds the
// next one slides in. A capsule below shows which card is current and how long until the next, with a pause button.
// Rotation pauses while a pointer is over the cards (not the controls) or keyboard focus is on a card or dot (focus on the Play button
// itself does not hold it, so Play always starts it), while the row is off screen and
// while the tab is hidden. It never starts by itself for people who ask for reduced motion, but Play still works
// for them (WCAG 2.2.2: anything that moves can be paused, and nothing moves unasked).
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {Pause,Play} from 'lucide-react';

export type FeatureCard={tone:'wheat'|'powder'|'violet'|'blue';title:string;text:string;art:ReactNode};

export function FeatureCarousel({id,label,cards,seconds=6}:{id:string;label:string;cards:FeatureCard[];seconds?:number}){
  const rail=useRef<HTMLOListElement>(null),box=useRef<HTMLDivElement>(null);
  const reduce=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [current,setCurrent]=useState(0),[playing,setPlaying]=useState(!reduce);
  const [hover,setHover]=useState(false),[focused,setFocused]=useState(false);
  const [inView,setInView]=useState(false),[pageShown,setPageShown]=useState(()=>typeof document==='undefined'||!document.hidden);
  const running=playing&&!hover&&!focused&&inView&&pageShown;

  useEffect(()=>{const el=box.current;if(!el||typeof IntersectionObserver!=='function'){setInView(true);return;}
    const io=new IntersectionObserver(([e])=>setInView(e.isIntersecting),{threshold:.35});io.observe(el);
    const vis=()=>setPageShown(!document.hidden);document.addEventListener('visibilitychange',vis);
    return()=>{io.disconnect();document.removeEventListener('visibilitychange',vis);};},[]);

  // The timer, not the CSS fill, moves to the next card, so it also works when animations are switched off.
  // Time already spent on a card is kept across pauses; a new card starts from zero.
  const spent=useRef(0);
  useEffect(()=>{spent.current=0;},[current]);
  useEffect(()=>{if(!running)return;const start=performance.now();
    const t=window.setTimeout(()=>show(current+1),Math.max(0,seconds*1000-spent.current));
    return()=>{clearTimeout(t);spent.current+=performance.now()-start;};},[running,current,seconds]);// eslint-disable-line react-hooks/exhaustive-deps

  // Scrolling the row by hand updates the dots once the row settles. A scroll we started ourselves (from a dot or
  // the timer) never changes the selection, so a late scroll event cannot overwrite the card someone chose.
  const settle=useRef(0),ours=useRef(false);
  const pad=(r:HTMLElement)=>parseFloat(getComputedStyle(r).paddingLeft||'0');
  const onScroll=()=>{clearTimeout(settle.current);settle.current=window.setTimeout(()=>{const r=rail.current;
    if(ours.current||!r){ours.current=false;return;}
    const kids=[...r.children] as HTMLElement[],x=r.scrollLeft,max=r.scrollWidth-r.clientWidth-2;let n=0,best=Infinity;
    kids.forEach((k,i)=>{const d=Math.abs(k.offsetLeft-r.offsetLeft-pad(r)-x);if(d<best){best=d;n=i;}});
    setCurrent(c=>x>=max?Math.max(n,c):n);},140);};
  const show=(i:number)=>{const n=(i+cards.length)%cards.length;clearTimeout(settle.current);setCurrent(n);
    const r=rail.current,c=r?.children[n] as HTMLElement|undefined;if(!r||!c)return;
    const left=Math.min(c.offsetLeft-r.offsetLeft-pad(r),r.scrollWidth-r.clientWidth);
    if(Math.abs(left-r.scrollLeft)<2)return;ours.current=true;r.scrollTo({left,behavior:reduce?'auto':'smooth'});};

  return <div className="kc" ref={box}
    onFocus={e=>setFocused(!(e.target as Element).closest('.kc-play'))} onBlur={e=>{if(!box.current?.contains(e.relatedTarget as Node))setFocused(false);}}>
    <ol id={id} className="kh-rail kc-rail" ref={rail} onScroll={onScroll} onPointerEnter={()=>setHover(true)} onPointerLeave={()=>setHover(false)} role="list" tabIndex={0} aria-label={label+'. Scroll sideways, or use the controls below.'}>
      {cards.map((c,i)=><li key={c.title} className={'kh-card kh-card-'+c.tone+(i===current?' kc-current':'')} aria-current={i===current?'true':undefined}>
        <div className="kh-card-art kc-art">{c.art}</div>
        <p className="kh-card-cap"><b>{c.title}.</b> {c.text}</p>
      </li>)}
    </ol>
    <div className="kc-controls">
      <div className="kc-dots" role="group" aria-label="Choose a feature">
        {cards.map((c,i)=><button key={c.title} type="button" className={'kc-dot'+(i===current?' on':'')} aria-label={'Show '+c.title} aria-pressed={i===current} onClick={()=>{setPlaying(false);show(i);}}>
          {i===current&&<span className="kc-fill" key={current} style={{animationDuration:seconds+'s',animationPlayState:running?'running':'paused'}}/>}
        </button>)}
      </div>
      <button type="button" className="kc-play" aria-label={playing?'Pause the rotating features':'Play the rotating features'} onClick={()=>setPlaying(!playing)}>{playing?<Pause size={14}/>:<Play size={14}/>}</button>
    </div>
  </div>;
}
