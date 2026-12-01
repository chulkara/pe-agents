import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {Logo} from '../design/Logo';

/** "The paperwork, handled" (Karan, Dec 1, after a shredder animation he liked): a sale's papers crowd the top and
 *  drift; as the page scrolls they are fed into the Kalling machine, bottom of the pile first, and a clean closing summary slides
 *  out underneath, then gets signed. Scrolling back up reverses it. People who ask for reduced motion see the signed
 *  summary with no movement. The scene is a picture; the paragraph beside it says the same in words, so the scene is
 *  hidden from screen readers. Sample only: Pat Russo and Russo Heating & Air are invented. */
const labels:[string,('note'|'folder')?][]=[
  ['2025 tax return'],['Lease'],['Payroll'],['Equipment list'],['NJ HVACR license'],['Bank statements'],['Insurance','folder'],
  ['Customer contracts','folder'],['Lender forms'],['Vehicle titles'],['Permits','folder'],['Call the bank','note'],
  ['Sign by Friday?','note'],['2024 tax return'],['Profit and loss'],['Balance sheet'],['Lease amendment'],['W-2s'],
  ['Service agreements','folder'],['Vendor contracts'],['SBA forms'],['Letter of intent'],['Purchase agreement'],
  ['Disclosure schedules','folder'],['Workers comp'],['EPA 608 cards'],['Where is the lease?','note'],['2023 tax return'],
  ['Org chart'],['Truck leases'],['Bank letter','folder'],['Accounts receivable'],['Call the attorney','note'],['Tool inventory'],
];
// A fixed, crowded pile: three loose rows spilling over the top edge, the bottom row resting on the machine.
// Positions come from a small seeded generator so every visit (and every test) draws the same pile.
const papers=labels.map(([label,tone],i)=>{const rnd=(k:number)=>{const x=Math.sin(i*12.9898+k*78.233)*43758.5453;return x-Math.floor(x);};
  const row=i%3;return {label,tone,x:Math.round(-4+rnd(1)*84),y:Math.round(-40+row*78+rnd(2)*40),r:Math.round(-18+rnd(3)*36),row};});
// The pile is fed in bottom row first, so the papers above sink down as the ones under them go in.
const order=papers.map((p,i)=>[p.y,i]).sort((a,b)=>b[0]-a[0]).map(([,i],rank)=>[i,rank]).sort((a,b)=>a[0]-b[0]).map(([,rank])=>rank);
const IN_START=.02,IN_END=.58,IN_LEN=.16,OUT_START=.5,OUT_LEN=.42;
const IN_STEP=(IN_END-IN_START-IN_LEN)/(papers.length-1);
const clamp=(x:number)=>x<0?0:x>1?1:x;
const ease=(x:number)=>x*x*(3-2*x);
const easeOut=(x:number)=>1-Math.pow(1-x,3);

export function Paperwork(){
  const track=useRef<HTMLDivElement>(null),stage=useRef<HTMLDivElement>(null);
  const still=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [signed,setSigned]=useState(still);
  useEffect(()=>{if(still)return;let frame=0,cur=-1,target=0;
    // Where the scroll says we should be, from the moment the stage sticks to the moment its track ends.
    const aim=()=>{const tr=track.current,st=stage.current;if(!tr||!st)return 0;
      const r=tr.getBoundingClientRect(),top=parseFloat(getComputedStyle(st).top)||0,run=r.height-st.offsetHeight;
      return clamp(run>0?(top-r.top)/run:0);};
    const render=(t:number)=>{const st=stage.current;if(!st)return;
      const W=st.clientWidth,slotX=W/2,slotY=parseFloat(getComputedStyle(st).getPropertyValue('--kp-slot'))||260;
      const els=st.querySelectorAll<HTMLElement>('.kp-paper');let gone=0;
      const ps=papers.map((_,i)=>ease(clamp((t-IN_START-order[i]*IN_STEP)/IN_LEN)));ps.forEach(p=>{gone+=p;});
      const sink=gone/papers.length;
      els.forEach((el,i)=>{const p=ps[i];
        const hx=el.offsetLeft+el.offsetWidth/2,hy=el.offsetTop+el.offsetHeight/2;
        // Papers still waiting settle down into the space the others left; the moving one glides into the slot.
        const settle=Math.min(sink*150,Math.max(0,slotY-60-hy));
        el.style.setProperty('--dx',((slotX-hx)*p).toFixed(1)+'px');
        el.style.setProperty('--dy',(settle*(1-p)+(slotY-hy)*p).toFixed(1)+'px');
        el.style.setProperty('--s',(1-.5*p).toFixed(3));
        el.style.setProperty('--rr',(papers[i].r*(1-p)).toFixed(1)+'deg');
        el.classList.toggle('kp-gone',p>=.999);
      });
      st.classList.toggle('kp-busy',t>IN_START&&t<IN_END);
      const out=st.querySelector<HTMLElement>('.kp-out');
      if(out)st.style.setProperty('--kp-pan',Math.max(0,out.offsetTop+out.offsetHeight+16-st.clientHeight)+'px');
      const q=easeOut(clamp((t-OUT_START)/OUT_LEN));
      st.style.setProperty('--kp-out',q.toFixed(4));
      setSigned(q>=.985);
    };
    // The drawing follows the scroll with a little give, so a flick of the wheel still moves smoothly.
    const step=()=>{frame=0;target=aim();cur=cur<0?target:cur+(target-cur)*.16;if(Math.abs(target-cur)<.0004)cur=target;
      render(cur);if(cur!==target)frame=requestAnimationFrame(step);};
    const go=()=>{if(!frame)frame=requestAnimationFrame(step);};step();
    addEventListener('scroll',go,{passive:true});addEventListener('resize',go);
    return()=>{removeEventListener('scroll',go);removeEventListener('resize',go);if(frame)cancelAnimationFrame(frame);};},[still]);
  return <section className={'kh-wrap kh-sec kb2-paper'+(still?' kp-still':' kp-scrub')} aria-labelledby="kb2-paper-h">
      <div className="kb2-paper-text"><h2 id="kb2-paper-h">The paperwork, handled</h2><p>Tax returns, leases, licenses, lender forms: a sale runs on hundreds of papers. Your advisor and the agents sort and check them. What reaches you is a summary to read and a place to sign.</p></div>
      <div className="kp-track" ref={track}><div className={'kp'+(signed?' kp-signed':'')} ref={stage} aria-hidden="true">
        <div className="kp-scene">
          {papers.map(p=><span key={p.label} className={'kp-paper'+(p.tone?' kp-'+p.tone:'')} style={{left:p.x+'%',top:p.y+'px','--rr':p.r+'deg',zIndex:1+p.row} as CSSProperties}><span className="kp-jig"><b>{p.label}</b><i/></span></span>)}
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
