// The worked sample, in numbers: the figures on the public valuation page's band. Kalling has no closed
// sales yet, so the band shows the fictional worked sample (Russo Heating & Air, lib/sample.ts). Every
// figure here is computed from the sample's own records by the same code the owner portal runs - never
// typed into the UI - and each names the record it comes from. Real medians replace them after the first
// closings. tests/sampleNumbers.test.mjs pins each figure, so an edit to the sample that would change the
// public band fails a test instead of changing the page quietly.
import {sampleOffers,sampleRequests,sampleSaleReady} from './sample.ts';
import {saleReadyReport} from './saleReady.ts';
import {money} from './hvacValuation.ts';

export type SampleFigure={
  /** The figure itself, set large. */
  value:string;
  /** The quiet label under it. */
  label:string;
  /** The sample record the figure is computed from. */
  source:string;
  /** True when the figure is money (set in Instrument Serif); counts use the headline face (docs/typography.md). */
  money:boolean;
};

/** Computes the band's figures from the sample's own records. */
export function sampleNumbers():SampleFigure[]{
  const requests=sampleRequests.map(r=>({title:r.title,status:r.status as string}));
  const sample=sampleSaleReady(requests);
  const v=saleReadyReport(sample).valuation,fit=sample.buyerFit!;
  const offers=sampleOffers(v.mid);
  const checked=requests.filter(r=>r.status==='Accepted').length;
  return [
    {value:`${money(v.low)} to ${money(v.high)}`,label:'Estimated value',source:'Worked out from the sample owner’s answers by the portal’s valuation code',money:true},
    {value:String(fit.total),label:`Buyers fit, ${fit.strong} of them strongly`,source:'The sample’s buyer-fit record',money:false},
    {value:String(offers.length),label:'Offers side by side',source:'The sample’s offers, each priced from the estimate’s middle',money:false},
    {value:`${checked} of ${requests.length}`,label:'Records in and checked',source:'The sample’s document request list',money:false},
  ];
}

/** The band in words, for screen readers and tests. */
export const sampleNumbersText=(figures=sampleNumbers())=>figures.map(f=>`${f.value} ${f.label.toLowerCase()}`).join('; ');
