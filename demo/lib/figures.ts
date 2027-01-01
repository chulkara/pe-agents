// The figure schema (hard rule 6, made structural): every figure an owner or buyer sees carries
// its value and its source - a document and page, a named input, or a computation over other
// figures, which always traces down to documents and named inputs. A figure the records do not
// support is a MissingFigure: it carries the question to ask the seller and never a value.
// Renderers take Figure | MissingFigure, never a bare number (src/design/Fig.tsx), so TypeScript
// itself refuses an unsourced figure. This file is dependency-free on purpose, so other lanes
// (the intake pipeline's reconciled state) can use it as is.

export type FigureUnit='usd'|'percent'|'count'|'multiple';
export type DocumentSource={kind:'document';doc:string;page:number};
export type InputSource={kind:'input';name:string};
export type ComputedSource={kind:'computed';from:readonly Figure[];formula?:string};
export type FigureSource=DocumentSource|InputSource|ComputedSource;
export type Figure={value:number;unit:FigureUnit;source:FigureSource};
/** A figure the records do not support yet. It renders as the missing state, never as a number. */
export type MissingFigure={missing:true;ask:string};
export type MaybeFigure=Figure|MissingFigure;

/** What the missing state says, everywhere (rule 7: "-", never "--"). */
export const MISSING_LABEL='Missing - ask the seller';

const finite=(n:number)=>{if(typeof n!=='number'||!Number.isFinite(n))throw Error('A figure\u2019s value must be a finite number computed in code.');return n;};
const named=(s:string,what:string)=>{const t=String(s??'').trim();if(t.length<2)throw Error(what+' must be named.');return t;};

/** A figure read from a document: the document's name and the page the value is on. */
export function documentFigure(value:number,doc:string,page:number,unit:FigureUnit='usd'):Figure{
  if(!Number.isInteger(page)||page<1)throw Error('Cite the page the value is on, counting from 1.');
  return {value:finite(value),unit,source:{kind:'document',doc:named(doc,'The document'),page}};
}
/** A figure from a named input: who or what stated it, in plain words. */
export function inputFigure(value:number,name:string,unit:FigureUnit='usd'):Figure{
  return {value:finite(value),unit,source:{kind:'input',name:named(name,'The input')}};
}
/** A figure computed in code from other figures. It carries them, so it always traces to leaves. */
export function computedFigure(value:number,from:readonly Figure[],formula?:string,unit:FigureUnit='usd'):Figure{
  if(!Array.isArray(from)||from.length===0)throw Error('A computed figure names the figures it is computed from.');
  for(const f of from)if(isMissing(f as MaybeFigure))throw Error('A computed figure cannot rest on a missing figure.');
  const clean=formula===undefined?undefined:String(formula).trim();
  return {value:finite(value),unit,source:{kind:'computed',from:[...from],...(clean?{formula:clean}:{})}};
}
/** A figure the records do not support: carries the question for the seller, never a value. */
export function missingFigure(ask:string):MissingFigure{return {missing:true,ask:named(ask,'The question for the seller')};}

export const isMissing=(f:MaybeFigure):f is MissingFigure=>typeof f==='object'&&f!==null&&'missing' in f&&(f as MissingFigure).missing===true;

/** The number inside a sourced figure. A missing figure has no value: the types refuse it, and so does the runtime. */
export function figureValue(f:Figure):number{
  if(isMissing(f as unknown as MaybeFigure))throw Error('A missing figure has no value. Show the missing state and its ask instead.');
  return finite(f.value);
}

/** Every document and named input a figure ultimately rests on, in reading order, without repeats. */
export function leafSources(f:Figure):(DocumentSource|InputSource)[]{
  const out:(DocumentSource|InputSource)[]=[],seen=new Set<string>();
  const walk=(s:FigureSource)=>{
    if(s.kind==='computed'){for(const x of s.from)walk(x.source);return;}
    const key=s.kind==='document'?'d:'+s.doc+'#'+s.page:'i:'+s.name;
    if(!seen.has(key)){seen.add(key);out.push(s);}
  };
  walk(f.source);
  return out;
}

/** The value as text, computed from the figure alone: "$1.15M" (compact) or "$1,150,000" (exact)
 *  for money; "42%", "1,900" and "4.0\u00d7" format themselves. */
export function formatFigure(f:Figure,style:'compact'|'exact'='compact'):string{
  const v=figureValue(f);
  if(f.unit==='percent'){const r=Math.round(v*10)/10;return (Number.isInteger(r)?String(r):r.toFixed(1))+'%';}
  if(f.unit==='count')return Math.round(v).toLocaleString('en-US');
  if(f.unit==='multiple')return v.toFixed(1)+'\u00d7';
  const sign=v<0?'-':'',n=Math.abs(v);
  if(style==='exact')return sign+'$'+Math.round(n).toLocaleString('en-US');
  return sign+(n>=1e6?'$'+(n/1e6).toFixed(n>=1e7?1:2).replace(/\.?0+$/,'')+'M':'$'+Math.round(n/1000).toLocaleString('en-US')+'K');
}

/** One leaf, as people already read it: "pl-2025.pdf, page 1", or the named input's own words. */
export const citeText=(s:DocumentSource|InputSource)=>s.kind==='document'?`${s.doc}, page ${s.page}`:s.name;

/** The plain-words source line for a figure: where it comes from, down to documents and named inputs. */
export function sourceText(s:FigureSource):string{
  if(s.kind!=='computed')return 'From '+citeText(s);
  const leaves=leafSources({value:0,unit:'count',source:s}).map(citeText).join('; ');
  return (s.formula?s.formula+', from ':'Worked out from ')+leaves;
}
