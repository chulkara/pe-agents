import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {Logo} from '../design/Logo';

/** "The paperwork, in order" (Karan, Dec 1, after a shredder animation he liked): a sale's papers stand in tall stacks
 *  on the Kalling machine; as the page scrolls each stack is fed in from the bottom, and a clean closing summary slides
 *  out underneath, then gets signed. Scrolling back up reverses it. People who ask for reduced motion see the signed
 *  summary with no movement. The scene is a picture; the paragraph beside it says the same in words, so the scene is
 *  hidden from screen readers. Sample only: Pat Russo and Russo Heating & Air are invented. */
// Five tall, neat stacks standing on the machine, taller than the frame: organized, and still too much to face alone.
// Every sheet shows its name along its top edge, like files in a drawer.
const kinds=['2025 taxes','2024 taxes','2023 taxes','Profit & loss','Balance sheet','Lease','Lease rider','Payroll',
  'W-2s','Equipment','Tool list','Truck titles','Truck leases','HVACR license','EPA 608 cards','Permits','Insurance',
  'Workers comp','Contracts','Service plans','Vendors','Receivables','Lender forms','SBA forms','Bank letter',
  'Offer letter','Sale contract','Disclosures','Org chart','Jan statement','Feb statement','Mar statement',
  'Apr statement','May statement','Jun statement','Jul statement','Aug statement','Sep statement','Oct statement',
  'Nov statement','Dec statement','Q1 payroll','Q2 payroll','Q3 payroll','Q4 payroll','Invoice 2201','Invoice 2202',
  'Invoice 2203','Invoice 2204','Invoice 2205','Invoice 2206','Warranties','Fleet policy','Sales tax','1099s',
  'Rent ledger','Customer list','Price book','Safety manual','Training','Utility bills','Phone plan','Software',
  'Suppliers','Card bills','Loan schedule','Asset list','LLC agreement','Noncompetes'];
const STACKS=[10,16,8,13,11];
const rnd=(i:number,k:number)=>{const x=Math.sin(i*12.9898+k*78.233)*43758.5453;return x-Math.floor(x);};
const notes:Record<number,string>={12:'Call the bank',21:'Sign by Friday?',38:'Where is the lease?',44:'Ask Dana'};
let n=0;
// Each sheet is a little off: tilted, pushed sideways, a different size, some with a clip or a note stuck on.
const stacks=STACKS.map(h=>Array.from({length:h},()=>{const i=n++;
  return {label:kinds[i%kinds.length],tone:i%7===3?'folder':i%11===5?'form':undefined,r:+(-4.5+rnd(i,1)*9).toFixed(1),
    x:Math.round(-12+rnd(i,2)*24),l:Math.round(-8+rnd(i,4)*12),w:Math.round(-8+rnd(i,5)*12),h:Math.round(rnd(i,6)*22),
    clip:i%9===2,note:notes[i]};}));
// Each stack feeds from the bottom over the first part of the scroll, the stacks a moment apart from each other.
const IN_START=.02,IN_LEN=.46,IN_GAP=.02,IN_END=IN_START+IN_LEN+IN_GAP*(STACKS.length-1),OUT_START=.52,OUT_LEN=.4;
const clamp=(x:number)=>x<0?0:x>1?1:x;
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
      const css=getComputedStyle(st),step=parseFloat(css.getPropertyValue('--kp-step'))||22;
      st.querySelectorAll<HTMLElement>('.kp-stack').forEach((stack,s)=>{
        const h=STACKS[s],sheet=stacks[s],fed=clamp((t-IN_START-s*IN_GAP)/IN_LEN)*h;
        stack.querySelectorAll<HTMLElement>('.kp-paper').forEach((el,k)=>{const local=fed-k;
          // Waiting sheets move down one place each time the one under them goes in; the bottom sheet slides into the machine.
          // As a sheet reaches the bottom it straightens up, then the machine takes it in, slowly and then quickly.
          const neat=clamp(local+1),p=sheet[k];
          const y=local<=0?-(k-fed)*step:local*local*(el.offsetHeight+step);
          el.style.setProperty('--y',y.toFixed(1)+'px');
          el.style.setProperty('--rr',(p.r*(1-neat)).toFixed(2)+'deg');
          el.style.setProperty('--jx',(p.x*(1-neat)).toFixed(1)+'px');
          el.classList.toggle('kp-gone',local>=1);
        });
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
      <div className="kb2-paper-text"><h2 id="kb2-paper-h">The paperwork, in order</h2><p>Tax returns, leases, licenses, lender forms: a sale runs on hundreds of papers. Your advisor and the agents gather, sort and check them, and keep your attorney, CPA and lender working from the same files. What reaches you is a summary to read and a place to sign.</p></div>
      <div className="kp-track" ref={track}><div className={'kp'+(signed?' kp-signed':'')} ref={stage} aria-hidden="true">
        <div className="kp-scene">
          <div className="kp-feed">{stacks.map((sheets,s)=><div key={s} className={'kp-stack kp-stack-'+s}>
            {sheets.map((p,k)=><span key={k} className={'kp-paper'+(p.tone?' kp-'+p.tone:'')+(p.clip?' kp-clip':'')} style={{'--rr':p.r+'deg','--jx':p.x+'px',left:p.l+'px',right:p.w+'px',height:'calc(var(--kp-sheet) + '+p.h+'px)',zIndex:sheets.length-k} as CSSProperties}><b>{p.label}</b><i/>{p.note&&<em className="kp-sticky">{p.note}</em>}</span>)}
          </div>)}</div>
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
