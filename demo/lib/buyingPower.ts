// Buying power on every listing (Dec 8, after Zillow's BuyAbility). A buyer says once how much cash they could put
// in; each listing then says whether it is within reach with an SBA 7(a) loan. Arithmetic only, on the listing's own
// figures and the same assumptions as the listing's SBA check (lib/sba.ts: SOP 50 10 8 equity rules, 10.5% over
// 10 years, a $90,000 market salary, 1.25x coverage). Never a model, never a lending decision: the lender decides.
import {sbaCheck,sbaDefaults,SBA_MAX_LOAN,SBA_MIN_EQUITY_PCT} from './sba.ts';

export const BUYING_POWER_KEY='kalling-buying-power-v1';
type Priced={askingPrice:number;sde:number;sellerFinancing:boolean};

export type Reach=
  |{kind:'within';cashIn:number}          // the buyer's cash covers the smallest down payment that works
  |{kind:'more-cash';cashIn:number;short:number}  // it works, with this much more cash
  |{kind:'earnings'};                     // the earnings do not cover a market salary, so no loan works

/** The smallest cash down payment, in whole percent of the price, that meets SBA equity and coverage for this
 *  listing. A seller who will finance carries a 5% note on full standby, which counts for half the equity. */
export function cashNeeded(l:Priced):number|null{
  const note=l.sellerFinancing?SBA_MIN_EQUITY_PCT/2:0;
  for(let pct=SBA_MIN_EQUITY_PCT-note;pct<=100-note;pct++){
    try{const c=sbaCheck({...sbaDefaults(l.askingPrice,l.sde),buyerCashPct:pct,sellerNotePct:note});
      if(c.cashFlowForDebt<=0)return null;
      if(c.meetsCoverage&&c.issues.length===0)return Math.round(l.askingPrice*pct/100);}
    catch{return null;}
  }
  return null;
}

export function reach(cash:number,l:Priced):Reach{
  const need=cashNeeded(l);
  if(need===null)return {kind:'earnings'};
  return cash>=need?{kind:'within',cashIn:need}:{kind:'more-cash',cashIn:need,short:need-cash};
}

/** The headline: the highest price this cash reaches at the 10% SBA minimum, within the $5 million loan limit.
 *  Whether a given company's earnings cover the loan is the listing's own question (reach). */
export function priceReach(cash:number):number{
  if(!(cash>0))return 0;
  const byEquity=cash/(SBA_MIN_EQUITY_PCT/100),byLoanLimit=cash+SBA_MAX_LOAN;
  return Math.floor(Math.min(byEquity,byLoanLimit)/25000)*25000;
}

/** The cash a buyer saved in this browser, or 0. */
export function savedCash(get:(k:string)=>string|null):number{
  try{const n=Number(get(BUYING_POWER_KEY));return Number.isFinite(n)&&n>0&&n<1e9?Math.round(n):0;}catch{return 0;}
}
