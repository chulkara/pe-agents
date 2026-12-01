// "What it takes to buy" on the buying guide: one listing's price and earnings run through the SBA check
// (lib/sba.ts) with the buyer's cash, a standby seller note and an example rate. Deterministic arithmetic only;
// lenders set the real rate, term and terms. Every figure the page shows comes from here.
import {sbaCheck,sbaDefaults,SBA_MIN_COVERAGE,type SbaCheck} from './sba.ts';

export type BuyMathInput={price:number;sde:number;cashPct:number;notePct:number;ratePct:number};
export type BuyMath=SbaCheck&{monthlyPayment:number;years:number;salary:number;ok:boolean;summary:string;fee:number;cashAtClosing:number};

/** Kalling's success fee to the buyer, a percentage of the price paid at closing (Karan, Dec 1: 8% for now). */
export const BUYER_FEE_PCT=8;

/** The buying guide's starting point: 10% cash, a 5% seller note on standby and the listing pages' example rate. */
export const buyMathStart={cashPct:10,notePct:5,ratePct:sbaDefaults(1,0).ratePct};

export function buyMath(i:BuyMathInput):BuyMath{
  const d=sbaDefaults(i.price,i.sde);
  const c=sbaCheck({...d,buyerCashPct:i.cashPct,sellerNotePct:i.notePct,sellerNoteStandby:true,ratePct:i.ratePct});
  const ok=c.issues.length===0;
  const summary=ok
    ?(c.dscr===null?'No loan needed at this structure.':`Coverage is ${c.dscr.toFixed(2)}×, above the ${SBA_MIN_COVERAGE}× SBA lenders typically need.`)
    :c.issues.join(' ');
  // The fee is paid at closing on top of the buyer's equity; it is not part of the equity the SBA counts.
  const fee=Math.round(i.price*BUYER_FEE_PCT/100);
  return {...c,monthlyPayment:Math.round(c.loanPayment/12),years:d.years,salary:d.buyerSalary,ok,summary,fee,cashAtClosing:c.buyerCash+fee};
}
