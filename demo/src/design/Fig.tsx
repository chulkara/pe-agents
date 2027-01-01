// The one way a number reaches an owner or buyer (hard rule 6, made structural): <Fig/> takes a
// sourced Figure or a MissingFigure from lib/figures.ts, never a bare number - the types are the
// refusal. A sourced figure renders its computed text with the source as a quiet affordance
// (a hover line, plus data-fig-source for the sweep in e2e/figures.cjs); a missing figure renders
// the "Missing - ask the seller" state and never a number.
import type {ReactNode} from 'react';
import {MISSING_LABEL,citeText,formatFigure,isMissing,sourceText,type DocumentSource,type InputSource,type MaybeFigure} from '../../lib/figures';
import './fig.css';

export function Fig({f,exact,className}:{f:MaybeFigure;exact?:boolean;className?:string}){
  if(isMissing(f))return <span className={'fig fig-missing'+(className?' '+className:'')} data-fig="missing" data-fig-ask={f.ask} title={f.ask}>{MISSING_LABEL}</span>;
  const src=sourceText(f.source);
  return <span className={'fig'+(className?' '+className:'')} data-fig="sourced" data-fig-source={src} title={src}>{formatFigure(f,exact?'exact':'compact')}</span>;
}

/** The visible citation for a quote or figure, in the words people already read:
 *  "pl-2025.pdf, page 1". Carries the same data attribute the figure sweep checks. */
export function Cite({source,className}:{source:DocumentSource|InputSource;className?:string}){
  return <span className={className} data-fig="sourced" data-fig-source={sourceText(source)}>{citeText(source)}</span>;
}

/** A figure whose text is already computed and pinned elsewhere (the valuation band's
 *  SampleFigure strings). It still refuses to render without a real source line. */
export function FigText({source,className,children}:{source:string;className?:string;children:ReactNode}){
  const src=String(source??'').trim();
  if(src.length<3)throw Error('A figure needs its source (hard rule 6). Say which document, page or named input it comes from.');
  return <strong className={className} data-fig="sourced" data-fig-source={src} title={src}>{children}</strong>;
}
