// The figures a buyer sees on a listing card and page, as sourced Figures (hard rule 6). Teaser
// and detail numbers come straight from the advisor's listing record - the named input - and the
// one derived number, price to earnings, is computed here and traces to the two figures it divides.
import {computedFigure,inputFigure,type Figure} from './figures.ts';

export type ListingNumbers={number:string;askingPrice:number;revenue:number;sde:number;agreements:number;employees:number;technicians:number;recurringPct:number;residentialPct:number;vehicles:number};

export function listingFigures(l:ListingNumbers){
  const name=`Kalling\u2019s listing record for ${l.number}, prepared with the seller`;
  const usd=(v:number)=>inputFigure(v,name,'usd'),count=(v:number)=>inputFigure(v,name,'count'),pct=(v:number)=>inputFigure(v,name,'percent');
  const askingPrice=usd(l.askingPrice),sde=usd(l.sde);
  return {
    askingPrice,sde,
    revenue:usd(l.revenue),
    agreements:count(l.agreements),
    employees:count(l.employees),
    technicians:count(l.technicians),
    vehicles:count(l.vehicles),
    recurringPct:pct(l.recurringPct),
    residentialPct:pct(l.residentialPct),
    multiple:computedFigure(l.sde>0?l.askingPrice/l.sde:0,[askingPrice,sde],'Asking price divided by earnings','multiple'),
  };
}
