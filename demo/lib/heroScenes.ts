// The home page's opening photograph walks through four stages of a fictional sale (after Mollie's scene rail):
// each stage has three short notes, and every figure in a note is worked out here from the sample sale
// (lib/sample.ts, through saleReadyReport) and carries the source it came from. Nothing is written by a model.
import {saleReadyReport} from './saleReady.ts';
import {money} from './hvacValuation.ts';
import {sampleSaleReady,sampleOffers} from './sample.ts';

export type SceneIcon='value'|'pay'|'lock'|'lift'|'draft'|'approve'|'buyers'|'checked'|'advisor'|'offer'|'compare'|'decide';
/** One note on the photograph. `source` says where its figure came from, or what happens next when it has none. */
export type SceneNote={icon:SceneIcon;title:string;source:string};
export type SceneKey='value'|'prepare'|'buyers'|'close';
export type HeroScene={key:SceneKey;label:string;notes:SceneNote[]};

export function heroScenes():HeroScene[]{
  const input=sampleSaleReady([]),report=saleReadyReport(input),v=report.valuation;
  const src=input.basisSources||{},fit=input.buyerFit!,offers=sampleOffers(v.mid);
  const lift=report.drags[0],offer=offers[1];
  const from=(...xs:(string|undefined)[])=>'From '+xs.filter(Boolean).join(' and ');
  return [
    {key:'value',label:'Value',notes:[
      {icon:'value',title:`Estimate ready: ${money(v.low)} to ${money(v.high)}`,source:from(src.netProfit,src.ownerPay)},
      {icon:'pay',title:`Owner pay added back: ${money(input.inputs.ownerPay)}`,source:from(src.ownerPay)},
      {icon:'lock',title:'Your name kept private',source:'Shared only when you choose'},
    ]},
    {key:'prepare',label:'Prepare',notes:[
      {icon:'lift',title:`Biggest price lift found: ${money(lift.gainMid)}`,source:lift.assumption},
      {icon:'draft',title:'Company profile drafted',source:'Your advisor reviews every page'},
      {icon:'approve',title:'Nothing shared yet',source:'You approve what buyers see'},
    ]},
    {key:'buyers',label:'Meet buyers',notes:[
      {icon:'buyers',title:`${fit.total} buyers fit, ${fit.strong} of them strongly`,source:'From Kalling’s buyer directory'},
      {icon:'checked',title:`${offer.buyer} checked and approved`,source:'Signed the confidentiality agreement'},
      {icon:'advisor',title:'Your advisor on every call',source:'One named person, start to finish'},
    ]},
    {key:'close',label:'Close',notes:[
      {icon:'offer',title:`Offer received: ${money(offer.price)}`,source:`${offer.buyer}, ${offer.cashAtClosingPct}% cash at closing`},
      {icon:'compare',title:`${offers.length} offers side by side`,source:'Every term in writing'},
      {icon:'decide',title:'You choose which to accept',source:'Nothing is signed for you'},
    ]},
  ];
}

/** The four stages in words, for screen readers and the text summary under the photograph. */
export const heroScenesText=(scenes=heroScenes())=>scenes.map(s=>`${s.label}: ${s.notes.map(n=>n.title).join('; ')}`).join('. ');
