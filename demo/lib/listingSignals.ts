// What a buyer sees at a glance on a listing: whether the asking price fits a typical SBA loan, and how the
// price compares with Kalling's starting range for HVAC companies of that size. Both are arithmetic on the
// listing's own figures, never a model and never a lending decision.
import {sbaCheck,sbaDefaults} from './sba.ts';
import {sizeBand} from './hvacValuation.ts';

type Priced={askingPrice:number;sde:number};

/** The same check the listing page's SBA panel starts with: 10% buyer cash, and a 5% seller note on full standby
 *  when the seller will consider financing. True only when it clears the coverage lenders look for with no issues. */
export function fitsTypicalSba(l:Priced&{sellerFinancing:boolean}):boolean{
  try{const c=sbaCheck({...sbaDefaults(l.askingPrice,l.sde),sellerNotePct:l.sellerFinancing?5:0});return c.meetsCoverage&&c.issues.length===0;}
  catch{return false;}
}

export type PriceComparison={multiple:string;band:string;low:number;high:number;position:'below'|'within'|'above'};

/** Asking price as a multiple of earnings, set against the starting range for that size of company. */
export function comparePrice(l:Priced):PriceComparison|null{
  if(!(l.askingPrice>0&&l.sde>0))return null;
  const m=l.askingPrice/l.sde,b=sizeBand(l.sde),shown=m.toFixed(1),r=Number(shown);
  return {multiple:shown,band:b.label,low:b.lo,high:b.hi,position:r<b.lo?'below':r>b.hi?'above':'within'};
}
