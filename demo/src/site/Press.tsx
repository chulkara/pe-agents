// Press: the description of Kalling, the press kit as one ZIP download, and a contact card (Dec 8; reworked Dec 10 at
// Karan's request: no type section, and the kit is a download rather than shown on the page). Free to use for coverage.
import {useState} from 'react';
import wordmark from '../design/brand/kalling-wordmark.svg?raw';
import mark from '../design/brand/kalling-mark.svg?raw';
import {boilerplate,pressEmail} from '../../lib/brand';
import {pressKitName,pressKitZip} from '../../lib/pressKit';
import {PageHeader} from './PageHeader';

function Copy({text,label}:{text:string;label:string}){
  const [done,setDone]=useState(false);
  return <button type="button" className="ks-press-copy" onClick={()=>{void navigator.clipboard?.writeText(text).then(()=>{setDone(true);setTimeout(()=>setDone(false),2000);}).catch(()=>{});}} aria-label={label}>{done?'Copied':'Copy'}</button>;
}

function downloadKit(){
  const url=URL.createObjectURL(new Blob([pressKitZip(wordmark,mark) as BlobPart],{type:'application/zip'})),a=document.createElement('a');
  a.href=url;a.download=pressKitName;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function PressPage(){
  return <article className="ks-press">
    <PageHeader overline="For journalists" title="Press"
      lede="A description of Kalling to quote, our logo files and a person to write to. Free to use for coverage of Kalling."
      action={pressEmail?<a className="ks-btn ks-btn-primary" href={'mailto:'+pressEmail}>Write to the press contact</a>:<button type="button" className="ks-btn ks-btn-primary" onClick={downloadKit}>Download the press kit</button>}/>
    <div className="ks-wrap ks-press-body">
      <section aria-labelledby="press-about"><h2 id="press-about">About Kalling</h2>
        <div className="ks-press-quote"><p>{boilerplate.short}</p><Copy text={boilerplate.short} label="Copy the one-line description"/></div>
        <div className="ks-press-quote"><p>{boilerplate.long}</p><Copy text={boilerplate.long} label="Copy the full description"/></div>
      </section>
      <section aria-labelledby="press-kit"><h2 id="press-kit">Press kit</h2>
        <div className="ks-press-kit"><p>The logo and North Star mark in black and Porcelain, how to use them, our colours and the description above, in one ZIP file.</p>
          <button type="button" className="ks-btn ks-btn-dark" onClick={downloadKit}>Download the press kit</button></div>
      </section>
      {pressEmail&&<section aria-labelledby="press-contact"><h2 id="press-contact">Contact</h2>
        <div className="ks-press-card"><span>Press and partnerships</span><a href={'mailto:'+pressEmail}>{pressEmail}</a><Copy text={pressEmail} label="Copy the press email address"/></div>
      </section>}
    </div>
  </article>;
}
