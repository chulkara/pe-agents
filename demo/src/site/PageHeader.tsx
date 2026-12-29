// The shared subpage header (aurora subpage template, Karan Dec 29, laid out like Harvey's platform
// page): a small-caps overline naming the page area, a very large title on the left, and on the right
// a short description with one button under it. Two columns near the baseline at desktop, stacked on
// phones. Every public subpage heading renders through this component, so the pages read as one site.
//
// Under it, ScrollOpen is the Abridge-style opening move for the page's first media block: slightly
// inset at the top of the page, opening to the container's full width as the reader scrolls. At most
// one per page, right under the header, and only where the page already has a media block.
import {useEffect,useRef,type ReactNode} from 'react';
import {gsap} from './motion';
import './pageheader.css';

export function PageHeader({overline,title,lede,action,extra,className}:{
  overline:string;title:ReactNode;lede:ReactNode;action:ReactNode;extra?:ReactNode;className?:string;
}){
  return <header className={'ks-wrap k-pagehead'+(className?' '+className:'')}>
    <p className="ks-overline k-pagehead-overline">{overline}</p>
    <div className="k-pagehead-row">
      <h1 className="k-pagehead-title">{title}</h1>
      <div className="k-pagehead-side">
        <p className="k-pagehead-lede">{lede}</p>
        <div className="k-pagehead-action">{action}</div>
        {extra}
      </div>
    </div>
  </header>;
}

/** The scroll-open (after Abridge): the block starts slightly inset (scale .9, 24px corners) and opens
 *  to full container width as the page scrolls away from the top - a scroll-scrubbed ScrollTrigger,
 *  transform and corner radius only, so nothing reflows. `to` is the block's resting corner radius.
 *  The clamp() start keeps the block inset on load even when it is already in view. Reduced motion
 *  never registers the trigger: the block simply renders at full size (gsap.matchMedia reverts any
 *  inline styles if the preference flips mid-scroll). */
export function ScrollOpen({children,to=0,className}:{children:ReactNode;to?:number;className?:string}){
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{const el=ref.current;if(!el||typeof matchMedia!=='function')return;
    const mm=gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)',()=>{
      gsap.fromTo(el,{scale:.9,borderRadius:Math.max(24,to)+'px'},{scale:1,borderRadius:to+'px',ease:'none',
        scrollTrigger:{trigger:el,start:'clamp(top 96%)',end:'clamp(top 45%)',scrub:true}});
    });
    return()=>mm.revert();},[to]);
  return <div className={'k-scrollopen'+(className?' '+className:'')} ref={ref} style={{borderRadius:to}}>{children}</div>;
}
