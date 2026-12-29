import {href} from '../../lib/publicRoutes';
// Buying power (Dec 8, after Zillow's BuyAbility): a buyer enters the cash they could put in, once, and every listing
// says whether it is within reach with an SBA loan. Saved only in this browser; nothing is sent anywhere.
import {useEffect,useRef,useState} from 'react';
import {BUYING_POWER_KEY,priceReach,reach,savedCash} from '../../lib/buyingPower';
import {money} from '../../lib/hvacValuation';
import {AmountInput} from './AmountInput';

const EVENT='kalling-buying-power';
const read=()=>savedCash(k=>localStorage.getItem(k));
export function useBuyingPower():[number,(n:number)=>void]{
  const [cash,setCash]=useState(read);
  useEffect(()=>{const f=()=>setCash(read());addEventListener(EVENT,f);addEventListener('storage',f);return()=>{removeEventListener(EVENT,f);removeEventListener('storage',f);};},[]);
  const set=(n:number)=>{try{if(n>0)localStorage.setItem(BUYING_POWER_KEY,String(Math.round(n)));else localStorage.removeItem(BUYING_POWER_KEY);}catch{/* private mode: this page only */}setCash(n>0?Math.round(n):0);dispatchEvent(new Event(EVENT));};
  return [cash,set];
}

export const assumptions='Estimated on each listing’s own figures: an SBA 7(a) loan with at least 10% equity (SOP 50 10 8), 10.5% over 10 years, a $90,000 salary for whoever runs the company, and earnings at least 1.25 times the loan payments. A seller who will finance carries 5% on standby. The lender decides. Saved only in this browser.';

export function BuyingPowerBar(){
  const [cash,setCash]=useBuyingPower();
  return <section className="ks-power" aria-labelledby="ks-power-h">
    <div className="ks-power-text"><h2 id="ks-power-h">Your buying power</h2>
      <p aria-live="polite">{cash?<>With <strong>{money(cash)}</strong> to put in, you could look at companies up to about <strong>{money(priceReach(cash))}</strong> with an SBA loan, when the earnings cover it. Each listing says whether it does.</>
        :'Enter the cash you could put in, and each listing shows whether it’s within reach with an SBA loan.'}</p></div>
    <label className="ks-field ks-power-input"><span>Cash you could put in</span><AmountInput value={cash} placeholder="For example, 250,000" onValue={setCash} onClear={()=>setCash(0)}/></label>
    {cash>0&&<button type="button" className="ks-link ks-power-clear" onClick={()=>setCash(0)}>Clear</button>}
    <p className="ks-fine ks-power-fine">{assumptions}</p>
  </section>;
}

/** The marketplace's corner tool (Karan, Dec 29): the same calculator behind a small button pinned to
 *  the bottom right of the listings page, so the rail and the grid keep the room. Opens a bottom-right
 *  sheet on desktop and a full-width bottom sheet on phones; closes on Escape, on a click outside and on
 *  its own Close button, and Escape and Close hand focus back to the button. Rendered only by the
 *  listings page. Every figure is still computed in code by the same functions. */
export function BuyingPowerCorner(){
  const [open,setOpen]=useState(false);
  const [cash]=useBuyingPower();
  const btn=useRef<HTMLButtonElement>(null),sheet=useRef<HTMLDivElement>(null);
  const close=(refocus:boolean)=>{setOpen(false);if(refocus)btn.current?.focus();};
  useEffect(()=>{
    if(!open)return;
    sheet.current?.querySelector<HTMLInputElement>('input')?.focus();
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);btn.current?.focus();}};
    const down=(e:PointerEvent)=>{const t=e.target as Node;if(!sheet.current?.contains(t)&&!btn.current?.contains(t))setOpen(false);};
    addEventListener('keydown',key);addEventListener('pointerdown',down);
    return()=>{removeEventListener('keydown',key);removeEventListener('pointerdown',down);};
  },[open]);
  return <div className="ks-power-corner">
    {open&&<div ref={sheet} className="ks-power-sheet" role="dialog" aria-label="Your buying power">
      <button type="button" className="ks-link ks-power-close" onClick={()=>close(true)}>Close</button>
      <BuyingPowerBar/>
    </div>}
    <button ref={btn} type="button" className="ks-power-pill" aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(o=>!o)}>
      Your buying power{cash>0&&<strong>{money(cash)}</strong>}
    </button>
  </div>;
}

type Priced={askingPrice:number;sde:number;sellerFinancing:boolean};
/** The one line a listing shows for this buyer's cash, or null when they have not entered any. */
export function reachText(cash:number,l:Priced):{tone:'yes'|'no';text:string}|null{
  if(!(cash>0))return null;
  const r=reach(cash,l);
  if(r.kind==='within')return {tone:'yes',text:`Within your buying power, about ${money(r.cashIn)} down`};
  if(r.kind==='more-cash')return {tone:'no',text:`About ${money(r.short)} more cash needed`};
  return {tone:'no',text:'The earnings don’t cover a loan'};
}

export function ListingReach({l}:{l:Priced}){
  const [cash]=useBuyingPower();const t=reachText(cash,l);
  return <p className={'ks-reach '+(t?t.tone:'')}>{t?<><strong>{t.text}.</strong> With the {money(cash)} you entered on the listings page.</>
    :<>Want to know if this one is within reach? <a href={href('/listings')}>Enter your buying power</a> on the listings page.</>}</p>;
}
