// An owner's real website (Dec 16). An advisor adds the site; the free page reader Kalling already uses captures the
// home page and up to three of its own about, services and contact pages. What the pages say feeds the brief and the
// ranking through the same reader as the sample (readWebsite), each fact quoted from its page. Pages are kept only in
// this browser while the list is open. Published email addresses are offered for an email draft, never used alone.
import {cleanWebText,publicWebsite,readerPage,sameBusinessSite} from './researchFlow.ts';
import type {WebsitePage,WebsiteSnapshot} from './prospectSources.ts';

export const MAX_PAGES=4;
type Reader=typeof readerPage;

/** Same-site links worth reading, best first: about, then services, then contact. */
export function ownerLinks(markdown:string,base:string){
  const out:{url:string;score:number}[]=[];
  for(const m of markdown.matchAll(/\[([^\]]*)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g)){
    let url:string;try{url=publicWebsite(new URL(m[2],base).href);}catch{continue;}
    if(!sameBusinessSite(url,base)||url.replace(/\/$/,'')===base.replace(/\/$/,''))continue;
    const label=(m[1]+' '+new URL(url).pathname).toLowerCase();
    if(/privacy|terms|login|sign.?in|cart|checkout|blog|news|careers?|jobs|financ|coupon|review/.test(label))continue;
    // Contact pages are recognised first, so "/hvac-contact" is a contact page, not a services page. An explicit
    // contact page beats a service-area or locations page for the contact slot (third review of #113).
    const score=/contact|reach.us|get.in.touch/.test(label)?1:/locations?|service.area|areas?.we.serve/.test(label)?0.5:/about|our.story|history|who.we.are|team/.test(label)?3:/service|heating|cooling|hvac|what.we.do/.test(label)?2:0;
    if(score&&!out.some(x=>x.url===url))out.push({url,score});
  }
  const best=(n:number)=>out.filter(x=>x.score===n)[0]?.url;
  return [best(3),best(2),best(1)||best(0.5)].filter((u):u is string=>!!u);
}

/** Reads the site. Pages that fail are listed, not fatal, unless the home page itself fails. */
export async function readOwnerWebsite(site:string,{businessName,licenseNo,by,signal,reader=readerPage,onPage}:{businessName:string;licenseNo:string;by:string;signal?:AbortSignal;reader?:Reader;onPage?:(n:number,url:string)=>void}):Promise<{snapshot:WebsiteSnapshot;failed:{url:string;message:string}[]}>{
  const home=publicWebsite(site);
  onPage?.(1,home);
  const first=await reader(home,signal);
  if(!sameBusinessSite(first.url,home))throw Error('The website redirected to a different domain. Check the address and try again.');
  const pages:WebsitePage[]=[toPage(first)],failed:{url:string;message:string}[]=[];
  for(const url of ownerLinks(first.markdown,first.url).slice(0,MAX_PAGES-1)){
    if(signal?.aborted)break;
    onPage?.(pages.length+1,url);
    try{const p=await reader(url,signal);if(sameBusinessSite(p.url,home)&&!pages.some(x=>x.url===p.url))pages.push(toPage(p));}
    catch(e){failed.push({url,message:(e as Error).message});}
  }
  // With no business name on record, the name is the one the site gives itself in its title.
  const name=businessName.trim()||first.title.split(/\s[|–—-]\s/)[0].trim().slice(0,120);
  return {snapshot:{site:new URL(home).hostname.replace(/^www\./,''),businessName:name,pages,chosenFor:licenseNo,chosenBy:by},failed};
}
/** Plain text, one paragraph a line, without menus made only of links. */
// A whole address: a leading plus and an inner apostrophe (+office@, o'connor@) belong to it (fifth review of #113).
const LOCAL=String.raw`[A-Za-z0-9._%+-](?:[A-Za-z0-9._%+'-]*[A-Za-z0-9._%+-])?`;
const EMAIL=new RegExp(String.raw`(?<![A-Za-z0-9._%+'-])${LOCAL}@[A-Za-z0-9.-]+\.[A-Za-z]{2,}`,'g');
function toPage(p:{url:string;title:string;markdown:string}):WebsitePage{
  // Email addresses are set aside before the markdown is cleaned, so "service_team@" keeps its underscore.
  // Markdown emphasis around an address (_name@site.com_ or *name@site.com*) is not part of it (third review of #113).
  const kept:string[]=[],hold=(t:string)=>t.replace(EMAIL,(m,at:number,all:string)=>{
    const lead=m.match(/^[_*]+/)?.[0]||'',after=all.slice(at+m.length,at+m.length+lead.length);
    const addr=lead&&after===lead.split('').reverse().join('')?m.slice(lead.length):m;
    kept.push(addr);return `${addr===m?'':lead}\u0001${kept.length-1}\u0001`;});
  const back=(t:string)=>t.replace(/\u0001(\d+)\u0001/g,(_,i)=>kept[+i]);
  // A mail link keeps its address as text before links are cleaned away, so "[email our office](mailto:…)" still
  // yields the address, with this page as its source (fourth review of #113).
  const md=p.markdown.replace(/\[([^\]]*)\]\(\s*<?mailto:([^)>?\s]+)[^)]*\)|<mailto:([^>?\s]+)[^>]*>/gi,(_,label:string|undefined,a1:string|undefined,a2:string|undefined)=>{
    let addr=a1||a2||'';try{addr=decodeURIComponent(addr);}catch{/* Kept as written. */}
    if(!new RegExp(String.raw`^${LOCAL}@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$`).test(addr))return label??'';
    return label&&label.toLowerCase().includes(addr.toLowerCase())?label:`${label?label+' ':''}(${addr})`;
  });
  const text=md.split(/\n\s*\n/).filter(x=>!/^\s*(\[[^\]]*\]\([^)]*\)[\s|·•-]*)+$/.test(x)).map(x=>back(cleanWebText(hold(x)))).filter(Boolean).join('\n').slice(0,60000);
  return {url:p.url,title:p.title.slice(0,180),retrievedAt:new Date().toISOString(),text};
}

/** Email addresses the business published on its own pages, with the page each came from. */
export function publishedEmails(w:WebsiteSnapshot){
  const out:{email:string;url:string}[]=[];
  for(const p of w.pages)for(const m of p.text.matchAll(EMAIL)){
    const email=m[0].toLowerCase().replace(/\.$/,'');
    if(/\.(png|jpe?g|gif|svg|webp)$/.test(email)||/(sentry|wixpress|example)\./.test(email))continue;
    if(!out.some(x=>x.email===email))out.push({email,url:p.url});
  }
  return out.slice(0,5);
}
