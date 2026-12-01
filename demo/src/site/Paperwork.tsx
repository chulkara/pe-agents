import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {Logo} from '../design/Logo';

/** "The paperwork, in order" (Karan, Dec 1, after a shredder animation he liked): a sale's papers spill over the top of
 *  the frame; as the page scrolls they are fed into the Kalling machine one after another, and a clean closing summary slides
 *  out underneath, then gets signed. Scrolling back up reverses it. People who ask for reduced motion see the signed
 *  summary with no movement. The scene is a picture; the paragraph beside it says the same in words, so the scene is
 *  hidden from screen readers. Sample only: Pat Russo and Russo Heating & Air are invented. */
// A loose pile spilling over the top of the frame, four rough rows deep. Each sheet carries a small legend square for
// its pile (finance, legal, operations) and a face of text, a table or a chart, like the exhibits in an advisor's binder. Positions come from a small seeded generator,
// so every visit (and every test) draws the same pile.
const kinds=['2025 taxes','Lease','Payroll','Equipment','HVACR license','Bank, Oct','Insurance','Contracts',
  'Lender forms','Truck titles','Permits','P&L','Balance sheet','W-2s','Service plans','Vendors','SBA forms',
  'Sale contract','Disclosures','2024 taxes','Workers comp','Receivables','Customer list','Lease rider','Invoices',
  'Sales tax','Org chart','Loan schedule','Fleet policy','EPA 608 cards','Price book','2023 taxes'];
const rnd=(i:number,k:number)=>{const x=Math.sin(i*12.9898+k*78.233)*43758.5453;return x-Math.floor(x);};
const ROWS=4,PER=8;
const papers=kinds.map((label,i)=>{const row=Math.floor(i/PER),col=i%PER;
  return {label,row,cat:i%3,body:Math.floor(rnd(i,7)*4),
    x:+(-3+col*(86/(PER-1))+(-4+rnd(i,1)*8)).toFixed(1),lift:Math.round(row===ROWS-1?-rnd(i,2)*12:-10+rnd(i,2)*20),r:Math.round(-7+rnd(i,3)*14)};});
// Fed bottom row first, so the rows above sink into the space the others leave; within a row, in a shuffled order.
const order=papers.map((p,i)=>({i,key:(ROWS-1-p.row)*10+rnd(i,4)})).sort((a,b)=>a.key-b.key).reduce<number[]>((o,x,rank)=>{o[x.i]=rank;return o;},[]);
// Each paper takes its own short slice of the scroll: up to the slot, straightened, then down into it, like the
// shredder clip. Two or three are on the move at once, so it reads as one flow.
const IN_START=.02,IN_END=.6,FEED=2.4,STEP=(IN_END-IN_START)/(papers.length-1+FEED),LEN=FEED*STEP,LIFT=.45,BIG=1.7;
const OUT_START=.56,OUT_LEN=.38;
const clamp=(x:number)=>x<0?0:x>1?1:x;
const easeOut=(x:number)=>1-Math.pow(1-x,3);
const ease=(x:number)=>x*x*(3-2*x);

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
      const css=getComputedStyle(st),top=parseFloat(css.getPropertyValue('--kp-top'))||290,row=parseFloat(css.getPropertyValue('--kp-row'))||60,W=st.clientWidth;
      const els=st.querySelectorAll<HTMLElement>('.kp-paper');
      const local=papers.map((_,i)=>(t-IN_START-order[i]*STEP)/LEN);
      const gone=local.filter(l=>l>=1).length/papers.length;
      els.forEach((el,i)=>{const L=local[i],p=papers[i],w=el.offsetWidth,h=el.offsetHeight;
        const hx=el.offsetLeft+w/2,hy=el.offsetTop+h/2;
        // Waiting papers settle into the space the bottom rows leave, but never below the bottom row.
        const sx=0,sy=Math.min(gone*ROWS*.95*row,(ROWS-1-p.row)*row);
        // Above the slot, straight and brought forward; then down into it.
        const ax=W/2-hx,ay=top-BIG*h/2+34-hy,dy=top+44+BIG*h/2-hy;
        let x=sx,y=sy,r=p.r,s=1;
        if(L>0&&L<LIFT){const a=ease(L/LIFT);x=sx+(ax-sx)*a;y=sy+(ay-sy)*a;r=p.r*(1-a);s=1+(BIG-1)*a;}
        else if(L>=LIFT){const b=(L-LIFT)/(1-LIFT),e=Math.min(1,b)*Math.min(1,b);x=ax;y=ay+(dy-ay)*e;r=0;s=BIG;}
        el.style.setProperty('--dx',x.toFixed(1)+'px');el.style.setProperty('--dy',y.toFixed(1)+'px');
        el.style.setProperty('--rr',r.toFixed(2)+'deg');el.style.setProperty('--s',s.toFixed(3));
        el.style.zIndex=L>0?String(100+order[i]):String(1+p.row);
        el.classList.toggle('kp-gone',L>=1);
      });
      st.style.setProperty('--kp-fed',(local.reduce((a,l)=>a+clamp(l),0)/papers.length).toFixed(4));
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
          <div className="kp-feed">{papers.map(p=><span key={p.label} className={'kp-paper kp-c'+p.cat} style={{left:p.x+'%',top:`calc(var(--kp-top) - var(--kp-ph) - ${ROWS-1-p.row} * var(--kp-row) + ${p.lift}px)`,'--rr':p.r+'deg',zIndex:1+p.row} as CSSProperties}><b>{p.label}</b><i className={'kp-t'+p.body}/></span>)}</div>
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
          <div className="kp-machine"><span className="kp-meter"/><Logo className="kp-machine-logo" label=""/><span className="kp-slot"/></div>
        </div>
      </div></div>
  </section>;
}
