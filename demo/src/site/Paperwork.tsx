import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {Logo} from '../design/Logo';

/** "The paperwork, handled" (Karan, Dec 1, after a shredder animation he liked): a sale's papers crowd the top and
 *  jostle; as the page scrolls they are pulled one by one into the Kalling machine, and a clean closing summary slides
 *  out underneath, then gets signed. Scrolling back up reverses it. People who ask for reduced motion see the signed
 *  summary with no movement. The scene is a picture; the paragraph beside it says the same in words, so the scene is
 *  hidden from screen readers. Sample only: Pat Russo and Russo Heating & Air are invented. */
const papers:{label:string;x:number;y:number;r:number;tone?:'note'|'folder'}[]=[
  {label:'2025 tax return',x:4,y:92,r:-14},{label:'Lease',x:26,y:42,r:8},{label:'Payroll',x:50,y:74,r:-6},
  {label:'Equipment list',x:70,y:32,r:14},{label:'NJ HVACR license',x:12,y:22,r:6},{label:'Bank statements',x:40,y:16,r:-10},
  {label:'Insurance',x:62,y:118,r:-16,tone:'folder'},{label:'Customer contracts',x:0,y:172,r:10,tone:'folder'},
  {label:'Lender forms',x:32,y:140,r:-3},{label:'Vehicle titles',x:76,y:172,r:9},{label:'Permits',x:20,y:198,r:-8,tone:'folder'},
  {label:'Call the bank',x:54,y:192,r:7,tone:'note'},{label:'Sign by Friday?',x:82,y:86,r:-12,tone:'note'},
];
// Each paper is pulled in over its own slice of the scroll, staggered, so they go in one after another.
const IN_START=.04,IN_STEP=.034,IN_LEN=.2,OUT_START=.52,OUT_LEN=.38;
const clamp=(x:number)=>x<0?0:x>1?1:x;
const ease=(x:number)=>x*x*(3-2*x);

export function Paperwork(){
  const track=useRef<HTMLDivElement>(null),stage=useRef<HTMLDivElement>(null);
  const still=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [signed,setSigned]=useState(still);
  useEffect(()=>{if(still)return;let frame=0;
    const draw=()=>{frame=0;const tr=track.current,st=stage.current;if(!tr||!st)return;
      // Progress runs from the moment the stage sticks to the moment its track ends.
      const r=tr.getBoundingClientRect(),top=parseFloat(getComputedStyle(st).top)||0,run=r.height-st.offsetHeight;
      const t=clamp(run>0?(top-r.top)/run:0);
      const W=st.clientWidth,slotX=W/2,slotY=parseFloat(getComputedStyle(st).getPropertyValue('--kp-slot'))||260;
      st.querySelectorAll<HTMLElement>('.kp-paper').forEach((el,i)=>{
        const p=ease(clamp((t-IN_START-i*IN_STEP)/IN_LEN));
        const hx=el.offsetLeft+el.offsetWidth/2,hy=el.offsetTop+el.offsetHeight/2;
        el.style.setProperty('--dx',((slotX-hx)*p).toFixed(1)+'px');
        el.style.setProperty('--dy',((slotY-hy)*p).toFixed(1)+'px');
        el.style.setProperty('--s',(1-.45*p).toFixed(3));
        el.style.setProperty('--rr',(papers[i].r*(1-p)).toFixed(1)+'deg');
        el.classList.toggle('kp-gone',p>=.999);
      });
      const busy=t>IN_START&&t<OUT_START+OUT_LEN;
      st.style.setProperty('--kp-shake',busy?(Math.sin(t*900)*1.6).toFixed(2)+'px':'0px');
      st.classList.toggle('kp-busy',busy);
      // The view follows the page down as it comes out, so the whole summary ends up in view.
      const out=st.querySelector<HTMLElement>('.kp-out');
      if(out)st.style.setProperty('--kp-pan',Math.max(0,out.offsetTop+out.offsetHeight+16-st.clientHeight)+'px');
      const q=ease(clamp((t-OUT_START)/OUT_LEN));
      st.style.setProperty('--kp-out',q.toFixed(4));
      setSigned(q>=.98);
    };
    const go=()=>{if(!frame)frame=requestAnimationFrame(draw);};draw();
    addEventListener('scroll',go,{passive:true});addEventListener('resize',go);
    return()=>{removeEventListener('scroll',go);removeEventListener('resize',go);if(frame)cancelAnimationFrame(frame);};},[still]);
  return <section className={'kh-wrap kh-sec kb2-paper'+(still?' kp-still':' kp-scrub')} aria-labelledby="kb2-paper-h">
      <div className="kb2-paper-text"><h2 id="kb2-paper-h">The paperwork, handled</h2><p>Tax returns, leases, licenses, lender forms: a sale runs on hundreds of papers. Your advisor and the agents sort and check them. What reaches you is a summary to read and a place to sign.</p></div>
      <div className="kp-track" ref={track}><div className={'kp'+(signed?' kp-signed':'')} ref={stage} aria-hidden="true">
        <div className="kp-scene">
          {papers.map(p=><span key={p.label} className={'kp-paper'+(p.tone?' kp-'+p.tone:'')} style={{left:p.x+'%',top:p.y+'px','--rr':p.r+'deg'} as CSSProperties}><span className="kp-jig"><b>{p.label}</b><i/></span></span>)}
          <div className="kp-out">
            <div className="kp-doc">
              <div className="kp-doc-top"><Logo className="kp-logo" label=""/><span className="kp-tag">Sample</span></div>
              <p className="kp-doc-title">Closing summary</p>
              <p className="kp-doc-sub">Russo Heating &amp; Air, for Pat Russo</p>
              <ul className="kp-doc-checks">
                <li>Every document checked by your advisor</li>
                <li>Lender and attorney sign-offs attached</li>
                <li>License transition agreed</li>
              </ul>
              <div className="kp-sign">
                <span className="kp-sign-tab">Sign here</span>
                <svg className="kp-sig" viewBox="0 0 240 60"><path pathLength={1} d="M6 44c10-26 18-34 22-30 5 6-12 30-6 32 8 2 18-28 24-26 5 2-6 20 0 22 6 2 12-14 18-14 5 0 2 12 8 12 7 0 10-16 16-16 6 0 2 14 9 14 8 0 12-20 20-20 7 0 0 18 8 18 9 0 16-14 26-14 9 0 20 6 34 4"/></svg>
                <span className="kp-sign-line">Pat Russo</span>
              </div>
              <span className="kp-stamp">Signed</span>
            </div>
          </div>
          <div className="kp-machine"><span className="kp-lights"><i/><i/></span><Logo className="kp-machine-logo" label=""/><span className="kp-slot"/></div>
        </div>
      </div></div>
  </section>;
}
