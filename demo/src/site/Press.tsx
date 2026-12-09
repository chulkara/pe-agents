// Press and brand kit: the boilerplate, logo downloads, colours and fonts. Public and free to use for coverage of Kalling.
import {useState} from 'react';
import wordmark from '../design/brand/kalling-wordmark.svg?raw';
import mark from '../design/brand/kalling-mark.svg?raw';
import {boilerplate,brandColours,brandFonts,logoFile,logoRules,pressEmail} from '../../lib/brand';
import {Logo} from '../design/Logo';

const download=(svg:string,colour:string)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(logoFile(svg,colour));

function Copy({text,label}:{text:string;label:string}){
  const [done,setDone]=useState(false);
  return <button type="button" className="ks-press-copy" onClick={()=>{void navigator.clipboard?.writeText(text).then(()=>{setDone(true);setTimeout(()=>setDone(false),2000);}).catch(()=>{});}} aria-label={label}>{done?'Copied':'Copy'}</button>;
}

export function PressPage(){
  const files:[string,string,string,string][]=[
    ['Logo, black','kalling-logo-black.svg',wordmark,'#000000'],['Logo, porcelain','kalling-logo-porcelain.svg',wordmark,'#F7F3ED'],
    ['North Star mark, black','kalling-mark-black.svg',mark,'#000000'],['North Star mark, porcelain','kalling-mark-porcelain.svg',mark,'#F7F3ED'],
  ];
  return <article className="ks-press">
    <header className="ks-wrap ks-page-head"><h1 className="ks-display ks-display-s">Press and brand kit</h1>
      <p>Everything you need to write about Kalling or show its name: a description, the logo and the colours. Free to use for coverage of Kalling.</p></header>
    <div className="ks-wrap ks-press-body">
      <section aria-labelledby="press-about"><h2 id="press-about">About Kalling</h2>
        <div className="ks-press-quote"><p>{boilerplate.short}</p><Copy text={boilerplate.short} label="Copy the one-line description"/></div>
        <div className="ks-press-quote"><p>{boilerplate.long}</p><Copy text={boilerplate.long} label="Copy the full description"/></div>
      </section>
      <section aria-labelledby="press-logo"><h2 id="press-logo">Logo</h2>
        <div className="ks-press-logos">
          <figure className="light"><Logo label="Kalling logo on a light background"/></figure>
          <figure className="dark"><Logo label="Kalling logo on a dark background"/></figure>
        </div>
        <ul className="ks-press-files">{files.map(([label,name,svg,colour])=><li key={name}><a href={download(svg,colour)} download={name}>{label}<span>SVG</span></a></li>)}</ul>
        <ul className="ks-press-rules">{logoRules.map(r=><li key={r}>{r}</li>)}</ul>
      </section>
      <section aria-labelledby="press-colour"><h2 id="press-colour">Colours</h2>
        <ul className="ks-press-colours">{brandColours.map(c=><li key={c.hex}><span className={'ks-press-swatch'+(c.dark?' dark':'')} style={{background:c.hex}} aria-hidden="true"/><strong>{c.name}</strong><span>{c.hex}</span><small>{c.use}</small></li>)}</ul>
      </section>
      <section aria-labelledby="press-type"><h2 id="press-type">Type</h2>
        <ul className="ks-press-fonts">{brandFonts.map(f=><li key={f.name}><strong>{f.name}</strong><small>{f.use}</small></li>)}</ul>
      </section>
      <section aria-labelledby="press-contact"><h2 id="press-contact">Press questions</h2>
        {pressEmail?<p>Write to <a href={'mailto:'+pressEmail}>{pressEmail}</a>. We answer within one business day.</p>
          :<p>A press contact will be listed here before Kalling opens to the public.</p>}
      </section>
    </div>
  </article>;
}
