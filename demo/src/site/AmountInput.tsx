import {useEffect,useRef,useState} from 'react';
import {parseAmount,needsEcho,dollars} from '../../lib/amounts';

/** A dollar field, with its $ sign, that reads "$2.5 million", "850k" or "1,950,000". While typing it keeps the owner's words and
 *  says the number it read; when they leave the field it shows that number with commas. */
/** `onClear`, when given, is called instead of onValue(0) when the owner empties the field, so a blank answer stays unanswered. */
export function AmountInput({value,onValue,onClear,showZero=false,name,id,placeholder,describedBy}:{value:number;onValue:(n:number)=>void;onClear?:()=>void;showZero?:boolean;name?:string;id?:string;placeholder?:string;describedBy?:string}){
  const show=(n:number)=>n||showZero?n.toLocaleString('en-US'):'';
  const [text,setText]=useState(()=>show(value)),focused=useRef(false);
  // A change from elsewhere (an add-back finder, a reset) shows up unless the owner is typing.
  useEffect(()=>{if(!focused.current)setText(show(value));},[value,showZero]);
  const n=parseAmount(text),bad=n===null,echoId=(id||name||'amount')+'-read';
  return <>
    <span className="ks-affix"><em>$</em><input id={id} name={name} type="text" autoComplete="off" value={text} placeholder={placeholder} aria-invalid={bad||undefined} aria-describedby={[describedBy,needsEcho(text)||bad?echoId:''].filter(Boolean).join(' ')||undefined}
      onFocus={()=>{focused.current=true;}} onChange={e=>{setText(e.target.value);if(onClear&&!e.target.value.trim()){onClear();return;}const v=parseAmount(e.target.value);if(v!==null)onValue(v);}}
      onBlur={()=>{focused.current=false;if(n!==null)setText(show(n));}}/></span>
    {(needsEcho(text)||bad)&&<small id={echoId} className={'ks-amount-read'+(bad?' bad':'')} role="status">{bad?'Enter an amount like 2,500,000 or $2.5 million.':'Reads as '+dollars(n!)}</small>}
  </>;
}
