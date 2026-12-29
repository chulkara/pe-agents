// Shared pieces of the public site's stage language (home, selling guide, buying guide): the closing call over
// a photograph, graded photographs, the buyer checks card, and a sideways rail of step cards.
import {useRef,type ReactNode} from 'react';
import {ArrowLeft,ArrowRight} from 'lucide-react';
import {href,Arrow} from './BrokerSite';
import {useParallax} from './motion';
import {photos,type Photo} from './photos';

/** A graded photograph. Decorative: the words beside it carry the meaning, so it has empty alt text. */
export function Pic({p,className,sizes,eager=false}:{p:Photo;className:string;sizes:string;eager?:boolean}){
  return <img className={className} src={p.src} srcSet={p.srcSet} sizes={sizes} alt="" loading={eager?'eager':'lazy'} decoding="async"/>;
}

/** The closing call over a photograph (the condensers unless a page picks its own). Owners get the valuation by default. */
export function EndCall({title='See what your company is worth',text='A free estimate in about two minutes. Nobody sees your numbers unless you ask.',to='/value',button='Value my company',photo=photos.condensers}:{title?:string;text?:string;to?:string;button?:string;photo?:Photo}){
  // Gentle parallax on the closing photograph (PR 5 of 5): the photo drifts vertically inside its
  // clipped box as the section scrolls past. Wide screens only, transform only, off for reduced motion.
  const box=useParallax<HTMLDivElement>('.kh-end-photo');
  return <div className="kh-end" ref={box}>
    <Pic p={photo} className="kh-end-photo" sizes="(max-width:1360px) 100vw, 1360px"/>
    <div className="kh-end-body"><h2>{title}</h2><p>{text}</p><a className="ks-btn kh-btn-light" href={href(to)}>{button}<Arrow/></a></div>
  </div>;
}

/** What a buyer passes before learning a company's name, as a sample card on midnight violet. */
export function BuyerChecks(){
  return <div className="kh-buyers-art kh-card-violet" aria-hidden="true">
    <div className="kh-card-art">
      <span className="kh-card-tag">Sample</span>
      <p className="kh-mini-label">Before a buyer learns a company’s name</p>
      <p className="kh-mini-row"><span>Buyer profile, Central Jersey</span><b>Complete</b></p>
      <p className="kh-mini-row"><span>Confidentiality agreement</span><b>Signed</b></p>
      <p className="kh-mini-row"><span>Advisor review</span><b>Approved</b></p>
    </div>
  </div>;
}

export type RailCard={tone:'wheat'|'powder'|'violet'|'blue';art:ReactNode;caption:ReactNode};

/** Tall solid colour cards that scroll sideways: a labelled list you can Tab to, with arrow buttons at every width. */
export function StepRail({id,title,label,cards,intro}:{id:string;title:string;label:string;cards:RailCard[];intro?:ReactNode}){
  const rail=useRef<HTMLOListElement>(null);
  const slide=(d:number)=>{const r=rail.current;if(!r)return;const c=r.querySelector('li');r.scrollBy({left:d*((c?.getBoundingClientRect().width||320)+16),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});};
  return <>
    <div className="kh-wrap kh-rail-head"><div className="kh-rail-title"><h2 id={id+'-title'}>{title}</h2>{intro}</div><div className="kh-rail-nav"><button type="button" className="kh-round" aria-label="Previous step" aria-controls={id} onClick={()=>slide(-1)}><ArrowLeft size={18}/></button><button type="button" className="kh-round" aria-label="Next step" aria-controls={id} onClick={()=>slide(1)}><ArrowRight size={18}/></button></div></div>
    <ol id={id} className="kh-rail" ref={rail} role="list" tabIndex={0} aria-label={label+'. Scroll sideways or use the arrow buttons.'}>
      {cards.map((c,i)=><li key={i} className={'kh-card kh-card-'+c.tone}><div className="kh-card-art"><span className="kh-card-num" aria-hidden="true">{i+1}</span>{c.art}</div><p className="kh-card-cap">{c.caption}</p></li>)}
    </ol>
  </>;
}
