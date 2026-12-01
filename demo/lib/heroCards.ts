// Three fictional companies at three stages of a sale, for the home page's opening photo as it shrinks into a row
// of cards (after Revolut's hero). The middle one is Russo Heating & Air, the sale the photo's notes walk through;
// the other two are invented here with their inputs named in full, so every figure on a card is worked out in code
// from a stated input and says where it came from. Nothing is written by a model, and every card is labelled Sample.
import {estimateHvacValue,money,type HvacInputs} from './hvacValuation.ts';
import {sampleSaleReady,sampleOffers} from './sample.ts';

export type HeroCard={key:'valuing'|'buyers'|'offers';company:string;place:string;stage:string;figure:string;figureLabel:string;source:string;/** True when the figure is money (set in Instrument Serif); counts use the headline face. */money:boolean};

/** The two invented companies' answers, as an owner would give them in the free valuation. */
export const heroCardInputs:{shore:HvacInputs;hudson:HvacInputs}={
  shore:{revenue:1450000,ownerPay:132000,netProfit:118000,addBacks:15000,maintenancePct:38,agreements:260,commercialPct:10,newConstructionPct:5,technicians:4,ownerRole:'key-relationships',topCustomerPct:7,years:14,trend:'flat',licenseHolder:'owner-only'},
  hudson:{revenue:3400000,ownerPay:185000,netProfit:356000,addBacks:22000,maintenancePct:46,agreements:780,commercialPct:30,newConstructionPct:5,technicians:9,ownerRole:'manager-runs-day-to-day',topCustomerPct:11,years:27,trend:'growing',licenseHolder:'owner-and-employee'},
};

export function heroCards():HeroCard[]{
  const shore=estimateHvacValue(heroCardInputs.shore);
  const russo=sampleSaleReady([]),fit=russo.buyerFit!;
  const hudsonMid=estimateHvacValue(heroCardInputs.hudson).mid,offers=sampleOffers(hudsonMid);
  const best=offers.reduce((a,b)=>b.price>a.price?b:a);
  return [
    {key:'valuing',company:'Larkspur Cooling Co.',place:'Monmouth County, NJ',stage:'Getting a valuation',figure:`${money(shore.low)} to ${money(shore.high)}`,figureLabel:'Estimated value',source:'From the owner’s answers in the free valuation',money:true},
    {key:'buyers',company:russo.businessName,place:'Somerset County, NJ',stage:'Meeting buyers',figure:String(fit.total),figureLabel:`buyers fit, ${fit.strong} of them strongly`,source:'From Kalling’s buyer directory',money:false},
    {key:'offers',company:'Tidewell Mechanical',place:'Westchester County, NY',stage:'Comparing offers',figure:money(best.price),figureLabel:`best of ${offers.length} offers`,source:`${best.buyer}, ${best.cashAtClosingPct}% cash at closing`,money:true},
  ];
}

/** The three cards in words, for screen readers. */
export const heroCardsText=(cards=heroCards())=>cards.map(c=>`${c.company}, ${c.place}: ${c.stage}, ${c.figure} ${c.figureLabel}`).join('. ');

