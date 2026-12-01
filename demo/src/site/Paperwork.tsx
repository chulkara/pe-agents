import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {Logo} from '../design/Logo';

/** "The paperwork, handled" (Karan, Dec 1): an overfilled box of a sale's papers, then the view pans down to one
 *  Kalling page where the buyer signs. Plays once when it comes into view, with a button to play it again; people who
 *  ask for reduced motion see the signed page straight away. The scene is a picture: the paragraph beside it says the
 *  same thing in words, so the scene is hidden from screen readers. Sample only: Pat Russo is invented. */
const papers:{label:string;x:number;y:number;r:number;tone?:'note'|'folder'}[]=[
  {label:'2025 tax return',x:6,y:150,r:-14},{label:'Lease',x:30,y:96,r:8},{label:'Payroll',x:55,y:130,r:-6},
  {label:'Equipment list',x:72,y:70,r:14},{label:'NJ HVACR license',x:16,y:40,r:6},{label:'Bank statements',x:44,y:20,r:-10},
  {label:'Insurance',x:64,y:190,r:-18,tone:'folder'},{label:'Customer contracts',x:2,y:250,r:10,tone:'folder'},
  {label:'Lender forms',x:36,y:210,r:-3},{label:'Vehicle titles',x:76,y:250,r:9},{label:'Permits',x:24,y:300,r:-8,tone:'folder'},
  {label:'Call the bank',x:58,y:300,r:7,tone:'note'},{label:'Sign by Friday?',x:84,y:150,r:-12,tone:'note'},
];

export function Paperwork(){
  const stage=useRef<HTMLDivElement>(null),scene=useRef<HTMLDivElement>(null);
  const still=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [state,setState]=useState<'rest'|'play'|'done'>(still?'done':'rest');
  const [run,setRun]=useState(0);
  // How far the view pans: the scene's height less the window's, measured, so it fits any width.
  useEffect(()=>{const s=stage.current,c=scene.current;if(!s||!c)return;
    const set=()=>s.style.setProperty('--kp-pan',Math.max(0,c.offsetHeight-s.clientHeight)+'px');
    set();const ro=new ResizeObserver(set);ro.observe(s);ro.observe(c);return()=>ro.disconnect();},[]);
  // Start once the scene is mostly on screen.
  useEffect(()=>{if(still||state!=='rest')return;const s=stage.current;if(!s||typeof IntersectionObserver!=='function'){setState('play');return;}
    const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){setState('play');io.disconnect();}},{threshold:.55});
    io.observe(s);return()=>io.disconnect();},[still,state,run]);
  useEffect(()=>{if(state!=='play')return;const t=window.setTimeout(()=>setState('done'),6200);return()=>clearTimeout(t);},[state,run]);
  const again=()=>{setState('rest');setRun(n=>n+1);};
  return <div className={'kp kp-'+state} ref={stage} key={run}>
    <div className="kp-scene" ref={scene} aria-hidden="true">
      <div className="kp-pile">
        {papers.map(p=><span key={p.label} className={'kp-paper'+(p.tone?' kp-'+p.tone:'')} style={{left:p.x+'%',top:p.y+'px','--r':p.r+'deg'} as CSSProperties}><b>{p.label}</b></span>)}
        <span className="kp-box"><span className="kp-box-label">Sale paperwork</span></span>
      </div>
      <div className="kp-doc">
        <div className="kp-doc-top"><Logo className="kp-logo" label=""/><span className="kp-tag">Sample</span></div>
        <p className="kp-doc-title">Closing summary</p>
        <p className="kp-doc-sub">Russo Heating &amp; Air, for Pat Russo</p>
        <ul className="kp-doc-checks">
          <li>Every document checked by your advisor</li>
          <li>Lender and attorney sign-offs attached</li>
          <li>License transition agreed</li>
        </ul>
        <i className="kp-lines"/>
        <div className="kp-sign">
          <span className="kp-sign-tab">Sign here</span>
          <svg className="kp-sig" viewBox="0 0 240 60"><path pathLength={1} d="M6 44c10-26 18-34 22-30 5 6-12 30-6 32 8 2 18-28 24-26 5 2-6 20 0 22 6 2 12-14 18-14 5 0 2 12 8 12 7 0 10-16 16-16 6 0 2 14 9 14 8 0 12-20 20-20 7 0 0 18 8 18 9 0 16-14 26-14 9 0 20 6 34 4"/></svg>
          <span className="kp-sign-line">Pat Russo</span>
        </div>
        <span className="kp-stamp">Signed</span>
      </div>
    </div>
    {!still&&<button type="button" className="kp-again" onClick={again} disabled={state!=='done'}>Play again</button>}
  </div>;
}
