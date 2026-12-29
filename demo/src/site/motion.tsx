// The public site's scroll choreography (aurora redesign, PR 5 of 5). Everything here runs behind the
// reduced-motion guard: gsap.matchMedia creates the tweens and ScrollTriggers only while
// '(prefers-reduced-motion: no-preference)' matches, and reverts them - killing the triggers and
// restoring inline styles - when it stops matching or the component unmounts. With reduced motion the
// DOM is never touched: counted figures stand at their final value and photographs stay put.
// Dashboards and portals use none of this; it is for the public site only.
import {useEffect,useRef,useState} from 'react';
import {gsap} from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
export {gsap};

export const reducedMotion=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Gentle parallax for a full-bleed photograph: the container keeps its box, the photo inside is drawn
 *  a little taller (never wider, so it cannot cause sideways scroll) and drifts vertically as the
 *  section passes through the viewport. Transform only; wide screens only; off for reduced motion. */
export function useParallax<T extends HTMLElement>(sel:string,drift=4){
  const ref=useRef<T>(null);
  useEffect(()=>{const box=ref.current;if(!box||typeof matchMedia!=='function')return;
    const img=box.querySelector<HTMLElement>(sel);if(!img)return;
    const mm=gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference) and (min-width: 700px)',()=>{
      // Overscan vertically so the drift never shows the container's edge: height 100% + 2*drift,
      // shifted up by drift, then translated between -drift and +drift of the container's height.
      const pct=drift/(1+2*drift/100); // drift as a percentage of the (taller) photo's own height
      gsap.set(img,{height:100+2*drift+'%',top:-drift+'%'});
      gsap.fromTo(img,{yPercent:-pct},{yPercent:pct,ease:'none',
        scrollTrigger:{trigger:box,start:'top bottom',end:'bottom top',scrub:true}});
    });
    return()=>mm.revert();},[sel,drift]);
  return ref;
}

const NUM=/\d[\d,]*(?:\.\d+)?/g;
/** The value part-way through the count: every number in the string scaled by p, keeping its
 *  decimal places and comma grouping. The words around the numbers never change. */
export const countFrame=(value:string,p:number)=>value.replace(NUM,tok=>{
  const n=parseFloat(tok.replace(/,/g,'')),dec=(tok.split('.')[1]||'').length;
  return tok.includes(',')
    ?(n*p).toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec})
    :(n*p).toFixed(dec);
});

/** A figure that counts up to its value the first time it scrolls into view. The value itself is
 *  always computed in code before it gets here (hard rule 6): this animates only how the computed
 *  string is displayed, and the DOM starts at - and always ends at - the exact final string. With
 *  reduced motion the final value simply stands there. */
export function CountUp({value}:{value:string}){
  const el=useRef<HTMLSpanElement>(null);
  useEffect(()=>{const n=el.current;if(!n||typeof matchMedia!=='function')return;
    n.textContent=value;
    if(!value.match(NUM))return;
    const mm=gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)',()=>{
      ScrollTrigger.create({trigger:n,start:'top 88%',once:true,onEnter:()=>{
        const o={p:0};
        gsap.to(o,{p:1,duration:1.1,ease:'power2.out',
          onUpdate:()=>{n.textContent=countFrame(value,o.p);},
          onComplete:()=>{n.textContent=value;}});
      }});
    });
    return()=>{mm.revert();n.textContent=value;};},[value]);
  return <span ref={el}>{value}</span>;
}

/** The mega-menu's open and close: a quick fade and slide (under 200ms), skipped entirely for
 *  reduced motion. Returns whether the panel should stay in the DOM (it lingers while closing). */
export function useMenuMotion(open:boolean,panel:React.RefObject<HTMLElement|null>){
  const [closing,setClosing]=useState(false);
  const prev=useRef(open);
  useEffect(()=>{const el=panel.current,was=prev.current;prev.current=open;
    if(!el||open===was)return;
    gsap.killTweensOf(el);
    if(open){setClosing(false);
      if(!reducedMotion())gsap.fromTo(el,{autoAlpha:0,y:-6},{autoAlpha:1,y:0,duration:.18,ease:'power2.out',
        onComplete:()=>gsap.set(el,{clearProps:'opacity,visibility,transform'})});
      return;}
    if(reducedMotion()){setClosing(false);return;}
    setClosing(true);
    gsap.to(el,{autoAlpha:0,y:-6,duration:.15,ease:'power1.in',
      onComplete:()=>{gsap.set(el,{clearProps:'opacity,visibility,transform'});setClosing(false);}});
  },[open,panel]);
  return open||closing;
}
