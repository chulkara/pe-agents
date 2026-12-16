// Reading a scanned PDF on the research computer (Dec 16). The browser sends the file straight to the Kalling worker
// on this Mac (127.0.0.1 only), which reads it with Docling and Apple's text recognition and deletes its copy. The
// file never goes to any other server. The text comes back as an ordinary extract, so drafts cite it by page.
import {hashText,type Extract} from './extract.ts';

export const READER_URL='http://127.0.0.1:47311/v1/read';
export const READER_EXTRACTOR='kalling-docling-1';
export type Reading={pages:{page:number;text:string}[];engine:string;ocr:string;truncated:boolean};

export async function readOnComputer(bytes:Uint8Array,{fetchImpl=fetch,signal}:{fetchImpl?:typeof fetch;signal?:AbortSignal}={}):Promise<Reading>{
  let r:Response;
  try{r=await fetchImpl(READER_URL,{method:'POST',headers:{'Content-Type':'application/pdf'},body:bytes as BodyInit,signal,credentials:'omit'});}
  catch{throw Error('Start the Kalling research computer on this Mac, then try again. Scanned files are read there, never online.');}
  let body:unknown=null;try{body=await r.json();}catch{/* no body */}
  if(!r.ok)throw Error(String((body as {error?:string})?.error||`The research computer could not read this file (${r.status}).`).slice(0,300));
  const b=body as Reading;
  if(!b||!Array.isArray(b.pages)||b.pages.some(p=>!Number.isInteger(p?.page)||typeof p?.text!=='string'))throw Error('The research computer returned something other than pages of text.');
  return {pages:b.pages.map(p=>({page:p.page,text:p.text})),engine:String(b.engine||''),ocr:String(b.ocr||''),truncated:!!b.truncated};
}

/** The reading as an extract: "ok" with text, "scanned" when even text recognition found none. */
export async function readingToExtract(fileId:string,r:Reading):Promise<Extract>{
  const pages=r.pages.filter(p=>p.text.trim());
  const chars=pages.reduce((n,p)=>n+p.text.length,0);
  const note=pages.length?`Read on the research computer with Docling${r.ocr==='ocrmac'?' and Apple text recognition':''}${r.truncated?'; only the first pages were kept':''}.`
    :'The research computer found no readable text. Ask the owner for a digital copy, or enter the key figures by hand with this page as the source.';
  return {fileId,status:pages.length?'ok':'scanned',pages,textHash:await hashText(pages.map(p=>p.page+'\n'+p.text).join('\n\f')),extractor:READER_EXTRACTOR,chars,note:note.slice(0,400),extractedAt:new Date().toISOString()};
}
