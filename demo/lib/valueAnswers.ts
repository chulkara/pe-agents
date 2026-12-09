// The home page's quick estimate hands the owner's answers to the detailed estimate by link.
// Only the sliders the owner moved go along: a typical company's figures must never arrive as the owner's own.
import type {HvacInputs} from './hvacValuation.ts';

export type MovedSliders={revenue?:boolean;earnings?:boolean;service?:boolean};
/** The query string for the detailed estimate ('' when nothing was moved). */
export function quickEstimateLink(i:Pick<HvacInputs,'revenue'|'ownerPay'|'netProfit'|'maintenancePct'>,moved:MovedSliders):string{
  const p=new URLSearchParams();
  if(moved.revenue)p.set('revenue',String(i.revenue));
  if(moved.earnings)p.set('earnings',String(i.ownerPay+i.netProfit));
  if(moved.service)p.set('service',String(i.maintenancePct));
  const s=p.toString();return s?'?'+s:'';
}
